"""野怪晶球（PvE loot）組件數模型。算出「裝備數量」相關的所有機率表。

資料：littlebuddybot.com 的 loot-distribution-system 圖（18.3），人工轉錄在下面的 STAGES。
模型：各階段獨立抽，再限制「stage 1～4 組件球總數」在 11～15（站上寫 minimum 11, maximum 15）。
站上沒公開各階段之間的聯合機率，所以這是估計值。用 `python loot_model.py` 印出全部表。

改版後要更新：只需要改 STAGES（一列＝一種掉落組合），其他不用動。
"""
from collections import defaultdict

LO, HI = 11, 15  # 野怪晶球組件總數範圍（站上標示）

# 選秀（carousel）：站上「PvE＋選秀共 14～18」減去 PvE 的 11～15，推出到 stage 4 結束共 +3 個。
# 時間點是假設（2-4、3-4、4-4 各一個，所以 3-1 之前只有 2-4 的 1 個），尚未確認。
CAROUSEL_BY_31 = 1
CAROUSEL_TOTAL = 3

# 每列： (機率%, 組件球數, 灰球數, 藍球數, 金球數, 彩球數)
STAGES = {
    1: [(35, 3, 3, 0, 0, 0), (35, 3, 0, 1, 0, 0), (8, 2, 3, 1, 0, 0), (8, 2, 0, 2, 0, 0),
        (3, 5, 3, 0, 0, 0), (3, 5, 0, 1, 0, 0), (3, 4, 0, 1, 0, 0), (2, 3, 0, 2, 0, 0),
        (2, 1, 3, 2, 0, 0), (1, 3, 5, 0, 0, 0)],
    2: [(20, 3, 1, 0, 0, 0), (17, 2, 1, 0, 0, 0), (17, 2, 0, 1, 0, 0), (15, 3, 0, 1, 0, 0),
        (13, 2, 2, 0, 0, 0), (5, 3, 3, 0, 0, 0), (4, 2, 1, 0, 1, 0), (4, 2, 1, 1, 0, 0),
        (4, 2, 0, 2, 0, 0), (1, 2, 0, 1, 1, 0)],
    3: [(20, 4, 1, 0, 0, 0), (20, 4, 2, 0, 0, 0), (17, 3, 1, 1, 0, 0), (13, 3, 3, 0, 0, 0),
        (13, 3, 0, 2, 0, 0), (5, 4, 0, 1, 0, 0), (4, 5, 1, 0, 0, 0), (3, 3, 1, 0, 1, 0),
        (2, 3, 1, 0, 0, 1), (2, 2, 0, 2, 0, 0), (1, 3, 0, 1, 1, 0), (0.25, 4, 1, 0, 1, 0)],
    4: [(18, 3, 2, 0, 0, 0), (18, 3, 1, 1, 0, 0), (18, 2, 2, 1, 0, 0), (15, 4, 1, 0, 0, 0),
        (13, 3, 3, 0, 0, 0), (5, 5, 1, 0, 0, 0), (4, 4, 1, 1, 0, 0), (4, 3, 1, 0, 1, 0),
        (3, 2, 0, 2, 0, 0), (2, 2, 2, 0, 0, 1), (1, 3, 0, 2, 1, 0), (0.03, 2, 0, 0, 1, 1)],
}


def comp_dist(stage):
    """某階段的組件數分布 {組件數: 機率}（機率已正規化）。"""
    rows = STAGES[stage]
    total = sum(r[0] for r in rows)
    d = defaultdict(float)
    for r in rows:
        d[r[1]] += r[0] / total
    return d


def conv(a, b):
    out = defaultdict(float)
    for x, p in a.items():
        for y, q in b.items():
            out[x + y] += p * q
    return out


D = {s: comp_dist(s) for s in STAGES}
D34 = conv(D[3], D[4])


def norm(d):
    z = sum(d.values())
    return {k: v / z for k, v in sorted(d.items())}


def total_overall():
    """整體：stage 1～4 組件總數（限制在 LO～HI 之後）。"""
    allp = conv(conv(D[1], D[2]), D34)
    return norm({k: v for k, v in allp.items() if LO <= k <= HI})


def total_given_stage1(s1):
    r = defaultdict(float)
    for a, p in D[2].items():
        for b, q in D34.items():
            t = s1 + a + b
            if LO <= t <= HI:
                r[t] += p * q
    return norm(r)


def total_given_stage12(s12):
    r = defaultdict(float)
    for b, q in D34.items():
        t = s12 + b
        if LO <= t <= HI:
            r[t] += q
    return norm(r) if r else {}


def s12_given_stage1(s1):
    """3-1 開打時（stage 1＋2 打完）的組件數分布。"""
    r = defaultdict(float)
    for a, p in D[2].items():
        for b, q in D34.items():
            if LO <= s1 + a + b <= HI:
                r[s1 + a] += p * q
    return norm(r)


def pct(d):
    return {k: round(v * 100) for k, v in d.items()}


def mean(d):
    return sum(k * v for k, v in d.items())


if __name__ == '__main__':
    print('各階段組件數分布（正規化）')
    for s in STAGES:
        print(' stage', s, pct(dict(sorted(D[s].items()))), '平均 %.2f' % mean(D[s]))
    allp = conv(conv(D[1], D[2]), D34)
    print('不限制範圍時總數落在 %d～%d 的機率：%.1f%%' % (
        LO, HI, sum(v for k, v in allp.items() if LO <= k <= HI) * 100))
    print('整體總數', pct(total_overall()))
    print('\nstage 1 組件數 → 最後總數 / 3-1 開打時件數')
    for s1 in range(1, 6):
        t = total_given_stage1(s1)
        print(' s1=%d (%.0f%%)' % (s1, D[1][s1] * 100), pct(t), '平均 %.1f' % mean(t),
              '13件以上 %.0f%%' % (sum(v for k, v in t.items() if k >= 13) * 100),
              '| 3-1:', pct(s12_given_stage1(s1)), '平均 %.1f' % mean(s12_given_stage1(s1)))
    print('\nstage 1＋2 合計 → 最後總數')
    s12 = conv(D[1], D[2])
    for s in sorted(s12):
        t = total_given_stage12(s)
        if t:
            print(' s12=%d (%.0f%%)' % (s, s12[s] * 100), pct(t), '平均 %.1f' % mean(t))

    print('\n==== 含選秀（3-1 時 +%d，stage 4 結束時 +%d）====' % (CAROUSEL_BY_31, CAROUSEL_TOTAL))
    shift = lambda d, k: {a + k: b for a, b in d.items()}
    print('stage 4 結束總數', pct(shift(total_overall(), CAROUSEL_TOTAL)))
    for s1 in range(1, 6):
        print(' s1=%d' % s1, '最後', pct(shift(total_given_stage1(s1), CAROUSEL_TOTAL)),
              '| 3-1', pct(shift(s12_given_stage1(s1), CAROUSEL_BY_31)))
