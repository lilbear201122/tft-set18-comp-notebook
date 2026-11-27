import os

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)
INDEX_PATH = os.path.join(ROOT, "js", "data-generated.js")   # 2026-11-26 從 data.js 拆出來（內容／骨架分開）

files = {
    "const CHAMPIONS = ": "champions.final.json",
    "const ITEMS = ": "items.final.json",
    "const AUGMENTS = ": "augments.final.json",
    "const TRAITS = ": "traits.final.json",
    "const SUMMONS = ": "summons.final.json",   # 羈絆給的召喚物（樂器、煉獄偶像），js/summons.js 用（2026-11-27）
}

with open(INDEX_PATH, "r", encoding="utf-8") as f:
    lines = f.readlines()

for prefix, json_file in files.items():
    with open(os.path.join(BASE, json_file), "r", encoding="utf-8") as f:
        payload = f.read().strip()
    target_idx = None
    for i, line in enumerate(lines):
        if line.startswith(prefix):
            target_idx = i
            break
    if target_idx is None:
        raise SystemExit(f"Could not find line starting with {prefix!r}")
    lines[target_idx] = f"{prefix}{payload};\n"
    print(f"Replaced {prefix.strip()} at line {target_idx+1}")

with open(INDEX_PATH, "w", encoding="utf-8") as f:
    f.writelines(lines)

print("Done.")
