"""Pull the ship log structure out of a local Outer Wilds install.

    python tools/extract_shiplog.py

Writes tools/.cache/shiplog_full.json (entries with the game's text, local only).
Used to get the real list of places and discoveries for Echoes of the Eye.
"""
import json
import os
import re
import sys
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAME = r"D:\SteamLibrary\steamapps\common\Outer Wilds\OuterWilds_Data"


def entry(node):
    return {
        "id": node.findtext("ID"),
        "name": node.findtext("Name"),
        "curiosity": node.findtext("Curiosity"),
        "rumors": [(f.findtext("RumorName") or "", f.findtext("Text") or "", f.findtext("SourceID") or "") for f in node.findall("RumorFact")],
        "facts": [f.findtext("Text") or "" for f in node.findall("ExploreFact")],
        "children": [entry(c) for c in node.findall("Entry")],
    }


def main():
    game = sys.argv[1] if len(sys.argv) > 1 else GAME
    with open(os.path.join(game, "sharedassets1.assets"), "rb") as f:
        buf = f.read()
    bodies = []
    for m in re.finditer(rb"<AstroObjectEntry.*?</AstroObjectEntry>", buf, re.S):
        try:
            root = ET.fromstring(m.group(0).decode("utf-8"))
        except Exception:
            continue
        bodies.append({"body": root.findtext("ID"), "entries": [entry(e) for e in root.findall("Entry")]})
    os.makedirs(os.path.join(ROOT, "tools", ".cache"), exist_ok=True)
    with open(os.path.join(ROOT, "tools", ".cache", "shiplog_full.json"), "w", encoding="utf-8") as f:
        json.dump(bodies, f, ensure_ascii=False, indent=1)
    return bodies


if __name__ == "__main__":
    for b in main():
        def count(es):
            return sum(1 + count(e["children"]) for e in es)
        print(b["body"], count(b["entries"]), "entries")
