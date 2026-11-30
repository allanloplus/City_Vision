#!/usr/bin/env python3
"""build_map.py 與 build_guide.py 共用：從 index.html 產生地圖版頁面。

做法：輸出頁 = index.html 的全部內容（資料、卡片、日記、信箱、小劇場……完全沿用）
      + 幾處小替換（標題、版本切換連結、多一張底圖畫布）
      + 該版本的 CSS（接在主要樣式表最後）
      + 該版本的 engine.js（插在最後的初始化之前，同一個作用域，用同名函式覆寫天際線版的繪製）。
index.html 不會被修改。
"""
import pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent

# index.html 報頭的版本切換連結，與檢查連結是否上線的那一段（各版本用「完全相同的字串」替換；index.html 改了這兩處，這裡也要一起改）
VER_OLD = '<a class="ver-link" id="ver-link" href="map.html" hidden>切換到街道地圖 →</a> <a class="ver-link" id="ver-link2" href="guide.html" hidden>切換到手繪夜光地圖 →</a>'
FETCH_OLD = "[['map.html','ver-link'],['guide.html','ver-link2']].forEach("


def build(tag, out_name, *, title, h1_sub, ver_old, ver_new, fetch_old, fetch_new,
          stage_label, canvas_label, css_path, engine_path):
    src = (ROOT / 'index.html').read_text(encoding='utf-8')
    css = '\n'.join((ROOT / c).read_text(encoding='utf-8') for c in ([css_path] if isinstance(css_path, str) else css_path))
    engine = (ROOT / engine_path).read_text(encoding='utf-8')
    script = f'tools/build_{tag}.py'

    def swap(text, old, new, label):
        n = text.count(old)
        if n != 1:
            sys.exit(f'[build_{tag}] 找不到（或不只一處）：{label}（出現 {n} 次）。index.html 可能改過結構，請更新 build_{tag}.py。')
        return text.replace(old, new)

    out = src
    out = swap(out, '<!doctype html>\n', f'<!doctype html>\n<!-- 此檔案由 {script} 從 index.html 自動產生，請勿直接修改。 -->\n', 'doctype')
    out = swap(out, "<title>Allan's 城市烏托邦</title>", f"<title>Allan's 城市烏托邦・{title}</title>", 'title')
    out = swap(out, 'family=LXGW+WenKai+TC:wght@400;700&', 'family=Huninn&family=LXGW+WenKai+TC:wght@400;700&', 'font link')
    out = swap(out, "<h1>Allan's 城市烏托邦</h1>", f"<h1>Allan's 城市烏托邦<span class=\"h1-sub\">{h1_sub}</span></h1>", 'h1')
    out = swap(out, ver_old, ver_new, 'ver-link')
    out = swap(out, fetch_old, fetch_new, 'ver-link fetch')
    out = swap(out, '<section class="stage" aria-label="城市全景動畫">', f'<section class="stage" aria-label="{stage_label}">', 'stage label')
    i = out.find('<canvas id="city" role="img"')
    j = out.find('</canvas>', i)
    if i < 0 or j < 0:
        sys.exit(f'[build_{tag}] 找不到 #city 畫布')
    out = out[:i] + f'<canvas id="city-base" aria-hidden="true"></canvas>\n  <canvas id="city" role="img" aria-label="{canvas_label}"></canvas>' + out[j + len('</canvas>'):]
    # 樣式：接在第一個主要樣式表的最後
    k = out.find('</style>', out.find('/* Layout'))
    if k < 0:
        sys.exit(f'[build_{tag}] 找不到主要樣式表')
    out = out[:k] + '\n' + css + out[k:]
    # 引擎：插在最後的 resize() 初始化之前（同一個作用域）
    tail = "\nresize();\n{const[a,b]=camBounds();camX=clamp(LM[FEATURED].cx-viewW/2,a,b)}\nrequestAnimationFrame(frame);"
    out = swap(out, tail, '\n' + engine + tail, '初始化區段')
    (ROOT / out_name).write_text(out, encoding='utf-8')
    print(f'[build_{tag}] {out_name} 已產生（{len(out.encode("utf-8")):,} bytes）')
    return out
