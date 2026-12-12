"""No live HTTP. Validate the optional SDK against a controlled transport."""
import hashlib
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock
from types import SimpleNamespace
import httpx
from adaption import Adaption
from adaptive import run, parse

class Sponsor(unittest.TestCase):
    def setUp(self):
        self.requests = []
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path = Path(self.tmp.name) / "safe.jsonl"
        self.path.write_text(json.dumps({"instruction":"Synthetic unit input","response":'{"state":"Test"}'}))
        self.sdk = Adaption(api_key="mock", http_client=httpx.Client(transport=httpx.MockTransport(self.reply)))
        self.addCleanup(self.sdk.close)

    def reply(self, request):
        body = json.loads(request.content) if request.content and request.headers.get("Content-Type","").startswith("application/json") else {}
        self.requests.append((request.url.path, body))
        if request.url.path.endswith("/download"):
            return httpx.Response(200, content=b"fixture only")
        if request.url.path.endswith('/models'):
            return httpx.Response(200,json={"models":[{"id":"test-model"}]})
        if request.url.path.endswith('/autoscientist/job'):
            return httpx.Response(200, json={"id":"job","status":"succeeded","download_available":True})
        return httpx.Response(200, json={"dataset_id":"fixture","run_id":"fixture-run",
                              "id":"run","status":"ready","row_count":2000,
                              ("estimatedCreditsConsumed" if request.url.path.endswith("adapt") else "estimated_credits_consumed"):7.0})

    def invoke(self,*args):
        return run(parse(list(args)),lambda:self.sdk)

    def test_gates(self):
        for args in [["status","--id","x"],["upload","--file",str(self.path),"--remote"],
                     ["train","--id","x","--remote"],["adapt","--remote","--id","x"]]:
            with self.assertRaises(ValueError):
                self.invoke(*args)
        self.assertFalse(self.requests)
        plan=self.invoke("plan","--file",str(self.path))
        self.assertEqual(plan["sha256"],hashlib.sha256(self.path.read_bytes()).hexdigest())

    def test_estimate_before_execution(self):
        for op in ("adapt","expand"):
            self.requests.clear()
            with self.assertRaises(ValueError):
                self.invoke(op,"--remote","--id","x","--approve-estimate","6")
            self.assertEqual(len(self.requests),1)
            self.assertTrue(self.requests[0][1]["estimate"])
            result=self.invoke(op,"--remote","--id","x","--approve-estimate","7")
            self.assertEqual(result["dataset_id"],"fixture")
            self.assertEqual(len(self.requests),3)
            self.assertFalse(self.requests[-1][1].get("estimate"))
            self.assertIn("idempotency",str(self.requests[-1]).lower())

    def test_run_and_dataset_download(self):
        result=self.invoke("train","--id","x","--model","fixture","--approve-training","x","--remote")
        self.assertEqual(result["experiment_id"],"run")
        dest=Path(self.tmp.name)/"export.jsonl"
        self.invoke("export","--id","x","--file",str(dest),"--remote")
        self.assertEqual(dest.read_bytes(),b"fixture only")

    def test_file_approval_and_mock_upload(self):
        client = Mock()
        client.datasets.upload_file.return_value = SimpleNamespace(dataset_id="approved")
        digest = self.invoke("plan","--file",str(self.path))["sha256"]
        args = parse(["upload","--remote","--file",str(self.path),"--raw","--approve-upload",digest])
        self.assertEqual(run(args,lambda:client)["dataset_id"],"approved")
        self.assertEqual(client.datasets.upload_file.call_args.kwargs["processing_mode"], "raw")
        self.path.write_text(self.path.read_text()+"\n")
        with self.assertRaises(ValueError):
            run(args,lambda:client)
        self.assertEqual(client.datasets.upload_file.call_count,1)

    def test_checkpoint_and_model_catalog(self):
        self.assertIn("test-model",self.invoke("models","--remote"))
        self.assertTrue(self.invoke("run-status","--id","job","--remote")["downloadable"])
        dest=Path(self.tmp.name)/"fixture.tgz"
        self.invoke("checkpoint","--remote","--id","job","--file",str(dest))
        self.assertEqual(dest.read_bytes(),b"fixture only")

if __name__ == "__main__":
    unittest.main()
