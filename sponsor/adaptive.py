"""Opt-in Adaption job runner. No SDK import or network access during a local plan."""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import sys
import tempfile

COLUMNS = {"prompt": "instruction", "completion": "response"}
POLICY = ("Interpret structured optical measurements. Preserve verified device-specific "
          "labels and units. Return only a JSON object with key state. Use null when "
          "evidence is ambiguous. Do not invent measurements or change the signal.")
ACTIONS = ["plan", "upload", "status", "evaluation", "quote", "adapt", "expand", "export", "models",
           "train", "run-status", "checkpoint"]


def strict_object(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError("Repeated JSON column")
    return result


def inspect_rows(path, raw):
    """Reject profile dumps, accidental extra fields and unlabeled data before upload."""
    if path.suffix != ".jsonl" or not raw.strip():
        raise ValueError("Expected a nonempty training JSONL")
    rows = raw.decode().splitlines()
    for line in rows:
        row = json.loads(line, object_pairs_hook=strict_object)
        if (not isinstance(row, dict) or set(row) != {"instruction", "response"}
                or not isinstance(row["instruction"], str) or not row["instruction"].strip()
                or not isinstance(row["response"], str)):
            raise ValueError("Only instruction and response columns accepted")
        state = json.loads(row["response"], object_pairs_hook=strict_object)
        if (not isinstance(state, dict) or set(state) != {"state"} or
                (state["state"] is not None and (not isinstance(state["state"], str)
                 or not state["state"].strip() or len(state["state"]) > 40))):
            raise ValueError("Check reviewed state labels")
    return {"rows": len(rows), "sha256": hashlib.sha256(raw).hexdigest()}


def config(n):
    return dict(column_mapping=COLUMNS,
                recipe_specification={"recipes": {"prompt_rephrase": False,
                                                  "deduplication": True,
                                                  "reasoning_traces": False}},
                brand_controls={"length": "minimal", "blueprint": POLICY},
                job_specification={"max_rows": n})


def parse(argv):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("action", choices=ACTIONS)
    p.add_argument("--file", type=Path)
    p.add_argument("--id", help="Dataset ID, or experiment ID for run-status and checkpoint")
    p.add_argument("--rows", type=int, default=100)
    p.add_argument("--operation", choices=["adapt", "expand"], default="adapt")
    p.add_argument("--raw", action="store_true")
    p.add_argument("--model")
    p.add_argument("--remote", action="store_true", help="Allow a sponsor connection")
    p.add_argument("--approve-upload", help="Reviewed training file SHA-256")
    p.add_argument("--approve-estimate", type=float, help="Maximum acceptable quoted credits")
    p.add_argument("--approve-training", help="Reviewed dataset ID after manual pricing check")
    args = p.parse_args(argv)
    if args.action in ["plan", "upload", "export", "checkpoint"] and args.file is None:
        p.error("Specify --file")
    if args.action not in ["plan", "upload", "models"] and not args.id:
        p.error("Specify --id")
    if args.rows <= 0:
        p.error("Use a positive row count")
    return args


def run(args, client_factory=None):
    action, uid = args.action, args.id
    if action in ("plan", "upload"):
        approved = args.file.read_bytes()
        stats = inspect_rows(args.file, approved)
        if action == "plan":
            return dict(**stats, remote=False, config=config(args.rows))
        if args.approve_upload != stats["sha256"]:
            raise ValueError("Upload needs approval of this training file digest")
    if action in ("checkpoint", "export") and args.file.exists():
        raise ValueError("Choose a new output path")
    if not args.remote:
        raise ValueError("Offline by default. Obtain permission before --remote")
    if action == "train" and (args.approve_training != uid or not args.model):
        raise ValueError("Training requires model and explicit dataset approval after pricing review")
    if action in ("adapt", "expand") and (args.approve_estimate is None or
            not math.isfinite(args.approve_estimate) or args.approve_estimate < 0):
        raise ValueError("Request a quote first and approve the estimate")
    if client_factory is None:
        from adaption import Adaption
        if not os.getenv("ADAPTION_API_KEY"):
            raise ValueError("Missing ADAPTION_API_KEY")
        # Keep the target fixed and retries explicit. Never use an arbitrary environment URL.
        client = Adaption(base_url="https://api.prod.adaptionlabs.ai", max_retries=0)
    else:
        client = client_factory()
    if action == "upload":
        opts = dict(processing_mode="raw", column_mapping=COLUMNS) if args.raw else {}
        # Upload the exact approved bytes even if the original path is replaced.
        with tempfile.TemporaryDirectory(prefix="statelens-review-") as folder:
            snapshot = Path(folder) / "reviewed.jsonl"
            snapshot.write_bytes(approved)
            data = client.datasets.upload_file(str(snapshot), **opts)
        return dict(**stats, dataset_id=data.dataset_id)
    if action == "evaluation":
        report = client.datasets.get_evaluation(uid)
        if report.status == "succeeded" and not report.quality:
            raise ValueError("Evaluation completed without quality metrics")
        return dict(status=report.status, quality=(
            report.quality.model_dump(exclude_none=True) if report.quality else None))
    if action == "status":
        state = client.datasets.get_status(uid)
        return dict(status=state.status, rows=state.row_count)
    if action in ("quote", "adapt", "expand"):
        operation = args.operation if action == "quote" else action
        fn = client.datasets.adapt if operation == "adapt" else client.datasets.augment
        opts = config(args.rows) if operation == "adapt" else {"similar_rows": args.rows}
        estimate = fn(uid, estimate=True, **opts).estimated_credits_consumed
        if type(estimate) not in (int, float) or not math.isfinite(estimate) or estimate < 0:
            raise ValueError("No usable quote")
        if action == "quote":
            return dict(operation=operation, rows=args.rows, estimated_credits=estimate, dataset_id=uid)
        if estimate > args.approve_estimate:
            raise ValueError("Re-quote exceeds approved estimate")
        key = hashlib.sha256(json.dumps([uid, opts], sort_keys=True).encode()).hexdigest()
        if operation == "adapt":
            opts["job_specification"]["idempotency_key"] = key
        else:
            opts["idempotency_key"] = key
        result = fn(uid, **opts)
        return dict(dataset_id=result.dataset_id, run_id=getattr(result, "run_id", None),
                    estimated_credits=estimate)
    if action == "models":
        return [model.id for model in client.autoscientist.list_models().models]
    if action == "train":
        state = client.datasets.get_status(uid)
        if state.status not in ("ready", "succeeded") or (state.row_count or 0) < 1000:
            raise ValueError("Require at least 1,000 reviewed rows and a ready dataset. Check model minimum.")
        result = client.autoscientist.create(dataset_id=uid, model=args.model,
            training_method="instruction", max_iterations=1,
            idempotency_key=hashlib.sha256((uid + ":" + args.model).encode()).hexdigest())
        return dict(experiment_id=result.id, status=result.status)
    if action in ("checkpoint", "run-status"):
        result = client.autoscientist.get(uid)
        if action == "run-status":
            return dict(status=result.status, downloadable=result.download_available)
        if result.status != "succeeded" or not result.download_available:
            raise ValueError("No completed checkpoint")
        response = client.autoscientist.with_streaming_response.download(uid)
    else:
        if client.datasets.get_status(uid).status not in ("ready", "succeeded"):
            raise ValueError("Cannot export incomplete dataset")
        response = client.datasets.with_streaming_response.download(uid, file_format="jsonl")
    digest = hashlib.sha256()
    with tempfile.TemporaryDirectory(dir=args.file.parent) as folder:
        path = Path(folder) / "download"
        with response as stream, path.open("xb") as output:
            os.chmod(path, 0o600)
            for chunk in stream.iter_bytes():
                digest.update(chunk)
                output.write(chunk)
        size = path.stat().st_size
        if not size:
            raise ValueError("Received an empty file")
        os.link(path, args.file)
    return dict(bytes=size, sha256=digest.hexdigest())


if __name__ == "__main__":
    try:
        print(json.dumps(run(parse(sys.argv[1:])), indent=2))
    except ValueError as exc:
        sys.exit(str(exc))
    except Exception as exc:
        hints = {401: "Check the local API key", 403: "Check account permissions",
                 404: "Check the dataset or job ID", 422: "Check request fields and format",
                 429: "Rate limited. Wait before checking status"}
        code = getattr(exc, "status_code", None)
        sys.exit(type(exc).__name__ + " — " + hints.get(code, "Check job status and balance before retrying"))
