import os

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)
INDEX_PATH = os.path.join(ROOT, "js", "data.js")

files = {
    "const CHAMPIONS = ": "champions.final.json",
    "const ITEMS = ": "items.final.json",
    "const AUGMENTS = ": "augments.final.json",
    "const TRAITS = ": "traits.final.json",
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
