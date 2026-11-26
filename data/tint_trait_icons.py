import json
import os
from PIL import Image

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)

COLORS = {
    "gray": "#5b6274",
    "bronze": "#b3773f",
    "silver": "#c7d1d9",
    "gold": "#f0c04d",
    "prism": "#d17ee0",
    "unique": "#d9a44e",
}


def hex_to_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))


def tint(src_path, color_hex):
    img = Image.open(src_path).convert("LA")  # luminance + alpha
    alpha = img.getchannel("A")
    rgb = hex_to_rgb(color_hex)
    solid = Image.new("RGBA", img.size, rgb + (0,))
    solid.putalpha(alpha)
    return solid


def make_variants(rel):
    """把一張羈絆圖示（assets/traits/xxx.png）染成六種顏色的 xxx_<色>.png，回傳 {色: 路徑}。build_from_gamedata.py 補新羈絆圖時也叫這個。"""
    base_no_ext = os.path.splitext(rel)[0]
    variants = {}
    for color_key, color_hex in COLORS.items():
        out_rel = f"{base_no_ext}_{color_key}.png"
        tint(os.path.join(ROOT, rel), color_hex).save(os.path.join(ROOT, out_rel))
        variants[color_key] = out_rel
    return variants


def main():
    traits = json.load(open(os.path.join(BASE, "traits.final.json"), encoding="utf-8"))
    for t in traits:
        src = os.path.join(ROOT, t["file"])
        if not os.path.exists(src):   # 沒有圖示的羈絆（例如網站還沒放圖）跳過，頁面會用文字色塊
            print("沒有圖示，跳過：", t["file"])
            continue
        t["variants"] = make_variants(t["file"])
    json.dump(traits, open(os.path.join(BASE, "traits.final.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("done, traits:", len(traits))


if __name__ == "__main__":
    main()
