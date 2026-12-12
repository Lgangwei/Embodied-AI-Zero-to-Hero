"""Build a point cloud and a triangle mesh of one teaching cube.

Run from the repository root with Python 3.10+ (no third-party packages):
    python examples/point_cloud_mesh.py --samples 5 --export cube-demo
All coordinates are metres. Camera axes: right, down, forward. Face IDs
are zero-based here and converted to one-based indices only in the OBJ.
"""
from __future__ import annotations

import argparse
from itertools import product
from pathlib import Path

VERTICES = tuple(
    (x / 100, y / 100, z / 100)
    for z in (50, 60)
    for x, y in ((-5, -5), (5, -5), (5, 5), (-5, 5))
)
FACES = (
    (0, 2, 1), (0, 3, 2), (4, 5, 6), (4, 6, 7),
    (0, 1, 5), (0, 5, 4), (3, 7, 6), (3, 6, 2),
    (0, 4, 7), (0, 7, 3), (1, 2, 6), (1, 6, 5),
)


def unproject(u: float, v: float, z: float) -> tuple[float, float, float]:
    """Known axial depth z, 500 px focal lengths and principal point (320,240)."""
    if z <= 0:
        raise ValueError("Use positive depth in front of the camera")
    return (u - 320) * z / 500, (v - 240) * z / 500, z


def samples(n: int, all_sides: bool = False):
    if n < 2:
        raise ValueError("Need at least two samples per edge")
    if not all_sides:
        # Single-view depth samples, including the boundaries of the front face.
        for i, j in product(range(n), repeat=2):
            yield unproject(270 + 100 * i / (n - 1), 190 + 100 * j / (n - 1), .5)
        return
    # Simulate complete coverage. Avoid counting edges and corners twice.
    last = n - 1
    for k in range(n):
        for i in range(n):
            js = range(n) if i in (0, last) or k in (0, last) else (0, last)
            for j in js:
                yield (.1 * i / last - .05, .1 * j / last - .05, .5 + .1 * k / last)


def coords(point):
    return " ".join(f"{value:.8f}" for value in point)


def export(directory: Path, near: list, surface: list, faces: tuple):
    directory.mkdir(parents=True, exist_ok=False)
    for name, points in (("near", near), ("surface", surface)):
        header = ("ply\nformat ascii 1.0\n" + f"element vertex {len(points)}\n"
                  "property float x\nproperty float y\nproperty float z\nend_header\n")
        (directory / f"{name}.ply").write_text(
            header + "".join(coords(p) + "\n" for p in points), encoding="ascii")
    vertices = "".join("v " + coords(p) + "\n" for p in VERTICES)
    triangles = "".join(f"f {a+1} {b+1} {c+1}\n" for a, b, c in faces)
    (directory / "cube.obj").write_text(vertices + triangles, encoding="ascii")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--samples", type=int, default=3, help="samples per edge, 2 to 200")
    parser.add_argument("--hole", action="store_true", help="remove the first triangle")
    parser.add_argument("--export", type=Path, help="new output directory")
    args = parser.parse_args()
    if not 2 <= args.samples <= 200:
        parser.error("--samples must be in [2, 200]")
    near = list(samples(args.samples))
    surface = list(samples(args.samples, True))
    faces = FACES[1:] if args.hole else FACES
    print("Depth (270 px, 190 px, 0.5 m) ->", near[0], "m")
    print(f"Single face: {len(near)} points | Full surface: {len(surface)} points")
    print(f"Mesh: {len(VERTICES)} vertices | {len(faces)} triangles")
    if args.export:
        export(args.export, near, surface, faces)
