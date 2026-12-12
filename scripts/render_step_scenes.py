#!/usr/bin/env python3
"""Export GitHub GIFs from the exact SVG frames used in the browser lessons.

Requires Pillow, Node.js and Playwright for Node.js with Chromium installed.
To reuse a local Chromium executable, set CHROME_PATH. All rendering is offline.

    python scripts/render_step_scenes.py --sheet /tmp/step-scenes.png
    python scripts/render_step_scenes.py --only nn-chain-rule rl-bellman-bootstrap
"""

import argparse
import json
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "docs/assets/step-scenes"
SIZE = (720, 315)
# Ten in-between frames per transition. The three worked examples stay legible.
DURATIONS = [1600, *([100] * 10), 1600, *([100] * 10), 1600]

# SVG loaded as an image is self-contained. Rendering at double resolution
# before downsampling improves thin lines and subscripts.
RASTERIZE = r"""
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const {ids, frame} = require('./docs/javascripts/step-scenes.js');
const [folder, width, height, ...subset] = process.argv.slice(1);
const keys = subset.length ? subset : ids;
(async () => {
  if (!keys.length || new Set(keys).size !== keys.length ||
      keys.some(k => !ids.includes(k) || !/^[a-z0-9-]+$/.test(k))) {
    throw new Error('Expected unique step scene IDs from step-scenes.js');
  }
  const browser = await chromium.launch({executablePath: process.env.CHROME_PATH});
  try {
    const page = await browser.newPage({offline: true});
    for (const id of keys) {
      const dir = path.join(folder, id);
      fs.mkdirSync(dir);
      for (let i = 0; i <= 22; ++i) {
        const svg = frame(id, i / 11);
        if (!svg || /NaN|undefined|Infinity/.test(svg)) throw new Error(id + ': invalid frame ' + i);
        const png = await page.evaluate(async ({svg, w, h}) => {
          const canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          const root = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
          if (root.localName !== 'svg') throw new Error('Malformed scene: ' + root.textContent);
          root.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
          root.setAttribute('width', w);
          root.setAttribute('height', h);
          const image = new Image();
          image.src = 'data:image/svg+xml;charset=utf-8,' +
            encodeURIComponent(new XMLSerializer().serializeToString(root));
          await image.decode();
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#08172f';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(image, 0, 0, w, h);
          return canvas.toDataURL().split(',')[1];
        }, {svg, w: 2 * width, h: 2 * height});
        fs.writeFileSync(path.join(dir, i + '.png'), Buffer.from(png, 'base64'));
      }
    }
    process.stdout.write(JSON.stringify(keys));
  } finally {
    await browser.close();
  }
})().catch(e => {console.error(e); process.exitCode = 1;});
"""


def encode(folder: Path, output: Path) -> None:
    frames = []
    for index in range(len(DURATIONS)):
        with Image.open(folder / f"{index}.png") as raw:
            frames.append(raw.convert("RGB").resize(SIZE, Image.Resampling.LANCZOS))
    # One palette per clip preserves stationary colors and lets the encoder
    # emit just the changed regions in subsequent frames.
    samples = Image.new("RGB", (240, 105 * len(frames)))
    for i, frame in enumerate(frames):
        samples.paste(frame.resize((240, 105)), (0, 105 * i))
    palette = samples.quantize(192)
    indexed = [f.quantize(palette=palette, dither=Image.Dither.NONE) for f in frames]
    indexed[0].save(
        output, save_all=True, append_images=indexed[1:], duration=DURATIONS,
        loop=0, disposal=1, optimize=False,
    )
    with Image.open(output) as gif:
        total_ms = 0
        for i in range(gif.n_frames):
            gif.seek(i)
            total_ms += gif.info["duration"]
        if gif.size != SIZE or gif.n_frames < 3 or gif.info["loop"] or total_ms != sum(DURATIONS):
            raise ValueError(f"Unexpected GIF dimensions, animation or timing for {output.name}")
    if output.stat().st_size > 1_000_000:
        raise ValueError(f"Animation exceeds 1 MB: {output.name}")


def contact_sheet(ids: list[str], dest: Path) -> None:
    """Use the encoded GIFs so the preview includes actual palette behavior."""
    sheet = Image.new("RGB", (3 * 486 + 6, 240 * len(ids)), "#f4f7fa")
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.load_default(size=15)
    for row, key in enumerate(ids):
        y = 240 * row
        draw.text((7, y + 3), key, font=font, fill="#10335b")
        with Image.open(OUTPUT / f"{key}.gif") as gif:
            elapsed = 0
            milestones = [0, 2600, 5200]
            for i in range(gif.n_frames):
                gif.seek(i)
                elapsed += gif.info["duration"]
                if milestones and elapsed > milestones[0]:
                    x = 6 + 486 * (3 - len(milestones))
                    sheet.paste(gif.convert("RGB").resize((480, 210)), (x, y + 23))
                    milestones.pop(0)
    sheet.save(dest)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sheet", type=Path, help="Optional PNG of the three worked steps")
    parser.add_argument("--only", nargs="+", default=[], help="Only render named scene IDs")
    args = parser.parse_args()
    with TemporaryDirectory() as temporary:
        result = subprocess.run(
            ["node", "-e", RASTERIZE, temporary, *map(str, SIZE), *args.only],
            cwd=ROOT, stdout=subprocess.PIPE, check=True, text=True,
        )
        ids = json.loads(result.stdout)
        OUTPUT.mkdir(exist_ok=True)
        for key in ids:
            candidate = Path(temporary) / f"{key}.gif"
            encode(Path(temporary) / key, candidate)
            print(f"{key}: {candidate.stat().st_size:,} bytes")
        for key in ids:
            dest = OUTPUT / f"{key}.gif"
            dest.write_bytes((Path(temporary) / dest.name).read_bytes())
    if args.sheet:
        contact_sheet(ids, args.sheet)


if __name__ == "__main__":
    main()
