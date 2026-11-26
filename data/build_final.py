import os

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)
INDEX_PATH = os.path.join(ROOT, "js", "data-generated.js")   # 2026-11-26 從 data.js 拆出來（內容／骨架分開）


def read(name):
    with open(os.path.join(BASE, name), "r", encoding="utf-8") as f:
        return f.read().strip()


champions_json = read("champions.final.json")
items_json = read("items.final.json")
augments_json = read("augments.final.json")

with open(INDEX_PATH, "r", encoding="utf-8") as f:
    html = f.read()

replacements = {
    "/*__CHAMPIONS_DATA__*/": champions_json,
    "/*__ITEMS_DATA__*/": items_json,
    "/*__AUGMENTS_DATA__*/": augments_json,
}

for token, payload in replacements.items():
    count = html.count(token)
    if count != 1:
        raise SystemExit(f"Expected exactly 1 occurrence of {token}, found {count}")
    html = html.replace(token, payload)

with open(INDEX_PATH, "w", encoding="utf-8") as f:
    f.write(html)

print("Injected data into js/data.js")
print("champions.json size:", len(champions_json))
print("items.json size:", len(items_json))
print("augments.json size:", len(augments_json))
