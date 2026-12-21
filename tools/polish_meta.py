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
import subprocess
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


def put_last(html, tag, anchors):
    """把 tag 插在最後一個 anchor 之前；都找不到就接在檔尾。

    出題頁（quiz/index.html）整份沒有 <body>／</body>（HTML5 容許省略），
    只認 </body> 的話會靜靜地漏掉它——而它是最多人用的頁面之一。
    """
    for pat in anchors:
        m = None
        for mm in re.finditer(pat, html, re.I):
            m = mm
        if m:
            return html[:m.start()] + tag + chr(10) + html[m.start():]
    return html.rstrip() + chr(10) + tag + chr(10)


_SEARCH_VER = None


_VER_CACHE = {}


def file_ver(path):
    """檔案內容的 md5 前 8 碼，當網址上的版本戳。
    全站只用這一套算法：之前 site.css 用 md5、stamp.py 用 crc32，
    兩邊都往同一個 ?v= 寫，每次建置就互相覆蓋、來回改個不停。"""
    if path not in _VER_CACHE:
        try:
            with open(path, "rb") as f:
                _VER_CACHE[path] = hashlib.md5(f.read()).hexdigest()[:8]
        except OSError:
            _VER_CACHE[path] = None
    return _VER_CACHE[path]


def search_ver():
    """assets/search.js 的版本戳。走 file_ver() 以免和 restamp() 算出不同值互相覆蓋。"""
    return file_ver(os.path.join(ROOT, "assets", "search.js")) or ""


def restamp(html, page_path):
    """把頁面上所有本站 js/css 的 ?v= 換成該檔案現在的 crc32。

    為什麼要自動做：tools/stamp.py 是手動工具，要自己把檔名一個一個列出來。
    2026-12-13 實測統測落點頁有六支（union_data、apply_data、tc_app、tc_stage2、
    tc_fav、tc_report）內容早就改了、版本戳卻還是舊的——回訪的人一直拿到瀏覽器
    快取裡的舊檔，而且前端不會報任何錯，只是行為停在舊版。
    這種「要記得跑」的東西一律改成每次建置自動做。
    """
    base = os.path.dirname(page_path)
    n = 0

    def sub(m):
        nonlocal n
        url, ver = m.group(1), m.group(2)
        if url.startswith(("http", "//", "data:")):
            return m.group(0)
        v = file_ver(os.path.normpath(os.path.join(base, url)))
        if not v:
            return m.group(0)
        if ver == "?v=" + v:
            return m.group(0)
        n += 1
        return 'src="%s?v=%s"' % (url, v) if m.group(0).startswith("src") else 'href="%s?v=%s"' % (url, v)

    html = re.sub(r'src="([^"?]+\.js)(\?v=[0-9a-f]+)?"', sub, html)
    html = re.sub(r'href="([^"?]+\.css)(\?v=[0-9a-f]+)?"', sub, html)
    return html, n


