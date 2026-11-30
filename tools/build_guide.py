#!/usr/bin/env python3
"""從 index.html 產生 guide.html（手繪夜光地圖）。

做法：guide.html = index.html 的全部內容（資料、卡片、日記、信箱、小劇場……完全沿用）
      + 幾處小替換（標題、版本切換連結、多一張底圖畫布）
      + tools/map/map.css（與街道地圖版共用的全螢幕地圖版面）＋ tools/guide/guide.css（手繪夜光地圖自己的樣式）
      + tools/guide/engine.js（平面地圖引擎：白天手繪導覽地圖、夜晚夜之燈光地圖，用同名函式覆寫天際線版的繪製）。
共用的產生流程在 tools/build_common.py。index.html 不會被修改。index.html 更新後，重新執行本腳本即可同步：
    python3 tools/build_guide.py
"""
from build_common import build, VER_OLD, FETCH_OLD

build('guide', 'guide.html',
      title='手繪夜光地圖', h1_sub='手繪夜光地圖',
      ver_old=VER_OLD, fetch_old=FETCH_OLD,
      ver_new='<a class="ver-link" id="ver-link" href="index.html">切換到天際線城市 →</a> <a class="ver-link" id="ver-link2" href="map.html" hidden>切換到街道地圖 →</a>',
      fetch_new="[['index.html','ver-link'],['map.html','ver-link2']].forEach(",
      stage_label='城市手繪夜光地圖動畫',
      canvas_label='一張平面的城市導覽地圖：河流由西向東穿過城市，三座橋把南北六個街區配成三對——風箏廣場、玻璃燈塔、勇氣之塔、摩天輪公園、老街巷與社區花園，市政府在中央橋頭。白天像手繪的散步地圖，天黑後街燈一盞盞亮起，變成夜裡的燈光地圖。',
      css_path=['tools/map/map.css', 'tools/guide/guide.css'], engine_path='tools/guide/engine.js')
