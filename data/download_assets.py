import json
import os
import re
import time
import urllib.request

BASE = os.path.dirname(os.path.abspath(__file__))
OUT_ROOT = os.path.join(os.path.dirname(BASE), "assets")

HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}


def slugify(name):
    s = name.lower()
    s = re.sub(r"[^a-z0-9]+", "_", s)
    s = re.sub(r"_+", "_", s).strip("_")
    return s


def download(url, dest_path, log_prefix):
    if os.path.exists(dest_path) and os.path.getsize(dest_path) > 0:
        return "skip"
    req = urllib.request.Request(url, headers=HEADERS)
    try:
        with urllib.request.urlopen(req, timeout=20) as resp, open(dest_path, "wb") as f:
            f.write(resp.read())
        return "ok"
    except Exception as e:
        print(f"[FAIL] {log_prefix}: {url} -> {e}")
        return "fail"


def process(json_name, out_subdir, id_field="name"):
    with open(os.path.join(BASE, json_name), "r", encoding="utf-8") as f:
        items = json.load(f)
    out_dir = os.path.join(OUT_ROOT, out_subdir)
    os.makedirs(out_dir, exist_ok=True)

    manifest = []
    counts = {"ok": 0, "skip": 0, "fail": 0}
    used_slugs = {}
    for item in items:
        base_slug = slugify(item[id_field])
        slug = base_slug
        n = 2
        while slug in used_slugs and used_slugs[slug] != item["url"]:
            slug = f"{base_slug}_{n}"
            n += 1
        used_slugs[slug] = item["url"]

        entry = dict(item)
        if not item.get("url"):
            entry["file"] = None
            counts["skip"] += 1
            manifest.append(entry)
            continue

        ext = os.path.splitext(item["url"].split("?")[0])[1] or ".png"
        filename = f"{slug}{ext}"
        dest_path = os.path.join(out_dir, filename)
        result = download(item["url"], dest_path, out_subdir)
        counts[result] += 1

        entry["file"] = f"assets/{out_subdir}/{filename}"
        manifest.append(entry)
        time.sleep(0.02)

    print(f"{json_name}: {counts}")
    return manifest


if __name__ == "__main__":
    champs = process("champions_raw.json", "champions")
    items = process("items_raw.json", "items")
    augments = process("augments_raw.json", "augments")

    with open(os.path.join(BASE, "champions.json"), "w", encoding="utf-8") as f:
        json.dump(champs, f, ensure_ascii=False, indent=1)
    with open(os.path.join(BASE, "items.json"), "w", encoding="utf-8") as f:
        json.dump(items, f, ensure_ascii=False, indent=1)
    with open(os.path.join(BASE, "augments.json"), "w", encoding="utf-8") as f:
        json.dump(augments, f, ensure_ascii=False, indent=1)

    print("Done.")
