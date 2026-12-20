import math

import pytest

from solver.checker import validate

SQUARE = [[0, 0], [10, 0], [10, 10], [0, 10]]
L_SHAPE = [[0, 0], [30, 0], [30, 10], [10, 10], [10, 30], [0, 30]]
INSTANCE = {"L": 100, "W": 100, "pieces": [
    {"id": "S", "quantity": 1, "vertices": SQUARE},
    {"id": "C", "quantity": 1, "radius": 5},
]}


def square(x, y, set_id=1, vertices=SQUARE):
    return {"set_id": set_id, "piece_id": "S", "vertices": [[x + a, y + b] for a, b in vertices]}


def circle(x, y, set_id=1):
    return {"set_id": set_id, "piece_id": "C", "center": [x, y]}


def test_touching_edge_and_exact_gap_are_valid():
    report = validate(INSTANCE, [square(0, 0), circle(16, 5)])
    assert report == {"valid": True, "errors": [], "n": 1}


@pytest.mark.parametrize("placements", [
    [square(0, 0), circle(15.999, 5)],                    # khe 0.999 mm
    [square(0, 0), circle(5, 5)],                         # nằm trong nhau
    [square(91, 0), circle(50, 50)],                      # ra ngoài vải
    [square(0, 0)],                                       # thiếu mảnh
    [square(0, 0, vertices=SQUARE[:3]), circle(50, 50)],  # thiếu đỉnh
    [square(0, 0, vertices=[[0, 0], [11, 0], [11, 11], [0, 11]]), circle(50, 50)],
])
def test_violations(placements):
    report = validate(INSTANCE, placements)
    assert not report["valid"] and report["n"] == 0


def test_bad_set_does_not_remove_good_set():
    report = validate(INSTANCE, [square(0, 0), circle(50, 50), square(20, 0, 2)])
    assert report["n"] == 1 and not report["valid"]


def test_rotation_allowed_but_mirror_rejected():
    instance = {"L": 100, "W": 100, "pieces": [
        {"id": "A", "quantity": 1, "vertices": [[0, 0], [30, 0], [0, 10]]}
    ]}
    turn = math.radians(17.5)
    rotated = [
        [50 + x * math.cos(turn) - y * math.sin(turn), 50 + x * math.sin(turn) + y * math.cos(turn)]
        for x, y in [[0, 0], [30, 0], [0, 10]]
    ]
    assert validate(instance, [{"set_id": 1, "piece_id": "A", "vertices": rotated}])["valid"]
    mirrored = [[50, 50], [20, 50], [50, 60]]
    assert not validate(instance, [{"set_id": 1, "piece_id": "A", "vertices": mirrored}])["valid"]


def test_small_piece_inside_concave_notch():
    instance = {"L": 100, "W": 100, "pieces": [
        {"id": "L", "quantity": 1, "vertices": L_SHAPE},
        {"id": "S", "quantity": 1, "vertices": SQUARE},
    ]}
    notch = {"set_id": 1, "piece_id": "L", "vertices": L_SHAPE}
    assert validate(instance, [notch, square(11, 11)])["valid"]
