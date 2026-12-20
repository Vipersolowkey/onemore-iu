"""Chạy offline: python -m solver.cli input.json placements.json"""
import argparse
import json
import os
import time

from .solver import solve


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
    parser.add_argument("--mode", default="baseline")  # bộ giải tạm bỏ qua mode
    parser.add_argument("--seed", type=int, default=1)
    args = parser.parse_args()
    deadline = time.monotonic() + args.time_limit
    with open(args.input, encoding="utf-8") as f:
        instance = json.load(f)
    # Bộ giải thật nên gọi write_placements mỗi khi tìm được nghiệm tốt hơn.
    write_placements(args.output, solve(instance, deadline, args.seed))


if __name__ == "__main__":
    main()
