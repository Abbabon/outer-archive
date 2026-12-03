# Outer Archive

A fan site about the Nomai from Outer Wilds. It has a timeline of every named Nomai, who they're related to, the places and projects they're tied to, and every wall of writing in the game with a short summary and screenshots of the actual lines.

Full spoilers. The site shows a warning on first visit.

Not affiliated with Mobius Digital or Annapurna Interactive.

## Run it

There's no build step and nothing to install besides Python.

```
python -m http.server 4321
```

Then open http://localhost:4321.

## How it's put together

- `index.html`, `css/`, `js/` are the site. Plain HTML, CSS and JavaScript modules.
- `data/lore.json` is the one file the site loads. Don't edit it by hand, it's generated.
- `data/atlas.json` has the worlds, places and projects. `data/layout.json` says where each Nomai sits on the timeline. Edit these by hand.
- `data/bios.json`, `data/bonds.json` and `data/summaries/` hold the written content: bios, relationships and one summary per wall.
- `data/walls.json` is the structure of every wall (which line replies to which, and who wrote it). It comes from the game files.
- `data/shots.json` says which screenshot shows which line.
- `img/shots/` holds small copies of the screenshots the site shows, one per line. Screenshots that didn't match a line, and spare duplicates, get moved to `img/unused/`, which is git-ignored. 
- `prototype/` is the first single-file mock-up.

## Updating after you take more screenshots

```
powershell -ExecutionPolicy Bypass -File tools\ocr-screenshots.ps1
python tools\match_shots.py
python tools\build_data.py
```

The first one reads the Steam screenshot folder with Windows' built-in text recognition. The second matches each screenshot to a line. The third rebuilds `data/lore.json`. The "Logbook progress" page (link in the footer) then shows what's still missing.

If the game is installed somewhere else, or it gets patched, re-run `python tools/extract_walls.py <path to OuterWilds_Data>` first.

## Echoes of the Eye

The expansion is a second side of the site, behind its own spoiler warning. Switch with the control in the header.

It has no Nomai writing, so it's organised differently: the story in order, the slide reels and visions, and the places. All of it is hand-written in `data/eote.json`. The list of places and reels follows the game's own ship log, which `tools/extract_shiplog.py` reads from a local install into the git-ignored cache.

Screenshots for this side can't be matched automatically, because there's no text in them. Run

```
powershell -ExecutionPolicy Bypass -File tools\add-captures.ps1
```

once to make a folder per reel and place under `captures/eote/`. Drop screenshots into the right folders, run it again, then run `python tools\build_data.py`. The logbook page lists what's wanted and which folder it goes in. `captures/` is git-ignored. The resized copies in `img/eote/` are what the site uses.

## About the game's text

The site doesn't ship the game's script as text. `tools/.cache/` holds the raw text from the game files and from the screenshots so the tools can match things up, and that folder is git-ignored. On the site, the original lines only appear inside screenshots. The summaries are written for this site.

## Credits

Three Steam guides were the starting point for who's who and how the story fits together:

- [A Comprehensive Guide to the Nomai (Like, Interpersonally)](https://steamcommunity.com/sharedfiles/filedetails/?id=2904939346) by jerryduck211
- [Summary of the lore (Outer Wilds) - Spoilers](https://steamcommunity.com/sharedfiles/filedetails/?id=2765268978) by tuz
- [Ship Log Entries](https://steamcommunity.com/sharedfiles/filedetails/?id=2143085586) by Artix Fox

The bios and relationships were then checked against the game's own text, and a few things from the first guide were corrected.

## Symbols

The symbols for worlds and projects are small line drawings made in code, in `js/glyphs.js`. Each one is a function that returns a few SVG shapes, so they're easy to tweak.
