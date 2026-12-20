/* assets/season.js — 節慶裝飾
   為什麼不直接改頁面的 HTML：建置腳本（build_main.py 等）每次都會整份重蓋，
   寫進頁面的裝飾一定會被洗掉——站內搜尋、字型最佳化、全站計數都是這樣掉過的。
   所以這支由 tools/polish_meta.py 每次建置自動掛上，
   而且日期判斷是在瀏覽器端做的，12/26 過了不用回來手動拆。

   想在活動期間以外看效果：在 localhost 上加 ?szdate=2026-12-25 */
(function () {
  var SEASONS = [
    { id: 'xmas', from: '12-18', to: '12-26', mark: '🎄', glyph: ['❄', '❅', '✦'], n: 14 },
    /* 春節的國曆日期每年不同，只能逐年填。初一：2027/02/06、2028/01/26 */
    { id: 'cny', on: { 2027: ['02-03', '02-14'], 2028: ['01-23', '02-02'] }, mark: '🏮', glyph: ['✦', '❁', '✿'], n: 12 }
  ];

  /* 升學工具頁不放飄落的裝飾：高三生在上面算落點、填備審，
     畫面一直有東西在動會看不下去。只留頁首那一個小圖示。 */
  var QUIET = ['/luodian/', '/portfolio/'];

  function today() {
    var d = new Date();
    if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) {
      var m = /[?&]szdate=(\d{4})-(\d{2})-(\d{2})/.exec(location.search);
      if (m) d = new Date(+m[1], +m[2] - 1, +m[3]);
    }
    return { y: d.getFullYear(), md: ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) };
  }

  function pick() {
    var t = today();
    for (var i = 0; i < SEASONS.length; i++) {
      var s = SEASONS[i];
      if (s.from) { if (t.md >= s.from && t.md <= s.to) return s; }
      else if (s.on && s.on[t.y]) { var r = s.on[t.y]; if (t.md >= r[0] && t.md <= r[1]) return s; }
    }
    return null;
  }

  var S = pick();
  if (!S) return;

  var quiet = QUIET.some(function (p) { return location.pathname.indexOf(p) >= 0; });
  var still = quiet || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  function go() {
    var b = document.body;
    if (!b || b.getAttribute('data-season')) return;
    b.setAttribute('data-season', S.id);

    var css = document.createElement('style');
    css.textContent = [
      /* 頁首品牌旁邊的小圖示。用 ::after 不動原本的 HTML，字級跟著品牌走 */
      '.brand::after{content:"' + S.mark + '";margin-left:.4em;font-size:.85em;line-height:1;' +
        'opacity:.9;filter:saturate(.9)}',
      /* 飄落物。pointer-events:none 確保不會擋到任何按鈕；z-index 壓在頁首之下 */
      '.szfall{position:fixed;inset:0;pointer-events:none;z-index:3;overflow:hidden;' +
        'contain:strict}',
      '.szfall i{position:absolute;top:-6vh;color:var(--brass,#a8822a);opacity:.55;' +
        'font-style:normal;will-change:transform;animation:szdrop linear infinite}',
      /* 雪片顏色要在米白(#f6f5f1)和深藍卡片上都看得見，太淺會整片消失 */
      '[data-season="xmas"] .szfall i{color:#8fb0d6;opacity:.7}',
      /* 頂端一條細線，是整個裝飾裡唯一一眼看得出「過節」的東西 */
      '.szline{position:fixed;top:0;left:0;right:0;height:3px;z-index:60;pointer-events:none;' +
        'background:linear-gradient(90deg,#a8822a,#c9a14a 18%,#9e2b2b 50%,#c9a14a 82%,#a8822a)}',
      '[data-season="cny"] .szline{background:linear-gradient(90deg,#9e2b2b,#c9a14a 50%,#9e2b2b)}',
      '@media print{.szline{display:none!important}}',
      '@keyframes szdrop{0%{transform:translate3d(0,0,0) rotate(0)}' +
        '100%{transform:translate3d(var(--sx,10px),112vh,0) rotate(220deg)}}',
      '@media (prefers-reduced-motion:reduce){.szfall{display:none}}',
      '@media print{.szfall{display:none!important}.brand::after{content:""}}'
    ].join('');
    document.head.appendChild(css);

    var line = document.createElement('div');
    line.className = 'szline';
    line.setAttribute('aria-hidden', 'true');
    b.appendChild(line);

    if (still) return;

    var box = document.createElement('div');
    box.className = 'szfall';
    box.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < S.n; i++) {
      var f = document.createElement('i');
      f.textContent = S.glyph[i % S.glyph.length];
      f.style.left = (i * (100 / S.n) + Math.random() * 5).toFixed(1) + '%';
      f.style.fontSize = (9 + Math.random() * 9).toFixed(0) + 'px';
      f.style.animationDuration = (11 + Math.random() * 9).toFixed(1) + 's';
      f.style.animationDelay = '-' + (Math.random() * 18).toFixed(1) + 's';
      f.style.setProperty('--sx', (Math.random() * 70 - 35).toFixed(0) + 'px');
      box.appendChild(f);
    }
    b.appendChild(box);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go);
  else go();
})();
