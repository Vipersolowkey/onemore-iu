"""BỘ GIẢI TẠM để chạy thử luồng web. Không dùng để thi.

Xếp hộp bao của từng mảnh thành cột, chỉ xoay 90° khi mảnh cao hơn khổ vải.
"""
import time

VERSION = "one-more-dynamic-3mm-1"
GAP = 1.001
MAX_PIECES = 20000


def _shape(piece):
    """Trả (rộng, cao, đỉnh đã đưa về gốc (0,0) hoặc None nếu là hình tròn)."""
    if "radius" in piece:
        d = 2 * piece["radius"]
        return d, d, None
    xs, ys = zip(*piece["vertices"])
    points = [(x - min(xs), y - min(ys)) for x, y in piece["vertices"]]
    return max(xs) - min(xs), max(ys) - min(ys), points


def solve(instance: dict, deadline: float, seed: int = 42) -> list[dict]:
    """deadline theo time.monotonic(). Bộ giải tạm không dùng seed."""
    length, width = instance["L"], instance["W"]
    items = []
    for piece in instance["pieces"]:
        w, h, points = _shape(piece)
        if h > width and points is not None:
            points = [(h - y, x) for x, y in points]
            w, h = h, w
        items += [(piece, w, h, points)] * piece["quantity"]
    items.sort(key=lambda item: item[2], reverse=True)

    placements, x, y, column, set_id = [], 0.0, 0.0, 0.0, 0
    while time.monotonic() < deadline and len(placements) + len(items) <= MAX_PIECES:
        set_id += 1
        current = []
        for piece, w, h, points in items:
            if y + h > width:
                x, y, column = x + column + GAP, 0.0, 0.0
            if x + w > length or y + h > width:
                return placements  # bỏ bộ đang dở
            entry = {"set_id": set_id, "piece_id": piece["id"]}
            if points is None:
                entry["center"] = [round(x + w / 2, 9), round(y + h / 2, 9)]
            else:
                entry["vertices"] = [[round(x + px, 9), round(y + py, 9)] for px, py in points]
            current.append(entry)
            y += h + GAP
            column = max(column, w)
        placements += current
    return placements
