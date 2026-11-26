import os

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)
INDEX_PATH = os.path.join(ROOT, "js", "data-generated.js")   # 2026-11-26 從 data.js 拆出來（內容／骨架分開）

with open(os.path.join(BASE, "augments.final.json"), "r", encoding="utf-8") as f:
    augments_json = f.read().strip()

with open(INDEX_PATH, "r", encoding="utf-8") as f:
    lines = f.readlines()

target_idx = None
for i, line in enumerate(lines):
    if line.startswith("const AUGMENTS = "):
        target_idx = i
        break

if target_idx is None:
    raise SystemExit("Could not find 'const AUGMENTS = ' line in js/data-generated.js")

old_line = lines[target_idx]
assert old_line.rstrip().endswith(";"), f"Unexpected line ending: {old_line!r}"
lines[target_idx] = f"const AUGMENTS = {augments_json};\n"

with open(INDEX_PATH, "w", encoding="utf-8") as f:
    f.writelines(lines)

print(f"Replaced line {target_idx+1}, old length={len(old_line)}, new length={len(lines[target_idx])}")
