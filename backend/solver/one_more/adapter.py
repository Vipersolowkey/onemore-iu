"""Adapt the measured Dynamic solver to the web job/contest JSON contract."""

import json
import math
import os
import time
from pathlib import Path

from solver.checker import validate

from .analytic import rectangle_circle_layout
from .dynamic import solve


def proxy_instance(instance: dict) -> tuple[dict, set[str]]:
    """A polygon enclosing each circle keeps proxy layouts safe for true circles."""
    circle_ids = set()
    pieces = []
    sides = 32
    for piece in instance["pieces"]:
        if "radius" not in piece:
            pieces.append(piece)
            continue
        circle_ids.add(piece["id"])
        radius = piece["radius"] / math.cos(math.pi / sides)
        vertices = [[radius * math.cos(2 * math.pi * k / sides),
                     radius * math.sin(2 * math.pi * k / sides)]
                    for k in range(sides)]
        pieces.append({"id": piece["id"], "quantity": piece["quantity"],
                       "vertices": vertices})
    return {"L": instance["L"], "W": instance["W"], "pieces": pieces}, circle_ids


def solve_job(instance: dict, output_path: Path, time_limit: float, seed: int) -> None:
    started = time.monotonic()
    proxy, circle_ids = proxy_instance(instance)
    work = output_path.parent / "one_more_work"
    work.mkdir(exist_ok=True)
    proxy_path = work / "input.json"
    proxy_path.write_text(json.dumps(proxy, separators=(",", ":")), encoding="utf-8")

    # An empty layout is valid under the contest rules and survives a timeout.
    write_placements(output_path, [])
    best_n = 0

    def publish_final(final: list[dict]) -> None:
        nonlocal best_n
        report = validate(instance, final)
        if report["valid"] and report["n"] > best_n:
            write_placements(output_path, final)
            best_n = report["n"]

    # A geometry-specific construction can provide a strong starting layout.
    # Dynamic remains free to improve it within the same time budget.
    candidate = rectangle_circle_layout(instance)
    if candidate:
        publish_final(candidate)

    def publish(rows: list[dict]) -> None:
        final = []
        for row in rows:
            if row["piece_id"] in circle_ids:
                vertices = row["vertices"]
                center = [sum(vertex[axis] for vertex in vertices) / len(vertices)
                          for axis in (0, 1)]
                final.append({"set_id": row["set_id"], "piece_id": row["piece_id"],
                              "center": center})
            else:
                final.append(row)
        publish_final(final)

    budget = time_limit - (time.monotonic() - started) - 1.0
    if budget <= 3:
        return
    try:
        solve(proxy_path, work, budget, 3.0, seed, True, False, on_best=publish)
    except TimeoutError:
        # The latest fully checked candidate remains on disk.
        pass


def write_placements(path: Path, placements: list[dict]) -> None:
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps({"placements": placements}, separators=(",", ":")),
                         encoding="utf-8")
    os.replace(temporary, path)
