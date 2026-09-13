import json
import os
import urllib.request

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)
HEADERS = {"User-Agent": "Mozilla/5.0"}

with open(os.path.join(BASE, "augments.final.json"), "r", encoding="utf-8") as f:
    augs = json.load(f)

with open(os.path.join(BASE, "datatft_augment_icons.json"), "r", encoding="utf-8") as f:
    dt_map = json.load(f)

# the 33 augment ids that got the neon MetaTFT placeholder icon last round -- revert to null first
NEON_IDS = {
    "capital_gains_ii", "champ_delivery", "future_focused", "it_s_me_baby",
    "nesting_dolls", "quick_streaks", "verticality_iii", "component_quest",
    "nesting_anvils", "trait_ladder", "bonus_gift", "fourcing", "loaded_dice",
    "ones_two_three", "residual_magic", "weight_the_worth", "wisp_rebate",
    "master_of_all_origins", "item_extraction", "blossom_s_call", "coven_acolyte",
    "dark_ritual", "nature_s_shelter", "embiggen", "consuming_flora",
    "consuming_flora_2", "sun_and_moon", "sun_and_moon_2", "beast_within",
    "omega_riftbeast", "unrivaled", "chosen_of_the_sun", "small_furry_friend",
}

for a in augs:
    if a["id"] in NEON_IDS:
        a["file"] = None
        # also remove the png file that was downloaded from metatft for these
        old_path = os.path.join(ROOT, "assets", "augments", f"{a['id']}.png")
        if os.path.exists(old_path):
            os.remove(old_path)

downloaded = {}
filled = []
still_missing = []
skipped_placeholder = []
for a in augs:
    if a.get("file"):
        continue
    url = dt_map.get(a["name"])
    if not url:
        still_missing.append((a["id"], a["name"]))
        continue
    if "missing-t" in url:
        skipped_placeholder.append((a["id"], a["name"]))
        continue
    if url not in downloaded:
        out_rel = f"assets/augments/{a['id']}.png"
        out_abs = os.path.join(ROOT, out_rel)
        req = urllib.request.Request(url, headers=HEADERS)
        with urllib.request.urlopen(req) as resp:
            data = resp.read()
        with open(out_abs, "wb") as f:
            f.write(data)
        downloaded[url] = out_rel
    a["file"] = downloaded[url]
    filled.append((a["id"], a["name"]))

with open(os.path.join(BASE, "augments.final.json"), "w", encoding="utf-8") as f:
    json.dump(augs, f, ensure_ascii=False, separators=(",", ":"))

print("filled:", len(filled))
for x in filled:
    print(" +", x)
print("skipped (riot placeholder, no real art):", skipped_placeholder)
print("still missing (no datatft entry at all):", still_missing)
