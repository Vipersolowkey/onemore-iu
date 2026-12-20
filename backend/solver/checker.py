"""Kiểm tra nội bộ theo quy ước của đề thi. KHÔNG thay cho checker của BTC."""
import math
from collections import Counter

from shapely.geometry import Point, Polygon, box
from shapely.strtree import STRtree

GAP = 1.0
EPS = 1e-6
MAX_ERRORS = 50


def area(piece: dict) -> float:
    if "radius" in piece:
        return math.pi * piece["radius"] ** 2
    v = piece["vertices"]
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(v, v[1:] + v[:1])) / 2


def _rigid_fit(source, target):
    """Phép xoay + dời khớp nhất từ source sang target, và độ lệch lớn nhất."""
    p = [complex(x, y) for x, y in source]
    q = [complex(x, y) for x, y in target]
    cp, cq = sum(p) / len(p), sum(q) / len(q)
    z = sum((b - cq) * (a - cp).conjugate() for a, b in zip(p, q))
    turn = z / abs(z) if abs(z) else 1
    fitted = [cq + turn * (a - cp) for a in p]
    deviation = max(abs(a - b) for a, b in zip(fitted, q))
    return [(a.real, a.imag) for a in fitted], deviation


def _number_pair(value) -> bool:
    return (
        isinstance(value, (list, tuple))
        and len(value) == 2
        and all(type(c) in (int, float) and math.isfinite(c) for c in value)
    )


def _shape(piece: dict, item: dict):
    """Trả (hình shapely, bán kính, hộp bao) hoặc ném ValueError."""
    if "radius" in piece:
        center, r = item.get("center"), piece["radius"]
        if not _number_pair(center):
            raise ValueError("hình tròn cần center = [x, y]")
        x, y = center
        return Point(x, y), r, (x - r, y - r, x + r, y + r)
    vertices = item.get("vertices")
    if (
        not isinstance(vertices, list)
        or len(vertices) != len(piece["vertices"])
        or not all(_number_pair(v) for v in vertices)
    ):
        raise ValueError(f"cần đúng {len(piece['vertices'])} đỉnh")
    fitted, deviation = _rigid_fit(piece["vertices"], vertices)
    if deviation > EPS:
        raise ValueError("không phải bản xoay và dời của rập gốc")
    polygon = Polygon(fitted)
    return polygon, 0, polygon.bounds


def validate(instance: dict, placements: list) -> dict:
    """Trả {"valid", "errors", "n"}; n chỉ đếm bộ đủ mảnh và không vi phạm."""
    pieces = {p["id"]: p for p in instance["pieces"]}
    required = Counter({p["id"]: p["quantity"] for p in instance["pieces"]})
    length, width = instance["L"], instance["W"]
    errors: list[str] = []
    bad_sets: set[int] = set()
    sets: dict[int, Counter] = {}
    shapes = []  # (set_id, chỉ số, hình, bán kính, hộp bao)

    for i, item in enumerate(placements):
        if not isinstance(item, dict) or type(item.get("set_id")) is not int:
            errors.append(f"mảnh {i}: thiếu set_id là số nguyên")
            continue
        set_id, name = item["set_id"], item.get("piece_id")
        counts = sets.setdefault(set_id, Counter())
        piece = pieces.get(name) if isinstance(name, str) else None
        try:
            if piece is None:
                raise ValueError(f"không có loại mảnh {name!r}")
            counts[name] += 1
            geometry, radius, bounds = _shape(piece, item)
        except ValueError as exc:
            errors.append(f"mảnh {i} (bộ {set_id}): {exc}")
            bad_sets.add(set_id)
            continue
        x1, y1, x2, y2 = bounds
        if x1 < -EPS or y1 < -EPS or x2 > length + EPS or y2 > width + EPS:
            errors.append(f"mảnh {i} (bộ {set_id}): nằm ngoài tấm vải")
            bad_sets.add(set_id)
        shapes.append((set_id, i, geometry, radius, bounds))

    tree = STRtree([box(*bounds) for *_, bounds in shapes])
    for a, (set_a, i, geom_a, radius_a, (x1, y1, x2, y2)) in enumerate(shapes):
        for b in tree.query(box(x1 - GAP, y1 - GAP, x2 + GAP, y2 + GAP)):
            if b <= a:
                continue
            set_b, j, geom_b, radius_b, _ = shapes[b]
            distance = geom_a.distance(geom_b) - radius_a - radius_b
            if distance < GAP - EPS:
                errors.append(f"mảnh {i} và {j}: cách nhau {max(distance, 0):.6f} mm, cần 1 mm")
                bad_sets.update((set_a, set_b))

    for set_id, counts in sets.items():
        if counts != required:
            errors.append(f"bộ {set_id}: thiếu hoặc thừa mảnh")
            bad_sets.add(set_id)

    return {
        "valid": not errors,
        "errors": errors[:MAX_ERRORS],
        "n": len(sets.keys() - bad_sets),
    }


def upper_bound(instance: dict) -> int:
    """Cận trên có xét khe cắt (Brunn-Minkowski), cùng công thức với frontend."""
    r = (GAP - EPS) / 2
    needed = sum(
        p["quantity"] * (math.sqrt(area(p)) + r * math.sqrt(math.pi)) ** 2
        for p in instance["pieces"]
    )
    total = sum(p["quantity"] * area(p) for p in instance["pieces"])
    sheet = instance["L"] * instance["W"]
    grown = (instance["L"] + 2 * EPS + 2 * r) * (instance["W"] + 2 * EPS + 2 * r)
    return min(int(sheet // total), int(grown // needed))
