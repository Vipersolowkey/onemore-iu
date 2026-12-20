"""Test theo hợp đồng API giữa web và backend."""
import copy
import json
import math
import sys
import time
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import create_app

# Giống body mà frontend gửi.
SAMPLE = {"instance": {"L": 6000, "W": 1500, "pieces": [
    {"id": "R1", "quantity": 2, "vertices": [[0, 0], [60, 0], [60, 80], [0, 80]]},
    {"id": "C1", "quantity": 1, "radius": 50},
]}, "mode": "baseline", "time_limit_s": 60, "label": "de-bai-vi-du.json"}
PLACEMENTS = [
    {"set_id": 1, "piece_id": "R1", "vertices": [[0, 0], [60, 0], [60, 80], [0, 80]]},
    {"set_id": 1, "piece_id": "R1", "vertices": [[180, 0], [180, 60], [100, 60], [100, 0]]},
    {"set_id": 1, "piece_id": "C1", "center": [260, 50]},
]


@pytest.fixture
def client(tmp_path):
    return TestClient(create_app(tmp_path))


def run(client, body=SAMPLE):
    response = client.post("/api/v1/jobs", json=body)
    assert response.status_code == 201, response.text
    job_id = response.json()["job_id"]
    for _ in range(600):
        job = client.get(f"/api/v1/jobs/{job_id}").json()
        if job["status"] in ("succeeded", "failed"):
            return job
        time.sleep(0.05)
    raise AssertionError("job không kết thúc")


def script_client(tmp_path, code):
    script = tmp_path / "solver_stub.py"
    script.write_text(code, encoding="utf-8")
    command = f'"{Path(sys.executable).as_posix()}" "{script.as_posix()}"'
    return TestClient(create_app(tmp_path / "data", command))


def writes(placements, then=""):
    text = json.dumps({"placements": placements})
    return f"import sys, time; open(sys.argv[2], 'w').write({text!r}); {then}"


def test_health(client):
    body = client.get("/api/v1/health").json()
    assert body["status"] == "ok" and body["solver_version"]


def test_full_flow(client):
    job = run(client)
    assert job["status"] == "succeeded", job
    assert job["label"] == "de-bai-vi-du.json"
    assert job["created_at"] <= job["started_at"] <= job["finished_at"]
    metrics = job["metrics"]
    assert metrics["valid"] and metrics["n"] <= metrics["upper_bound"]
    assert metrics["wa"] == pytest.approx(9_000_000 - metrics["n"] * (9600 + math.pi * 2500))
    placements = client.get(f"/api/v1/jobs/{job['job_id']}/placements").json()["placements"]
    assert len(placements) == 3 * metrics["n"]


def test_optimized_solver_flow(client):
    body = {"instance": {"L": 300, "W": 200, "pieces": [
        {"id": "R1", "quantity": 2, "vertices": [[0, 0], [60, 0], [60, 80], [0, 80]]},
        {"id": "C1", "quantity": 1, "radius": 20},
    ]}, "mode": "optimized", "time_limit_s": 12}
    job = run(client, body)
    assert job["status"] == "succeeded", job
    assert job["seed"] == 42
    assert job["metrics"]["valid"] and job["metrics"]["n"] >= 1
    rows = client.get(f"/api/v1/jobs/{job['job_id']}/placements").json()["placements"]
    assert sum("center" in row for row in rows) == job["metrics"]["n"]
    assert len(rows) == 3 * job["metrics"]["n"]


def test_list_is_newest_first(client):
    first, second = run(client), run(client)
    listed = [job["job_id"] for job in client.get("/api/v1/jobs").json()]
    assert listed == [second["job_id"], first["job_id"]]


def test_invalid_solver_output_is_not_published(tmp_path):
    bad = [{"set_id": 1, "piece_id": "C1", "center": [0, 0]}]
    client = script_client(tmp_path, writes(bad))
    job = run(client)
    assert job["status"] == "failed" and job["errors"] and job["metrics"] is None
    assert job["errors"][0] in job["error"]
    assert client.get(f"/api/v1/jobs/{job['job_id']}/placements").status_code == 409


def test_solver_failure(tmp_path):
    job = run(script_client(tmp_path, "raise SystemExit(3)"))
    assert job["status"] == "failed" and "3" in job["error"]


@pytest.mark.parametrize("code", [
    "pass",  # không ghi file
    "import sys; open(sys.argv[2], 'w').write('{hong')",
])
def test_unreadable_output_gives_readable_error(tmp_path, code):
    job = run(script_client(tmp_path, code))
    assert job["status"] == "failed"
    assert job["error"] == "Không chạy được bộ giải hoặc không đọc được kết quả"


def test_timeout_keeps_saved_solution(tmp_path):
    client = script_client(tmp_path, writes(PLACEMENTS, then="time.sleep(30)"))
    job = run(client, {**SAMPLE, "time_limit_s": 5})
    assert job["status"] == "succeeded" and job["metrics"]["n"] == 1, job


def test_timeout_without_solution(tmp_path):
    client = script_client(tmp_path, "import time; time.sleep(30)")
    job = run(client, {**SAMPLE, "time_limit_s": 5})
    assert job["status"] == "failed" and "quá" in job["error"]


@pytest.mark.parametrize("change", [
    {"radius": 5},
    {"vertices": [[0, 0], [0, 80], [60, 80]]},
    {"quantity": 41},
])
def test_rejects_bad_input_with_string_detail(client, change):
    body = copy.deepcopy(SAMPLE)
    body["instance"]["pieces"][0].update(change)
    response = client.post("/api/v1/jobs", json=body)
    assert response.status_code == 422 and isinstance(response.json()["detail"], str)


@pytest.mark.parametrize("old, new", [
    ("[60, 0]", "[NaN, 0]"),
    ('"time_limit_s": 60', '"time_limit_s": 121'),
])
def test_rejects_bad_numbers(client, old, new):
    raw = json.dumps(SAMPLE).replace(old, new)
    response = client.post(
        "/api/v1/jobs", content=raw, headers={"Content-Type": "application/json"}
    )
    assert response.status_code == 422


def test_unknown_job(client):
    assert client.get("/api/v1/jobs/" + "0" * 32).status_code == 404
