"""Render the GitHub preview directly from examples/point_cloud_mesh.py (Pillow)."""

import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from examples.point_cloud_mesh import FACES, VERTICES, samples  # noqa: E402


def draw_frame(i, total):
    img = Image.new("RGB", (1800, 558), "#08172f")
    draw = ImageDraw.Draw(img)
    for x in range(0, 1800, 36):
        for y in range(0, 558, 36):
            draw.ellipse((x-1, y-1, x+1, y+1), "#244265")
    for x in (600, 1200):
        draw.line((x, 40, x, 518), fill="#244265", width=2)

    def label(x, y, text, color, size):
        draw.text((x, y), text, anchor="mm", fill=color, font=ImageFont.load_default(size=size))

    phase = 2 * math.pi * i / total
    yaw, pitch = .58 + .76 * math.sin(phase), -.33 + .25 * math.cos(phase)
    missing = total * .44 <= i < .79 * total
    for j, name in enumerate(["01    DEPTH SAMPLES", "02    POINT CLOUD", "03    TRIANGLE MESH"]):
        cx = 300 + j * 600
        label(cx, 52, name, "#92bafa", 31)

        def project(point):
            x, y, z = (point[0], point[1], point[2] - .55)
            x, z = x * math.cos(yaw) + z * math.sin(yaw), z * math.cos(yaw) - x * math.sin(yaw)
            y, z = y * math.cos(pitch) - z * math.sin(pitch), z * math.cos(pitch) + y * math.sin(pitch)
            return (cx + round(2100 * x), 278 + round(2100 * y)), z

        vertices = [project(p) for p in VERTICES]
        for k, face in sorted(enumerate(FACES), key=lambda f: -sum(vertices[v][1] for v in f[1])):
            if missing and k == 0 and j == 2:
                continue
            a, b, c = [vertices[v][0] for v in face]
            facing = (b[0]-a[0])*(c[1]-a[1]) - (c[0]-a[0])*(b[1]-a[1]) < 0
            if j == 2:
                shade = ["#174d9d", "#155fc2", "#2776ca", "#0e488c", "#245baa", "#0c3977"][k//2]
                draw.polygon([a, b, c], fill=shade if facing else "#0a1d35", outline="#83d8ff" if facing else "#28436a", width=3)
                if facing:
                    for x, y in (a, b, c):
                        draw.ellipse((x-5, y-5, x+5, y+5), "#b9fff4")
            elif j == 0 and k in (0, 1):
                draw.line([b, c, a] if k == 0 else [a, b, c], fill="#3d6ba4", width=2)
        if j < 2:
            n = 3 if j == 0 else 5
            for (x, y), z in sorted(map(project, samples(n, j == 1)), key=lambda p: -p[1]):
                r = 11 if j == 0 else 7
                color = "#60f4df" if z <= 0 else "#4898c9"
                draw.ellipse((x-r, y-r, x+r, y+r), fill=color)
        counts = ("3 x 3 = 9 points", "98 surface points", "8 vertices / 11 faces" if missing else "8 vertices / 12 faces")
        label(cx, 498, counts[j], "#ffb96a" if missing and j == 2 else "#e4f4ff", 34)
    return img.resize((900, 279), Image.Resampling.LANCZOS).quantize(96, dither=Image.Dither.NONE)


if __name__ == "__main__":
    frames = [draw_frame(i, 80) for i in range(80)]
    frames[0].save(ROOT / "docs/assets/point-cloud-mesh.gif", save_all=True,
                   append_images=frames[1:], duration=80, loop=0, optimize=True)
