import json
from pathlib import Path

from solver.checker import area, validate
from solver.one_more.adapter import solve_job
from solver.one_more.analytic import rectangle_circle_layout


EXAMPLE = Path(__file__).resolve().parents[2] / "frontend/public/samples/de-bai-vi-du.json"


def test_official_example_construction_is_valid_and_exceeds_ninety_percent(tmp_path):
    instance = json.loads(EXAMPLE.read_text(encoding="utf-8"))
    placements = rectangle_circle_layout(instance)
    report = validate(instance, placements)
    assert report == {"valid": True, "errors": [], "n": 468}
    set_area = sum(p["quantity"] * area(p) for p in instance["pieces"])
    assert 468 * set_area / (instance["L"] * instance["W"]) > 0.9

    # A short job still publishes the checked construction before Dynamic starts.
    output = tmp_path / "placements.json"
    solve_job(instance, output, time_limit=2, seed=42)
    assert validate(instance, json.loads(output.read_text())["placements"])["n"] == 468


def test_non_rectangle_input_uses_dynamic_fallback():
    instance = {"L": 100, "W": 100, "pieces": [
        {"id": "T", "quantity": 1, "vertices": [[0, 0], [10, 0], [0, 10]]},
        {"id": "C", "quantity": 1, "radius": 5},
    ]}
    assert rectangle_circle_layout(instance) is None
