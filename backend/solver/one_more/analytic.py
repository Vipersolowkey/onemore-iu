"""Fast constructive layout for one rectangle type and one circle type.

Rectangles use a grid; circles use staggered (hexagonal) rows in the
remaining fabric strip. All positions come from the input geometry.
"""

import math

from shapely.geometry import Polygon


GAP = 1.005
MAX_PIECES = 5000


def rectangle_circle_layout(instance: dict) -> list[dict] | None:
    pieces = instance["pieces"]
    if len(pieces) != 2:
        return None
    rectangles = [p for p in pieces if "vertices" in p]
    circles = [p for p in pieces if "radius" in p]
    if len(rectangles) != 1 or len(circles) != 1:
        return None
    rectangle, circle = rectangles[0], circles[0]
    original = rectangle["vertices"]
    if len(original) != 4:
        return None
    xs, ys = [point[0] for point in original], [point[1] for point in original]
    width, height = max(xs) - min(xs), max(ys) - min(ys)
    if width <= 0 or height <= 0 or not math.isclose(
        Polygon(original).area, width * height, rel_tol=1e-9, abs_tol=1e-7
    ):
        return None

    length, fabric_width = instance["L"], instance["W"]
    radius = circle["radius"]
    pitch = 2 * radius + GAP
    dy = pitch * math.sqrt(3) / 2
    circle_rows = max(0, math.floor((fabric_width - 2 * radius) / dy + 1e-9) + 1)
    if circle_rows == 0:
        return None
    area = rectangle["quantity"] * width * height + circle["quantity"] * math.pi * radius**2
    upper = min(math.floor(length * fabric_width / area),
                MAX_PIECES // (rectangle["quantity"] + circle["quantity"]))

    best = None
    for turn in (0, 1):
        vertices = [(-y, x) if turn else (x, y) for x, y in original]
        min_x = min(x for x, _ in vertices)
        min_y = min(y for _, y in vertices)
        w = max(x for x, _ in vertices) - min_x
        h = max(y for _, y in vertices) - min_y
        rows = max(0, math.floor((fabric_width - h) / (h + GAP) + 1e-9) + 1)
        if rows == 0:
            continue

        def fits(n: int) -> bool:
            if n == 0:
                return True
            columns = math.ceil(n * rectangle["quantity"] / rows)
            rect_right = (columns - 1) * (w + GAP) + w
            circle_left = rect_right + GAP
            capacity = 0
            for row in range(circle_rows):
                shift = pitch / 2 if row % 2 else 0
                available = length - circle_left - 2 * radius - shift
                if available >= -1e-8:
                    capacity += math.floor(available / pitch + 1e-9) + 1
            return capacity >= n * circle["quantity"]

        lo, hi = 0, upper
        while lo < hi:
            mid = (lo + hi + 1) // 2
            if fits(mid):
                lo = mid
            else:
                hi = mid - 1
        if lo and (best is None or lo > best[0]):
            best = (lo, vertices, min_x, min_y, w, h, rows)

    if best is None:
        return None
    n, vertices, min_x, min_y, w, h, rows = best
    placements = []
    for index in range(n * rectangle["quantity"]):
        col, row = divmod(index, rows)
        x, y = col * (w + GAP), row * (h + GAP)
        placements.append({"set_id": index // rectangle["quantity"] + 1,
                           "piece_id": rectangle["id"],
                           "vertices": [[x + px - min_x, y + py - min_y]
                                        for px, py in vertices]})

    columns = math.ceil(n * rectangle["quantity"] / rows)
    rect_right = (columns - 1) * (w + GAP) + w
    circle_left = rect_right + GAP
    index = 0
    for row in range(circle_rows):
        shift = pitch / 2 if row % 2 else 0
        available = length - circle_left - 2 * radius - shift
        if available < -1e-8:
            continue
        count = math.floor(available / pitch + 1e-9) + 1
        for col in range(count):
            if index >= n * circle["quantity"]:
                break
            placements.append({"set_id": index // circle["quantity"] + 1,
                               "piece_id": circle["id"],
                               "center": [circle_left + radius + shift + col * pitch,
                                          radius + row * dy]})
            index += 1
        if index >= n * circle["quantity"]:
            break
    return placements if index == n * circle["quantity"] else None
