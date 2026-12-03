"""Merge everything under data/ into the one file the site loads: data/lore.json.

    python tools/build_data.py

Inputs (all under data/):
  walls.json          wall and block structure, from extract_walls.py
  shots.json          screenshot -> block matches, from match_shots.py
  atlas.json          worlds, places and projects (hand-written)
  layout.json         timeline positions (hand-written)
  bios.json           Nomai bios (optional)
  bonds.json          relationships (optional)
  summaries/*.json    wall titles and summaries (optional)
"""
import glob
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")

PREFIX_PLACE = [
    ("BHM_", "hollows-lantern"), ("BH_Cannon", "bh-gravity-cannon"), ("BH_City", "hanging-city"),
    ("BH_EscapePod", "pod1"), ("BH_Forge", "black-hole-forge"), ("BH_Observatory", "southern-observatory"),
    ("BH_OldSettlement", "old-settlement"), ("BH_Quantum", "tower-knowledge"), ("BH_Trail", "bh-trails"),
    ("CT_Cannon", "et-gravity-cannon"), ("CT_City", "sunless-city"), ("CT_EscapePod", "pod2"),
    ("CT_Fossil", "anglerfish-fossil"), ("CT_QuantumMoon", "qm-locator"), ("CT_Quantum", "quantum-caves"),
    ("CT_SunStation", "sunless-city"), ("CT_TLE", "high-energy-lab"), ("CT_Trail", "et-trails"),
    ("C_", "interloper"), ("DB_EscapePod", "pod3"), ("DB_Vessel", "vessel"),
    ("GD_ConstructionYard", "construction-yard"), ("GD_Quantum", "tower-trials"),
    ("GD_StatueIsland", "statue-workshop"), ("OPC_", "probe-cannon-orbit"), ("QM_", "quantum-moon"),
    ("SS_", "sun-station"), ("THM_", "attlerock"), ("TH_Museum", "th-museum"), ("TH_", "th-mines"),
    ("TT_TimeLoop", "ash-twin"), ("TT_Tower", "ash-twin-towers"), ("TowerStatus", "ash-twin-towers"),
    ("WH_", "white-hole-station"),
]


def load(name, default=None):
    path = os.path.join(DATA, name)
    if not os.path.exists(path):
        return default
    with open(path, encoding="utf-8-sig") as f:
        return json.load(f)


def slug(name):
    return "w-" + re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def guess_place(name):
    if name.startswith("Shared_"):
        rest = name[len("Shared_"):]
        found = []
        while rest:
            for prefix, place in PREFIX_PLACE + [("TT_TimeLoopInterior", "ash-twin"), ("SS_SunStation", "sun-station"), ("TH_Mine", "th-mines"), ("BHM_Volcano", "hollows-lantern"), ("OPC_Intact", "probe-cannon-orbit"), ("OPC_Damaged", "probe-cannon-orbit"), ("OPC_Sunken", "probe-cannon-orbit")]:
                if rest.startswith(prefix):
                    found.append(place)
                    break
            parts = rest.split("_", 2)
            rest = parts[2] if len(parts) > 2 else ""
        return list(dict.fromkeys(found)) or ["unknown"]
    for prefix, place in PREFIX_PLACE:
        if name.startswith(prefix):
            return [place]
    return ["unknown"]


def plain_title(name):
    words = re.sub(r"([a-z])([A-Z0-9])", r"\1 \2", name.split("_", 1)[-1].replace("_", " "))
    return words[:1].upper() + words[1:]


