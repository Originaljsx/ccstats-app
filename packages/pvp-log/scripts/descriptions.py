"""Writes the English tooltips of the PvP actions and statuses in data/ to
reference/descriptions.json. Usage: descriptions.py <game version>

The sheets come from https://xiviewer.app.
"""

import json
import re
import struct
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
URL = "https://xiviewer.app/api/global/{}/file/exd/{}/"
LINE_BREAK = b"\x02\x10\x01\x03"


def get(version, name):
    request = urllib.request.Request(
        URL.format(version, name), headers={"User-Agent": "pvp-log"}
    )
    with urllib.request.urlopen(request, timeout=120) as response:
        return response.read()


def strings(version, sheet, column):
    """Row ID -> raw text of one column."""
    header = get(version, f"{sheet}.exh")
    size, columns, pages = struct.unpack(">HHH", header[6:12])
    offset = struct.unpack(">H", header[34 + 4 * column : 36 + 4 * column])[0]
    at = 32 + 4 * columns
    rows = {}
    for page in range(pages):
        start = struct.unpack(">I", header[at + 8 * page : at + 4 + 8 * page])[0]
        data = get(version, f"{sheet}_{start}_en.exd")
        count = struct.unpack(">I", data[8:12])[0] // 8
        for i in range(count):
            row, position = struct.unpack(">II", data[32 + 8 * i : 40 + 8 * i])
            row_at = position + 6
            text = row_at + size + struct.unpack_from(">I", data, row_at + offset)[0]
            rows[row] = data[text : data.index(b"\0", text)]
    return rows


def plain(raw):
    """Without the codes for colors and such."""
    raw = raw.replace(LINE_BREAK, b"\n")
    out = b""
    while raw:
        before, code, raw = raw.partition(b"\x02")
        out += before
        if code:
            raw = raw[raw[1] + 2 :]
    text = out.decode("utf-8").replace("\u203b", "")
    return re.sub(r"\n{2,}", "\n", text).strip()


def main(version):
    result = {}
    for kind, sheet, column in (
        ("actions", "actiontransient", 0),
        ("statuses", "status", 1),
    ):
        ids = json.loads((ROOT / f"data/{kind}.json").read_text("utf-8"))
        rows = strings(version, sheet, column)
        result[kind] = {i: plain(rows[int(i)]) for i in ids}
    text = json.dumps(result, ensure_ascii=False, indent=1)
    (ROOT / "reference").mkdir(exist_ok=True)
    (ROOT / "reference/descriptions.json").write_text(text + "\n", "utf-8")


main(sys.argv[1])
