"""No live HTTP. Validate the optional SDK against a controlled transport."""
import hashlib
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch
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
        self.sdk = Adaption(api_key="mock", max_retries=0, http_client=httpx.Client(transport=httpx.MockTransport(self.reply)))
        self.addCleanup(self.sdk.close)

    def reply(self, request):
        body = json.loads(request.content) if request.content and request.headers.get("Content-Type","").startswith("application/json") else {}
        self.requests.append((request.url.path, body))
        if request.url.path.endswith("/evaluation"):
            return httpx.Response(200,json={"dataset_id":"fixture","status":"succeeded",
                                             "quality":{"grade_after":"B","score_after":73}})
        if request.url.path.endswith("/datasets") and request.method == "POST":
            return httpx.Response(200,json={"dataset_id":"fixture","upload_instructions":{
                "url":"https://mock.invalid/example","method":"PUT","s3_key":"test"}})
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

    def test_eligibility_hold_blocks_all_real_actions_even_with_flags(self):
        from adaptive import ACTIONS
        for action in ACTIONS:
            if action == "plan":
                continue
            args = parse([action,"--id","x","--file",str(self.path),"--remote",
                          "--model","test","--approve-training","x","--approve-estimate","99"])
            with self.assertRaisesRegex(ValueError,"eligibility"):
                run(args)
        self.assertFalse(self.requests)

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

    def test_quality_status_is_distinct_from_ingestion(self):
        self.assertEqual(self.invoke("evaluation","--id","fixture","--remote")["quality"]["score_after"],73)
        self.assertEqual(self.invoke("status","--id","fixture","--remote")["status"],"ready")
        mocked=Mock()
        mocked.datasets.get_evaluation.return_value=SimpleNamespace(status="skipped",quality=None)
        self.assertIsNone(run(parse(["evaluation","--id","fixture","--remote"]),lambda:mocked)["quality"])
        mocked.datasets.get_evaluation.return_value.status="succeeded"
        with self.assertRaises(ValueError):
            run(parse(["evaluation","--id","fixture","--remote"]),lambda:mocked)

    @patch("adaption.lib.upload.put_to_s3")
    def test_real_sdk_upload_flow_on_synthetic_transport(self, put):
        approved=self.path.read_bytes()
        digest=hashlib.sha256(approved).hexdigest()
        args=parse(["upload","--remote","--raw","--file",str(self.path),"--approve-upload",digest])
        def change_file():
            self.path.write_text("changed after approval")
            return self.sdk
        self.assertEqual(run(args,change_file)["dataset_id"],"fixture")
        put.assert_called_once_with("https://mock.invalid/example",approved)
        self.assertIn("raw",str(self.requests[0]))
        self.assertIn(digest,str(self.requests[-1]))

    def test_malformed_data_and_empty_download(self):
        for invalid in ['{"instruction":"A","instruction":"B","response":"x"}',
                        '{"instruction":"x","response":null}', '[]', 'null', '{}']:
            self.path.write_text(invalid)
            with self.assertRaises(ValueError):
                self.invoke("plan","--file",str(self.path))
        self.assertEqual(self.requests,[])
        client=Mock()
        client.datasets.get_status.return_value.status="ready"
        from contextlib import nullcontext
        stream=Mock()
        stream.iter_bytes.return_value=[]
        client.datasets.with_streaming_response.download.return_value=nullcontext(stream)
        target=Path(self.tmp.name)/"empty.jsonl"
        with self.assertRaises(ValueError):
            run(parse(["export","--remote","--id","fixture","--file",str(target)]),lambda:client)
        self.assertFalse(target.exists())

    def test_no_mutation_on_rate_limit_or_unreviewed_rows(self):
        import adaption
        requests=[]
        def rate(request):
            requests.append(request)
            return httpx.Response(429,json={"error":"fixture"})
        with Adaption(api_key="mock",max_retries=0,http_client=httpx.Client(transport=httpx.MockTransport(rate))) as client:
            with self.assertRaises(adaption.RateLimitError):
                run(parse(["adapt","--remote","--id","x","--approve-estimate","7"]),lambda:client)
        self.assertEqual(len(requests),1)
        self.assertTrue(json.loads(requests[0].content)["estimate"])
        client=Mock()
        client.datasets.get_status.return_value=SimpleNamespace(status="ready",row_count=999)
        with self.assertRaises(ValueError):
            run(parse(["train","--id","x","--remote","--model","mock","--approve-training","x"]),lambda:client)
        client.autoscientist.create.assert_not_called()

    def test_checkpoint_and_model_catalog(self):
        self.assertIn("test-model",self.invoke("models","--remote"))
        self.assertTrue(self.invoke("run-status","--id","job","--remote")["downloadable"])
        dest=Path(self.tmp.name)/"fixture.tgz"
        self.invoke("checkpoint","--remote","--id","job","--file",str(dest))
        self.assertEqual(dest.read_bytes(),b"fixture only")

if __name__ == "__main__":
    unittest.main()
