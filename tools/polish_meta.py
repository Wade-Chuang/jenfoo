# -*- coding: utf-8 -*-
"""把每一頁缺的基本標籤補齊（可重複執行，有的不會重複加）。

跑過任何一支 build 之後跑這一支就好，它取代了只裝分析碼的 add_analytics.py。

會補的東西：
  1. Google Analytics（GA4 G-NSNBQNLSDN）—— 沒裝的頁面等於完全沒有數據
  2. og:image / og:url / og:title / og:description —— LINE、FB 貼連結才有預覽圖
  3. canonical —— 告訴 Google 哪一個網址才是正本，避免同一頁被當成好幾頁
  4. viewport、theme-color、referrer —— 手機顯示、瀏覽器上緣顏色、瀏覽計數

用法：
    python tools/polish_meta.py          # 檢查並補齊全站
    python tools/polish_meta.py --dry    # 只看會改哪些，不真的改
"""
import hashlib
import json
import os
import re
import sys

GA_ID = "G-NSNBQNLSDN"
SITE = "https://wade-chuang.github.io/jenfoo/"
BRAND = "正賦文理短期補習班"
THEME = "#1b2430"            # CI 深藍，手機瀏覽器上緣會跟著變色
DEFAULT_OG = SITE + "img/og.jpg"

# 這幾頁有自己的分享預覽圖（tools/build_og_images.py 的 TOOLS 產的）。
# 共用一張通用圖時，六頁貼到 LINE 看起來一模一樣，分不出點進去是什麼。
PAGE_OG = {   # 值是 img/og/og-<值>.jpg 的 <值>
    "luodian/index.html": "luodian",
    "luodian/tc.html": "luodian-tc",
    "portfolio/index.html": "portfolio",
    "voc/index.html": "voc",
    "explore/index.html": "explore",
    "apcs/practice/index.html": "apcs",
}

HERE = os.path.dirname(os.path.abspath(__file__))
_CSS = os.path.join(os.path.dirname(HERE), "assets", "site.css")
CSS_V = (hashlib.md5(open(_CSS, "rb").read()).hexdigest()[:8]
         if os.path.exists(_CSS) else "")
ROOT = os.path.dirname(HERE)

GA = """<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=%s"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', '%s');
</script>
""" % (GA_ID, GA_ID)


def page_url(rel):
    """檔案路徑 → 正式網址。資料夾的 index.html 用資料夾網址，不要帶檔名。"""
    rel = rel.replace(os.sep, "/")
    if rel == "index.html":
        return SITE
    if rel.endswith("/index.html"):
        return SITE + rel[:-len("index.html")]
    return SITE + rel


def og_named(name):
    """img/og/og-<name>.jpg 存在就回它的網址，不存在回 None。"""
    if name and os.path.exists(os.path.join(ROOT, "img", "og", "og-%s.jpg" % name)):
        return SITE + "img/og/og-%s.jpg" % name
    return None


def og_image(rel):
    """國中社會漫畫每一冊、升學工具各頁有自己的預覽圖，其他用官網通用圖。"""
    rel = rel.replace(os.sep, "/")
    m = re.match(r"social/([a-z]{3}\d[ab])/", rel)
    if m:
        return og_named(m.group(1)) or DEFAULT_OG
    if rel == "social/index.html":
        return og_named("social") or DEFAULT_OG
    if rel in PAGE_OG:
        return og_named(PAGE_OG[rel]) or DEFAULT_OG
    return DEFAULT_OG


SECTION = {
    "classes": "班別與課程", "teacher": "莊老師", "learn": "學習中心",
    "news": "最新消息", "luodian": "落點分析", "portfolio": "備審小幫手",
    "voc": "技高專業科目", "practice": "線上練習", "quiz": "數學練習卷出題",
    "science": "國中自然", "social": "國中社會", "explore": "學群探索",
    "apcs": "APCS", "videos": "影片", "cards": "圖卡", "search": "站內搜尋",
    "jh-planet": "探險星球", "u": "單元", "tools": "小工具",
}


SOC_SUBJ = {"civ": "公民", "geo": "地理", "his": "歷史"}
SOC_GRADE = {"7a": "國一上", "7b": "國一下", "8a": "國二上",
             "8b": "國二下", "9a": "國三上", "9b": "國三下"}


def seg_name(seg):
    """資料夾名稱 → 看得懂的中文。社會漫畫的 civ7a 這種代號要拆成「公民 國一上」。"""
    if seg in SECTION:
        return SECTION[seg]
    m = re.fullmatch(r"([a-z]{3})(\d[ab])", seg)
    if m and m.group(1) in SOC_SUBJ and m.group(2) in SOC_GRADE:
        return "%s %s" % (SOC_SUBJ[m.group(1)], SOC_GRADE[m.group(2)])
    return seg


