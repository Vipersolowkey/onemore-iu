"""Chạy offline: python -m solver.cli input.json placements.json"""
import argparse
import json
import os
import time
from pathlib import Path

from .baseline import solve
from .one_more.adapter import solve_job


def write_placements(path: str, placements: list) -> None:
    """Ghi nguyên tử: bị dừng giữa chừng vẫn còn file cũ nguyên vẹn."""
    with open(path + ".tmp", "w", encoding="utf-8") as f:
        json.dump({"placements": placements}, f)
    os.replace(path + ".tmp", path)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("input")
    parser.add_argument("output")
    parser.add_argument("--time-limit", type=float, default=110)
    parser.add_argument("--mode", choices=("baseline", "optimized"), default="optimized")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    deadline = time.monotonic() + args.time_limit
    with open(args.input, encoding="utf-8") as f:
        instance = json.load(f)
    if args.mode == "optimized":
        solve_job(instance, Path(args.output), args.time_limit, args.seed)
    else:
        write_placements(args.output, solve(instance, deadline, args.seed))


if __name__ == "__main__":
    main()