def fix(path):
    rel = os.path.relpath(path, ROOT)
    html = open(path, encoding="utf-8", errors="ignore").read()
    added = []

    # 版本戳統一在最後由 restamp() 處理（涵蓋所有本站 js/css），
    # 原本這裡只管 site.css 的那一段已經併進去了。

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

    # 改過標題或說明之後，分享預覽的 og 也要跟著換，否則 LINE 上還是舊的。
    # 例外：頁面自己寫了 <!--og-keep-->（分享文字故意和標題不一樣，
    # 像 xmas/ 轉傳頁的預覽要帶表情符號、要比 SEO 標題熱鬧）就不要動它。
    # 2026-12-21：這支工具原本會無條件覆寫，把別人寫好的預覽文字吃掉。
    for prop, want in (() if "<!--og-keep-->" in html else
                       (("og:title", title), ("og:description", desc))):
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
        html = put_last(html, tag, (r"</footer>", r"</body>"))
        added.append("全站累計計數")

    # 4. 站內搜尋（右上角放大鏡）
    #    assets/search.js 會自己在 header.top 的選單旁長出一顆放大鏡，點了開全螢幕搜尋。
    #    2026-12-09 從原始檔重建時，13 個最重要的落地頁（首頁、班別課程、莊老師、學習中心、
    #    最新消息、出題、練習、影片、自然、社會、APCS、圖卡、技高）的這一行全部被洗掉——
    #    和字型最佳化被洗掉的是同一批頁面、同一個原因。148 頁裡只剩 9 頁還找得到搜尋。
    #    判斷依據是頁首的 class：top 或 topbar 才是主要頁面，放大鏡才有地方掛。
    #    （出題頁用的是 topbar，只認 top 的話剛好漏掉它——它是最多人用的頁之一。
    #      社會／自然的 108 頁章節頁是 cover、18 頁分冊首頁是 hero，本來就沒有搜尋，不動。）
    if "assets/search.js" in html:
        # 已經有了就只把版本戳更新成檔案的 crc32。改過比對規則卻沒換網址的話，
        # 回訪的人會一直拿瀏覽器裡那份舊的。404 與隱藏計數頁沒有 class="top"，
        # 但同樣要跟著換版本，所以這一段放在外面。
        before = html
        html = re.sub(r'(src="[^"]*assets/search\.js)(\?v=[0-9a-f]+)?"',
                      r'\1?v=%s"' % search_ver(), html)
        if html != before:
            added.append("搜尋版本戳")
    elif re.search(r'<header[^>]*class="(top|topbar)"', html):
        up = "../" * (len(rel.replace(os.sep, "/").split("/")) - 1)
        if True:
            tag = '<script src="%sassets/search.js?v=%s" defer></script>' % (up, search_ver())
            html = put_last(html, tag, (r"</body>",))
            added.append("站內搜尋")


    # 5. 節慶裝飾（assets/season.js）
    #    聖誕／春節期間，頁首品牌旁多一個小圖示、畫面飄幾片雪。
    #    日期判斷在瀏覽器端做，活動一過自己消失，不用回來手動拆。
    #    為什麼不寫進頁面的 HTML：建置腳本每次都整份重蓋，寫進去一定被洗掉。
    #    練習站（practice/）跳過——它自己有一套節慶活動系統，含限定陀螺和徽章，
    #    兩邊都下雪會疊在一起。count.html 是隱藏計數器、404 是錯誤頁，都不裝飾。
    relp = rel.replace(os.sep, "/")
    if ("assets/season.js" not in html
            and os.path.basename(rel) not in ("count.html", "404.html")
            # 練習站和聖誕頁各自已經有整套的節慶畫面（練習站有自己的活動系統、
            # 聖誕頁是整頁夜景加自己的雪），再蓋一層全站裝飾只會打架
            and not relp.startswith("practice/")
            and not relp.startswith("xmas/")):
        up = "../" * (len(relp.split("/")) - 1)
        tag = '<script src="%sassets/season.js" defer></script>' % up
        html = put_last(html, tag, (r"</body>",))
        added.append("節慶裝飾")

    html, _nv = restamp(html, path)
    if _nv:
        added.append("版本戳 %d 支" % _nv)

    return rel, added, html, bool(added)


def run_block_tools(dry):
    """先把兩塊「後處理區塊」補回來，再做下面逐頁的補強。

    為什麼放在這裡：build_related.py（其他免費資源）和 build_handout_card.py
    （加 LINE 領免費講義）原本是兩支要自己記得跑的工具。2026-12-20 重建練習站
    （正賦線上練習/build.py）之後，practice/index.html 的這兩塊整個不見了——
    和站內搜尋、字型、全站計數、版本戳掉的是同一個原因：原始檔裡本來就沒有，
    全靠後處理加上去，而後處理沒有每次都跑。

    ⚠ 順序不能反：build_handout_card 會把自己的區塊插在 <!--related--> 前面，
    related 還沒建立的話它只能退回 footer 前面，兩塊的上下關係就顛倒了。
    """
    if dry:
        print("  （--dry 跳過區塊工具）")
        return
    for name in ("build_related.py", "build_handout_card.py"):
        r = subprocess.run([sys.executable, os.path.join(ROOT, "tools", name)],
                           cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace")
        if r.returncode:
            print("   %s 失敗：%s" % (name, (r.stderr or "").strip()[:200]))
        else:
            n = len([l for l in (r.stdout or "").splitlines() if l.strip() and not l.startswith("－")])
            print("  %-26s 處理 %d 頁" % (name, n))


def run_sitemap(dry):
    """最後重建 sitemap.xml（和 robots.txt）。

    為什麼也放進來：build_sitemap.py 原本同樣是「要自己記得跑」的工具，
    結果 12/20 上線的 xmas/ 整頁都沒被收進 sitemap，Google 不知道有這一頁。
    這是第八次踩到同一個坑，規則不變：會忘記跑的就併進一定會跑的流程。

    ⚠ 一定要放在逐頁補強「之後」：新頁面要先存在、區塊要先補好，
    sitemap 的頁面清單和 <main> 內容雜湊才算得準。
    """
    if dry:
        print("  （--dry 跳過 sitemap）")
        return
    r = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "build_sitemap.py")],
                       cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode:
        print("  build_sitemap.py 失敗：%s" % (r.stderr or "").strip()[:200])
    else:
        for line in (r.stdout or "").splitlines():
            if line.strip():
                print("  " + line.strip())


def main(dry):
    run_block_tools(dry)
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
    print()
    run_sitemap(dry)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main("--dry" in sys.argv)
