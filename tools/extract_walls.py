"""Pull every Nomai wall text out of a local Outer Wilds install.

    python tools/extract_walls.py

Writes two files:
  tools/.cache/walls_full.json  everything, including the game's text (local only, git-ignored)
  data/walls.json               structure only: wall ids, block ids, parents, speakers

The site never ships the text itself. It uses the structure, and shows the
actual lines through screenshots.
"""
import json
import os
import re
import struct
import sys
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAME = r"D:\SteamLibrary\steamapps\common\Outer Wilds\OuterWilds_Data"
SPEAKER = re.compile(r"^\s*(?:<[^>]+>)*\s*([A-Z][A-Z'\- ]{1,24}):")


def asset_name(buf, start, end):
    """A Unity TextAsset is stored as [name][text]. Walk back from the text to find the name."""
    # The text may open with a BOM or an XML declaration, so first find where it really
    # begins: the 4-byte length field whose value reaches the end of this XML.
    pos = None
    for back in range(0, 400):
        p = start - back - 4
        if p < 0:
            break
        length = struct.unpack_from("<i", buf, p)[0]
        if 0 <= length - (end - (p + 4)) <= 64:
            pos = p
            break
    if pos is None:
        return ""
    for name_len in range(1, 96):
        padded = (name_len + 3) & ~3
        at = pos - padded - 4
        if at < 0:
            break
        if struct.unpack_from("<i", buf, at)[0] == name_len:
            raw = buf[at + 4 : at + 4 + name_len]
            if all(32 <= c < 127 for c in raw):
                return raw.decode("ascii")
    return ""


def main():
    game = sys.argv[1] if len(sys.argv) > 1 else GAME
    path = os.path.join(game, "sharedassets1.assets")
    with open(path, "rb") as f:
        buf = f.read()
    walls = []
    for m in re.finditer(rb"<NomaiObject>.*?</NomaiObject>", buf, re.S):
        try:
            xml = m.group(0).decode("utf-8")
            root = ET.fromstring(xml)
        except Exception:
            continue
        name = asset_name(buf, m.start(), m.end())
        blocks = []
        for tb in root.findall("TextBlock"):
            text = (tb.findtext("Text") or "").strip()
            sp = SPEAKER.match(text)
            blocks.append(
                {
                    "id": int(tb.findtext("ID") or 0),
                    "parent": int(tb.findtext("ParentID")) if tb.findtext("ParentID") else None,
                    "loc": "A" if tb.find("LocationA") is not None else "B" if tb.find("LocationB") is not None else None,
                    "speaker": sp.group(1).strip().title() if sp else None,
                    "text": text,
                }
            )
        if blocks:
            walls.append({"name": name, "blocks": blocks})

    # Same asset can be referenced more than once; keep one copy per name.
    seen, unique = set(), []
    for w in walls:
        key = w["name"] or json.dumps(w["blocks"])
        if key in seen:
            continue
        seen.add(key)
        unique.append(w)
    unique.sort(key=lambda w: w["name"])
    n = 0
    for w in unique:
        if not w["name"]:
            n += 1
            w["name"] = f"Unnamed_{n}"

    os.makedirs(os.path.join(ROOT, "tools", ".cache"), exist_ok=True)
    os.makedirs(os.path.join(ROOT, "data"), exist_ok=True)
    with open(os.path.join(ROOT, "tools", ".cache", "walls_full.json"), "w", encoding="utf-8") as f:
        json.dump(unique, f, ensure_ascii=False, indent=1)
    public = [
        {"name": w["name"], "blocks": [{k: b[k] for k in ("id", "parent", "loc", "speaker")} for b in w["blocks"]]}
        for w in unique
    ]
    with open(os.path.join(ROOT, "data", "walls.json"), "w", encoding="utf-8") as f:
        json.dump(public, f, ensure_ascii=False, separators=(",", ":"))

    nblocks = sum(len(w["blocks"]) for w in unique)
    print(f"{len(unique)} walls, {nblocks} text blocks")
    return unique


if __name__ == "__main__":
    main()