def breadcrumb_ld(rel, title):
    """產生 BreadcrumbList：Google 搜尋結果會把路徑顯示成「正賦文理 › 學習中心 › …」，
    比一長串網址好認，也讓第二層的頁面有機會拿到 sitelink。首頁本身不需要。

    最後一層一律用頁面標題的第一段，不要用資料夾名字——apcs/practice/ 用資料夾會
    變成「APCS › 線上練習」，跟站上另一個「線上練習」撞名。"""
    rel = rel.replace(os.sep, "/")
    parts = rel.split("/")
    if parts[0] in ("index.html", "404.html", "count.html"):
        return ""
    leaf = (title or "").split("｜")[0].strip()
    folders = parts[:-1]
    if parts[-1] == "index.html":      # 資料夾首頁：最後一層就是這個資料夾本身
        folders = folders[:-1]
    items, acc = [{"name": "首頁", "item": SITE}], ""
    for seg in folders:
        acc += seg + "/"
        items.append({"name": seg_name(seg), "item": SITE + acc})
    if leaf:
        items.append({"name": leaf, "item": page_url(rel)})
    if len(items) < 2:
        return ""
    return json.dumps({
        "@context": "https://schema.org", "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": i + 1, "name": it["name"], "item": it["item"]}
            for i, it in enumerate(items)]}, ensure_ascii=False)


def esc(s):
    return s.replace("&", "&amp;").replace('"', "&quot;").replace("<", "&lt;")


def grab(html, pattern):
    m = re.search(pattern, html, re.I | re.S)
    return m.group(1).strip() if m else ""


