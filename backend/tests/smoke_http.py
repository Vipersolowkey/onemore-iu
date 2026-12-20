"""Manual HTTP smoke test against a running ONE MORE backend."""

import argparse
import json
import sys
import time
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from solver.checker import validate


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("--base-url", default="http://127.0.0.1:8000")
    parser.add_argument("--limit", type=float, default=12)
    args = parser.parse_args()
    instance = json.loads(args.input.read_text(encoding="utf-8"))
    base = args.base_url.rstrip("/") + "/api/v1"
    with httpx.Client(timeout=20) as client:
        response = client.post(base + "/jobs", json={
            "instance": instance, "mode": "optimized", "time_limit_s": args.limit,
            "label": args.input.name,
        })
        response.raise_for_status()
        job_id = response.json()["job_id"]
        deadline = time.monotonic() + args.limit + 15
        while time.monotonic() < deadline:
            job = client.get(base + f"/jobs/{job_id}").raise_for_status().json()
            if job["status"] in ("succeeded", "failed"):
                break
            time.sleep(0.4)
        else:
            raise RuntimeError("HTTP job did not finish")
        if job["status"] != "succeeded":
            raise RuntimeError(f"HTTP job failed: {job['error']}")
        rows = client.get(base + f"/jobs/{job_id}/placements").raise_for_status().json()["placements"]
    report = validate(instance, rows)
    assert report["valid"] and report["n"] == job["metrics"]["n"], report
    print(json.dumps({"job_id": job_id, "sets": report["n"], "pieces": len(rows),
                      "utilization": job["metrics"]["utilization"],
                      "WA_mm2": job["metrics"]["wa"], "runtime_s": job["metrics"]["runtime_s"],
                      "valid": True}))


if __name__ == "__main__":
    main()
