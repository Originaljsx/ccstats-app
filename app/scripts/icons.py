"""Writes the game's icons the app shows to public/icons, as webp by icon ID,
and the arenas' maps. Icons that are already there are kept. Needs Pillow. Usage: icons.py [game version]

The textures come from https://xiviewer.app.
"""

import io
import json
import re
import struct
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageChops

APP = Path(__file__).resolve().parent.parent
DATA = APP.parent / "packages/pvp-log/data"
OUT = APP / "public/icons"
VERSION = sys.argv[1] if len(sys.argv) > 1 else "latest"
URL = "https://xiviewer.app/api/global/{}/file/{}/"

GAUGE = "ui/uld/PvPMKSGauge_hr1.tex"
MEDKIT = "bgcommon/world/common/vfx_for_bg/texture/mark02{}o.atex"
MEDKIT_PX = 80
# Icons the code names that aren't in actions.json or statuses.json.
SOURCES = ["replay/icons.ts", "replay/arena.ts", "stats/actionSets.ts", "stats/match.ts"]

BLOCKS = {0x3420: 1, 0x3430: 2, 0x3431: 3, 0x6432: 7}
PLAIN = {0x1441: "BGRA;15", 0x1450: "BGRA"}


def get(path):
    request = urllib.request.Request(
        URL.format(VERSION, path), headers={"User-Agent": "ccstats"}
    )
    for wait in (1, 3, 9):
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                return response.read()
        except urllib.error.HTTPError as error:
            if error.code == 404:
                raise
        except OSError:
            pass
        time.sleep(wait)
    raise OSError(f"Can't get {path}")


def texture(path):
    data = get(path)
    kind, width, height = struct.unpack_from("<IHH", data, 4)
    pixels = data[struct.unpack_from("<I", data, 28)[0] :]
    if kind in BLOCKS:
        padded = (-(-width // 4) * 4, -(-height // 4) * 4)
        image = Image.frombytes("RGBA", padded, pixels, "bcn", BLOCKS[kind])
        return image.crop((0, 0, width, height))
    if kind == 0x1440:
        pixels = bytes(half * 17 for byte in pixels for half in (byte & 15, byte >> 4))
        return Image.frombytes("RGBA", (width, height), pixels, "raw", "BGRA")
    if kind in PLAIN:
        return Image.frombytes("RGBA", (width, height), pixels, "raw", PLAIN[kind])
    raise ValueError(f"{path}: format {kind:#x}")


def icon_ids():
    """Icon ID -> whether it has to exist."""
    ids = {}
    for action in json.loads((DATA / "actions.json").read_text()).values():
        ids[action["icon"]] = True
    for status in json.loads((DATA / "statuses.json").read_text()).values():
        for stack in range(max(1, status.get("stacks", 1))):
            ids[status["icon"] + stack] = True
    for source in SOURCES:
        for found in re.findall(r"\b\d{4,6}\b", (APP / "src" / source).read_text()):
            ids.setdefault(int(found), False)
    return {i: must for i, must in ids.items() if i > 0}


def save_icon(item):
    icon, must = item
    if (OUT / f"{icon}.webp").exists():
        return
    path = f"ui/icon/{icon // 1000 * 1000:06}/{icon:06}_hr1.tex"
    try:
        texture(path).save(OUT / f"{icon}.webp", quality=88, method=6)
    except urllib.error.HTTPError:
        if must:
            print("missing", icon)


def medkit():
    """Four quarters around a cross, as the plugin draws it. They reach past
    the plugin's square, so the image is 1.8 times as wide."""
    size = round(MEDKIT_PX * 0.9)
    image = Image.new("RGBA", (size * 2, size * 2))
    for part in ("7_", "7w"):
        quarter = Image.new("RGBA", image.size)
        quarter.paste(texture(MEDKIT.format(part)).resize((size, size)))
        for angle in (45, 135, 225, 315):
            image.alpha_composite(quarter.rotate(-angle, Image.Resampling.BICUBIC))
    cross = texture(MEDKIT.format("8_"))
    width, height = cross.size
    cross = cross.crop((0, height // 2, width // 2, height))
    cross = cross.resize((MEDKIT_PX, MEDKIT_PX))
    image.alpha_composite(cross, (size - MEDKIT_PX // 2, size - MEDKIT_PX // 2))
    return image


def save_map(number):
    """The lines are on one texture, the paper on the other."""
    path = f"ui/map/s5p{number}/00/s5p{number}00{{}}_m.tex"
    image = texture(path.format("")).convert("RGB")
    try:
        paper = texture(path.format("m")).convert("RGB")
        image = ImageChops.multiply(image, paper)
    except urllib.error.HTTPError:
        pass
    image.save(OUT / f"map{number}.webp", quality=85, method=6)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(8) as pool:
        list(pool.map(save_icon, icon_ids().items()))
        list(pool.map(save_map, range(1, 8)))
    texture(GAUGE).save(OUT / "gauge.webp", lossless=True)
    medkit().save(OUT / "medkit.webp", quality=90)
