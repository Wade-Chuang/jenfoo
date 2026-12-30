/* 百鬼守夜人・主線《守夜算經》
 * 故事：鬼門的鎖是一本書。書被撕成八頁，散到八個有夜市燈火的地方；鬼怪是「算錯了、卻沒有訂正的題目」變成的。
 * 每一關守著一頁＝一個解題好習慣。以後加新東西，要能用這條主線解釋，說不通的不加。
 * 場景 set：sky（首頁大圖）、temple（廟口）、book（經書）、tear（書頁飛散）、ghosts（鬼怪）
 */
window.Story = (() => {
  'use strict';
  const A = k => `assets/web/${k}.webp`, $ = i => document.getElementById(i);
  let H = null; // 遊戲給的：{ save(), persist(), sfx(name), hero() }

  // 八頁經書：畫面是 assets/web/book_1~8.webp（美術原檔/經書/build_book.py 產生，改字去那裡改）；a＝給報讀軟體的文字
  const PAGES = [
    { at: '台灣', t: '數字要抄對', a: '題目 63，抄成 36。63 才對！' },
    { at: '香港', t: '一步一步寫', a: '3 ＋ 4 × 2 ＝ 3 ＋ 8 ＝ 11' },
    { at: '澳門', t: '符號要看清', a: '5 − (−3) ＝ 5 ＋ 3 ＝ 8', el: 1 },
    { at: '南洋', t: '括號不能忘', a: '2 × (3 ＋ 4) ＝ 2 × 7 ＝ 14' },
    { at: '上海', t: '單位要統一', a: '1 公尺 ＋ 20 公分 ＝ 120 公分' },
    { at: '北京', t: '題目要讀完', a: '筆 10 元買 3 枝，付 50 元，找回 20 元' },
    { at: '西安', t: '算完要驗算', a: '84 ÷ 7 ＝ 12，驗算 12 × 7 ＝ 84' },
    { at: '鬼門關', t: '錯了就訂正', a: '算錯不可怕，不敢訂正才可怕。' },
  ];
  const NO = '一二三四五六七八';

  // 每一格 set＝場景圖 assets/web/sc_<set>.webp，每張只用一次、不重複（莊老師要求：每個場景獨一無二）
  const Z = '守書人・莊老';
  const PROLOGUE = [
    { set: 'p1', say: ['鬼門上有一道鎖。', '鎖住它的不是鐵，是一本書，', '叫做《守夜算經》。'] },
    { set: 'p2', say: ['中元節那晚，黑風把書撕成八頁，', '吹到八個有夜市燈火的地方。', '鎖，開了。'] },
    { set: 'p3', say: ['從鬼門跑出來的，', '都是「算錯了，卻沒有人訂正」的題目。', '放久了，就變成鬼。'] },
    { set: 'p4', who: 'zhuang', name: Z, say: ['我找你很久了。', '打鬼靠你的腳，收鬼靠你的腦。', '走，我們去把八頁找回來！'] },
  ];
  // 各關：a＝開場場景、b＝魔王登場、z＝莊老的話、boss＝打鬥時魔王喊的、after＝拿到書頁時的旁白
  const ch = (id, name, a, b, z, boss, after) => ({ open: [{ set: 'a' + id, say: a }, { set: 'b' + id, name, evil: 1, say: b }, { set: 'c' + id, who: 'zhuang', name: Z, say: z }], boss, after });
  const CH = {
    1: ch(1, '青燐鬼將', ['鞭炮聲剛停。', '廟口的燈，一盞一盞暗了下來。'], ['嘻嘻……這個 6，我把它轉過來變成 9。', '反正你們抄題目，從來不看第二眼！'], ['第一頁就在牠手上。', '守住這裡，等牠現身，把書頁拿回來！'],
      '「6 還是 9？你有看清楚嗎？」', '青燐鬼將散去的時候，小聲說了一句：「其實我……只是一題抄錯數字的題目。」'),
    2: ch(2, '赤焰鬼將', ['香港的老街，全是石階。', '有人一次跳三階，人就不見了。'], ['寫那麼多步驟做什麼？', '跳過去！直接寫答案，多快啊！'], ['跳得快，摔得也快。', '一階一階走，我們上去找牠！'],
      '「中間那幾步，省略！」', '赤焰鬼將燒成灰之前說：「我本來……就差一步，就算對了。」'),
    3: ch(3, '胭脂鬼將', ['澳門的老城，飄著蛋撻香。', '牆上的影子，半邊笑，半邊哭。'], ['正的、負的，看起來不都一樣？', '我把面具一轉，你就分不出來了！'], ['牠最怕人家看清楚。', '先看符號，再動手！'],
      '「你看到的，是加，還是減？」', '胭脂鬼將拿下面具，終於笑了：「原來，有人願意看清楚我。」'),
    4: ch(4, '翠影鬼將', ['南洋的夜，又熱又濕。', '燈籠一盞一盞裂成兩半，少了另一邊。'], ['左邊的括號我拿走了！', '這下誰先算、誰後算，大家一起亂！'], ['括號裡的是一家人，不能拆散。', '去把另一半找回來！'],
      '「先算誰？隨便啦！」', '翠影鬼將把兩半燈籠合起來，燈又亮了：「一家人，回家了。」'),
    5: ch(5, '冰魄鬼將', ['上海的弄堂，水漫到了腳踝。', '月光下，有一把永遠擺不平的秤。'], ['一公尺，加二十公分，等於二十一……', '我算了一百年，為什麼秤還是歪的？'], ['牠不是壞，牠是單位沒有換。', '幫牠把秤擺平吧！'],
      '「二十一……還是二十一……」', '秤，終於平了。冰魄鬼將流下眼淚：「原來要先換成一樣的。」'),
    6: ch(6, '霜白鬼將', ['北京下雪了，胡同裡沒有聲音。', '守門的石獅子，少了一隻。'], ['題目太長了，我看一半就夠了！', '後面寫什麼？不重要！'], ['牠閉著一隻眼睛，所以只看到一半。', '叫牠把眼睛張開！'],
      '「後面的字，不用看！」', '霜白鬼將張開另一隻眼睛：「原來後面還有一句……我等了這麼久。」'),
    7: ch(7, '熔金鬼將', ['西安的城牆下，烤串的煙還沒散。', '地底下，有一整隊士兵醒了過來。'], ['我打仗從來不回頭！', '算完就交卷，檢查什麼！'], ['牠手上就有一面鏡子，卻從來沒照過。', '讓牠回頭看一眼！'],
      '「交卷！不准檢查！」', '熔金鬼將舉起鏡子，看見自己寫錯的那一行：「只要回頭看一眼……就好了。」'),
    8: ch(8, '魍神王', ['老榕樹下，就是鬼門關。', '七頁經書都在發光，只差最後一頁。'], ['很久以前，我也是守夜人。', '我算錯了一步，不敢告訴任何人。', '現在，誰都別想看見那一頁！'], ['原來是你……第一位守夜人。', '這一次，我們不是來打倒你的。', '我們是來陪你訂正的。'],
      '「不准看！不准看我的錯！」', '最後一頁上，是一題算錯的題目。那一步，被塗黑了好多好多次。'),
  };
  const ENDING = [
    { set: 'e1', name: Z, say: ['來，把錯的那一步圈起來。', '再寫一次。慢慢來，我陪你。'] },
    { set: 'e2', say: ['魍神王的手，抖了一下。', '他寫下新的一步，也寫下了自己的名字。', '鬼王不見了，那裡站著一位守夜人。'] },
    { set: 'e3', say: ['鬼門關上了，天亮了。', '《守夜算經》最後多了一行字：', '「算錯不可怕，不敢訂正才可怕。」'] },
  ];

  const st = () => { const s = H.save(); return s.story || (s.story = {}); };
  const has = id => { const s = H.save(); return !!((s.pages || {})[id] || (s.stageClears || {})[id]); };
  const count = () => PAGES.filter((_, i) => has(i + 1)).length;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const img = (k, cls) => { const e = el('img', cls); e.src = /\//.test(k) ? k : A(k); e.alt = ''; return e; };

  /* ---------- 劇情畫面 ---------- */
  let list = [], at = 0, done = null, t0 = 0, shown = 0, timers = [];
  const kept = {}, SC = p => A('sc_' + p.set);
  function scene(p) {
    const s = $('tlScene'), b = el('div', 'st-bg'), k = el('div', 'st-bk'); s.innerHTML = ''; b.style.backgroundImage = k.style.backgroundImage = `url(${SC(p)})`; s.appendChild(k); s.appendChild(b); // st-bk：橫拿時右半邊的暗底
    if (p.who) { s.appendChild(img(H.hero(), 'st-hero')); s.appendChild(img('hero_' + p.who, 'st-who')); }
    const nx = list[at + 1]; if (nx) new Image().src = SC(nx); // 先把下一張載好，換頁不會閃黑
  }
  function show() {
    const p = list[at]; t0 = performance.now(); timers.forEach(clearTimeout); timers = []; scene(p);
    $('tlName').textContent = p.name || ''; $('tlName').style.display = p.name ? '' : 'none';
    const box = $('tlText'); box.innerHTML = ''; shown = 0;
    p.say.forEach((t, i) => { const d = el('div', '', t); box.appendChild(d); timers.push(setTimeout(() => { d.classList.add('on'); shown = i + 1; }, 250 + i * 900)); });
    $('tlDots').innerHTML = ''; list.forEach((_, i) => $('tlDots').appendChild(el('i', i === at ? 'on' : '')));
    $('tlNext').textContent = at === list.length - 1 ? (done && done.label) || '開始守夜' : '繼續 ›';
    H.sfx(p.evil ? 'boss' : 'card'); $('tlName').classList.toggle('evil', !!p.evil);
  }
  function next(ev) {
    if (!api.open || (ev && ev.isTrusted && performance.now() - t0 < 300)) return;
    const p = list[at]; if (shown < p.say.length) { timers.forEach(clearTimeout); [...$('tlText').children].forEach(d => d.classList.add('on')); shown = p.say.length; return; } // 先把字補完，再按才換頁
    if (++at >= list.length) close(); else show();
  }
  function close() { if (!api.open) return; api.open = false; timers.forEach(clearTimeout); $('storyBox').classList.remove('show'); const f = done && done.fn; done = null; if (f) f(); }
  function run(panels, fn, label) { if (!panels.length) return fn && fn(); list = panels; at = 0; done = { fn, label }; api.open = true; $('storyBox').classList.add('show'); show(); }

  /* ---------- 經書：全螢幕翻頁（右邊裝訂，書頁往右翻） ---------- */
  let cur = 0, mode = '', pgDone = null, busy = 0, bt = 0;
  const src = i => { const m = H.save().settings.math; return i === 0 ? 'book_cover' : !has(i) ? 'book_lost' : 'book_' + i + (PAGES[i - 1].el && (!m || m === 'el') ? 'e' : ''); };
  function leaf(i) {
    const d = el('div', 'bk-leaf' + (i && !has(i) ? ' lost' : '')), m = img(src(i)); d.appendChild(m); d.dataset.i = i;
    if (i && !has(i)) { const w = el('div', 'bk-lost'); w.appendChild(el('small', '', '此頁流落')); w.appendChild(el('b', '', PAGES[i - 1].at)); d.appendChild(w); m.alt = '還沒找回的書頁，在' + PAGES[i - 1].at; }
    else m.alt = i ? `第${NO[i - 1]}頁　${PAGES[i - 1].t}：${PAGES[i - 1].a}` : '守夜算經封面';
    return d;
  }
  function side() { // 橫拿：右邊把朱批放大
    const z = $('bkZoom'), i = cur, ok = i && has(i); z.className = ok ? 'on' : ''; z.style.backgroundImage = ok ? `url(${A(src(i))})` : '';
    $('bkCap').textContent = i === 0 ? (count() === 8 ? '八頁都找回來了！' : `找回 ${count()} 頁，還有 ${8 - count()} 頁散落在外面`) + '　滑一下就翻頁' : ok ? '' : `打倒${PAGES[i - 1].at}的鬼王，才能找回這一頁`;
    [...$('bkSeals').children].forEach((b, k) => { b.className = (has(k + 1) ? 'got' : '') + (k + 1 === i ? ' cur' : ''); });
    $('bkPrev').disabled = i === 0; $('bkNext').disabled = i === 8;
  }
  function preload() { [cur, cur + 1, cur - 1].forEach(i => { if (i >= 0 && i <= 8) new Image().src = A(src(i)); }); }
  function turn(to) {
    if (mode !== 'book' || to < 0 || to > 8 || to === cur || performance.now() < busy) return; busy = performance.now() + 330;
    const st = $('bkStage'), old = st.lastElementChild, fwd = to > cur, nw = leaf(to); [...st.children].forEach(c => { if (c !== old) c.remove(); });
    if (fwd) { st.insertBefore(nw, old); old.classList.add('out'); } else { nw.classList.add('in'); st.appendChild(nw); }
    cur = to; clearTimeout(bt); bt = setTimeout(() => { [...st.children].forEach(c => { if (c !== nw) c.remove(); }); nw.classList.remove('in'); }, 520); H.sfx('card'); side(); preload();
  }
  function openBox(m, i) {
    mode = m; cur = i; const s = $('bkStage'); s.innerHTML = ''; s.appendChild(leaf(i)); clearTimeout(bt); $('bkBox').className = 'modal show m-' + m; side(); preload();
  }
  function book(i) { pgDone = null; $('bkOk').textContent = '合上經書'; $('bkAfter').textContent = ''; openBox('book', typeof i === 'number' ? i : 0); H.sfx('card'); }
  function page(id, fn) { // 過關：書頁飛回來，蓋上「收鬼入卷」大印
    pgDone = fn; const c = CH[id]; $('bkAfter').textContent = c && c.after || `第${NO[id - 1]}頁，找回來了。`; $('bkOk').textContent = `收進經書（${count()} / 8）`; openBox('page', id); t0 = performance.now();
    const k = img('book_seal', 'bk-stamp'); $('bkStage').lastElementChild.appendChild(k); timers.push(setTimeout(() => H.sfx('boom'), 1150)); H.sfx('chest');
  }
  function shut() { if (!mode || (mode === 'page' && performance.now() - t0 < 500)) return; mode = ''; $('bkBox').className = 'modal'; const f = pgDone; pgDone = null; if (f) f(); }

  const api = {
    open: false, PAGES, CH, PROLOGUE, ENDING, NO, has, count, book, page, turn, shut, next, skip: close, get at() { return cur; }, get mode() { return mode; },
    init(h) {
      H = h;
      $('storyBox').addEventListener('click', e => { if (e.target.id !== 'tlSkip') next(e); });
      $('tlSkip').onclick = e => { e.stopPropagation(); close(); };
      $('bkOk').onclick = shut; $('bkPrev').onclick = () => turn(cur - 1); $('bkNext').onclick = () => turn(cur + 1);
      for (let i = 1; i <= 8; i++) { const b = el('button', '', NO[i - 1]); b.type = 'button'; b.setAttribute('aria-label', `第${NO[i - 1]}頁`); b.onclick = () => turn(i); $('bkSeals').appendChild(b); }
      let sx = 0, sy = 0, sd = 0; const sg = $('bkStage'); // 手指左右滑，或直接點書頁左右半邊
      sg.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; sd = 1; });
      addEventListener('pointerup', e => { if (!sd) return; sd = 0; if (mode !== 'book') return; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) turn(cur + (dx > 0 ? 1 : -1)); else if (Math.hypot(dx, dy) < 10) { const r = sg.getBoundingClientRect(); turn(cur + (cur && e.clientX > r.left + r.width / 2 ? -1 : 1)); } });
      sg.addEventListener('pointercancel', () => { sd = 0; });
      document.addEventListener('keydown', e => { if (!mode || api.open) return; if (e.code === 'ArrowLeft') turn(cur + 1); else if (e.code === 'ArrowRight') turn(cur - 1); else if (/^(Escape|Enter|Space)$/.test(e.code)) { if (!e.repeat) shut(); } else return; e.preventDefault(); e.stopImmediatePropagation(); }, true);
      $('bkReplay').onclick = () => { const i = cur; shut(); run(!i || !(has(i) || st()[i]) ? PROLOGUE : CH[i].open.concat(i === 8 && has(8) ? ENDING : []), () => book(i), '回到經書'); }; // 封面＝重看開場，翻到哪一頁就重看那一關
      document.addEventListener('keydown', e => { if (!api.open || e.repeat) return; if (e.code === 'Escape') close(); else if (/^(Enter|Space|ArrowRight)$/.test(e.code)) next(); else return; e.preventDefault(); e.stopImmediatePropagation(); }, true);
    },
    preload(id) { // 按「開始守夜」之前先把這一關的劇情圖抓好
      const s = st(), l = (s.pro ? [] : PROLOGUE).concat(CH[id] && !s[id] ? CH[id].open : []); if (!l.length) return;
      const q = [...new Set(l.map(SC).concat(A('hero_zhuang')))].filter(u => !kept[u]), nx = () => { const u = q.shift(); if (!u) return; const i = kept[u] = new Image(); i.onload = i.onerror = nx; i.src = u; }; nx(); nx();
    },
    need: id => !st().pro || !!(CH[id] && !st()[id]),
    play(id, fn) {
      const s = st(), l = (s.pro ? [] : PROLOGUE).concat(CH[id] && !s[id] ? CH[id].open : []); s.pro = 1; if (CH[id]) s[id] = 1; H.persist(); run(l, fn);
    },
    // 過關：第一次拿到這一頁才跳出來
    win(id) { const s = H.save(); s.pages = s.pages || {}; if (s.pages[id]) return false; s.pages[id] = 1; H.persist(); page(id, id === 8 ? () => run(ENDING, null, '天亮了') : null); return true; },
    bossLine: id => CH[id] && CH[id].boss || '',
  };
  return api;
})();
