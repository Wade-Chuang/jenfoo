# -*- coding: utf-8 -*-
"""產生 sitemap.xml 與 robots.txt（給 Google 用的網站地圖）。

用法（在 jenfoo 資料夾下）：
    python tools/build_sitemap.py

規則：
  · 掃全站 *.html，排除 noindex 的頁、以及 demo/ 試玩頁
  · 每頁的 lastmod 只在「正文真的改了」時才往前跳：
    比對 <main> 的內容雜湊，和上一次記在 tools/.sitemap_state.json 的對照。
    head 裡的 meta、結構化資料、CSS 版本號這些不算內容更新——
    Google 的 lastmod 要的是實質改版，整站同一天全部更新反而會讓它不理這個欄位。
  · 首頁 1.0；主要分頁 0.8；教材內頁（漫畫各話等）0.5
  · 目錄下的 index.html 會寫成乾淨網址（例如 /practice/）
新增頁面後重跑這支即可，不需要手動維護清單。
"""
import hashlib
import json
import os
import re
import subprocess
import sys
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = "https://wade-chuang.github.io/jenfoo/"
SKIP_DIRS = {".git", "img", "assets", "pdf", "data", "tools"}
SKIP_FILES = {"count.html", "404.html"}
TOP = 0.8          # 各專區首頁
INNER = 0.5        # 教材內頁


STATE = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".sitemap_state.json")
# 用台灣時間，不要用 UTC：早上做的改動在 UTC 還是前一天，lastmod 會一律早一天
TODAY = datetime.now().strftime("%Y-%m-%d")


def git_date(path):
    """這個檔案最後一次 commit 的日期；沒有 git 就用檔案時間。第一次建表時當起始值。"""
    try:
        out = subprocess.run(["git", "log", "-1", "--format=%cs", "--", path],
                             cwd=ROOT, capture_output=True, text=True, timeout=20)
        d = out.stdout.strip()
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", d):
            return d
    except Exception:
        pass
    ts = os.path.getmtime(os.path.join(ROOT, path))
    return datetime.fromtimestamp(ts).strftime("%Y-%m-%d")


def body_hash(html):
    """只看讀者看得到的正文。<main> 以外的（head、頁首頁尾、script）不算改版。"""
    m = re.search(r"<main\b[^>]*>(.*?)</main>", html, re.S | re.I)
    body = m.group(1) if m else html
    body = re.sub(r"<script\b.*?</script>", "", body, flags=re.S | re.I)
    body = re.sub(r"\s+", " ", body)
    return hashlib.md5(body.encode("utf-8")).hexdigest()[:12]


def load_state():
    try:
        return json.load(open(STATE, encoding="utf-8"))
    except Exception:
        return {}


def content_date(rel, html, state, fresh):
    """正文沒變就沿用上次的日期；變了（或第一次看到這頁）才記今天。"""
    h = body_hash(html)
    prev = state.get(rel)
    if prev and prev.get("h") == h:
        d = prev.get("d") or git_date(rel)
    elif prev:
        d = TODAY                      # 正文真的改了
    else:
        d = git_date(rel)              # 第一次建表，用 commit 日期當起點
    fresh[rel] = {"h": h, "d": d}
    return d


def pages(state, fresh):
    out = []
    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS and not d.startswith(".")]
        for fn in filenames:
            if not fn.endswith(".html") or fn in SKIP_FILES:
                continue
            full = os.path.join(dirpath, fn)
            rel = os.path.relpath(full, ROOT).replace("\\", "/")
            html = open(full, encoding="utf-8", errors="ignore").read()
            if re.search(r'name=["\']robots["\'][^>]*noindex', html):
                continue
            if rel == "index.html":
                url, pri = BASE, 1.0
            elif fn == "index.html":
                url, pri = BASE + rel[:-len("index.html")], TOP
            else:
                url, pri = BASE + rel, INNER
            out.append((url, content_date(rel, html, state, fresh), pri))
    out.sort(key=lambda r: (-r[2], r[0]))
    return out


def main():
    state, fresh = load_state(), {}
    rows = pages(state, fresh)
    xml = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<urlset xmlns="http://www.sitemap.org/schemas/sitemap/0.9">'.replace("sitemap.org", "sitemaps.org")]
    for url, date, pri in rows:
        xml += ["  <url>",
                "    <loc>%s</loc>" % url,
                "    <lastmod>%s</lastmod>" % date,
                "    <priority>%.1f</priority>" % pri,
                "  </url>"]
    xml.append("</urlset>")
    open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8", newline="\n").write("\n".join(xml) + "\n")
    json.dump(fresh, open(STATE, "w", encoding="utf-8"), ensure_ascii=False, indent=0, sort_keys=True)

    robots = ["User-agent: *",
              "Allow: /",
              "",
              "# 瀏覽計數頁不需要收錄",
              "Disallow: /count.html",
              "",
              "Sitemap: " + BASE + "sitemap.xml",
              ""]
    open(os.path.join(ROOT, "robots.txt"), "w", encoding="utf-8", newline="\n").write("\n".join(robots))

    print("sitemap.xml：%d 頁（首頁 1 頁、專區 %d 頁、內頁 %d 頁）"
          % (len(rows), sum(1 for r in rows if r[2] == TOP), sum(1 for r in rows if r[2] == INNER)))
    print("robots.txt：已指向 " + BASE + "sitemap.xml")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