def fix(path):
    rel = os.path.relpath(path, ROOT)
    html = open(path, encoding="utf-8", errors="ignore").read()
    added = []

    # 0. 樣式檔加上內容版本號。沒有的話，回訪的人會一直用瀏覽器快取裡的舊 CSS，
    #    改好的版面要等他們的快取自己過期才看得到。
    if CSS_V:
        new, n = re.subn(r'(href="[^"]*assets/site\.css)(\?v=[a-f0-9]+)?"',
                         r'\1?v=%s"' % CSS_V, html)
        if n and new != html:
            html = new
            added.append("site.css 版本號")

    # 1. 分析碼：接在 <head> 後面，越早越好
    #    count.html 例外：它是每頁用隱藏 iframe 載入的計數器，不是給人看的頁面。
    #    裝 GA 的話每一次真實瀏覽都會多記一筆它的瀏覽，GA 總量被灌水一倍，
    #    count.html 還會變成「最熱門頁面」。
    if GA_ID not in html and os.path.basename(rel) != "count.html":
        m = re.search(r"<head[^>]*>", html, re.I)
        if not m:
            return rel, ["沒有 head，跳過"], html, False
        html = html[:m.end()] + "\n" + GA + html[m.end():]
        added.append("GA")

    title = grab(html, r"<title>(.*?)</title>")
    desc = grab(html, r'<meta\s+name="description"\s+content="(.*?)"')
    url = page_url(rel)
    img = og_image(rel)

    # og:image 只在「目前寫的是通用圖、而這一頁已經有專屬圖」時才換。
    # 不能一律覆寫：apcs/、practice/、quiz/、social/ 各自有手做的 og.jpg，會被蓋掉。
    if img != DEFAULT_OG:
        pat = r'(<meta\s+property="og:image"\s+content=")(.*?)(")'
        m = re.search(pat, html, re.I | re.S)
        if m and m.group(2) == DEFAULT_OG:
            html = html[:m.start()] + m.group(1) + img + m.group(3) + html[m.end():]
            added.append("og:image（換成專屬圖）")

    # 改過標題或說明之後，分享預覽的 og 也要跟著換，否則 LINE 上還是舊的
    for prop, want in (("og:title", title), ("og:description", desc)):
        if not want:
            continue
        pat = r'(<meta\s+property="%s"\s+content=")(.*?)(")' % prop
        m = re.search(pat, html, re.I | re.S)
        if m and m.group(2) != esc(want):
            html = html[:m.start()] + m.group(1) + esc(want) + m.group(3) + html[m.end():]
            added.append(prop + "（更新）")

    # 2. head 裡缺什麼就補什麼
    block = []
    def need(mark, line):
        if mark not in html:
            block.append(line)
            added.append(mark.split('"')[1] if '"' in mark else mark)

    need('name="viewport"',
         '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">')
    need('name="referrer"',
         '<meta name="referrer" content="no-referrer-when-downgrade">')
    need('name="theme-color"', '<meta name="theme-color" content="%s">' % THEME)
    need('property="og:type"', '<meta property="og:type" content="website">')
    need('property="og:site_name"',
         '<meta property="og:site_name" content="%s">' % BRAND)
    if title:
        need('property="og:title"',
             '<meta property="og:title" content="%s">' % esc(title))
    if desc:
        need('property="og:description"',
             '<meta property="og:description" content="%s">' % esc(desc))
    need('property="og:image"',
         '<meta property="og:image" content="%s">\n'
         '<meta property="og:image:width" content="1200">'
         '<meta property="og:image:height" content="630">' % img)
    # noindex 的頁面（404）不給 canonical／og:url，免得又叫 Google 不要收錄、又指一個正本
    if 'name="robots"' not in html or "noindex" not in html:
        need('property="og:url"', '<meta property="og:url" content="%s">' % url)
        need('rel="canonical"', '<link rel="canonical" href="%s">' % url)
    need('property="og:locale"', '<meta property="og:locale" content="zh_TW">')
    need('name="twitter:card"',
         '<meta name="twitter:card" content="summary_large_image">')
    crumb = breadcrumb_ld(rel, title)
    if crumb:
        need('"BreadcrumbList"',
             '<script type="application/ld+json">%s</script>' % crumb)

    if block:
        # 有些頁面沒寫 </head>（瀏覽器容忍，但要有個插入點），
        # 就退而求其次插在 <body> 或第一個 <style> 之前。
        m = None
        for pat in (r"</head>", r"<body\b", r"<style\b"):
            m = re.search(pat, html, re.I)
            if m:
                break
        if not m:
            return rel, ["找不到 head 結尾，跳過"], html, False
        html = html[:m.start()] + "\n".join(block) + "\n" + html[m.start():]

    # 2.5 字型樣式表不要擋住畫面繪製
    #     Google Fonts 的 css2 樣式表光自己就 170KB（中文字型要展開 552 個 unicode 子集），
    #     而 <link rel=stylesheet> 會擋住繪製——學生點 LINE 連結進來要等它下載完才看得到東西。
    #     tools/optimize_fonts.py 早就修過一次，但各產生器重建頁面時會把它洗回舊寫法
    #     （2026-12-10 實測：首頁、班別課程、莊老師、出題、練習等 13 個最重要的落地頁都被洗掉）。
    #     搬進這支每次都會跑的流程，才不會再漏。外觀完全不變：本來就有 display=swap。
    try:
        import optimize_fonts as _of
        if "fonts.googleapis.com/css2" in html and _of.MARK not in html:
            _m = _of.FONT.search(html)
            if _m:
                _href = _m.group(1) or _m.group(2)
                html = html[:_m.start()] + ('<link rel="stylesheet" href="%s" media="print" onload="this.media=\'all\'">\n<noscript><link rel="stylesheet" href="%s"></noscript>' % (_href, _href)) + html[_m.end():]
                added.append("字型不擋畫面")
            if "fonts.gstatic.com" not in html:
                _i = html.find("<link")
                if _i < 0:
                    _i = html.find("<head")
                    _i = html.find(">", _i) + 1 if _i >= 0 else 0
                html = html[:_i] + _of.PRECONNECT + html[_i:]
                added.append("preconnect")
    except Exception as _e:
        print("   字型最佳化跳過：", _e)

    # 3. 全站累計瀏覽：total.js 會開一個隱藏的 count.html，count.html 自己的
    #    瀏覽次數就是整站總數。原本只有 20 頁載它，等於 148 頁裡有 128 頁的
    #    瀏覽從來沒被算進「正賦全站累計」，公開顯示的數字長期嚴重低估。
    #    這裡只補載入，不動任何頁面的外觀——total.js 找不到 #brandTotal 就不顯示，
    #    但隱藏 iframe 照樣會把這一次瀏覽算進去。
    #    count.html 自己不能載（會變成無限巢狀 iframe）；404 是 noindex 的錯誤頁，跳過。
    base = os.path.basename(rel)
    if "total.js" not in html and base not in ("count.html", "404.html"):
        up = "../" * (len(rel.replace(os.sep, "/").split("/")) - 1)
        tag = '<script src="%stotal.js"></script>' % up
        m = None
        for pat in (r"</footer>", r"</body>"):
            for mm in re.finditer(pat, html, re.I):
                m = mm
            if m:
                break
        if m:
            html = html[:m.start()] + tag + chr(10) + html[m.start():]
            added.append("全站累計計數")

    return rel, added, html, bool(added)


def main(dry):
    changed = clean = 0
    counts = {}
    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = [d for d in dirnames if not d.startswith(".")]
        for fn in sorted(filenames):
            if not fn.endswith(".html"):
                continue
            p = os.path.join(dirpath, fn)
            rel, added, html, dirty = fix(p)
            if not dirty:
                clean += 1
                continue
            for a in added:
                counts[a] = counts.get(a, 0) + 1
            if not dry:
                open(p, "w", encoding="utf-8", newline="").write(html)
            changed += 1
            if changed <= 12:
                print("  %-34s ← %s" % (rel, "、".join(added)))
    if changed > 12:
        print("  …另外還有 %d 頁" % (changed - 12))
    print()
    print("補過 %d 頁，本來就齊全的 %d 頁%s" % (changed, clean, "（--dry 沒有真的寫入）" if dry else ""))
    if counts:
        print("\n補了什麼：")
        for k, v in sorted(counts.items(), key=lambda kv: -kv[1]):
            print("  %-22s %d 頁" % (k, v))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main("--dry" in sys.argv)
