#!/usr/bin/env python3
"""
Remove white/near-white background from AI-generated pixel art PNGs.

Uses flood-fill from all four corners to identify background pixels, then
makes them fully transparent. This avoids removing white pixels that are
legitimately part of the sprite (e.g. snow on a mountain peak).

Usage:
    python3 scripts/fix_transparency.py <image.png> [<image2.png> ...]
    python3 scripts/fix_transparency.py src/assets/*.png
"""

import sys
from pathlib import Path
from PIL import Image


def fix_transparency(path: Path, threshold: int = 180) -> int:
    """
    Flood-fill from all four corners and make matched pixels transparent.

    Returns the number of pixels made transparent.
    """
    img = Image.open(path).convert("RGBA")
    data = img.load()
    width, height = img.size

    def is_background(x: int, y: int) -> bool:
        r, g, b, a = data[x, y]
        # Already transparent — treat as background so fill passes through
        if a < 10:
            return True
        # Near-white (the checkerboard grid shows as white in non-alpha PNGs)
        return r >= threshold and g >= threshold and b >= threshold

    visited: set[tuple[int, int]] = set()
    queue: list[tuple[int, int]] = [
        (0, 0),
        (width - 1, 0),
        (0, height - 1),
        (width - 1, height - 1),
    ]

    while queue:
        x, y = queue.pop()
        if (x, y) in visited:
            continue
        if not (0 <= x < width and 0 <= y < height):
            continue
        if not is_background(x, y):
            continue

        visited.add((x, y))
        r, g, b, _ = data[x, y]
        data[x, y] = (r, g, b, 0)  # fully transparent

        queue.extend([(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)])

    img.save(path)
    return len(visited)


def main() -> None:
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)

    paths = [Path(p) for p in sys.argv[1:]]
    for path in paths:
        if not path.exists():
            print(f"  skip  {path}  (not found)")
            continue
        count = fix_transparency(path)
        print(f"  done  {path}  ({count} pixels → transparent)")


if __name__ == "__main__":
    main()
