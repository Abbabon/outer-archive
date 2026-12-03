"""Match each OCR'd screenshot to the text block it shows.

    python tools/match_shots.py

Reads   tools/.cache/ocr.json and tools/.cache/walls_full.json
Writes  data/shots.json   {"shots": [{file, wall, block, score}], "unmatched": [file, ...]}

Only ids go into data/shots.json. The text stays in the local cache.
"""
import json
import os
import re
from collections import Counter, defaultdict
from difflib import SequenceMatcher

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TAG = re.compile(r"<[^>]+>")
WORD = re.compile(r"[a-z0-9']+")


def norm(s):
    return " ".join(WORD.findall(TAG.sub(" ", s).lower().replace("’", "'")))


def load(path):
    with open(path, encoding="utf-8-sig") as f:
        return json.load(f)


def main():
    ocr = load(os.path.join(ROOT, "tools", ".cache", "ocr.json"))
    walls = load(os.path.join(ROOT, "tools", ".cache", "walls_full.json"))
    blocks = []
    for w in walls:
        for b in w["blocks"]:
            n = norm(b["text"])
            if n:
                blocks.append((w["name"], b["id"], n, Counter(n.split())))

    shots, unmatched = [], []
    for s in ocr:
        text = norm(s.get("text") or "")
        words = text.split()
        if len(words) < 3:
            unmatched.append(s["file"])
            continue
        bag = Counter(words)
        # cheap filter: share of the screenshot's words that appear in the block
        ranked = sorted(blocks, key=lambda b: -sum(min(c, b[3][t]) for t, c in bag.items()))[:8]
        best, best_score = None, 0.0
        for wall, bid, btext, _ in ranked:
            m = SequenceMatcher(None, text, btext, autojunk=False)
            got = sum(x.size for x in m.get_matching_blocks())
            score = got / max(1, len(text))  # how much of the screenshot is in this block
            if score > best_score:
                best, best_score = (wall, bid), score
        # OCR sometimes scrambles word order on tight lines. If the speaker's name
        # matches and most of the words are there, accept a lower score.
        if best and best_score < 0.72 and best_score >= 0.45:
            btext = next(b[2] for b in blocks if (b[0], b[1]) == best)
            bbag = Counter(btext.split())
            overlap = sum(min(c, bbag[t]) for t, c in bag.items()) / len(words)
            if words[0] == btext.split()[0] and overlap >= 0.8:
                best_score = 0.72
        if best and best_score >= 0.72:
            shots.append({"file": s["file"], "wall": best[0], "block": best[1], "score": round(best_score, 2)})
        else:
            unmatched.append(s["file"])

    os.makedirs(os.path.join(ROOT, "data"), exist_ok=True)
    with open(os.path.join(ROOT, "data", "shots.json"), "w", encoding="utf-8") as f:
        json.dump({"shots": shots, "unmatched": unmatched}, f, separators=(",", ":"))

    found = {(s["wall"], s["block"]) for s in shots}
    per = defaultdict(lambda: [0, 0])
    for w in walls:
        key = w["name"].split("_")[0] or "?"
        for b in w["blocks"]:
            per[key][1] += 1
            per[key][0] += (w["name"], b["id"]) in found
    total = sum(len(w["blocks"]) for w in walls)
    print(f"screenshots: {len(ocr)}  matched: {len(shots)}  unmatched: {len(unmatched)}")
    print(f"text blocks covered: {len(found)} of {total}")
    for k in sorted(per):
        print(f"  {k:8} {per[k][0]:3} / {per[k][1]:3}")
    dup = Counter((s["wall"], s["block"]) for s in shots)
    print("blocks with more than one screenshot:", sum(1 for v in dup.values() if v > 1))
    print("unmatched sample:", unmatched[:12])


if __name__ == "__main__":
    main()
