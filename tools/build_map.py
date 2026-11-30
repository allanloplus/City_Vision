#!/usr/bin/env python3
"""從 index.html 產生 map.html（街道地圖版）。

做法：map.html = index.html 的全部內容（資料、卡片、日記、信箱、小劇場……完全沿用）
      + 幾處小替換（標題、版本切換連結、多一張底圖畫布）
      + tools/map/map.css（地圖版樣式）
      + tools/map/engine.js（等角地圖引擎，用同名函式覆寫天際線版的繪製）。
index.html 不會被修改。index.html 更新後，重新執行本腳本即可同步：
    python3 tools/build_map.py
"""
import pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
src = (ROOT / 'index.html').read_text(encoding='utf-8')
css = (ROOT / 'tools/map/map.css').read_text(encoding='utf-8')
engine = (ROOT / 'tools/map/engine.js').read_text(encoding='utf-8')

def swap(text, old, new, label):
    n = text.count(old)
    if n != 1:
        sys.exit(f'[build_map] 找不到（或不只一處）：{label}（出現 {n} 次）。index.html 可能改過結構，請更新 build_map.py。')
    return text.replace(old, new)

out = src
out = swap(out, '<!doctype html>\n', '<!doctype html>\n<!-- 此檔案由 tools/build_map.py 從 index.html 自動產生，請勿直接修改。 -->\n', 'doctype')
out = swap(out, "<title>Allan's 城市烏托邦</title>", "<title>Allan's 城市烏托邦・街道地圖</title>", 'title')
out = swap(out, 'family=LXGW+WenKai+TC:wght@400;700&', 'family=Huninn&family=LXGW+WenKai+TC:wght@400;700&', 'font link')
out = swap(out, "<h1>Allan's 城市烏托邦</h1>", "<h1>Allan's 城市烏托邦<span class=\"h1-sub\">街道地圖</span></h1>", 'h1')
out = swap(out, '<a class="ver-link" id="ver-link" href="map.html" hidden>切換到街道地圖 →</a>',
           '<a class="ver-link" id="ver-link" href="index.html">切換到天際線城市 →</a>', 'ver-link')
out = swap(out, "fetch('map.html',{method:'HEAD'", "fetch('index.html',{method:'HEAD'", 'ver-link fetch')
out = swap(out, '<section class="stage" aria-label="城市全景動畫">', '<section class="stage" aria-label="城市街道地圖動畫">', 'stage label')
i = out.find('<canvas id="city" role="img"')
j = out.find('</canvas>', i)
if i < 0 or j < 0:
    sys.exit('[build_map] 找不到 #city 畫布')
out = out[:i] + '<canvas id="city-base" aria-hidden="true"></canvas>\n  <canvas id="city" role="img" aria-label="一座小小的立體城市模型：河流穿過城市，三座橋連起六個街區——摩天輪公園、風箏廣場、玻璃燈塔、勇氣之塔、社區花園與老街巷，隨著真實時間從清晨走到夜晚。"></canvas>' + out[j + len('</canvas>'):]
# 樣式：接在第一個主要樣式表的最後
k = out.find('</style>', out.find('/* Layout'))
if k < 0:
    sys.exit('[build_map] 找不到主要樣式表')
out = out[:k] + '\n' + css + out[k:]
# 引擎：插在最後的 resize() 初始化之前（同一個作用域）
tail = "\nresize();\n{const[a,b]=camBounds();camX=clamp(LM[FEATURED].cx-viewW/2,a,b)}\nrequestAnimationFrame(frame);"
out = swap(out, tail, '\n' + engine + tail, '初始化區段')
(ROOT / 'map.html').write_text(out, encoding='utf-8')
print(f'[build_map] map.html 已產生（{len(out.encode("utf-8")):,} bytes）')
