/* 繁簡切換：遊戲原文都是繁體；選簡體時，畫面上所有文字（網頁元素＋Canvas）即時轉成簡體。
 * 對照表在 lang.js（build_lang.py 產生）。
 * 語言：存檔設定優先；沒設定時依手機／瀏覽器語言（zh-CN、zh-SG、zh-Hans → 簡體）。
 */
(function () {
  'use strict';
  const KEY = 'lanyang_lang';
  let lang = null;
  try { lang = localStorage.getItem(KEY); } catch (e) {}
  if (lang !== 'hans' && lang !== 'hant') {
    const nl = ((navigator.languages && navigator.languages[0]) || navigator.language || '').toLowerCase();
    lang = /^zh-(cn|sg|my|hans)/.test(nl) ? 'hans' : 'hant';
  }
  const CM = window.LANG_T2S || {}, PH = window.LANG_PHRASE || {};
  const keys = Object.keys(PH).sort((a, b) => b.length - a.length);
  const re = keys.length ? new RegExp(keys.join('|'), 'g') : null;
  const conv = s => {
    if (typeof s !== 'string' || !s) return s;
    if (re) s = s.replace(re, m => PH[m]);
    let o = '';
    for (const c of s) o += CM[c] || c;
    return o;
  };
  window.I18N = {
    lang, conv: lang === 'hans' ? conv : s => s,
    set(l) { try { localStorage.setItem(KEY, l); } catch (e) {} location.reload(); },
  };
  if (lang !== 'hans') return;
  document.documentElement.lang = 'zh-Hans';
  // Canvas 文字
  const P = CanvasRenderingContext2D.prototype;
  ['fillText', 'strokeText', 'measureText'].forEach(fn => {
    const orig = P[fn];
    P[fn] = function (t, ...a) { return orig.call(this, conv(String(t)), ...a); };
  });
  // 網頁文字：初次轉換＋之後有任何變動就轉
  const ATTR = ['alt', 'title', 'placeholder', 'aria-label'];
  const fixNode = n => {
    if (n.nodeType === 3) { const v = conv(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; return; }
    if (n.nodeType !== 1 || n.tagName === 'SCRIPT' || n.tagName === 'STYLE') return;
    for (const a of ATTR) if (n.hasAttribute(a)) { const v = n.getAttribute(a), c = conv(v); if (c !== v) n.setAttribute(a, c); }
    for (let c = n.firstChild; c; c = c.nextSibling) fixNode(c);
  };
  const start = () => {
    document.title = conv(document.title);
    fixNode(document.body);
    new MutationObserver(ms => {
      for (const m of ms) {
        if (m.type === 'characterData') fixNode(m.target);
        else if (m.type === 'attributes') fixNode(m.target);
        else m.addedNodes.forEach(fixNode);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
  };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  // 確認視窗、提示等用 alert/confirm 的也轉
  const oa = window.alert; window.alert = m => oa(conv(String(m)));
})();