def main():
    atlas = load("atlas.json")
    layout = {k: v for k, v in load("layout.json").items() if k != "_"}
    walls = load("walls.json")
    shots = load("shots.json", {"shots": [], "unmatched": []})
    bios = {b["id"]: b for b in load("bios.json", [])}
    bonds = load("bonds.json", [])
    summaries = {}
    for path in glob.glob(os.path.join(DATA, "summaries", "*.json")):
        with open(path, encoding="utf-8-sig") as f:
            for s in json.load(f):
                summaries[s["name"]] = s

    place_ids = {p["id"] for p in atlas["places"]}
    end_ids = {e["id"] for e in atlas["endeavours"]}

    # Nomai: everyone with a bio or a timeline position.
    nomai, spare = [], 0
    for nid in list(dict.fromkeys(list(layout) + list(bios))):
        bio = bios.get(nid, {})
        if nid in layout:
            gen, body, x, y, lab = layout[nid]
        else:  # not placed by hand yet: park along the bottom
            gen, body, x, y, lab = 2, "XX", 470 + spare * 66, 608, "a"
            spare += 1
        nomai.append({
            "id": nid, "name": bio.get("name", nid.title()), "gen": gen, "body": body, "x": x, "y": y, "lab": lab,
            "role": bio.get("role", ""), "blurb": bio.get("blurb", ""), "pronoun": bio.get("pronoun", "they"),
            "speaks": bio.get("speaks", True),
        })
    ids = {n["id"] for n in nomai}

    by_block = {}
    for s in sorted(shots["shots"], key=lambda s: -s["score"]):
        by_block.setdefault((s["wall"], s["block"]), []).append(s["file"])

    out_walls, speakers_seen = [], set()
    for w in walls:
        s = summaries.get(w["name"], {})
        places = [p for p in s.get("places", []) if p in place_ids] or guess_place(w["name"])
        blocks = []
        for b in w["blocks"]:
            sp = (b["speaker"] or "").lower()
            blk = {"id": b["id"], "parent": b["parent"], "who": sp if sp in ids else None}
            if b["speaker"] and sp not in ids:
                blk["label"] = b["speaker"]
            files = by_block.get((w["name"], b["id"]))
            if files:
                blk["shots"] = files[:1]  # the best match is the one the site shows
            if blk["who"]:
                speakers_seen.add(blk["who"])
            blocks.append(blk)
        out_walls.append({
            "id": slug(w["name"]), "name": w["name"],
            "title": s.get("title") or plain_title(w["name"]),
            "summary": s.get("summary", ""), "kind": s.get("kind", ""),
            "places": places,
            "endeavours": [e for e in s.get("endeavours", []) if e in end_ids],
            "mentions": [m.lower() for m in s.get("mentions", []) if m.lower() in ids],
            "blocks": blocks,
        })

    for n in nomai:
        if n["id"] not in speakers_seen:
            n["speaks"] = False

    # Only screenshots the site shows stay in img/shots (and in git). The rest move to
    # img/unused, which is git-ignored, so they never get published.
    used = {b["shots"][0] for w in out_walls for b in w["blocks"] if b.get("shots")}
    shots_dir, unused_dir = os.path.join(ROOT, "img", "shots"), os.path.join(ROOT, "img", "unused")
    os.makedirs(unused_dir, exist_ok=True)
    moved = 0
    for folder, keep in ((shots_dir, True), (unused_dir, False)):
        for f in os.listdir(folder):
            if (os.path.splitext(f)[0] in used) != keep:
                os.replace(os.path.join(folder, f), os.path.join(unused_dir if keep else shots_dir, f))
                moved += 1

    good_bonds = [b for b in bonds if b.get("a") in ids and b.get("b") in ids]
    lore = {
        "bodies": atlas["bodies"], "generations": atlas["generations"],
        "places": atlas["places"], "endeavours": atlas["endeavours"],
        "events": atlas.get("events", []),
        "interloperCrew": atlas.get("interloperCrew", []),
        "nomai": nomai, "bonds": good_bonds, "walls": out_walls, "unmatched": shots["unmatched"],
    }
    # Echoes of the Eye: hand-written content plus whatever captures have been added.
    eote = load("eote.json")
    if eote:
        eote = {k: v for k, v in eote.items() if k != "_"}
        for group in ("places", "reels"):
            for item in eote[group]:
                folder = os.path.join(ROOT, "img", "eote", item["id"])
                item["shots"] = sorted(f for f in os.listdir(folder) if f.lower().endswith(".jpg")) if os.path.isdir(folder) else []
        lore["eote"] = eote

    with open(os.path.join(DATA, "lore.json"), "w", encoding="utf-8") as f:
        json.dump(lore, f, ensure_ascii=False, separators=(",", ":"))

    total = sum(len(w["blocks"]) for w in out_walls)
    have = sum(1 for w in out_walls for b in w["blocks"] if b.get("shots"))
    print(f"{len(nomai)} Nomai, {len(out_walls)} walls, {total} lines, {have} with a screenshot")
    print(f"summaries: {sum(1 for w in out_walls if w['summary'])} of {len(out_walls)} walls; bonds: {len(good_bonds)}")
    print(f"screenshots published: {len(used)} (moved {moved} between img/shots and img/unused)")
    missing_layout = [n["id"] for n in nomai if n["id"] not in layout]
    if missing_layout:
        print("not placed on the timeline by hand:", ", ".join(missing_layout))
    unknown = [w["name"] for w in out_walls if w["places"] == ["unknown"]]
    if unknown:
        print("walls with no place:", ", ".join(unknown))


if __name__ == "__main__":
    main()
