#!/usr/bin/env python3
"""從 index.html 產生 map.html（街道地圖版）。

做法：map.html = index.html 的全部內容（資料、卡片、日記、信箱、小劇場……完全沿用）
      + 幾處小替換（標題、版本切換連結、多一張底圖畫布）
      + tools/map/map.css（地圖版樣式）
      + tools/map/engine.js（等角地圖引擎，用同名函式覆寫天際線版的繪製）。
共用的產生流程在 tools/build_common.py。index.html 不會被修改。index.html 更新後，重新執行本腳本即可同步：
    python3 tools/build_map.py
"""
from build_common import build, VER_OLD, FETCH_OLD

build('map', 'map.html',
      title='街道地圖', h1_sub='街道地圖',
      ver_old=VER_OLD, fetch_old=FETCH_OLD,
      ver_new='<a class="ver-link" id="ver-link" href="index.html">切換到天際線城市 →</a> <a class="ver-link" id="ver-link2" href="guide.html" hidden>切換到手繪夜光地圖 →</a>',
      fetch_new="[['index.html','ver-link'],['guide.html','ver-link2']].forEach(",
      stage_label='城市街道地圖動畫',
      canvas_label='一座小小的立體城市模型：河流穿過城市，三座橋連起六個街區——摩天輪公園、風箏廣場、玻璃燈塔、勇氣之塔、社區花園與老街巷，隨著真實時間從清晨走到夜晚。',
      css_path='tools/map/map.css', engine_path='tools/map/engine.js')
