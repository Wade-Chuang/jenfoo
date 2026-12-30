/* 百鬼守夜人 — 割草生存（舊名：蘭陽守夜人）
 * 純 Canvas，所有美術程式繪製（原創）。帳號／付款一律走 window.GameAccount。
 */
'use strict';
(function () {
const TAU = Math.PI * 2;
const rnd = () => Math.random(); // 經過 Math.random，測試時可換成固定種子的亂數重跑同一局
const rand = (a, b) => a + rnd() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const QS = new URLSearchParams(location.search);
const DEBUG = QS.has('debug') && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const RUN_LEN = DEBUG && QS.get('len') ? Math.max(10, +QS.get('len')) : 300; // 每關 5 分鐘
const $ = id => document.getElementById(id);

/* =========================================================
 *  存檔
 * ========================================================= */
const SAVE_SLOT = DEBUG && /^[a-z0-9]{1,12}$/.test(QS.get('slot') || '') ? '_' + QS.get('slot') : ''; // 測試用獨立存檔：index.html?debug&slot=sim
const SAVE_KEY = 'lanyang_survivor_v1' + SAVE_SLOT;
function defSave() {
  return { v: 1, coins: 0, meta: {}, unlocked: { azhe: true }, sel: 'azhe', skinSel: {}, skinOwn: {}, clears: {}, stats: {}, daily: null, ach: {}, seen: { e: {}, b: {}, w: {}, ev: {}, p: {}, c: {}, s: {}, i: {} }, units: {},
    best: { time: 0, kills: 0, level: 0 }, runs: 0, stage: 1, stageSel: 1, stageClears: {}, lastDaily: '', settings: { sfx: true, music: true }, updatedAt: 0 };
}
function loadSave() {
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.v === 1) return Object.assign(defSave(), s); } catch (e) {}
  return defSave();
}
function migrateSave(sv) {
  sv.seen = Object.assign({ e: {}, b: {}, w: {}, ev: {}, p: {}, c: {}, s: {}, i: {} }, sv.seen); sv.units = sv.units || {}; // 舊存檔補上 12/30 新欄位
  // 11/27 五關改八關：舊的第三關（上海）變第五關、舊的終章（第五關）變第八關
  if ((sv.stageVer || 1) < 2) {
    const mv = { 3: 5, 5: 8 }, remap = o => { const n = {}; for (const k in o || {}) n[mv[k] || k] = o[k]; return n; };
    sv.stageClears = remap(sv.stageClears); if (sv.seen) sv.seen.b = remap(sv.seen.b);
    sv.stageVer = 2;
  }
  return sv;
}
let save = migrateSave(loadSave());
// 操作設定（舊存檔沒有這些欄位時用預設值）：vib 震動、num 傷害數字、left 必殺鈕放左邊、auto 必殺技自動放
const OPT_DEF = { vib: true, num: true, left: false, auto: false, fast: false };
const opt = k => save.settings[k] === undefined ? OPT_DEF[k] : save.settings[k];
// 進度分數：只會增加的數字（過關數為主、出巡次數為輔），不用會花掉的香油錢。雲端存檔衝突時用來比誰玩得多
function progressOf(sv) {
  if (!sv) return 0;
  const clears = Object.keys(sv.stageClears || {}).filter(k => sv.stageClears[k]).length;
  const runs = Math.max(sv.runs || 0, (sv.stats && sv.stats.runs) || 0);
  return clears * 10000 + Math.min(9999, runs);
}
let cloudHold = false; // 玩家選「先不決定」：這次開遊戲先不上傳，下次登入再問
function persist(cloud) {
  save.updatedAt = Date.now();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
  if (cloud && !cloudHold && Acc && accReady && Acc.getUser())
    Promise.resolve(Acc.saveCloud(save, { progress: progressOf(save) })).catch(e => console.warn('雲端存檔失敗', e));
}

/* =========================================================
 *  帳號（GameAccount）
 * ========================================================= */
const Acc = null; // 免費開放版：沒有帳號、沒有付款
let accReady = false, accInitP = null;
const ent = sku => { try { return !!(Acc && accReady && Acc.hasEntitlement(sku)); } catch (e) { return false; } };
const isMonthly = () => ent('survivor.monthly');
const isNoAds = () => true; // 免費開放版：沒有廣告

/* =========================================================
 *  遊戲資料（主題設定區：換主題主要改這裡）
 * ========================================================= */
const CHARS = {
  azhe:  { name: '阿哲', title: '電音三太子少年', desc: '廟會陣頭裡最會跳的三太子，踩著風火輪守護街頭。', weapon: 'wheel', hp: 100, mod: { speed: .10 }, bonus: '移速 +10%', price: 0,
    look: { skin: '#f6cfa5', hair: '#1c1612', outfit: '#d23b2e', trim: '#f2c14e', acc: 'crown' } },
  ama:   { name: '秀蘭阿嬤', title: '菜市場拖鞋神射手', desc: '菜市場的傳說，拖鞋一甩，百鬼退散。', weapon: 'slipper', hp: 120, mod: {}, bonus: '血量 +20%', price: 1000,
    look: { skin: '#efc49c', hair: '#d9d9de', outfit: '#7552a8', trim: '#f4e7c9', acc: 'bun' } },
  ajuan: { name: '阿娟', title: '夜市炸物攤老闆娘', desc: '油鍋前站了二十年，一把椒鹽撒得又快又準。', weapon: 'salt', hp: 100, mod: { area: .10 }, bonus: '範圍 +10%', price: 1500,
    look: { skin: '#f4c9a0', hair: '#4a2a1a', outfit: '#e07b2a', trim: '#ffffff', acc: 'apron' } },
  paoa:  { name: '炮仔', title: '過年放炮小霸王', desc: '從小就是放鞭炮最大膽的那個，口袋永遠塞滿鞭炮。', weapon: 'fire', hp: 95, mod: { dmg: .10 }, bonus: '傷害 +10%', price: 2500,
    look: { skin: '#e9b98c', hair: '#151515', outfit: '#2f7bd0', trim: '#ff4d4d', acc: 'kid' } },
  kim:   { name: '金水伯', title: '老廟公', desc: '顧廟四十年，一張雷令符劈開夜霧。', weapon: 'thunder', hp: 105, mod: { cd: .10 }, bonus: '冷卻 -10%', price: 3500,
    look: { skin: '#e8bd94', hair: '#efefef', outfit: '#3d6b4f', trim: '#e9d8a6', acc: 'hat' } },
  tsang: { name: '小蔥', title: '蔥田少女', desc: '把自家種的青蔥練成長槍，跑得比誰都快。', weapon: 'spear', hp: 100, mod: { dmg: .10, speed: .05 }, bonus: '傷害 +10%、移速 +5%', price: 5000,
    look: { skin: '#f7d2ae', hair: '#2b1b12', outfit: '#3aa35a', trim: '#f6f3e6', acc: 'scarf' } },
  zhuang: { name: '莊老', title: '數學老師', desc: '數學老師，粉筆一揮，加減乘除通通變成武器。', weapon: 'math', hp: 105, mod: { xp: .05 }, bonus: '經驗值 +5%（升級更快）', price: 3000,
    look: { skin: '#f1c9a3', hair: '#151515', outfit: '#6f9bd8', trim: '#f2c14e', acc: 'hat' } },
};
const CHAR_IDS = Object.keys(CHARS);
// 必殺技：擊退鬼怪集氣，滿了按「必殺」（電腦：空白鍵）
const ULT = {
  azhe:   { name: '火輪風暴', desc: '八個巨大火輪繞身旋轉、越轉越大，燒光身邊一圈' },
  ama:    { name: '拖鞋滿天飛', desc: '朝四面八方甩出 24 隻拖鞋，飛出去再飛回來' },
  ajuan:  { name: '椒鹽大爆發', desc: '連撒三波 360 度椒鹽散彈，還會讓怪物變慢' },
  paoa:   { name: '萬炮齊鳴', desc: '畫面上的怪物堆連續炸開 20 串鞭炮' },
  kim:    { name: '五雷天降', desc: '連劈 16 道巨大天雷' },
  tsang:  { name: '蔥槍萬箭陣', desc: '兩波 360 度蔥槍，穿透全部' },
  zhuang: { name: '期末考', desc: '畫面上所有鬼怪直接扣血，再下一場數學符號雨' },
};
const SKINS = {
  default: { name: '原色', col: null },
  gold:    { name: '金身', col: '#e2b23a', note: '用此角色通關一次解鎖' },
  night:   { name: '夜光', col: '#3b3f8f', note: '2,000 香油錢解鎖' },
  // 換衣服造型（重畫的立繪，不是換色）：only＝哪個角色專用
  coach:   { name: '運動教練', col: '#d23b2e', only: 'zhuang', img: 'hero_zhuang_coach', price: 2000, sku: 'survivor.skin.zhuang_coach', pay: 30 },
};
const skinsFor = cid => Object.keys(SKINS).filter(k => !SKINS[k].only || SKINS[k].only === cid);
const heroKey = (cid, skin) => { const S = SKINS[skin]; return S && S.img && S.only === cid ? S.img : 'hero_' + cid; };
const AS = k => `assets/web/${k}.webp`; // 網頁用素材（optimize_assets.py 產生）
const heroSrc = (cid, skin) => AS(heroKey(cid, skin));

const NOTE = window.NOTE; // 守夜人手記的內容（note.js）
const W = {
  wheel:   { name: '風火輪', glyph: '輪', col: '#ff6a3d', st: l => ({ n: [2, 3, 3, 4, 4, 5][l - 1], dmg: 12 + 4 * l, rad: 70 + 8 * l, spin: 3 + .25 * l }), // 12/25 平衡：免費角色的起手武器略加強
             info: (l, s) => l === 1 ? '火輪繞身旋轉，碰到就燒' : `火輪 ${s.n} 個・傷害 ${s.dmg}・半徑 ${s.rad}` },
  slipper: { name: '拖鞋迴旋', glyph: '鞋', col: '#5aa9ff', st: l => ({ n: 1 + Math.floor((l - 1) / 2), dmg: 14 + 5 * l, dist: 190 + 15 * l, cd: 1.6 - .09 * l }),
             info: (l, s) => l === 1 ? '自動朝最近的鬼怪甩拖鞋，飛回來也會打' : `拖鞋 ${s.n} 隻・傷害 ${s.dmg}・距離 ${s.dist}` },
  paper:   { name: '金紙飛刃', glyph: '紙', col: '#f2c14e', st: l => ({ n: 1 + Math.floor(l / 2), dmg: 10 + 3 * l, pierce: 1 + Math.floor((l - 1) / 3), cd: 1.05 - .08 * l, spd: 430 }),
             info: (l, s) => l === 1 ? '自動瞄準最近的鬼怪' : `飛刃 ${s.n} 張・傷害 ${s.dmg}・穿透 ${s.pierce}` },
  incense: { name: '平安香', glyph: '香', col: '#c9a8ff', st: l => ({ rad: 52 + 11 * l, dmg: 4 + 2 * l, tick: .5, slow: .25 + .03 * l }),
             info: (l, s) => l === 1 ? '身邊一圈香煙，持續傷害並減速' : `半徑 ${s.rad}・每跳 ${s.dmg}・減速 ${Math.round(s.slow * 100)}%` },
  fire:    { name: '鞭炮串', glyph: '炮', col: '#ff4d4d', st: l => ({ n: 1 + Math.floor(l / 2), dmg: 22 + 8 * l, rad: 46 + 6 * l, cd: 2.3 - .15 * l }),
             info: (l, s) => l === 1 ? '丟進怪物堆爆炸' : `鞭炮 ${s.n} 串・傷害 ${s.dmg}・爆炸半徑 ${s.rad}` },
  salt:    { name: '撒鹽米', glyph: '鹽', col: '#e8f4ff', st: l => ({ n: 6 + 2 * l, dmg: 7 + 2 * l, cd: 1.2 - .07 * l, spread: .6 + .04 * l }),
             info: (l, s) => l === 1 ? '自動朝最近的鬼怪撒出扇形散彈' : `顆數 ${s.n}・每顆 ${s.dmg}` },
  thunder: { name: '雷令符', glyph: '雷', col: '#ffe866', st: l => ({ n: 1 + Math.floor(l / 2), dmg: 34 + 12 * l, rad: 36 + 3 * l, cd: 2.4 - .15 * l }),
             info: (l, s) => l === 1 ? '隨機劈中畫面上的鬼怪' : `落雷 ${s.n} 道・傷害 ${s.dmg}` },
  math:    { name: '數學符號', glyph: 'π', col: '#ffd36b', st: l => ({ n: 1 + Math.floor((l - 1) / 2), dmg: 12 + 4 * l, pierce: 1 + Math.floor((l - 1) / 3), cd: 1.05 - .07 * l, spd: 380 }), // 12/25：單練太弱，調回一點
             info: (l, s) => l === 1 ? '粉筆一揮，丟出 ＋−×÷√π 自動追最近的怪；打到「×」傷害加倍' : `符號 ${s.n} 個・傷害 ${s.dmg}・穿透 ${s.pierce}` },
  spear:   { name: '青蔥長槍', glyph: '蔥', col: '#7ee081', st: l => ({ n: 1 + Math.floor((l - 1) / 3), dmg: 18 + 5 * l, pierce: 3 + l, cd: .95 - .06 * l, spd: 540 }),
             info: (l, s) => l === 1 ? '自動朝最近的鬼怪擲出長槍，直線穿透' : `長槍 ${s.n} 支・傷害 ${s.dmg}・穿透 ${s.pierce}` },
};
const W_IDS = Object.keys(W);
const W_ONLY = { math: 'zhuang' }; // 專屬武器：只有指定角色會抽到
// 進化：武器滿級＋指定被動 → 升級卡或平安福袋出現進化
const EVO = {
  wheel:   { p: 'shoes',    name: '乾坤火輪',   mul: 1.8, add: { n: 2, rad: 25 },    info: '火輪 +2、半徑變大、傷害 ×1.8' },
  slipper: { p: 'envelope', name: '天降神鞋',   mul: 1.8, add: { n: 2, dist: 70 },   info: '拖鞋 +2、飛更遠、傷害 ×1.8' },
  paper:   { p: 'charm',    name: '萬金飛符',   mul: 1.7, add: { n: 3, pierce: 3 },  info: '飛符 +3、穿透 +3、傷害 ×1.7' },
  incense: { p: 'cake',     name: '平安繞境',   mul: 2.0, add: { rad: 45 },          info: '香煙範圍大增、傷害 ×2' },
  fire:    { p: 'tea',      name: '千響連環炮', mul: 1.6, add: { n: 3, rad: 22 },    info: '鞭炮 +3 串、爆炸變大、傷害 ×1.6' },
  salt:    { p: 'mirror',   name: '鹽酥大爆發', mul: 1.6, add: { n: 10, pierce: 1 }, info: '鹽米 +10 顆、可穿透、傷害 ×1.6' },
  thunder: { p: 'bento',    name: '五雷轟頂',   mul: 1.7, add: { n: 3, rad: 20 },    info: '落雷 +3 道、範圍變大、傷害 ×1.7' },
  math:    { p: 'mirror',   name: '微積分風暴', mul: 1.7, add: { n: 3, pierce: 2 }, info: '符號 +3、打中會炸開、傷害 ×1.7' },
  spear:   { p: 'shoes',    name: '蔥王長槍',   mul: 1.8, add: { n: 2, pierce: 20 }, info: '長槍 +2、幾乎無限穿透、傷害 ×1.8' },
};
function wStats(w) {
  const s = Object.assign({}, W[w.id].st(w.lv));
  if (w.evo) { const e = EVO[w.id]; s.dmg *= e.mul; for (const k in e.add) s[k] = (s[k] || 0) + e.add[k]; if (s.cd) s.cd *= .85; }
  return s;
}
const wName = w => w.evo ? EVO[w.id].name : W[w.id].name;
function evoReady() { return G.weapons.filter(w => !w.evo && w.lv >= 6 && (G.passives[EVO[w.id].p] || 0) > 0); }
const W_MAX = 6;

const P = {
  shoes:    { name: '布鞋', glyph: '步', col: '#8fd3ff', info: l => `移動速度 +${8 * l}%` },
  bento:    { name: '鴨賞便當', glyph: '飯', col: '#ff9f6b', info: l => `最大血量 +${15 * l}%` },
  charm:    { name: '護身符', glyph: '符', col: '#ff6b6b', info: l => `傷害 +${10 * l}%` },
  tea:      { name: '金棗茶', glyph: '茶', col: '#ffb340', info: l => `冷卻 -${Math.round((1 - Math.pow(.93, l)) * 100)}%` },
  envelope: { name: '紅包袋', glyph: '紅', col: '#ff4f6d', info: l => `拾取範圍 +${25 * l}%` },
  mirror:   { name: '八卦鏡', glyph: '卦', col: '#b6f0d0', info: l => `攻擊範圍 +${10 * l}%` },
  cake:     { name: '牛舌餅', glyph: '餅', col: '#e9c48a', info: l => `每秒回血 +${(.4 * l).toFixed(1)}` },
};
/* ---------- 算經卡：只有開數學才抽得到，每個年級 3 張；效果就是那個年級的觀念 ---------- */
const C = {
  c_fen:    { g: 'el', name: '通分', col: '#ff9a4a', th: '分母不同，先變成一樣，才能合起來', cd: [6.5, 5.5, 4.5], info: l => `每 ${C.c_fen.cd[l - 1]} 秒把附近 ${2 + 2 * l} 隻小怪合成一團，一次打` },
  c_order:  { g: 'el', name: '先乘再加', col: '#ffc04a', th: '算式裡先乘除、後加減', info: l => `每次攻擊先 ×${(1 + .1 * l).toFixed(1)}，再 +${2 * l}` },
  c_circle: { g: 'el', name: '圓面積', col: '#ff8fc0', th: '半徑×半徑×3.14', cd: [6, 5.2, 4.4], info: l => `每 ${C.c_circle.cd[l - 1]} 秒放出半徑 ${90 + 20 * l} 的圓，圓內全部受傷` },
  c_neg:    { g: '7', name: '負負得正', col: '#5fe08a', th: '兩個負的相乘，會變成正的', info: l => `被打到時，${14 + 8 * l}% 機率扣血變補血` },
  c_move:   { g: '7', name: '移項', col: '#7fd6ff', th: '搬到等號另一邊，加減要變號', cd: [7, 6, 5], info: l => `每 ${C.c_move.cd[l - 1]} 秒把最近的 ${3 + 2 * l} 隻怪搬到另一邊摔下去` },
  c_axis:   { g: '7', name: '直角坐標', col: '#4ae0f0', th: '先看 x 往左右，再看 y 往上下', cd: [6, 5.2, 4.4], info: l => `每 ${C.c_axis.cd[l - 1]} 秒放出 x 軸、y 軸兩道光，掃過就受傷` },
  c_pyth:   { g: '8', name: '畢氏定理', col: '#ffe08a', th: '兩股平方相加＝斜邊平方', cd: [5.6, 4.9, 4.2], info: l => `每 ${C.c_pyth.cd[l - 1]} 秒朝怪堆打出 3：4：5 的直角三角形` },
  c_sum2:   { g: '8', name: '和的平方', col: '#b98cff', th: '(a+b)²＝a²+2ab+b²，別漏了 2ab', info: l => `攻擊有 ${8 + 8 * l}% 機率補上「2ab」，傷害 ×2` },
  c_arith:  { g: '8', name: '等差數列', col: '#ffe94a', th: '每一項都比前一項多一樣多', cd: [6, 5.2, 4.4], info: l => `每 ${C.c_arith.cd[l - 1]} 秒連落 5 道雷，一道比一道強` },
  c_sim:    { g: '9', name: '相似形', col: '#5ff0d0', th: '形狀一樣，邊長照同樣的倍數放大', info: l => `武器等比放大：範圍 +${9 * l}%、傷害 +${8 * l}%` },
  c_tan:    { g: '9', name: '切線', col: '#ff6fd0', th: '切線和過切點的半徑垂直', cd: [5.6, 4.9, 4.2], info: l => `每 ${C.c_tan.cd[l - 1]} 秒畫出三條切線圍住你，碰到線就受傷` },
  c_para:   { g: '9', name: '拋物線', col: '#ff8a3a', th: '拋出去的東西，走的就是二次函數', cd: [5, 4.3, 3.6], info: l => `每 ${C.c_para.cd[l - 1]} 秒沿拋物線丟 ${l + 1} 顆火球` },
  c_abs:    { g: '10', name: '絕對值', col: '#ffd36b', th: '|x| 就是和原點的距離', cd: [6.5, 5.6, 4.7], info: l => `每 ${C.c_abs.cd[l - 1]} 秒把距離 ${100 + 15 * l} 內的怪全部彈開` },
  c_comb:   { g: '10', name: '組合', col: '#a78bff', th: 'n 個點兩兩相連，有 n(n−1)÷2 條線', cd: [5.6, 4.9, 4.2], info: l => `每 ${C.c_comb.cd[l - 1]} 秒把 ${3 + l} 隻怪兩兩連線，共 ${(3 + l) * (2 + l) / 2} 條電` },
  c_survey: { g: '10', name: '三角測量', col: '#5ff07a', th: '知道一邊和角度，就算得出遠方的距離', cd: [6.5, 5.6, 4.7], info: l => `每 ${C.c_survey.cd[l - 1]} 秒立三座烽火台，三角形裡全部受傷` },
  c_exp:    { g: '11', name: '指數成長', col: '#ffd84a', th: '每次都變 2 倍，會快到嚇人', info: l => `連斬越多傷害漲越快，最多 +${10 + 15 * l}%` },
  c_sine:   { g: '11', name: '正弦波', col: '#4aa8ff', th: 'y＝sin x，一波一波重複', cd: [6, 5.2, 4.4], info: l => `每 ${C.c_sine.cd[l - 1]} 秒捲起一道波浪橫掃過去` },
  c_dot:    { g: '11', name: '內積為零', col: '#e8f0ff', th: '內積等於 0，兩個向量就垂直', info: l => `${10 + 8 * l}% 機率垂直閃開，不受傷` },
  c_diff:   { g: '12', name: '導數', col: '#9fe4ff', th: '導數就是那一瞬間的變化速度', info: l => `看清每一瞬間：小怪和子彈慢 ${9 * l}%` },
  c_int:    { g: '12', name: '積分', col: '#ffca5a', th: '切成很多細條，再全部加起來', cd: [6.5, 5.6, 4.7], info: l => `每 ${C.c_int.cd[l - 1]} 秒升起一排光柱，掃過最近 ${8 + 4 * l} 隻怪` },
  c_geo:    { g: '12', name: '無窮等比級數', col: '#ff9af0', th: '1＋½＋¼＋⅛＋… 越加越接近 2', cd: [6, 5.2, 4.4], info: l => `每 ${C.c_geo.cd[l - 1]} 秒連震 4 次，威力 1、½、¼、⅛` },
};
const C_IDS = Object.keys(C), C_MAX = 3;
const cardArt = k => AS('card_' + k);
const P_IDS = Object.keys(P);
const P_MAX = 5;

const META = [
  { id: 'might', name: '神力', glyph: '力', col: '#ff6b6b', max: 5, base: 120, info: l => `所有傷害 +${l * 5}%` },
  { id: 'body', name: '體魄', glyph: '體', col: '#ff9f6b', max: 5, base: 100, info: l => `最大血量 +${l * 10}` },
  { id: 'feet', name: '腳程', glyph: '腳', col: '#8fd3ff', max: 3, base: 150, info: l => `移動速度 +${l * 4}%` },
  { id: 'luck', name: '招財', glyph: '財', col: '#f2c14e', max: 5, base: 150, info: l => `香油錢 +${l * 10}%` },
  { id: 'wis', name: '悟性', glyph: '悟', col: '#5fe0c0', max: 5, base: 150, info: l => `經驗值 +${l * 8}%` },
  { id: 'mag', name: '吸靈', glyph: '吸', col: '#ff4f6d', max: 3, base: 100, info: l => `拾取範圍 +${l * 15}%` },
  { id: 'cd', name: '手速', glyph: '速', col: '#ffb340', max: 5, base: 200, info: l => `冷卻 -${l * 3}%` },
  { id: 'reroll', name: '轉念', glyph: '轉', col: '#c9a8ff', max: 3, base: 250, info: l => `升級時可重抽 ${l} 次` },
  { id: 'revive', name: '護體', glyph: '護', col: '#fff1b8', max: 1, base: 1500, info: l => `倒下時原地復活 ${l} 次` },
];
const metaCost = (m, l) => Math.round(m.base * Math.pow(l + 1, 1.6) / 10) * 10;

const E = {
  wisp:    { name: '鬼火', hp: 7, spd: 74, dmg: 7, r: 12, xp: 1 },
  paper:   { name: '紙紮人', hp: 16, spd: 56, dmg: 9, r: 13, xp: 1 },
  imp:     { name: '魍仔', hp: 20, spd: 100, dmg: 8, r: 11, xp: 2 },
  lantern: { name: '燈籠妖', hp: 44, spd: 46, dmg: 12, r: 15, xp: 3 },
  drowned: { name: '水鬼', hp: 72, spd: 60, dmg: 13, r: 17, xp: 4 },
  stone:   { name: '石敢當精', hp: 340, spd: 34, dmg: 20, r: 25, xp: 12, heavy: true },
  boss:    { name: '魍神王', hp: 18000, spd: 56, dmg: 30, r: 58, xp: 0, heavy: true },
};

/* ---------- 三個關卡 ----------
 * mOff：難度起點（分鐘），關卡越後面怪物一開始就越硬
 * waves：每分鐘的怪物比例；elites：每 45 秒的精英怪；mini：2:30 的小王；events：百鬼夜行包圍
 */
// 波次（每分鐘的怪物比例）依難度分三組，各關挑一組再配自己的精英、小王、包圍
const WV = {
  easy: [{ wisp: 1 }, { wisp: .5, paper: .5 }, { paper: .4, imp: .4, wisp: .2 }, { imp: .4, lantern: .35, paper: .25 }, { lantern: .5, imp: .3, paper: .2 }],
  mid: [{ paper: .55, wisp: .25, imp: .2 }, { paper: .3, imp: .4, lantern: .3 }, { lantern: .4, imp: .3, drowned: .3 }, { drowned: .4, lantern: .35, imp: .25 }, { drowned: .4, lantern: .3, stone: .1, imp: .2 }],
  hard: [{ imp: .6, paper: .25, drowned: .15 }, { imp: .4, drowned: .4, lantern: .2 }, { drowned: .45, lantern: .3, stone: .1, imp: .15 }, { drowned: .35, stone: .25, lantern: .2, imp: .2 }, { stone: .3, drowned: .4, imp: .3 }],
  last: [{ imp: .5, drowned: .3, paper: .2 }, { drowned: .45, lantern: .4, stone: .15 }, { drowned: .4, stone: .25, imp: .35 }, { drowned: .35, stone: .3, lantern: .2, imp: .15 }, { stone: .35, drowned: .4, imp: .25 }],
};
const STAGES = [
  { id: 1, no: '第一關', name: '台灣・廟口夜市', sub: '鞭炮聲剛停的廟埕', ground: 'ground', props: ['stall', 'lantern', 'shrine', 'bamboo'], mOff: 0, waves: WV.easy,
    elites: ['paper', 'lantern', 'lantern', 'imp', 'lantern'], mini: 'lantern', events: [{ t: 90, type: 'wisp', n: 36 }, { t: 210, type: 'paper', n: 44 }],
    boss: { name: '青燐鬼將', img: 'boss_1', hp: 3600, bul: 14, bulSpd: 140, summon: 'wisp', dash: 380, glow: '60,200,190', bar: ['#1f9e8f', '#7ff0d8'] } },
  { id: 2, no: '第二關', name: '香港・霓虹舊街', sub: '霓虹燈下的深夜大牌檔', ground: 'ground_hk', props: ['hk_neon', 'hk_stall', 'hk_mailbox', 'hk_crates'], mOff: .4, waves: WV.mid,
    elites: ['lantern', 'lantern', 'drowned', 'drowned', 'stone'], mini: 'imp', events: [{ t: 90, type: 'imp', n: 44 }, { t: 210, type: 'paper', n: 54 }],
    boss: { name: '赤焰鬼將', img: 'boss_2', hp: 5000, bul: 18, bulSpd: 155, summon: 'imp', dash: 420, glow: '230,70,50', bar: ['#b3261e', '#ffb36b'] } },
  { id: 3, no: '第三關', name: '澳門・葡式老城', sub: '碎石路上的蛋撻香', ground: 'ground_mo', props: ['mo_lamp', 'mo_ruin', 'mo_house', 'mo_tart'], mOff: .8, waves: WV.mid,
    elites: ['paper', 'lantern', 'lantern', 'drowned', 'drowned'], mini: 'paper', events: [{ t: 90, type: 'wisp', n: 50 }, { t: 210, type: 'lantern', n: 40 }],
    boss: { name: '胭脂鬼將', img: 'boss_5', hp: 6200, bul: 18, bulSpd: 160, summon: 'wisp', dash: 430, glow: '240,90,180', bar: ['#a8327a', '#ffa8e0'] } },
  { id: 4, no: '第四關', name: '南洋・娘惹老街', sub: '五腳基下的熱帶夜', ground: 'ground_ny', props: ['ny_palm', 'ny_satay', 'ny_pillar', 'ny_flower'], mOff: 1.1, waves: WV.mid,
    elites: ['lantern', 'drowned', 'drowned', 'stone', 'stone'], mini: 'drowned', events: [{ t: 90, type: 'imp', n: 46 }, { t: 210, type: 'drowned', n: 54 }],
    boss: { name: '翠影鬼將', img: 'boss_3', hp: 7400, bul: 20, bulSpd: 160, summon: 'drowned', dash: 440, glow: '120,220,80', bar: ['#3f8f1f', '#d8ff7f'] } },
  { id: 5, no: '第五關', name: '上海・弄堂月夜', sub: '石庫門後，晾衣竿下', ground: 'ground_sh', props: ['sh_gate', 'sh_laundry', 'sh_lamp', 'sh_stove'], mOff: 1.5, waves: WV.hard,
    elites: ['paper', 'lantern', 'drowned', 'stone', 'stone'], mini: 'paper', events: [{ t: 90, type: 'paper', n: 54 }, { t: 210, type: 'lantern', n: 46 }],
    boss: { name: '冰魄鬼將', img: 'boss_4', hp: 8600, bul: 22, bulSpd: 165, summon: 'paper', dash: 450, glow: '80,160,255', bar: ['#1f5fb3', '#8fd8ff'], spiral: true } },
  { id: 6, no: '第六關', name: '北京・胡同雪夜', sub: '四合院外，糖葫蘆攤', ground: 'ground_bj', props: ['bj_gate', 'bj_cart', 'bj_wall', 'bj_tree'], mOff: 1.85, waves: WV.hard,
    elites: ['drowned', 'stone', 'stone', 'stone', 'stone'], mini: 'stone', events: [{ t: 90, type: 'imp', n: 56 }, { t: 210, type: 'drowned', n: 58 }],
    boss: { name: '霜白鬼將', img: 'boss_6', hp: 9800, bul: 22, bulSpd: 170, summon: 'imp', dash: 460, glow: '220,235,255', bar: ['#8aa0b8', '#ffffff'], spiral: true } },
  { id: 7, no: '第七關', name: '西安・古城夜市', sub: '城牆下的烤串煙', ground: 'ground_xa', props: ['xa_wall', 'xa_warrior', 'xa_pagoda', 'xa_grill'], mOff: 2.3, waves: WV.hard,
    elites: ['stone', 'stone', 'stone', 'stone', 'stone'], mini: 'stone', events: [{ t: 90, type: 'drowned', n: 56 }, { t: 210, type: 'paper', n: 70 }],
    boss: { name: '熔金鬼將', img: 'boss_7', hp: 11000, bul: 24, bulSpd: 170, summon: 'drowned', dash: 470, glow: '255,170,40', bar: ['#b36b10', '#ffe08a'], spiral: true } },
  { id: 8, no: '終章', name: '鬼門關', sub: '老榕樹下，陰陽交界', ground: 'ground_3', props: ['banyan', 'rocks', 'bamboo', 'shrine'], mOff: 2.5, waves: WV.last,
    elites: ['stone', 'stone', 'stone', 'stone', 'stone'], mini: 'stone', events: [{ t: 90, type: 'drowned', n: 56 }, { t: 210, type: 'drowned', n: 70 }],
    boss: { name: '魍神王', img: 'boss', hp: 13500, bul: 26, bulSpd: 175, summon: 'drowned', dash: 480, glow: '150,60,220', bar: ['#7a2ad6', '#ff4d6d'], spiral: true } },
];
/* ---------- 每日任務、成就、圖鑑 ---------- */
// 指標：sum＝今天累加，max＝今天單局最高
const DAILY_POOL = [
  { id: 'kills', text: '擊退 400 隻鬼怪', m: 'kills', goal: 400, rw: 150 },
  { id: 'runs', text: '出巡 3 次', m: 'runs', goal: 3, rw: 120 },
  { id: 'ults', text: '放 5 次必殺技', m: 'ults', goal: 5, rw: 150 },
  { id: 'time', text: '單局撐過 4 分鐘', m: 'time', goal: 240, rw: 150, max: true },
  { id: 'clear', text: '過關 1 次（任何關卡）', m: 'clears', goal: 1, rw: 200 },
  { id: 'combo', text: '單局連斬 150', m: 'combo', goal: 150, rw: 150, max: true },
  { id: 'food', text: '吃 3 顆燒肉粽', m: 'foods', goal: 3, rw: 100 },
  { id: 'mini', text: '打倒 2 隻小王', m: 'minis', goal: 2, rw: 150 },
  { id: 'elite', text: '打倒 8 隻精英怪', m: 'elites', goal: 8, rw: 150 },
  { id: 'evo', text: '讓 1 把武器進化', m: 'evos', goal: 1, rw: 200 },
];
const ACH = [
  { id: 'k1', text: '初出茅廬：累計擊退 1,000 隻', m: 'kills', goal: 1000, rw: 100 },
  { id: 'k2', text: '百鬼剋星：累計擊退 10,000 隻', m: 'kills', goal: 10000, rw: 300 },
  { id: 'k3', text: '萬鬼退散：累計擊退 50,000 隻', m: 'kills', goal: 50000, rw: 800 },
  { id: 'r1', text: '守夜新人：出巡 10 次', m: 'runs', goal: 10, rw: 100 },
  { id: 'r2', text: '守夜老手：出巡 50 次', m: 'runs', goal: 50, rw: 300 },
  { id: 'u1', text: '必殺達人：累計放 50 次必殺技', m: 'ults', goal: 50, rw: 300 },
  { id: 'c1', text: '連斬 300：單局連斬 300', m: 'bestCombo', goal: 300, rw: 200 },
  { id: 'c2', text: '千人斬：單局連斬 1,000', m: 'bestCombo', goal: 1000, rw: 500 },
  { id: 'e1', text: '初次進化：讓 1 把武器進化', m: 'evos', goal: 1, rw: 150 },
  { id: 'e2', text: '進化大師：累計進化 10 次', m: 'evos', goal: 10, rw: 400 },
  { id: 'ch', text: '守夜人集合：擁有全部角色', m: 'chars', goal: 0, rw: 500 },
];
const LORE = {
  wisp: '夜裡飄在田埂、巷口的藍色火球，碰到就會燙。', paper: '燒給先人的紙人，被陰氣附身後自己走了出來。',
  imp: '山林小鬼，動作快、愛成群結隊。', lantern: '掛太久沒人收的舊燈籠，成了精會噴火。',
  drowned: '從河邊、碼頭爬上岸的水鬼，又濕又冷。', stone: '本來擋煞的石敢當被百鬼染黑，皮厚又重。',
};
/* ---------- 本機試玩紀錄（只存在這台裝置，不上傳、不跟雲端存檔一起走、不記姓名） ---------- */
const PLAYLOG_KEY = 'lanyang_playlog_v1';
const PlayLog = {
  get() { try { const v = JSON.parse(localStorage.getItem(PLAYLOG_KEY)); if (v && v.v === 1) return v; } catch (e) {} return { v: 1, days: {}, runs: [] }; },
  put(v) { try { localStorage.setItem(PLAYLOG_KEY, JSON.stringify(v)); } catch (e) {} },
  day() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); },
  open() { const v = this.get(), k = this.day(); (v.days[k] = v.days[k] || { opens: 0, runs: 0 }).opens++; this.put(v); },
  run(r) { const v = this.get(), k = this.day(); (v.days[k] = v.days[k] || { opens: 0, runs: 0 }).runs++; v.runs.push(Object.assign({ d: k }, r)); if (v.runs.length > 500) v.runs = v.runs.slice(-500); this.put(v); },
  clear() { try { localStorage.removeItem(PLAYLOG_KEY); } catch (e) {} },
};
const todayKey = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
function ensureDaily() {
  const k = todayKey();
  if (save.daily && save.daily.day === k) return save.daily;
  let h = 0; for (const c of k) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const pool = DAILY_POOL.slice(), ids = [];
  while (ids.length < 3) { h = (h * 1103515245 + 12345) >>> 0; ids.push(pool.splice(h % pool.length, 1)[0].id); }
  save.daily = { day: k, ids, prog: {}, claimed: {} };
  return save.daily;
}
const statOf = m => m === 'chars' ? (CHAR_IDS.every(owns) ? 1 : 0) : ((save.stats || {})[m] || 0);
const achDone = a => a.m === 'chars' ? CHAR_IDS.every(owns) : statOf(a.m) >= a.goal;
function questBadge() {
  const d = ensureDaily(); let n = 0;
  d.ids.forEach(id => { const q = DAILY_POOL.find(x => x.id === id); if ((d.prog[q.m] || 0) >= q.goal && !d.claimed[id]) n++; });
  ACH.forEach(a => { if (achDone(a) && !(save.ach || {})[a.id]) n++; });
  STAGES.forEach(S => { if (save.stageClears[S.id] && !(save.ach || {})['st' + S.id]) n++; });
  if (dexGift()) n++;
  return n;
}
function recordRun(win) { // 結算時把這局的數字加進統計與每日任務
  const st = save.stats = save.stats || {}, d = ensureDaily(), add = (m, v) => { st[m] = (st[m] || 0) + v; d.prog[m] = (d.prog[m] || 0) + v; };
  const mx = (m, v) => { d.prog[m] = Math.max(d.prog[m] || 0, v); };
  add('kills', G.kills); add('runs', 1); add('ults', G.ultCount || 0); add('foods', G.foods || 0); add('minis', G.minis || 0); add('elites', G.elites || 0); add('evos', G.evos || 0);
  if (win) add('clears', 1);
  const combo = Math.max(G.bestCombo, G.combo); mx('time', Math.floor(G.t)); mx('combo', combo);
  st.bestCombo = Math.max(st.bestCombo || 0, combo);
}
/* ---------- 今晚挑戰：每天一組「關卡＋角色＋規則」，所有人都一樣；永久成長也統一，比的是操作 ---------- */
const RULES = [
  { name: '百鬼大遊行', desc: '鬼怪多將近一倍，連斬停不下來', spawn: 1.6, xp: .8 },
  { name: '快手夜', desc: '所有武器出手快三成', cd: .7, spawn: 1.2 },
  { name: '必殺夜', desc: '必殺技集氣快三倍', ult: 3, spawn: 1.2 },
  { name: '疾風夜', desc: '你跑得快，鬼怪也跑得快', speed: 1.3, espd: 1.08, edmg: .85 },
  { name: '大範圍之夜', desc: '所有攻擊範圍多四成', area: 1.4, spawn: 1.25 },
  { name: '一碰就倒', desc: '傷害加倍，血量剩一半', dmg: 2, hp: .5 },
  { name: '頭目集合', desc: '精英怪一直來，福袋撿不完', elite: 18 },
  { name: '頓悟夜', desc: '升級快一半，武器一下就滿', xp: 1.4, spawn: 1.2, edmg: 1.25 },
  { name: '全副武裝', desc: '一開場先挑 8 個加持', picks: 8, spawn: 1.4, xp: .75, edmg: 1.25 },
];
const FAIR = { might: 1, body: 1, cd: 1, wis: 0, mag: 2, feet: 1, luck: 0, reroll: 2, revive: 0 };
const NIGHT_LEN = 180;
const dayNum = d => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
const dayOf = n => { const d = new Date(n * 864e5); return { m: d.getUTCMonth() + 1, d: d.getUTCDate() }; };
function nightOf(n) {
  const S0 = STAGES[(n * 3 + 1) % STAGES.length], char = CHAR_IDS[(n * 2) % CHAR_IDS.length], rule = RULES[(n * 2 + 1) % RULES.length], t = dayOf(n);
  const S = Object.assign({}, S0, { no: '今晚挑戰', mOff: 1.5, waves: WV.mid, events: S0.events.filter(e => e.t < NIGHT_LEN - 25), boss: Object.assign({}, S0.boss, { hp: 7000, bul: 20, bulSpd: 155, dash: 420, spiral: false }) });
  return { n, S, char, rule, label: `${t.m}/${t.d}`, target: 0 };
}
/* ---------- 一般關卡的三種難度：過了前一種才開下一種（永久成長越高越需要） ---------- */
const DIFF = [
  { name: '一般', key: '', rule: {}, pay: 1, sc: 1 },
  { name: '困難', key: 'h', rule: { spawn: 1.5, ehp: 2.1, edmg: 2, espd: 1.08, elite: 32, bul: 4 }, pay: 1.5, sc: 1.4 },
  { name: '惡夢', key: 'n', rule: { spawn: 1.75, ehp: 3.2, edmg: 3, espd: 1.14, elite: 24, bul: 8 }, pay: 2.2, sc: 1.9 },
];
const diffMax = id => !save.stageClears[id] ? 0 : (save.dclears || {})[id + 'h'] ? 2 : 1;
const diffOf = id => Math.min(save.diff || 0, diffMax(id));
const starsOf = id => (save.stageClears[id] ? 1 : 0) + ((save.dclears || {})[id + 'h'] ? 1 : 0) + ((save.dclears || {})[id + 'n'] ? 1 : 0);
let SP = null; // 下一局要跑的今晚挑戰；null＝一般關卡
const todayN = () => dayNum(new Date());
const nightRec = () => { const n = todayN(); return save.night && save.night.n === n ? save.night : { n, best: 0, plays: 0 }; };
function scoreNow() {
  if (!G) return 0;
  const bossT = Math.max(0, G.t - G.len); // 魔王打得越快分數越高；拖時間不會多拿分
  const bossPart = G.won ? 3000 + Math.round(Math.max(0, 90 - (G.wonT || bossT))) * 40 + Math.round(clamp(G.p.hp / G.p.maxHp, 0, 1) * 100) * 20 : G.boss ? Math.round(clamp(1 - G.boss.hp / G.boss.maxHp, 0, 1) * 1500) : 0;
  return (G.kills * 10 + Math.floor(Math.min(G.t, G.len)) * 10 + Math.max(G.bestCombo, G.combo) * 5 + bossPart) * DIFF[G.df].sc | 0;
}
const RANKS = [[0, '見習守夜人'], [4000, '巡夜好手'], [9000, '鬼見愁'], [15000, '夜巡隊長'], [21000, '百鬼剋星'], [26000, '守夜傳說']];
const rankOf = s => RANKS.filter(r => s >= r[0]).pop()[1];
const SHOUT = { 50: '好身手！', 100: '百鬼斬！', 200: '勢不可擋！', 300: '鬼見愁！', 500: '夜巡無雙！', 1000: '萬鬼退散！' };
const TIPS = {
  wisp: '鬼火很脆但很快，繞圈跑，讓攻擊自己掃過去。', paper: '紙紮人走得慢，別往人堆裡鑽，沿著外圈撿靈光。',
  imp: '魍仔跑得最快，直線逃不掉，轉彎甩開牠。', lantern: '燈籠妖血厚走得慢，保持距離慢慢磨。',
  drowned: '水鬼一群一群來，留必殺技開路。', stone: '石敢當精很慢但撞一下很痛，千萬別貼著打。',
  boss: '魔王畫面出現紅線就是要衝過來，往旁邊閃，不要往後退。', bullet: '魔王的彈幕中間有空隙，慢慢走進空隙比亂跑安全。',
};
const stageOf = id => STAGES[clamp((id | 0) - 1, 0, STAGES.length - 1)];
const dm = () => G.t / 60 * 1.1 + G.S.mOff * Math.min(1, .35 + G.t / 140); // 後段關卡的「起始難度」在開局約 90 秒內慢慢加滿，避免剛進場就被秒 // 難度用的「分鐘」

/* =========================================================
 *  Canvas
 * ========================================================= */
const cv = $('cv');
const ctx = cv.getContext('2d', { alpha: false });
let Wd = 0, Hd = 0, DPR = 1, SCALE = 1, VW = 0, VH = 0, SAFE_T = 0, SAFE_B = 0;
let quality = 2; // 2 高, 1 中, 0 低（自動）
let lowRes = false; // 最低畫質還是慢：再降解析度
const Q_KEY = 'night_quality'; // 記住這台手機適合的畫質，下次不用再卡一次才降（7 天後重新試）
try { const q = JSON.parse(localStorage.getItem(Q_KEY) || 'null'); if (q && Date.now() - q.at < 6048e5) { quality = q.q; lowRes = !!q.low; } else if ('ontouchstart' in window && !/iPhone|iPad|Macintosh/.test(navigator.userAgent) && ((navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 6)) quality = 1; } catch (e) {}
const LAND = (() => { try { return self !== top && /land\.html$/.test(top.location.pathname); } catch (e) { return false; } })(); // 橫著玩：外層 land.html 把畫面轉 90 度
let scaleKey = '';
function resize() {
  Wd = innerWidth; Hd = innerHeight;
  const maxDpr = opt('fast') ? 1 : lowRes ? .75 : [1, 1.5, 2][quality];
  DPR = Math.min(window.devicePixelRatio || 1, maxDpr);
  cv.width = Math.round(Wd * DPR); cv.height = Math.round(Hd * DPR);
  cv.style.width = Wd + 'px'; cv.style.height = Hd + 'px';
  // 手機網址列收起／展開只會改變高度：同方向、同寬度時不重算縮放，畫面才不會忽大忽小
  const key = (Hd > Wd ? 'P' : 'L') + Wd;
  if (key !== scaleKey) {
    scaleKey = key;
    SCALE = clamp(Math.min(Wd, Hd) / (Hd > Wd ? 430 : 480), .7, 1.7);
    if (Math.max(Wd, Hd) / SCALE > 1350) SCALE = Math.max(Wd, Hd) / 1350;
  }
  VW = Wd / SCALE; VH = Hd / SCALE;
  const sp = getComputedStyle($('safeProbe'));
  SAFE_T = parseFloat(sp.paddingTop) || 0; SAFE_B = parseFloat(sp.paddingBottom) || 0;
}
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 250));
// 擋掉瀏覽器的捲動、回彈、雙指縮放、雙擊放大（選單裡可捲動的清單除外）
const scrollable = el => { for (; el && el !== document.body; el = el.parentElement) { if (el.scrollHeight > el.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return true; } return false; };
let canPan = false; // 手指放下時判斷一次就好，滑動中不用每次重算
document.addEventListener('touchmove', e => { if (e.touches.length > 1 || !canPan) e.preventDefault(); }, { passive: false });
document.addEventListener('touchstart', e => { if (e.touches.length > 1) e.preventDefault(); else canPan = e.target !== cv && scrollable(e.target); }, { passive: false });
['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => e.preventDefault()));
let lastTouchEnd = 0;
document.addEventListener('touchend', e => { const now = Date.now(); if (now - lastTouchEnd < 300 && e.target === cv) e.preventDefault(); lastTouchEnd = now; }, { passive: false });

function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
const SPR = 2; // 精靈圖解析度倍率

/* =========================================================
 *  美術：程式繪製
 * ========================================================= */
const OUT = '#20161c';
function ell(g, x, y, rx, ry) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); }
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function radial(g, x, y, r0, r1, stops) { const gr = g.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(s => gr.addColorStop(s[0], s[1])); return gr; }
function lin(g, x0, y0, x1, y1, stops) { const gr = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(s => gr.addColorStop(s[0], s[1])); return gr; }

function makeSprite(r, fn, pad) {
  pad = pad == null ? 8 : pad;
  const half = r + pad, size = Math.ceil(half * 2 * SPR);
  const c = mk(size, size), g = c.getContext('2d');
  g.scale(SPR, SPR); g.translate(half, half); g.lineJoin = 'round'; g.lineCap = 'round';
  fn(g, r);
  const f = mk(size, size), fg = f.getContext('2d');
  fg.drawImage(c, 0, 0); fg.globalCompositeOperation = 'source-atop'; fg.fillStyle = 'rgba(255,255,255,.88)'; fg.fillRect(0, 0, size, size);
  return { c, f, half };
}
function eyes(g, x, y, sp, r, col, glow) {
  if (glow) { g.shadowColor = glow; g.shadowBlur = 6; }
  g.fillStyle = col; ell(g, x - sp, y, r, r * 1.15); g.fill(); ell(g, x + sp, y, r, r * 1.15); g.fill();
  g.shadowBlur = 0;
}

const ENEMY_ART = {
  wisp(g, r) {
    g.fillStyle = radial(g, 0, 2, 1, r * 1.5, [[0, 'rgba(160,255,255,.55)'], [1, 'rgba(40,120,255,0)']]); g.beginPath(); g.arc(0, 2, r * 1.5, 0, TAU); g.fill();
    g.fillStyle = lin(g, 0, -r, 0, r, [[0, '#d9ffff'], [.5, '#6fe8ff'], [1, '#2a8cff']]);
    g.beginPath(); g.moveTo(0, -r * 1.25); g.bezierCurveTo(r * .55, -r * .6, r * .95, -r * .05, r * .7, r * .4);
    g.arc(0, r * .35, r * .7, 0, Math.PI); g.bezierCurveTo(-r * .95, -r * .05, -r * .4, -r * .5, 0, -r * 1.25); g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)'; ell(g, 0, r * .3, r * .38, r * .45); g.fill();
    eyes(g, 0, r * .2, r * .26, r * .12, '#0d2a4a');
  },
  paper(g, r) {
    g.strokeStyle = OUT; g.lineWidth = 1.4;
    // 袍子
    g.fillStyle = lin(g, 0, 0, 0, r, [[0, '#f3ead6'], [1, '#d8c9a8']]);
    g.beginPath(); g.moveTo(-r * .38, -r * .15); g.lineTo(r * .38, -r * .15); g.lineTo(r * .7, r * .95); g.lineTo(-r * .7, r * .95); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#c8322a'; g.fillRect(-r * .66, r * .78, r * 1.32, r * .12); g.fillRect(-r * .06, -r * .15, r * .12, r * 1.05);
    // 手
    g.fillStyle = '#f3ead6'; g.beginPath(); g.moveTo(-r * .38, -r * .05); g.lineTo(-r * .85, r * .35); g.lineTo(-r * .7, r * .45); g.lineTo(-r * .3, r * .15); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(r * .38, -r * .05); g.lineTo(r * .85, r * .35); g.lineTo(r * .7, r * .45); g.lineTo(r * .3, r * .15); g.fill(); g.stroke();
    // 頭
    g.fillStyle = '#fbf6ec'; g.beginPath(); g.arc(0, -r * .5, r * .44, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#1b1b22'; g.beginPath(); g.arc(0, -r * .55, r * .45, Math.PI * 1.05, Math.PI * 1.95); g.closePath(); g.fill();
    g.fillStyle = 'rgba(230,60,70,.75)'; ell(g, -r * .24, -r * .38, r * .1, r * .07); g.fill(); ell(g, r * .24, -r * .38, r * .1, r * .07); g.fill();
    g.fillStyle = '#1b1b22'; g.fillRect(-r * .22, -r * .52, r * .1, r * .04); g.fillRect(r * .12, -r * .52, r * .1, r * .04);
    g.fillStyle = '#d42a3a'; ell(g, 0, -r * .3, r * .06, r * .04); g.fill();
  },
  imp(g, r) {
    g.strokeStyle = OUT; g.lineWidth = 1.3;
    g.fillStyle = '#3b2340';
    g.beginPath(); g.moveTo(-r * .55, -r * .45); g.lineTo(-r * .75, -r * 1.05); g.lineTo(-r * .2, -r * .7); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(r * .55, -r * .45); g.lineTo(r * .75, -r * 1.05); g.lineTo(r * .2, -r * .7); g.fill(); g.stroke();
    g.fillStyle = radial(g, -r * .3, -r * .3, 1, r * 1.1, [[0, '#7b4a8a'], [1, '#2a1630']]);
    g.beginPath(); g.arc(0, 0, r * .85, 0, TAU); g.fill(); g.stroke();
    eyes(g, 0, -r * .15, r * .32, r * .17, '#ff3b3b', '#ff2020');
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-r * .45, r * .2); g.quadraticCurveTo(0, r * .7, r * .45, r * .2); g.quadraticCurveTo(0, r * .4, -r * .45, r * .2); g.fill();
  },
  lantern(g, r) {
    g.fillStyle = radial(g, 0, 0, 2, r * 1.6, [[0, 'rgba(255,120,60,.45)'], [1, 'rgba(255,60,30,0)']]); g.beginPath(); g.arc(0, 0, r * 1.6, 0, TAU); g.fill();
    g.strokeStyle = OUT; g.lineWidth = 1.4;
    g.fillStyle = radial(g, -r * .2, -r * .2, 2, r, [[0, '#ff7a4a'], [.6, '#d22b22'], [1, '#7e1410']]);
    ell(g, 0, 0, r * .82, r * .9); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(80,10,8,.55)'; g.lineWidth = 1;
    [-.5, 0, .5].forEach(k => { g.beginPath(); g.ellipse(0, 0, r * .82 * Math.abs(k || .02), r * .9, 0, -Math.PI / 2, Math.PI / 2, k < 0); g.stroke(); });
    g.strokeStyle = OUT; g.lineWidth = 1.4;
    g.fillStyle = '#e9b23a'; rr(g, -r * .45, -r * 1.05, r * .9, r * .26, 3); g.fill(); g.stroke(); rr(g, -r * .45, r * .8, r * .9, r * .26, 3); g.fill(); g.stroke();
    g.strokeStyle = '#e9b23a'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, r * 1.06); g.lineTo(0, r * 1.35); g.stroke();
    g.fillStyle = '#fff4a8'; g.shadowColor = '#ffea60'; g.shadowBlur = 8;
    g.beginPath(); g.moveTo(-r * .5, -r * .2); g.quadraticCurveTo(-r * .3, -r * .38, -r * .1, -r * .2); g.quadraticCurveTo(-r * .3, -r * .1, -r * .5, -r * .2); g.fill();
    g.beginPath(); g.moveTo(r * .5, -r * .2); g.quadraticCurveTo(r * .3, -r * .38, r * .1, -r * .2); g.quadraticCurveTo(r * .3, -r * .1, r * .5, -r * .2); g.fill();
    g.beginPath(); g.moveTo(-r * .4, r * .2); g.quadraticCurveTo(0, r * .55, r * .4, r * .2); g.closePath(); g.fill(); g.shadowBlur = 0;
    g.fillStyle = '#ff5d8a'; ell(g, r * .1, r * .45, r * .13, r * .18); g.fill();
  },
  drowned(g, r) {
    g.strokeStyle = OUT; g.lineWidth = 1.4;
    g.fillStyle = lin(g, 0, -r, 0, r, [[0, '#3f8f86'], [1, '#14403e']]);
    g.beginPath(); g.moveTo(-r * .85, r * .1); g.quadraticCurveTo(-r * .9, -r, 0, -r); g.quadraticCurveTo(r * .9, -r, r * .85, r * .1);
    for (let i = 0; i <= 4; i++) { const x = r * .85 - i * r * .425; g.quadraticCurveTo(x - r * .1, r * (i % 2 ? .75 : 1.0), x - r * .21, r * .8); }
    g.closePath(); g.fill(); g.stroke();
    // 頭髮
    g.fillStyle = '#0e1214';
    g.beginPath(); g.moveTo(-r * .9, r * .35); g.quadraticCurveTo(-r * 1.0, -r * 1.05, 0, -r * 1.05); g.quadraticCurveTo(r * 1.0, -r * 1.05, r * .9, r * .35);
    g.lineTo(r * .55, -r * .05); g.lineTo(r * .35, r * .3); g.lineTo(r * .15, -r * .2); g.lineTo(-r * .15, -r * .2); g.lineTo(-r * .35, r * .3); g.lineTo(-r * .55, -r * .05); g.closePath(); g.fill();
    eyes(g, 0, -r * .05, r * .26, r * .12, '#e8fff6', '#9fffe0');
    g.fillStyle = '#0a2a2a'; ell(g, -r * .26, -r * .03, r * .05, r * .06); g.fill(); ell(g, r * .26, -r * .03, r * .05, r * .06); g.fill();
    g.fillStyle = 'rgba(140,230,255,.8)'; ell(g, r * .6, r * .55, r * .07, r * .12); g.fill(); ell(g, -r * .5, r * .7, r * .05, r * .09); g.fill();
  },
  stone(g, r) {
    g.strokeStyle = OUT; g.lineWidth = 1.8;
    g.fillStyle = lin(g, -r, -r, r, r, [[0, '#9aa3a0'], [.5, '#6f7875'], [1, '#454c4a']]);
    rr(g, -r * .78, -r * .95, r * 1.56, r * 1.85, r * .3); g.fill(); g.stroke();
    g.fillStyle = 'rgba(90,150,80,.7)'; ell(g, -r * .5, -r * .8, r * .3, r * .14); g.fill(); ell(g, r * .45, r * .75, r * .32, r * .12); g.fill();
    g.strokeStyle = 'rgba(30,30,30,.45)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(r * .5, -r * .9); g.lineTo(r * .3, -r * .5); g.lineTo(r * .55, -r * .2); g.stroke();
    g.fillStyle = '#c8322a'; g.font = `900 ${r * .62}px "PMingLiU","Noto Serif TC",serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('敢', 0, r * .35);
    g.fillStyle = '#ffae3a'; g.shadowColor = '#ff8a00'; g.shadowBlur = 8;
    g.fillRect(-r * .48, -r * .38, r * .3, r * .1); g.fillRect(r * .18, -r * .38, r * .3, r * .1); g.shadowBlur = 0;
  },
  boss(g, r) {
    g.fillStyle = radial(g, 0, 0, r * .3, r * 1.25, [[0, 'rgba(120,40,160,.55)'], [1, 'rgba(60,0,90,0)']]); g.beginPath(); g.arc(0, 0, r * 1.25, 0, TAU); g.fill();
    g.strokeStyle = OUT; g.lineWidth = 2.2;
    // 斗篷
    g.fillStyle = lin(g, 0, -r, 0, r, [[0, '#3a1f52'], [1, '#120a1c']]);
    g.beginPath(); g.moveTo(0, -r * .7); g.quadraticCurveTo(r * 1.0, -r * .4, r * .95, r * .85);
    for (let i = 0; i < 6; i++) { const x = r * .95 - (i + 1) * r * .317; g.quadraticCurveTo(x + r * .16, r * (i % 2 ? .7 : 1.05), x, r * .85); }
    g.quadraticCurveTo(-r * 1.0, -r * .4, 0, -r * .7); g.fill(); g.stroke();
    // 角
    g.fillStyle = '#e8dcc4';
    g.beginPath(); g.moveTo(-r * .3, -r * .75); g.quadraticCurveTo(-r * .9, -r * 1.0, -r * .75, -r * 1.25); g.quadraticCurveTo(-r * .6, -r * 1.0, -r * .12, -r * .9); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(r * .3, -r * .75); g.quadraticCurveTo(r * .9, -r * 1.0, r * .75, -r * 1.25); g.quadraticCurveTo(r * .6, -r * 1.0, r * .12, -r * .9); g.fill(); g.stroke();
    // 面具
    g.fillStyle = lin(g, 0, -r * .9, 0, r * .1, [[0, '#f4efe4'], [1, '#cfc4ae']]);
    g.beginPath(); g.moveTo(0, -r * .95); g.quadraticCurveTo(r * .55, -r * .9, r * .5, -r * .35); g.quadraticCurveTo(r * .35, r * .1, 0, r * .18); g.quadraticCurveTo(-r * .35, r * .1, -r * .5, -r * .35); g.quadraticCurveTo(-r * .55, -r * .9, 0, -r * .95); g.fill(); g.stroke();
    g.fillStyle = '#c8322a';
    g.beginPath(); g.moveTo(-r * .45, -r * .55); g.quadraticCurveTo(-r * .2, -r * .75, -r * .05, -r * .5); g.quadraticCurveTo(-r * .25, -r * .45, -r * .45, -r * .55); g.fill();
    g.beginPath(); g.moveTo(r * .45, -r * .55); g.quadraticCurveTo(r * .2, -r * .75, r * .05, -r * .5); g.quadraticCurveTo(r * .25, -r * .45, r * .45, -r * .55); g.fill();
    g.fillRect(-r * .04, -r * .9, r * .08, r * .3);
    g.fillStyle = '#ffe36a'; g.shadowColor = '#ffcc00'; g.shadowBlur = 14;
    ell(g, -r * .22, -r * .45, r * .09, r * .06); g.fill(); ell(g, r * .22, -r * .45, r * .09, r * .06); g.fill(); g.shadowBlur = 0;
    g.fillStyle = '#2a0e10'; g.beginPath(); g.moveTo(-r * .22, -r * .12); g.quadraticCurveTo(0, r * .05, r * .22, -r * .12); g.quadraticCurveTo(0, -r * .02, -r * .22, -r * .12); g.fill();
    g.fillStyle = '#f2c14e'; g.beginPath(); g.arc(0, -r * .02, r * .09, 0, TAU); g.fill(); g.stroke();
  },
};
const ESPR = {};
function buildEnemySprites() { for (const k in ENEMY_ART) ESPR[k] = makeSprite(E[k].r, ENEMY_ART[k], k === 'boss' ? 16 : 10); }

const MISC = {};
function buildMiscSprites() {
  MISC.shadow = makeSprite(20, (g, r) => { g.fillStyle = radial(g, 0, 0, 1, r, [[0, 'rgba(0,0,0,.5)'], [1, 'rgba(0,0,0,0)']]); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); }, 0);
  const gem = (c1, c2, c3) => makeSprite(6, (g, r) => {
    g.fillStyle = radial(g, 0, 0, 1, r * 2, [[0, c3], [1, 'rgba(0,0,0,0)']]); g.beginPath(); g.arc(0, 0, r * 2, 0, TAU); g.fill();
    g.fillStyle = lin(g, 0, -r, 0, r, [[0, c1], [1, c2]]);
    g.beginPath(); g.moveTo(0, -r * 1.2); g.lineTo(r * .85, 0); g.lineTo(0, r * 1.2); g.lineTo(-r * .85, 0); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.moveTo(0, -r * 1.0); g.lineTo(r * .35, -r * .1); g.lineTo(-r * .2, -r * .1); g.fill();
  }, 8);
  MISC.gem = [gem('#c9fff0', '#2fbf8f', 'rgba(90,255,200,.45)'), gem('#cfe6ff', '#3a6fe0', 'rgba(90,160,255,.5)'), gem('#ffd6ff', '#b03ad6', 'rgba(230,110,255,.55)'), gem('#fff6c9', '#e08a12', 'rgba(255,200,60,.6)')];
  MISC.coin = makeSprite(7, (g, r) => {
    g.fillStyle = radial(g, -r * .3, -r * .3, 1, r, [[0, '#fff6c0'], [.5, '#f2c14e'], [1, '#a46a10']]); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
    g.strokeStyle = '#7a4c08'; g.lineWidth = 1; g.stroke(); g.fillStyle = '#6a4206'; g.fillRect(-r * .28, -r * .28, r * .56, r * .56);
  }, 4);
  MISC.food = makeSprite(10, (g, r) => { // 肉粽
    g.strokeStyle = OUT; g.lineWidth = 1.3;
    g.fillStyle = lin(g, 0, -r, 0, r, [[0, '#8fcf6a'], [1, '#3f7f2e']]);
    g.beginPath(); g.moveTo(0, -r); g.lineTo(r * .95, r * .7); g.lineTo(-r * .95, r * .7); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#e9d39a'; g.lineWidth = 2; g.beginPath(); g.moveTo(-r * .55, r * .05); g.lineTo(r * .55, r * .05); g.stroke();
    g.beginPath(); g.moveTo(0, -r * .4); g.lineTo(0, r * .8); g.stroke();
  }, 6);
  MISC.magnet = makeSprite(10, (g, r) => { // 紅包
    g.fillStyle = radial(g, 0, 0, 1, r * 1.6, [[0, 'rgba(255,80,80,.45)'], [1, 'rgba(255,0,0,0)']]); g.beginPath(); g.arc(0, 0, r * 1.6, 0, TAU); g.fill();
    g.fillStyle = lin(g, 0, -r, 0, r, [[0, '#ff5a4a'], [1, '#b81e1e']]); rr(g, -r * .7, -r, r * 1.4, r * 2, 3); g.fill();
    g.strokeStyle = '#ffd36b'; g.lineWidth = 1.2; g.stroke();
    g.fillStyle = '#ffd36b'; g.beginPath(); g.arc(0, -r * .1, r * .32, 0, TAU); g.fill();
    g.fillStyle = '#b81e1e'; g.font = `900 ${r * .5}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('福', 0, -r * .08);
  }, 8);
  MISC.chest = makeSprite(14, (g, r) => { // 平安福袋
    g.fillStyle = radial(g, 0, 0, 1, r * 1.7, [[0, 'rgba(255,220,100,.6)'], [1, 'rgba(255,200,0,0)']]); g.beginPath(); g.arc(0, 0, r * 1.7, 0, TAU); g.fill();
    g.strokeStyle = OUT; g.lineWidth = 1.5;
    g.fillStyle = lin(g, 0, -r, 0, r, [[0, '#ffdf7a'], [1, '#c8322a']]);
    g.beginPath(); g.moveTo(-r * .35, -r * .5); g.quadraticCurveTo(-r * 1.0, r * .1, -r * .7, r * .8); g.quadraticCurveTo(0, r * 1.05, r * .7, r * .8); g.quadraticCurveTo(r * 1.0, r * .1, r * .35, -r * .5); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#c8322a'; g.beginPath(); g.moveTo(-r * .35, -r * .5); g.lineTo(-r * .5, -r * .95); g.lineTo(0, -r * .7); g.lineTo(r * .5, -r * .95); g.lineTo(r * .35, -r * .5); g.fill(); g.stroke();
    g.fillStyle = '#7a1410'; g.font = `900 ${r * .7}px "PMingLiU",serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('福', 0, r * .25);
  }, 10);
  MISC.paperProj = makeSprite(9, (g, r) => {
    g.fillStyle = 'rgba(255,210,90,.4)'; ell(g, 0, 0, r * 1.2, r * .8); g.fill();
    g.fillStyle = lin(g, -r, 0, r, 0, [[0, '#ffe9a0'], [1, '#d9a22a']]); g.fillRect(-r * .9, -r * .55, r * 1.8, r * 1.1);
    g.strokeStyle = '#c8322a'; g.lineWidth = 1; g.strokeRect(-r * .65, -r * .35, r * 1.3, r * .7);
    g.fillStyle = '#c8322a'; g.beginPath(); g.arc(0, 0, r * .18, 0, TAU); g.fill();
  }, 4);
  MISC.spear = makeSprite(26, (g, r) => { // 蔥
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(140,255,150,.35)'; g.lineWidth = 9; g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); g.stroke();
    g.strokeStyle = '#f4f7e8'; g.lineWidth = 5; g.beginPath(); g.moveTo(-r, 0); g.lineTo(-r * .2, 0); g.stroke();
    g.strokeStyle = '#4fbf5a'; g.lineWidth = 4.5; g.beginPath(); g.moveTo(-r * .25, 0); g.lineTo(r * .95, 0); g.stroke();
    g.strokeStyle = '#2f8f3a'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(r * .2, 0); g.quadraticCurveTo(r * .55, -6, r * .85, -7); g.stroke();
    g.beginPath(); g.moveTo(r * .1, 0); g.quadraticCurveTo(r * .45, 5, r * .75, 6); g.stroke();
    g.strokeStyle = '#d8d0b0'; g.lineWidth = 1; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-r, 0); g.lineTo(-r - 4, -3 + i * 2); g.stroke(); }
  }, 6);
  MISC.slipper = makeSprite(12, (g, r) => {
    g.strokeStyle = OUT; g.lineWidth = 1.4;
    g.fillStyle = '#4f9cf0'; ell(g, 0, 0, r * .62, r); g.fill(); g.stroke();
    g.fillStyle = '#d8ecff'; ell(g, 0, r * .05, r * .42, r * .8); g.fill();
    g.strokeStyle = '#1f5fb0'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(-r * .55, -r * .25); g.quadraticCurveTo(0, -r * .6, r * .55, -r * .25); g.stroke();
  }, 6);
  MISC.wheel = makeSprite(13, (g, r) => {
    g.fillStyle = radial(g, 0, 0, 1, r * 1.5, [[0, 'rgba(255,170,60,.75)'], [1, 'rgba(255,60,0,0)']]); g.beginPath(); g.arc(0, 0, r * 1.5, 0, TAU); g.fill();
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU; g.save(); g.rotate(a);
      g.fillStyle = i % 2 ? '#ffcf4a' : '#ff6a2a';
      g.beginPath(); g.moveTo(r * .55, -r * .25); g.quadraticCurveTo(r * 1.15, -r * .25, r * 1.2, r * .25); g.quadraticCurveTo(r * .9, 0, r * .55, r * .2); g.fill(); g.restore();
    }
    g.strokeStyle = '#f2c14e'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r * .6, 0, TAU); g.stroke();
    g.strokeStyle = '#c8322a'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, r * .35, 0, TAU); g.stroke();
    g.fillStyle = '#fff3c0'; g.beginPath(); g.arc(0, 0, r * .16, 0, TAU); g.fill();
  }, 6);
  MISC.bomb = makeSprite(6, (g, r) => {
    g.strokeStyle = OUT; g.lineWidth = 1; g.fillStyle = '#d42a2a'; rr(g, -r * .5, -r, r, r * 2, 2); g.fill(); g.stroke();
    g.fillStyle = '#f2c14e'; g.fillRect(-r * .5, -r * .25, r, r * .5);
    g.strokeStyle = '#888'; g.beginPath(); g.moveTo(0, -r); g.lineTo(r * .4, -r * 1.5); g.stroke();
  }, 6);
  MISC.ebullet = makeSprite(7, (g, r) => {
    g.fillStyle = radial(g, 0, 0, 1, r * 1.6, [[0, 'rgba(255,255,255,1)'], [.3, 'rgba(230,120,255,.95)'], [1, 'rgba(120,0,200,0)']]); g.beginPath(); g.arc(0, 0, r * 1.6, 0, TAU); g.fill();
  }, 4);
  MISC.ring = makeSprite(64, (g, r) => { // 平安香光環
    g.fillStyle = radial(g, 0, 0, r * .2, r, [[0, 'rgba(200,170,255,0)'], [.75, 'rgba(200,170,255,.10)'], [.95, 'rgba(225,205,255,.35)'], [1, 'rgba(200,170,255,0)']]);
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
  }, 0);
  MISC.glow = makeSprite(64, (g, r) => { g.fillStyle = radial(g, 0, 0, 1, r, [[0, 'rgba(255,190,110,.55)'], [.5, 'rgba(255,150,70,.18)'], [1, 'rgba(255,120,40,0)']]); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); }, 0);
  MISC.eliteGlow = makeSprite(30, (g, r) => { g.fillStyle = radial(g, 0, 0, r * .3, r, [[0, 'rgba(255,215,90,.0)'], [.7, 'rgba(255,215,90,.45)'], [1, 'rgba(255,200,60,0)']]); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); }, 0);
}

/* ---------- 背景：宜蘭稻田夜景 ---------- */
let bgPattern = null;
const TILE = 512;
function buildBackground() {
  const S = 2, c = mk(TILE * S, TILE * S), g = c.getContext('2d');
  g.scale(S, S);
  g.fillStyle = '#12231f'; g.fillRect(0, 0, TILE, TILE);
  // 雜點
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '40,70,55' : '8,18,16'},${rand(.25, .6)})`; g.fillRect(rand(0, TILE), rand(0, TILE), rand(1, 3), rand(1, 3)); }
  const plots = [[10, 10, 236, 236], [266, 10, 236, 236], [10, 266, 236, 236], [266, 266, 236, 236]];
  plots.forEach(([x, y, w, h], idx) => {
    // 水田
    g.fillStyle = lin(g, x, y, x + w, y + h, [[0, '#13314a'], [.5, '#0f2638'], [1, '#132c3e']]);
    rr(g, x, y, w, h, 14); g.fill();
    g.save(); rr(g, x, y, w, h, 14); g.clip();
    // 倒影星點
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(200,230,255,${rand(.15, .55)})`; g.beginPath(); g.arc(x + rand(0, w), y + rand(0, h), rand(.4, 1.3), 0, TAU); g.fill(); }
    // 月光倒影
    g.fillStyle = 'rgba(160,200,255,.06)'; ell(g, x + w * .6, y + h * .4, 50, 16); g.fill();
    // 秧苗
    const horiz = idx % 2 === 0;
    for (let a = 16; a < (horiz ? h : w); a += 18) {
      for (let b = 12; b < (horiz ? w : h); b += 14) {
        const px = horiz ? x + b + rand(-1.5, 1.5) : x + a + rand(-1.5, 1.5), py = horiz ? y + a + rand(-1.5, 1.5) : y + b + rand(-1.5, 1.5);
        g.strokeStyle = rnd() < .5 ? 'rgba(90,170,90,.75)' : 'rgba(60,130,70,.75)'; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(px, py + 3); g.lineTo(px - 2, py - 3); g.moveTo(px, py + 3); g.lineTo(px + 2, py - 3); g.moveTo(px, py + 3); g.lineTo(px, py - 4); g.stroke();
      }
    }
    g.restore();
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; rr(g, x, y, w, h, 14); g.stroke();
  });
  // 田埂草
  for (let i = 0; i < 260; i++) {
    const onV = rnd() < .5; const x = onV ? (rnd() < .5 ? rand(0, 10) : rand(246, 266)) + (rnd() < .5 ? 0 : 0) : rand(0, TILE), y = onV ? rand(0, TILE) : (rnd() < .5 ? rand(246, 266) : rand(0, 10));
    g.strokeStyle = `rgba(${randi(60, 110)},${randi(120, 170)},${randi(70, 100)},.7)`; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-2, 2), y - rand(3, 6)); g.stroke();
  }
  bgPattern = { im: c, T: TILE };
}
/* 地板：先照目前縮放烤成一塊磚，之後每格只要貼 2~6 次（每格重算整片圖樣在省電模式的筆電上非常慢） */
let gTile = null, gKey = null, gK = 0;
function drawGround(g, k, ox, oy) {
  const st = bgPattern.T * k, n = Math.ceil(st) + 1;
  if (gKey !== bgPattern || gK !== k) {
    gKey = bgPattern; gK = k; gTile = mk(n, n); const c = gTile.getContext('2d'); c.imageSmoothingQuality = 'high';
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) c.drawImage(bgPattern.im, i * st, j * st, st, st);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = Math.floor(-ox / st); ox + i * st < cv.width; i++) for (let j = Math.floor(-oy / st); oy + j * st < cv.height; j++) g.drawImage(gTile, Math.round(ox + i * st), Math.round(oy + j * st));
  g.setTransform(k, 0, 0, k, ox, oy);
}

/* ---------- 場景裝飾：石燈籠、土地公小廟、竹叢 ---------- */
const DECOR = [];
function buildDecor() {
  DECOR.push(makeSprite(26, (g, r) => { // 石燈籠
    g.fillStyle = radial(g, 0, -r * .2, 1, r, [[0, 'rgba(255,190,90,.55)'], [1, 'rgba(255,150,50,0)']]); g.beginPath(); g.arc(0, -r * .2, r, 0, TAU); g.fill();
    g.strokeStyle = OUT; g.lineWidth = 1.3; g.fillStyle = '#7d8580';
    g.fillRect(-4, r * .1, 8, r * .55); g.strokeRect(-4, r * .1, 8, r * .55);
    rr(g, -9, r * .62, 18, 6, 2); g.fill(); g.stroke();
    g.fillStyle = '#ffd27a'; g.fillRect(-6, -r * .35, 12, 11); g.strokeRect(-6, -r * .35, 12, 11);
    g.fillStyle = '#6d7570'; g.beginPath(); g.moveTo(-13, -r * .35); g.lineTo(0, -r * .7); g.lineTo(13, -r * .35); g.closePath(); g.fill(); g.stroke();
    rr(g, -8, r * .02, 16, 5, 2); g.fill(); g.stroke();
  }, 4));
  DECOR.push(makeSprite(30, (g, r) => { // 土地公小廟
    g.fillStyle = radial(g, 0, 0, 1, r, [[0, 'rgba(255,120,80,.35)'], [1, 'rgba(255,80,40,0)']]); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
    g.strokeStyle = OUT; g.lineWidth = 1.3;
    g.fillStyle = '#c9b89a'; g.fillRect(-14, -4, 28, 22); g.strokeRect(-14, -4, 28, 22);
    g.fillStyle = '#2a1410'; rr(g, -6, 2, 12, 16, 5); g.fill();
    g.fillStyle = '#ffcf6a'; g.beginPath(); g.arc(0, 9, 2.5, 0, TAU); g.fill();
    g.fillStyle = '#c8322a'; g.beginPath(); g.moveTo(-22, -2); g.quadraticCurveTo(-12, -8, -10, -16); g.lineTo(10, -16); g.quadraticCurveTo(12, -8, 22, -2); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#f2c14e'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-23, -2); g.quadraticCurveTo(-25, -6, -21, -8); g.moveTo(23, -2); g.quadraticCurveTo(25, -6, 21, -8); g.stroke();
    g.fillStyle = '#c8322a'; g.fillRect(-10, 18, 4, 4); g.fillRect(6, 18, 4, 4);
  }, 4));
  DECOR.push(makeSprite(34, (g, r) => { // 竹叢
    for (let i = 0; i < 7; i++) {
      const x = rand(-16, 16), h = rand(36, 60), lean = rand(-8, 8);
      g.strokeStyle = i % 2 ? '#2f5a3a' : '#3d7048'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(x, r * .7); g.quadraticCurveTo(x + lean * .3, r * .7 - h * .5, x + lean, r * .7 - h); g.stroke();
      g.fillStyle = 'rgba(80,140,90,.85)';
      for (let k = 0; k < 4; k++) { const ly = r * .7 - h * (.4 + k * .17), lx = x + lean * (.4 + k * .17); g.beginPath(); g.ellipse(lx + 6, ly, 7, 2.2, -.5, 0, TAU); g.fill(); g.beginPath(); g.ellipse(lx - 6, ly - 3, 7, 2.2, .5, 0, TAU); g.fill(); }
    }
  }, 4));
}
function hash2(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

/* ---------- 圖示（匾額風格） ---------- */
const ICONS = {}, wIcon = (id, evo) => (evo && ICONS['e_' + id]) || ICONS['w_' + id];
function makeIcon(key, glyph, col) {
  const s = 96, c = mk(s, s), g = c.getContext('2d');
  g.fillStyle = lin(g, 0, 0, 0, s, [[0, shade(col, .25)], [1, shade(col, -.45)]]); rr(g, 4, 4, s - 8, s - 8, 18); g.fill();
  g.strokeStyle = '#f2c14e'; g.lineWidth = 4; rr(g, 4, 4, s - 8, s - 8, 18); g.stroke();
  g.strokeStyle = 'rgba(255,240,190,.45)'; g.lineWidth = 1.5; rr(g, 11, 11, s - 22, s - 22, 12); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.12)'; rr(g, 8, 8, s - 16, (s - 16) * .45, 14); g.fill();
  g.font = `900 52px "Noto Serif TC","PMingLiU","MingLiU",serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(0,0,0,.45)'; g.fillText(glyph, s / 2 + 2, s / 2 + 5);
  g.fillStyle = '#fffaf0'; g.fillText(glyph, s / 2, s / 2 + 2);
  ICONS[key] = { c, url: c.toDataURL() };
}
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, gg = (n >> 8) & 255, b = n & 255;
  const t = k < 0 ? 0 : 255, p = Math.abs(k);
  r = Math.round((t - r) * p + r); gg = Math.round((t - gg) * p + gg); b = Math.round((t - b) * p + b);
  return `rgb(${r},${gg},${b})`;
}
function buildIcons() {
  for (const k in W) makeIcon('w_' + k, W[k].glyph, W[k].col);
  for (const k in P) makeIcon('p_' + k, P[k].glyph, P[k].col);
  META.forEach(m => makeIcon('m_' + m.id, m.glyph, m.col));
  makeIcon('heal', '粽', '#5fae4a'); makeIcon('coin', '錢', '#e0a020');
  makeIcon('s_monthly', '月', '#e0a020'); makeIcon('s_noads', '淨', '#4aa0c8'); makeIcon('s_full', '全', '#c8322a'); makeIcon('s_night', '夜', '#4a4fbf');
}

/* ---------- 角色（Q 版，即時繪製） ---------- */
function lookFor(charId, skin) {
  const L = Object.assign({}, CHARS[charId].look);
  if (skin === 'gold') { L.outfit = '#e2b23a'; L.trim = '#fff1b8'; L.aura = 'rgba(255,215,90,'; }
  if (skin === 'night') { L.outfit = '#2e3478'; L.trim = '#7ef9ff'; L.aura = 'rgba(110,240,255,'; }
  return L;
}
function drawChar(g, L, t, moving, face) {
  const sw = moving ? Math.sin(t * 13) : 0;
  const bob = moving ? Math.abs(Math.sin(t * 13)) * 1.6 : Math.sin(t * 3) * .6;
  g.lineJoin = 'round'; g.lineCap = 'round';
  if (L.aura) { g.fillStyle = radial(g, 0, -4, 2, 26, [[0, L.aura + '.45)'], [1, L.aura + '0)']]); g.beginPath(); g.arc(0, -4, 26, 0, TAU); g.fill(); }
  g.save(); g.scale(face < 0 ? -1 : 1, 1);
  g.strokeStyle = OUT; g.lineWidth = 1.3;
  // 背部配件
  if (L.acc === 'scarf') { g.strokeStyle = '#4fbf5a'; g.lineWidth = 3; g.beginPath(); g.moveTo(-6, 4); g.lineTo(-13, -22); g.stroke(); g.strokeStyle = '#f4f7e8'; g.beginPath(); g.moveTo(-6, 4); g.lineTo(-8, -3); g.stroke(); g.strokeStyle = OUT; g.lineWidth = 1.3; }
  if (L.acc === 'kid') { g.strokeStyle = '#c8322a'; g.lineWidth = 1; for (let i = 0; i < 5; i++) { g.fillStyle = '#e03030'; g.fillRect(-12 - i * .6, -4 + i * 3.4, 4, 3); } g.strokeStyle = OUT; g.lineWidth = 1.3; }
  // 腿
  g.fillStyle = '#2a2430';
  rr(g, -6, 6 - bob + sw * 2, 5, 10, 2); g.fill(); rr(g, 1, 6 - bob - sw * 2, 5, 10, 2); g.fill();
  g.translate(0, -bob);
  // 身體
  g.fillStyle = lin(g, 0, -4, 0, 12, [[0, shade(L.outfit, .12)], [1, shade(L.outfit, -.25)]]);
  rr(g, -8.5, -4, 17, 15, 5); g.fill(); g.stroke();
  if (L.acc === 'apron') { g.fillStyle = '#fbfbf5'; rr(g, -6, -2, 12, 13, 3); g.fill(); g.stroke(); }
  if (L.acc === 'bun') { g.fillStyle = 'rgba(255,255,255,.55)'; [[-4, 1], [3, 4], [-2, 8], [5, -1]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 1.3, 0, TAU); g.fill(); }); }
  g.fillStyle = L.trim; g.fillRect(-8, 4, 16, 2.5);
  // 手
  g.fillStyle = L.skin;
  g.beginPath(); g.arc(-10, 2 + sw * 2, 3, 0, TAU); g.fill(); g.stroke();
  g.beginPath(); g.arc(10, 2 - sw * 2, 3, 0, TAU); g.fill(); g.stroke();
  // 頭
  g.fillStyle = L.skin; g.beginPath(); g.arc(0, -13, 10.5, 0, TAU); g.fill(); g.stroke();
  // 頭髮
  g.fillStyle = L.hair;
  if (L.acc === 'kid') {
    g.beginPath(); g.moveTo(-10.5, -13); for (let i = 0; i <= 6; i++) { const a = Math.PI + i / 6 * Math.PI; g.lineTo(Math.cos(a) * (i % 2 ? 14 : 10.5), -13 + Math.sin(a) * (i % 2 ? 14 : 10.5)); } g.lineTo(10.5, -13); g.quadraticCurveTo(0, -18, -10.5, -13); g.fill(); g.stroke();
  } else {
    g.beginPath(); g.arc(0, -14, 10.8, Math.PI * 1.02, Math.PI * 1.98); g.quadraticCurveTo(4, -17, 1, -14); g.quadraticCurveTo(-3, -18, -10.7, -13); g.closePath(); g.fill(); g.stroke();
  }
  // 臉
  g.fillStyle = '#1a1214'; ell(g, 1.5, -11.5, 1.6, 2.1); g.fill(); ell(g, 7, -11.5, 1.6, 2.1); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(2, -12.3, .6, 0, TAU); g.fill(); g.beginPath(); g.arc(7.5, -12.3, .6, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,110,110,.45)'; ell(g, -1.5, -8, 2.2, 1.3); g.fill(); ell(g, 9, -8, 1.8, 1.2); g.fill();
  g.strokeStyle = '#6b2a20'; g.lineWidth = 1; g.beginPath(); g.arc(4.5, -8.2, 1.6, .2, Math.PI - .2); g.stroke();
  g.strokeStyle = OUT; g.lineWidth = 1.3;
  // 配件
  if (L.acc === 'crown') {
    g.fillStyle = '#f2c14e'; g.beginPath(); g.moveTo(-10, -18); g.quadraticCurveTo(0, -27, 10, -18); g.lineTo(9, -15.5); g.quadraticCurveTo(0, -22, -9, -15.5); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#e8322a'; [[0, -27, 3.2], [-8, -23, 2.4], [8, -23, 2.4]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.stroke(); });
    g.fillStyle = '#e8322a'; g.beginPath(); g.arc(-11, -12, 2.3, 0, TAU); g.fill(); g.stroke();
  } else if (L.acc === 'bun') {
    g.fillStyle = L.hair; g.beginPath(); g.arc(-7, -22, 4.5, 0, TAU); g.fill(); g.stroke();
    g.strokeStyle = '#3a2a20'; g.lineWidth = 1; g.beginPath(); g.arc(1.6, -11.5, 2.8, 0, TAU); g.moveTo(9.8, -11.5); g.arc(7, -11.5, 2.8, 0, TAU); g.moveTo(4.4, -11.5); g.lineTo(4.2, -11.5); g.stroke();
  } else if (L.acc === 'hat') {
    g.fillStyle = lin(g, 0, -30, 0, -14, [[0, '#f1dc9e'], [1, '#bf9b52']]);
    g.beginPath(); g.moveTo(-17, -15); g.lineTo(0, -30); g.lineTo(17, -15); g.quadraticCurveTo(0, -12, -17, -15); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(120,80,30,.5)'; g.lineWidth = .8; g.beginPath(); g.moveTo(-8, -21); g.lineTo(0, -30); g.lineTo(8, -21); g.stroke(); g.strokeStyle = OUT; g.lineWidth = 1.3;
    g.fillStyle = '#efefef'; g.beginPath(); g.moveTo(1, -6); g.quadraticCurveTo(5, 0, 9, -6); g.closePath(); g.fill();
  } else if (L.acc === 'scarf') {
    g.fillStyle = '#4fbf5a'; g.beginPath(); g.arc(0, -15, 11, Math.PI * 1.05, Math.PI * 1.95); g.lineTo(9, -16); g.quadraticCurveTo(0, -20, -9, -16); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-9, -17); g.lineTo(-15, -12); g.lineTo(-12, -10); g.closePath(); g.fill(); g.stroke();
  } else if (L.acc === 'apron') {
    g.fillStyle = '#c8322a'; g.fillRect(-10.5, -19, 21, 3.4); g.strokeRect(-10.5, -19, 21, 3.4);
  } else if (L.acc === 'kid') {
    g.fillStyle = '#ff4d4d'; g.fillRect(-10.6, -17, 21.2, 3); g.strokeRect(-10.6, -17, 21.2, 3);
  }
  g.restore();
}

/* =========================================================
 *  正式美術（Gemini 生成的原創圖，build_assets.py 切好放在 assets/）
 *  載入失敗時自動退回上面的程式繪製版本
 * ========================================================= */
const IMG = {};
const FX_IDS = ['explode', 'bolt', 'ring', 'smoke', 'ghost', 'spark', 'orb', 'dust'];
const FXI = {};
// 正方形精靈（給投射物、掉落物用；沿用 half 的畫法）
function squareSprite(im, size) {
  const c = mk(size * SPR, size * SPR), g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  const k = Math.min(c.width / im.width, c.height / im.height), w = im.width * k, h = im.height * k;
  g.drawImage(scaledCanvas(im, w, h), (c.width - w) / 2, (c.height - h) / 2, w, h);
  return { c, f: c, half: size / 2 };
}
// 特效圖（黑底，用加亮混合畫）：預先縮小
function fxCanvas(im) { const k = 160 / Math.max(im.width, im.height); return scaledCanvas(im, im.width * k, im.height * k); }
const SYM_IDS = ['plus', 'minus', 'times', 'div', 'sqrt', 'pi']; // 莊老的數學符號
const SYM = [];
const ENEMY_IDS = ['wisp', 'paper', 'imp', 'lantern', 'drowned', 'stone'];
const PROP_IDS = ['lantern', 'shrine', 'bamboo', 'banyan', 'stall', 'rocks',
  'hk_neon', 'hk_stall', 'hk_mailbox', 'hk_crates', 'sh_gate', 'sh_laundry', 'sh_lamp', 'sh_stove', 'ny_palm', 'ny_satay', 'ny_pillar', 'ny_flower',
  'mo_lamp', 'mo_ruin', 'mo_house', 'mo_tart', 'bj_gate', 'bj_cart', 'bj_wall', 'bj_tree', 'xa_wall', 'xa_warrior', 'xa_pagoda', 'xa_grill'];
const PROP_H = { lantern: 78, shrine: 92, bamboo: 130, banyan: 190, stall: 118, rocks: 76,
  hk_neon: 150, hk_stall: 100, hk_mailbox: 70, hk_crates: 72, sh_gate: 170, sh_laundry: 120, sh_lamp: 130, sh_stove: 62, ny_palm: 190, ny_satay: 96, ny_pillar: 150, ny_flower: 120,
  mo_lamp: 140, mo_ruin: 190, mo_house: 170, mo_tart: 100, bj_gate: 130, bj_cart: 96, bj_wall: 90, bj_tree: 170, xa_wall: 150, xa_warrior: 96, xa_pagoda: 190, xa_grill: 92 };
const ENEMY_H = { wisp: 34, paper: 40, imp: 34, lantern: 44, drowned: 46, stone: 66, boss: 176 };
const HERO_H = 74;
const ICON_IMG = ['w_wheel', 'w_slipper', 'w_paper', 'w_incense', 'w_fire', 'w_salt', 'w_thunder', 'w_spear', 'w_math',
  'p_shoes', 'p_bento', 'p_charm', 'p_tea', 'p_envelope', 'p_mirror', 'p_cake', 'i_gem', 'i_coin', 'i_food', 'i_magnet', 'i_chest'];
function loadImg(key, src) {
  return new Promise(res => { const im = new Image(); im.onload = () => { IMG[key] = im; res(true); }; im.onerror = () => { console.warn('素材載入失敗：', src); res(false); }; im.src = src; });
}
// 開場只載「共用素材＋目前選的關卡」；其他關卡的地面、道具、魔王進關前（或在主選單切到那一關時）才載
const stageKeys = S => [S.ground, S.boss.img].concat(S.props.map(p => 'prop_' + p));
function loadAssets(onP) {
  const jobs = [];
  CHAR_IDS.forEach(c => jobs.push('hero_' + c));
  Object.values(SKINS).forEach(S => { if (S.img) jobs.push(S.img); });
  ENEMY_IDS.forEach(e => jobs.push('enemy_' + e));
  ICON_IMG.forEach(k => jobs.push('icon_' + k));
  ['proj_wheel', 'proj_paper', 'proj_slipper', 'proj_spear', 'proj_fire', 'gem_green', 'gem_purple', 'coin'].forEach(k => jobs.push(k));
  FX_IDS.forEach(k => jobs.push('fx_' + k));
  SYM_IDS.forEach(k => jobs.push('sym_' + k));
  stageKeys(STAGES[0]).forEach(k => jobs.push(k));                       // 第一關的道具也是其他關的備用裝飾
  stageKeys(stageOf(save.stageSel || 1)).forEach(k => { if (!jobs.includes(k)) jobs.push(k); });
  let done = 0;
  return Promise.all(jobs.map(k => loadImg(k, AS(k)).then(r => { done++; onP && onP(done / jobs.length); return r; })));
}
const stageLoad = {};
function stageReady(id) { const S = stageOf(id); return stageKeys(S).every(k => IMG[k]) && !!GROUND_PAT[S.id]; }
function ensureStage(id) {
  const S = stageOf(id);
  if (!stageLoad[S.id]) stageLoad[S.id] = Promise.all(stageKeys(S).map(k => IMG[k] ? true : loadImg(k, AS(k)))).then(() => buildStageArt(S));
  return stageLoad[S.id];
}
function buildStageArt(S) {
  const im = IMG[S.ground] || IMG.ground;
  if (im && !GROUND_PAT[S.id]) GROUND_PAT[S.id] = { im, T: 640 };
  const bi = IMG[S.boss.img]; if (bi && !BOSS_SPR[S.id]) BOSS_SPR[S.id] = spriteFromImg(bi, ENEMY_H.boss);
  S.props.forEach(p => { if (IMG['prop_' + p] && !PROP_SPR[p]) PROP_SPR[p] = Object.assign(spriteFromImg(IMG['prop_' + p], PROP_H[p]), { id: p }); });
}
// 大圖一次縮太小會鋸齒：逐次減半
function scaledCanvas(im, w, h) {
  let src = im, sw = im.width, sh = im.height;
  while (sw / 2 > w * 1.4 && sh / 2 > h * 1.4) {
    const t = mk(sw / 2, sh / 2), tg = t.getContext('2d'); tg.imageSmoothingQuality = 'high'; tg.drawImage(src, 0, 0, t.width, t.height);
    src = t; sw = t.width; sh = t.height;
  }
  const c = mk(w, h), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height);
  return c;
}
function tintCanvas(c, col, a) {
  const t = mk(c.width, c.height), g = t.getContext('2d');
  g.drawImage(c, 0, 0); g.globalAlpha = a; g.globalCompositeOperation = 'color'; g.fillStyle = col; g.fillRect(0, 0, t.width, t.height);
  g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.drawImage(c, 0, 0);
  return t;
}
function spriteFromImg(im, hWorld, tint) {
  const wWorld = hWorld * im.width / im.height;
  let c = scaledCanvas(im, wWorld * SPR, hWorld * SPR);
  if (tint) c = tintCanvas(c, tint[0], tint[1]);
  const f = mk(c.width, c.height), fg = f.getContext('2d');
  fg.drawImage(c, 0, 0); fg.globalCompositeOperation = 'source-atop'; fg.fillStyle = 'rgba(255,240,230,.5)'; fg.fillRect(0, 0, f.width, f.height);
  const flip = x => { const t = mk(x.width, x.height), tg = t.getContext('2d'); tg.translate(x.width, 0); tg.scale(-1, 1); tg.drawImage(x, 0, 0); return t; };
  return { c, f, cL: flip(c), fL: flip(f), w: wWorld, h: hWorld, half: Math.max(wWorld, hWorld) / 2, img: true };
}
const SKIN_TINT = { gold: ['#e6b030', .7], night: ['#4a52ff', .55] };
const HERO_SPR = {};
function heroSprite(cid, skin) {
  const key = cid + '_' + skin;
  const im = IMG[heroKey(cid, skin)] || IMG['hero_' + cid];
  if (!HERO_SPR[key] && im) HERO_SPR[key] = spriteFromImg(im, HERO_H, SKIN_TINT[skin]);
  return HERO_SPR[key];
}
function applyImageArt() {
  ENEMY_IDS.forEach(k => { const im = IMG['enemy_' + k]; if (im) ESPR[k] = spriteFromImg(im, ENEMY_H[k]); });
  STAGES.forEach(S => { if (stageKeys(S).every(k => IMG[k])) buildStageArt(S); });
  const props = STAGES[0].props.map(p => PROP_SPR[p]).filter(Boolean);
  if (props.length) { DECOR.length = 0; props.forEach(p => DECOR.push(p)); DECOR_ALL = DECOR.slice(); }
  setStageVisual(save.stageSel || 1);
  ICON_IMG.forEach(k => { const im = IMG['icon_' + k]; if (im) ICONS[k] = { c: im, url: im.src }; });
  W_IDS.forEach(k => { const im = new Image(); im.onload = () => { ICONS['e_' + k] = { c: im, url: im.src }; }; im.src = AS('icon_e_' + k); });
  // 局外成長、商店圖示：能對應的就用正式圖
  const map = { m_might: 'p_charm', m_body: 'p_bento', m_feet: 'p_shoes', m_luck: 'i_coin', m_wis: 'i_gem', m_mag: 'p_envelope', m_cd: 'p_tea', m_revive: 'i_chest',
    s_monthly: 'i_coin', s_noads: 'p_mirror', s_full: 'i_chest', heal: 'i_food', coin: 'i_coin' };
  for (const k in map) if (ICONS[map[k]] && IMG['icon_' + map[k]]) ICONS[k] = ICONS[map[k]];
  // 世界中的掉落物：紅包、福袋、肉粽用正式圖（裁掉徽章外框）
  const pick = (k, size) => { const im = IMG['icon_' + k]; if (!im) return null; const c = mk(size * SPR, size * SPR), g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.beginPath(); g.arc(c.width / 2, c.height / 2, c.width * .47, 0, TAU); g.clip(); g.drawImage(im, im.width * .14, im.height * .14, im.width * .72, im.height * .72, 0, 0, c.width, c.height); return { c, f: c, half: size / 2 }; };
  const sq = (k, size) => IMG[k] ? squareSprite(IMG[k], size) : null;
  MISC.wheel = sq('proj_wheel', 34) || MISC.wheel; MISC.paperProj = sq('proj_paper', 26) || MISC.paperProj;
  MISC.slipper = sq('proj_slipper', 30) || MISC.slipper; MISC.spear = sq('proj_spear', 52) || MISC.spear; MISC.bomb = sq('proj_fire', 24) || MISC.bomb;
  if (IMG.gem_green && IMG.gem_purple) MISC.gem = [sq('gem_green', 14), sq('gem_green', 18), sq('gem_purple', 18), sq('gem_purple', 24)];
  MISC.coin = sq('coin', 16) || MISC.coin;
  SYM_IDS.forEach((k, i) => { if (IMG['sym_' + k]) SYM[i] = sq('sym_' + k, 38); });
  FX_IDS.forEach(k => { if (IMG['fx_' + k]) FXI[k] = fxCanvas(IMG['fx_' + k]); });
  MISC.food = pick('i_food', 22) || MISC.food; MISC.magnet = pick('i_magnet', 22) || MISC.magnet; MISC.chest = pick('i_chest', 30) || MISC.chest;
}

const GROUND_PAT = {}, BOSS_SPR = {}, PROP_SPR = {};
let DECOR_ALL = null;
function setStageVisual(id) {
  const S = stageOf(id);
  if (GROUND_PAT[S.id]) bgPattern = GROUND_PAT[S.id];
  if (BOSS_SPR[S.id]) ESPR.boss = BOSS_SPR[S.id];
  if (DECOR_ALL) { const list = S.props.map(k => PROP_SPR[k]).filter(Boolean); DECOR.length = 0; (list.length ? list : DECOR_ALL).forEach(d => DECOR.push(d)); }
}
function drawHeroSprite(g, s, L, t, moving, face, dirx) {
  const run = moving ? Math.sin(t * 14) : 0;
  const bob = moving ? Math.abs(run) * 3.2 : Math.sin(t * 2.6) * .8;
  const sy = moving ? 1 - Math.abs(run) * .045 : 1 + Math.sin(t * 2.6) * .018, sx = 2 - sy;
  const tilt = moving ? dirx * .09 + run * .05 : 0;
  if (L.aura) { g.fillStyle = radial(g, 0, -s.h * .35, 2, s.h * .7, [[0, L.aura + '.5)'], [1, L.aura + '0)']]); g.beginPath(); g.arc(0, -s.h * .35, s.h * .7, 0, TAU); g.fill(); }
  g.translate(0, 16); g.rotate(tilt); g.scale((face < 0 ? -1 : 1) * sx, sy);
  g.drawImage(s.c, -s.w / 2, -s.h - bob, s.w, s.h);
}

/* =========================================================
 *  物件池
 * ========================================================= */
class Pool {
  constructor(make, n) { this.make = make; this.free = []; this.list = []; for (let i = 0; i < n; i++) this.free.push(make()); }
  get() { const o = this.free.pop() || this.make(); this.list.push(o); return o; }
  sweep(dead) { const l = this.list; let j = 0; for (let i = 0; i < l.length; i++) { const o = l[i]; if (dead(o)) this.free.push(o); else l[j++] = o; } l.length = j; }
  clear() { for (const o of this.list) this.free.push(o); this.list.length = 0; }
}
let UID = 1;
const enemies = new Pool(() => ({ uid: 0, type: 'wisp', x: 0, y: 0, r: 10, hp: 1, maxHp: 1, spd: 0, dmg: 0, xp: 1, kx: 0, ky: 0, flash: 0, slowT: 0, slow: 0, cdWheel: 0, cdAura: 0, cdBoom: 0, dead: false, elite: false, sz: 1, ph: 0, heavy: false }), 900);
const projs = new Pool(() => ({ kind: '', x: 0, y: 0, vx: 0, vy: 0, r: 5, dmg: 0, pierce: 1, life: 0, ang: 0, hits: [], phase: 0, dist: 0, travel: 0, spin: 0 }), 600);
const pickups = new Pool(() => ({ kind: 'xp', x: 0, y: 0, v: 1, tier: 0, mag: false, sp: 0, dead: false, ph: 0 }), 700);
const parts = new Pool(() => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 2, col: '#fff', add: false }), 1200);
const nums = new Pool(() => ({ x: 0, y: 0, v: 0, life: 0, crit: false, heal: false }), 90);
const bombs = new Pool(() => ({ x0: 0, y0: 0, x: 0, y: 0, tx: 0, ty: 0, t: 0, dur: .45, rad: 50, dmg: 0, done: false }), 80);
const fx = new Pool(() => ({ kind: '', x: 0, y: 0, life: 0, max: 1, r: 0, pts: null, col: '' }), 120);
const ebul = new Pool(() => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, r: 7 }), 300);

/* ---------- 空間格子 ---------- */
const GN = 128, CELL = 56;
const cellHead = new Int32Array(GN * GN);
let cellNext = new Int32Array(2048);
const qbuf = new Int32Array(4096);
function cellOf(x, y) { return ((Math.floor(x / CELL) & 127) << 7) | (Math.floor(y / CELL) & 127); }
function buildGrid() {
  cellHead.fill(-1);
  const L = enemies.list;
  if (cellNext.length < L.length) cellNext = new Int32Array(L.length * 2);
  for (let i = 0; i < L.length; i++) { const e = L[i]; if (e.dead) continue; const k = cellOf(e.x, e.y); cellNext[i] = cellHead[k]; cellHead[k] = i; }
}
function query(x, y, r) {
  let n = 0; const L = enemies.list;
  const pad = 30; // 最大怪物半徑以外的餘裕（王另外處理）
  const x0 = Math.floor((x - r - pad) / CELL), x1 = Math.floor((x + r + pad) / CELL), y0 = Math.floor((y - r - pad) / CELL), y1 = Math.floor((y + r + pad) / CELL);
  for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
    let i = cellHead[((cx & 127) << 7) | (cy & 127)];
    while (i !== -1) {
      const e = L[i];
      if (e && !e.dead && e.type !== 'boss') { const dx = e.x - x, dy = e.y - y, rr2 = r + e.r; if (dx * dx + dy * dy < rr2 * rr2 && n < 4096) qbuf[n++] = i; }
      i = cellNext[i];
    }
  }
  // 王的半徑大，直接檢查
  if (G && G.boss && !G.boss.dead) { const e = G.boss, dx = e.x - x, dy = e.y - y, rr2 = r + e.r; const bi = L.indexOf(e); if (bi >= 0 && dx * dx + dy * dy < rr2 * rr2 && n < 4096) qbuf[n++] = bi; }
  return n;
}

/* =========================================================
 *  音效（WebAudio 合成）
 * ========================================================= */
let AC = null, noiseBuf = null, sfxGain = null; const sfxLast = {};
// 正式音效（ElevenLabs 生成，assets/sfx/）；沒有檔案的才用程式合成
const SFX_FILES = ['hit', 'kill', 'pick', 'coin', 'lvl', 'chest', 'boom', 'zap', 'hurt', 'boss', 'ult', 'ready', 'clear', 'mini'];
const SFX_VOL = { hit: .3, kill: .32, pick: .28, coin: .4, lvl: .6, chest: .6, boom: .45, zap: .45, hurt: .55, boss: .8, ult: .85, ready: .6, clear: .8, mini: .7 };
const SFX_GAP = { hit: .05, kill: .06, pick: .06, coin: .08, boom: .09, zap: .08, hurt: .15 };
const sfxRaw = {}, sfxBuf = {};
SFX_FILES.forEach(n => { sfxRaw[n] = fetch(`assets/sfx/${n}.mp3?v=1`).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null); });
function sfxDecode() { SFX_FILES.forEach(n => sfxRaw[n].then(ab => { if (ab && AC) AC.decodeAudioData(ab.slice(0), b => { sfxBuf[n] = b; }, () => {}); })); }
function audioInit() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); Music.kick(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    sfxGain = AC.createGain(); sfxGain.gain.value = .9; sfxGain.connect(AC.destination);
    Music.attach(); sfxDecode();
    noiseBuf = AC.createBuffer(1, AC.sampleRate * .5, AC.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1;
  } catch (e) { AC = null; }
}
let sfxSeed = 12345; const sfxRnd = () => (sfxSeed = sfxSeed * 16807 % 2147483647) / 2147483647;
function sfx(name) {
  if (!AC || !save.settings.sfx) return;
  const now = AC.currentTime, gap = SFX_GAP[name] || 0;
  if (sfxLast[name] && now - sfxLast[name] < gap) return; sfxLast[name] = now;
  if (sfxBuf[name]) { // 正式音效：小音效隨機一點音高，比較不會聽膩
    const src = AC.createBufferSource(), gg = AC.createGain();
    src.buffer = sfxBuf[name]; if (SFX_GAP[name]) src.playbackRate.value = .9 + sfxRnd() * .22; // 音效用自己的亂數，不影響遊戲（同一組亂數才能重跑出同一局）
    gg.gain.value = SFX_VOL[name] || .5; src.connect(gg); gg.connect(sfxGain || AC.destination); src.start(now);
    return;
  }
  const out = AC.createGain(); out.connect(sfxGain || AC.destination);
  const tone = (type, f0, f1, dur, vol) => { const o = AC.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, now); o.frequency.exponentialRampToValueAtTime(f1, now + dur); const gg = AC.createGain(); gg.gain.setValueAtTime(vol, now); gg.gain.exponentialRampToValueAtTime(.001, now + dur); o.connect(gg); gg.connect(out); o.start(now); o.stop(now + dur + .02); };
  const noise = (dur, vol, freq, q) => { const s = AC.createBufferSource(); s.buffer = noiseBuf; const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1; const gg = AC.createGain(); gg.gain.setValueAtTime(vol, now); gg.gain.exponentialRampToValueAtTime(.001, now + dur); s.connect(f); f.connect(gg); gg.connect(out); s.start(now); s.stop(now + dur); };
  switch (name) {
    case 'hit': noise(.05, .12, 2400, 2); break;
    case 'pick': tone('sine', 900 + rnd() * 300, 1600, .07, .07); break;
    case 'boom': noise(.35, .35, 300, .7); tone('sine', 120, 40, .3, .25); break;
    case 'zap': noise(.18, .25, 4000, .5); tone('square', 1200, 200, .12, .05); break;
    case 'hurt': tone('square', 220, 90, .18, .09); break;
    case 'lvl': [0, .07, .14].forEach((d, i) => { const o = AC.createOscillator(); o.type = 'triangle'; o.frequency.value = [660, 880, 1320][i]; const gg = AC.createGain(); gg.gain.setValueAtTime(.0001, now + d); gg.gain.exponentialRampToValueAtTime(.12, now + d + .02); gg.gain.exponentialRampToValueAtTime(.001, now + d + .3); o.connect(gg); gg.connect(out); o.start(now + d); o.stop(now + d + .32); }); break;
    case 'chest': tone('triangle', 500, 1500, .4, .12); break;
    case 'boss': tone('sawtooth', 90, 45, 1.2, .18); noise(1.0, .15, 200, .5); break;
  }
}

/* =========================================================
 *  背景音樂（ElevenLabs 生成的原創配樂，assets/audio/）
 *  WebAudio 播放：無縫循環、曲目交叉淡入、可壓低音量
 * ========================================================= */
const Music = (() => {
  const LOOP = ['title', 'battle', 'boss'], ONE = ['win', 'lose'];
  const raw = {}, buf = {};
  let master = null, duck = null, cur = null, want = null, duckTo = 1;
  // 先把檔案下載好（還沒有 AudioContext 也能先抓）
  // 定案版本（2026-11-23 莊老師選建議版）：主選單＝好記主題曲、戰鬥＝電音三太子、王戰＝史詩管弦、勝利／失敗＝原版
  const FINAL = { title: 'title_B', battle: 'battle_B', boss: 'boss_B', win: 'win', lose: 'lose' };
  const fileOf = n => FINAL[n] || n;
  const getRaw = n => raw[n] || (raw[n] = fetch(`assets/web/audio/${fileOf(n)}.mp3`).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null));
  getRaw('title');
  function decode(n) {
    if (!buf[n]) buf[n] = getRaw(n).then(ab => ab ? new Promise(res => AC.decodeAudioData(ab.slice(0), res, () => res(null))) : null);
    return buf[n];
  }
  const on = () => save.settings.music !== false;
  function attach() {
    master = AC.createGain(); master.gain.value = on() ? .55 : 0; master.connect(AC.destination);
    duck = AC.createGain(); duck.gain.value = 1; duck.connect(master);
    decode('title'); decode('battle');
    kick();
  }
  function kick() { if (AC && want && (!cur || cur.name !== want)) play(want); }
  function play(name) {
    want = name;
    if (!AC || !master) return;
    if (cur && cur.name === name) return;
    const old = cur, me = { name, src: null, g: AC.createGain() };
    cur = me;
    const t = AC.currentTime;
    if (old) { old.g.gain.cancelScheduledValues(t); old.g.gain.setValueAtTime(old.g.gain.value, t); old.g.gain.linearRampToValueAtTime(0, t + 1.2); if (old.src) old.src.stop(t + 1.3); }
    if (!name) { cur = null; return; }
    decode(name).then(b => {
      if (!b || cur !== me) return;
      const s = AC.createBufferSource(); s.buffer = b; s.loop = true;
      const t2 = AC.currentTime; me.g.gain.setValueAtTime(0, t2); me.g.gain.linearRampToValueAtTime(1, t2 + (old ? 1.2 : .6));
      s.connect(me.g); me.g.connect(duck); s.start(t2); me.src = s;
    });
  }
  function stinger(name) {
    play(null);
    if (!AC || !master || !on()) return;
    decode(name).then(b => { if (!b) return; const s = AC.createBufferSource(); s.buffer = b; const g = AC.createGain(); g.gain.value = 1.1; s.connect(g); g.connect(master); s.start(); });
  }
  function setDuck(v) { duckTo = v; if (duck) { const t = AC.currentTime; duck.gain.cancelScheduledValues(t); duck.gain.setValueAtTime(duck.gain.value, t); duck.gain.linearRampToValueAtTime(v, t + .35); } }
  function setOn(v) { save.settings.music = v; persist(); if (master) { const t = AC.currentTime; master.gain.cancelScheduledValues(t); master.gain.linearRampToValueAtTime(v ? .55 : 0, t + .3); } }
  const prefetch = list => list.forEach(n => AC && master ? decode(n) : getRaw(n));
  return { attach, kick, play, stinger, setDuck, setOn, on, prefetch, get current() { return cur && cur.name; }, get playing() { return !!(cur && cur.src); } };
})();

/* =========================================================
 *  輸入
 * ========================================================= */
const keys = {};
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (G && G.state === 'play' && (e.code === 'Escape' || e.code === 'KeyP')) pauseGame();
  else if (G && G.state === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) resumeGame();
  if (G && G.state === 'play' && (e.code === 'Space' || e.code === 'KeyE')) castUlt();
  if (G && G.state === 'quiz' && !e.repeat) { const n = /^Digit([1-4])$/.exec(e.code), go = $('qzGo'); if (n) { const b = $('qzOps').children[n[1] - 1]; if (b) b.click(); } else if (e.code === 'Enter' && go.style.display !== 'none') { e.preventDefault(); go.click(); } }
  if (G && G.state === 'level' && /^Digit[1-4]$/.test(e.code)) { const b = $('cards').children[+e.code.slice(5) - 1]; if (b) b.click(); }
  if (DEBUG && G && G.state === 'play') {
    if (e.code === 'KeyB' && !G.bossSpawned) { G.t = RUN_LEN - .1; }
    if (e.code === 'Equal' || e.code === 'NumpadAdd') G.timeScale = Math.min(8, G.timeScale * 2);
    if (e.code === 'Minus' || e.code === 'NumpadSubtract') G.timeScale = Math.max(1, G.timeScale / 2);
    if (e.code === 'KeyL') gainXp(G.xpNeed);
  }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && G && G.state === 'play') e.preventDefault();
});
addEventListener('keyup', e => { keys[e.code] = false; });
const IS_TOUCH = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
// 電腦：視窗失去焦點就暫停。手機：滑到螢幕邊緣、下拉通知列也會失去焦點，不在這裡暫停（真的切走 App 由 visibilitychange 處理）
addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (!IS_TOUCH) { joy.active = false; if (G && G.state === 'play') pauseGame(); } });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && G && G.state === 'play') pauseGame();
  if (AC) { if (document.hidden) AC.suspend(); else AC.resume(); }
});

const joy = { active: false, id: -1, mode: 'touch', ox: 0, oy: 0, x: 0, y: 0, dx: 0, dy: 0, mx: -1, my: -1 };
const JOY_R = 44, JOY_FULL = .62; // 手指移動半徑的 62% 就全速
cv.addEventListener('pointerdown', e => {
  audioInit();
  if (!G || G.state !== 'play' || joy.active) return;
  joy.active = true; joy.id = e.pointerId; joy.mode = e.pointerType === 'mouse' ? 'mouse' : 'touch';
  joy.ox = joy.x = joy.mx = e.clientX; joy.oy = joy.y = joy.my = e.clientY; joy.dx = joy.dy = 0;
  try { cv.setPointerCapture(e.pointerId); } catch (err) {}
});
cv.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') { joy.mx = e.clientX; joy.my = e.clientY; }
  if (!joy.active || e.pointerId !== joy.id) return;
  if (joy.mode === 'mouse') return; // 滑鼠模式在 update 裡依游標位置算方向
  let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy; const d = Math.hypot(dx, dy);
  if (d > JOY_R) { // 浮動搖桿：拖太遠底座跟著走
    joy.ox += dx / d * (d - JOY_R); joy.oy += dy / d * (d - JOY_R); dx = e.clientX - joy.ox; dy = e.clientY - joy.oy;
  }
  joy.x = e.clientX; joy.y = e.clientY; joy.dx = dx / (JOY_R * JOY_FULL); joy.dy = dy / (JOY_R * JOY_FULL);
});
const joyEnd = e => { if (e.pointerId === joy.id) { joy.active = false; joy.dx = joy.dy = 0; joy.id = -1; joy.endT = performance.now(); } };
cv.addEventListener('pointerup', joyEnd); cv.addEventListener('pointercancel', joyEnd);
document.addEventListener('pointerdown', audioInit, { once: true });
document.addEventListener('contextmenu', e => e.preventDefault());

/* =========================================================
 *  遊戲狀態
 * ========================================================= */
let G = null;
const BASE_SPEED = 132, BASE_PICKUP = 95;
const SLOW_MAX = 1; // 選完加持、暫停回來的慢動作緩衝（秒）：讓手指有時間放回螢幕
const xpFor = l => Math.floor(4.5 + l * 3.4 + Math.pow(l, 1.8) * .45);
const MATH_HP = [1.2, 1.1, 1], MATH_DMG = [1.2, 1.1, 1];
const XP_MATH = [1.8, 1.3, 1.3]; // 開數學時每次升級要先答題、答對又升 2 級，所以升級慢一點：題目不會太密，也不會太快變強
const xpMath = (S, df) => XP_MATH[df || 0] * (1 + (S.id - 1) * .04); // 後面關卡怪多、升級快，再放慢，題目才不會越來越密
const xpNeedOf = l => xpFor(l) * (mathOn() ? xpMath(G.S, G.df) : 1);
const pv = id => G.passives[id] || 0, cLv = id => G.sutra[id] || 0;

function recalc() {
  const c = CHARS[G.char], m = G.meta, p = G.p, R = G.rule;
  p.dmgMul = (1 + .05 * (m.might || 0)) * (1 + .10 * pv('charm')) * (1 + (c.mod.dmg || 0)) * (R.dmg || 1) * (1 + .08 * cLv('c_sim'));
  p.cdMul = (1 - .03 * (m.cd || 0)) * Math.pow(.93, pv('tea')) * (1 - (c.mod.cd || 0)) * (R.cd || 1);
  p.areaMul = (1 + .10 * pv('mirror')) * (1 + (c.mod.area || 0)) * (R.area || 1) * (1 + .09 * cLv('c_sim'));
  p.speed = BASE_SPEED * (1 + .04 * (m.feet || 0)) * (1 + .08 * pv('shoes')) * (1 + (c.mod.speed || 0)) * (R.speed || 1);
  const oldMax = p.maxHp;
  p.maxHp = Math.round((c.hp + 10 * (m.body || 0)) * (1 + .15 * pv('bento')) * (R.hp || 1));
  if (oldMax) p.hp = Math.min(p.maxHp, p.hp + Math.max(0, p.maxHp - oldMax));
  p.pickup = BASE_PICKUP * (1 + .15 * (m.mag || 0)) * (1 + .25 * pv('envelope'));
  p.regen = .4 * pv('cake');
  p.xpMul = (1 + .08 * (m.wis || 0)) * (1 + (c.mod.xp || 0)) * (R.xp || 1);
}

const storyOn = typeof Story !== 'undefined' && !/[?&]nostory/.test(location.search); // nostory：機器人測試用
if (typeof Story !== 'undefined') Story.init({ save: () => save, persist: () => persist(), sfx: n => sfx(n), hero: () => heroSrc(save.sel, save.skinSel[save.sel]) });
function refreshBook() { const n = Story.count(); $('bookTxt').textContent = n ? `經書 ${n}/8` : '經書'; }
$('bookTile').onclick = () => { trap(); Story.book(); };
function startRun(force) {
  if (force !== true && !SP && !mathAsked && !mathLv() && typeof QUIZ !== 'undefined') { mathStart = true; renderMath(); $('mathBox').classList.add('show'); trap(); return; } // 沒開數學：每次打開網頁，第一局先問年級
  audioInit(); $('quizBox').classList.remove('show');
  if (force !== true && !SP && storyOn) { const id = Math.min(save.stageSel || 1, save.stage || 1); if (Story.need(id)) { trap(); Story.play(id, () => startRun()); return; } } // 主線：第一次來這一關先看劇情
  const sp = SP, want = sp ? sp.S : stageOf(Math.min(save.stageSel || 1, save.stage || 1));
  if (force !== true && !stageReady(want.id)) { // 這一關的素材還沒下載完：顯示載入中，好了再開（下載失敗也照開，用備用畫面）
    showLoading(true); ensureStage(want.id).then(() => { showLoading(false); startRun(true); });
    return;
  }
  Music.prefetch(['boss', 'win', 'lose']); dexWas = dexGot();
  if ((save.stageSel || 1) > (save.stage || 1)) save.stageSel = save.stage || 1;
  const S0 = sp ? sp.S : stageOf(save.stageSel || 1), df = sp ? 0 : diffOf(S0.id), S = df ? Object.assign({}, S0, { no: `${S0.no}・${DIFF[df].name}` }) : S0;
  setStageVisual(S.id);
  const cid = sp ? sp.char : owns(save.sel) ? save.sel : 'azhe', meta = sp ? FAIR : save.meta;
  G = {
    sp, meta, df, rule: sp ? sp.rule : mathLv() && (df || S.id > 1) ? Object.assign({}, DIFF[df].rule, { ehp: (DIFF[df].rule.ehp || 1) * (S.id > 6 && df ? .85 : MATH_HP[df]), edmg: (DIFF[df].rule.edmg || 1) * (S.id > 6 && df ? .85 : MATH_DMG[df]) }) : DIFF[df].rule, // 開數學時答對會變強，怪也跟著加強；第一關一般不變，讓新手熟悉；困難、惡夢最後兩關本來就很硬，略降
    passed: false, shout: null, lastHit: '',
    state: 'play', t: 0, char: cid, skin: save.skinSel[cid] || 'default', kills: 0, coins: 0, level: 1, xp: 0, xpNeed: xpFor(1) * (!sp && mathLv() ? xpMath(S, df) : 1), pendingLv: 0,
    p: { x: 0, y: 0, r: 12, hp: 0, maxHp: 0, face: 1, dirx: 1, diry: 0, inv: 0, moving: false, anim: 0, revives: meta.revive || 0 },
    weapons: [], passives: {}, sutra: {}, ct: {}, cf: [], rerolls: (meta.reroll || 0) + (isMonthly() ? 1 : 0),
    bossSpawned: false, boss: null, mini: null, miniSpawned: false, won: false, shake: 0, hurtFlash: 0, spawnAcc: 0, nextElite: 45, events: S.events.slice(), camX: 0, camY: 0, timeScale: 1,
    S, len: sp ? NIGHT_LEN : RUN_LEN, banner: 3.2, startPicks: sp ? sp.rule.picks || 3 : Math.round((S.id - 1) * 1.6),
    bossWarned: false, lastHudKey: '', foods: 0, minis: 0, elites: 0, evos: 0, ult: 0, ultCount: 0, ultFx: 0, flash: 0, uq: [], combo: 0, comboT: 0, bestCombo: 0, hitstop: 0, dustT: 0, tut: save.runs < 3, tutDone: false, moved: 0
  };
  G.look = lookFor(cid, G.skin); preloadCards();
  if (G.startPicks) { G.level = 1 + G.startPicks; G.xpNeed = xpNeedOf(G.level); } // 後面關卡從較高等級開始
  [enemies, projs, pickups, parts, nums, bombs, fx, ebul].forEach(p => p.clear());
  recalc(); G.p.hp = G.p.maxHp;
  addWeapon(CHARS[cid].weapon);
  showScreen(null);
  $('btnPause').style.display = 'block';
  Music.play('battle'); Music.setDuck(1);
  save.runs++; persist();
}

function ultDmg() { return (45 + G.level * 7) * G.p.dmgMul; }
function onScreen() { tmpArr2.length = 0; const L = enemies.list, hw = VW / 2 + 20, hh = VH / 2 + 20; for (const e of L) if (!e.dead && Math.abs(e.x - G.camX) < hw && Math.abs(e.y - G.camY) < hh) tmpArr2.push(e); return tmpArr2; }
function boltAt(x, y, R, dmg) {
  const n = query(x, y, R); for (let j = 0; j < n; j++) hurtEnemy(enemies.list[qbuf[j]], dmg, 0, 0, 0);
  if (FXI.bolt) { const f = fx.get(); f.kind = 'boltimg'; f.x = x; f.y = y; f.life = f.max = .3; f.r = R; f.img = FXI.bolt; spawnFx('spark', x, y, R * .8, R * 2.4, .25, .9, rnd() * TAU); }
  burst(x, y, 10, '#fff7a0');
}
function castUlt() {
  if (!G || G.state !== 'play' || G.ult < 100 || G.won) return;
  const p = G.p, cid = G.char, d = ultDmg(); buildGrid(); // 按鍵時格子可能是舊的
  save.tipUlt = (save.tipUlt || 0) + 1; G.ult = 0; G.ultLock = G.t + 4.5; G.ultCount = (G.ultCount || 0) + 1; G.ultFx = 1.4; G.flash = .4; // ultLock：放招期間打倒的怪不集氣
  p.inv = Math.max(p.inv, 1.6); G.shake = 12; G.hitstop = .1; sfx('ult');
  const later = (t, fn) => G.uq.push({ t: G.t + t, fn });
  switch (cid) {
    case 'azhe': for (let k = 0; k < 8; k++) { const o = fireProj('orbit', p.x, p.y, k / 8 * TAU, 0, 30, d * 1.1, 999, 4.2); o.dist = 40; } break;
    case 'ama': for (let k = 0; k < 24; k++) { const o = fireProj('boom', p.x, p.y, k / 24 * TAU, 430, 18, d * .8, 999, 4); o.dist = 330; } break;
    case 'ajuan': for (let w = 0; w < 3; w++) later(w * .35, () => { for (let k = 0; k < 44; k++) fireProj('salt', G.p.x, G.p.y, k / 44 * TAU + w * .07, rand(420, 560), 7, d * .5, 3, .7); for (const e of onScreen()) { e.slowT = 2.5; e.slow = .5; } }); break;
    case 'paoa': for (let k = 0; k < 20; k++) later(k * .08, () => { const L = onScreen(); const b = bombs.get(), t = L.length ? L[(rnd() * L.length) | 0] : null; b.x0 = b.x = G.p.x; b.y0 = b.y = G.p.y; b.t = 0; b.dur = .45; b.rad = 80; b.dmg = d; b.done = false; b.tx = t ? t.x : G.p.x + rand(-250, 250); b.ty = t ? t.y : G.p.y + rand(-250, 250); }); break;
    case 'kim': for (let k = 0; k < 16; k++) later(k * .09, () => { const L = onScreen(), t = L.length ? L[(rnd() * L.length) | 0] : null; boltAt(t ? t.x : G.p.x + rand(-200, 200), t ? t.y : G.p.y + rand(-200, 200), 70, d * 1.3); sfx('zap'); G.shake = Math.max(G.shake, 4); }); break;
    case 'tsang': for (let w = 0; w < 2; w++) later(w * .4, () => { for (let k = 0; k < 16; k++) fireProj('spear', G.p.x, G.p.y, k / 16 * TAU + w * .2, 600, 14, d * 1.2, 999, 1.3); }); break;
    case 'zhuang': {
      for (const e of onScreen()) hurtEnemy(e, e.type === 'boss' ? Math.min(e.maxHp * .06, d * 6) : Math.max(d, e.maxHp * .45), 0, 0, 0);
      for (let k = 0; k < 30; k++) later(.2 + k * .05, () => { const a = rnd() * TAU, o = fireProj('math', G.p.x, G.p.y - 22, a, 420, 14, d * .7, 4, 1.4); o.sym = (rnd() * 6) | 0; o.spin = 0; o.boom = 60; });
      break;
    }
  }
}

function addWeapon(id) { save.seen.w[id] = 1; const w = { id, lv: 1, cd: .3, s: W[id].st(1), ang: 0, tick: 0, pos: [] }; G.weapons.push(w); return w; }

/* ---------- 生怪 ---------- */
function spawnEnemy(type, x, y, elite) {
  const d = E[type], e = enemies.get(), m = dm();
  const hpScale = type === 'boss' ? 1 : 1 + m * .34 + m * m * .03;
  e.uid = UID++; e.type = type; e.x = x; e.y = y; e.sz = elite ? 1.6 : 1; e.r = d.r * e.sz;
  e.maxHp = e.hp = d.hp * hpScale * (elite ? 12 : 1) * (G.rule.ehp || 1); e.spd = d.spd * (elite ? .9 : 1) * rand(.92, 1.08) * (type === 'boss' ? 1 : G.rule.espd || 1); e.dmg = d.dmg * 1.0 * (elite ? 1.4 : 1) * (1 + m * .05) * (G.sp ? 1.22 : 1) * (G.rule.edmg || 1);
  e.xp = d.xp; e.kx = e.ky = 0; e.flash = 0; e.slowT = 0; e.slow = 0; e.cdWheel = e.cdAura = e.cdBoom = 0; e.dead = false; e.elite = !!elite; e.ph = rnd() * TAU; e.heavy = !!d.heavy || !!elite;
  e.bt = 0; e.bstate = 0; e.dashX = 0; e.dashY = 0; e.mini = false; e.age = 0; e.raged = false;
  return e;
}
function spawnRingPos() {
  const a = rnd() * TAU, R = Math.hypot(VW, VH) / 2 + 40;
  return [G.p.x + Math.cos(a) * R, G.p.y + Math.sin(a) * R];
}
function pickType(m) {
  const ws = G.S.waves, w = ws[clamp(Math.floor(m), 0, ws.length - 1)]; let r = rnd(), last = 'wisp';
  for (const k in w) { last = k; r -= w[k]; if (r <= 0) return k; }
  return last;
}
function spawning(dt) {
  if (G.won) return;
  const m = dm();
  if (G.bossSpawned) {
    G.spawnAcc += dt * 2.5;
  } else {
    G.spawnAcc += dt * (2.1 + 1.0 * m + .08 * m * m) * (G.rule.spawn || 1);
  }
  const cap = quality === 0 ? 420 : 650;
  while (G.spawnAcc >= 1) {
    G.spawnAcc -= 1;
    if (enemies.list.length >= cap) { G.spawnAcc = 0; break; }
    const [x, y] = spawnRingPos(); spawnEnemy(G.bossSpawned ? (rnd() < .5 ? 'imp' : G.S.boss.summon) : pickType(G.t / G.len * 5), x, y, false);
  }
  if (G.t >= G.nextElite && !G.bossSpawned) {
    G.nextElite += G.rule.elite || 45;
    const el = G.S.elites, [x, y] = spawnRingPos(); spawnEnemy(el[clamp(Math.floor(G.t / 60), 0, el.length - 1)], x, y, true);
  }
  if (!G.miniSpawned && G.t >= G.len / 2) spawnMini();
  if (G.events.length && G.t >= G.events[0].t) { // 百鬼夜行：包圍圈
    const ev = G.events.shift(); toast('百鬼夜行！被包圍了！');
    const type = ev.type, n = ev.n, R = Math.min(VW, VH) * .62 + 60, gap = rnd() * TAU;
    for (let i = 0; i < n; i++) { const a = gap + .55 + i / n * (TAU - 1.1); spawnEnemy(type, G.p.x + Math.cos(a) * R, G.p.y + Math.sin(a) * R, false); } // 留一個缺口讓玩家逃
  }
  if (!G.bossWarned && G.t >= G.len - 15) { G.bossWarned = true; toast(G.S.boss.name + '要來了……'); }
  if (!G.bossSpawned && G.t >= G.len) spawnBoss();
}
function spawnMini() { // 半場小王：大隻精英怪，打倒掉寶
  G.miniSpawned = true;
  const type = G.S.mini, [x, y] = spawnRingPos(), e = spawnEnemy(type, x, y, true);
  e.mini = true; e.sz = 2.4; e.r = E[type].r * e.sz; e.maxHp = e.hp = e.maxHp * 1.5; e.spd *= .85;
  G.mini = e; G.shake = 6; sfx('mini'); G.card = { t: 1.8, max: 1.8, big: false, top: '小王出現', name: eName(type) + '頭目', col: '#ffe39a' };
}
function spawnBoss() {
  G.bossSpawned = true; if (!G.sp) (save.seen.m = save.seen.m || {})[G.S.id] = 1;
  const a = rnd() * TAU, R = Math.min(VW, VH) * .55;
  G.boss = spawnEnemy('boss', G.p.x + Math.cos(a) * R, G.p.y + Math.sin(a) * R, false);
  G.boss.maxHp = G.boss.hp = G.S.boss.hp * (1 + G.level * .01) * (G.rule.ehp || 1);
  G.boss.bt = 2.4; G.shake = 10; sfx('boss'); G.card = { t: 2.4, max: 2.4, big: true, top: '魔王降臨', name: G.S.boss.name, col: G.S.boss.bar[1] }; Music.play('boss');
  if (!G.sp && storyOn && Story.bossLine(G.S.id)) { G.card.say = Story.bossLine(G.S.id); G.card.t = G.card.max = 3.2; }
  // 清掉大部分小怪讓王登場
  for (const e of enemies.list) if (e !== G.boss && !e.elite && rnd() < .7) { e.dead = true; burst(e.x, e.y, 4, '#9fd'); }
}

/* ---------- 傷害 ---------- */
function hurtEnemy(e, dmg, nx, ny, knock) {
  if (e.dead) return;
  let crit = rnd() < .07; if (crit) dmg *= 2;
  if (G.hasC) { let k; if (k = cLv('c_order')) dmg = dmg * (1 + .1 * k) + 2 * k; if ((k = cLv('c_sum2')) && rnd() < .08 + .08 * k) { dmg *= 2; crit = true; } if (k = cLv('c_exp')) dmg *= 1 + Math.min(.1 + .15 * k, (Math.pow(2, Math.min(G.combo, 400) / 30) - 1) * .03); }
  dmg = Math.round(dmg);
  e.hp -= dmg; e.flash = .07;
  if (knock && !e.heavy) { e.kx += nx * knock; e.ky += ny * knock; }
  else if (knock && e.type !== 'boss') { e.kx += nx * knock * .25; e.ky += ny * knock * .25; }
  if (crit && fx.list.length < 80) spawnFx('spark', e.x + rand(-5, 5), e.y - e.r * .4, 10, 30, .18, .9, rnd() * TAU);
  if (nums.list.length < 70 || crit) { const n = nums.get(); n.x = e.x + rand(-6, 6); n.y = e.y - e.r; n.v = dmg; n.life = .7; n.crit = crit; n.heal = false; }
  sfx('hit');
  if (e.hp <= 0) killEnemy(e);
}
function killEnemy(e) {
  e.dead = true; G.kills++;
  if (G.ult < 100 && G.t > (G.ultLock || 0)) { G.ult = Math.min(100, G.ult + (e.type === 'boss' ? 0 : (e.elite ? 10 : .65) * (G.rule.ult || 1))); if (G.ult >= 100) { sfx('ready'); if (!opt('auto')) toast(IS_TOUCH ? '必殺技集滿了！' : '必殺技集滿了！按空白鍵'); } }
  G.combo++; G.comboT = 2.4; if (G.combo % 100 === 0 || G.combo === 50) { const c = G.combo >= 100 ? G.combo / 10 : 0; G.coins += c; G.shout = { t: 1.3, txt: SHOUT[G.combo] || '停不下來！', sub: `連斬 ${G.combo}` + (c ? `・香油錢 +${c}` : '') }; if (G.combo >= 100) G.shake = Math.max(G.shake, 5); }
  sfx('kill');
  const sn = save.seen; if (e.type === 'boss') sn.b[G.S.id] = (+sn.b[G.S.id] || 0) + 1; else sn.e[e.type] = (+sn.e[e.type] || 0) + 1; // 記數量，圖鑑會寫擊退幾隻
  if (e.mini) G.minis++; else if (e.elite) G.elites++;
  if (fx.list.length < 70) spawnFx('ghost', e.x, e.y - e.r * .3, e.r * 1.6, e.r * 4, .4, .75, rnd() * TAU);
  if (e.elite) { G.hitstop = .07; G.shake = Math.max(G.shake, 7); spawnFx('explode', e.x, e.y, 30, 140, .5, 1, rnd() * TAU); }
  burst(e.x, e.y, e.elite ? 18 : 5, e.type === 'wisp' ? '#8ff' : e.type === 'lantern' ? '#ff8a4a' : e.type === 'drowned' ? '#6fd' : '#cbb8ff');
  if (e.type === 'boss') { bossDefeated(e); return; }
  if (e.elite) { dropPickup('chest', e.x, e.y, 0); dropPickup('food', e.x + 18, e.y + 6, 0); }
  if (e.mini) {
    G.mini = null; G.hitstop = .12; G.shake = 12; spawnFx('explode', e.x, e.y, 60, 260, .7, 1, rnd() * TAU);
    for (let i = 0; i < 12; i++) dropPickup('coin', e.x + rand(-50, 50), e.y + rand(-50, 50), 5);
    dropPickup('magnet', e.x - 20, e.y, 0); toast('小王被打倒了！香油錢、寶箱、吸靈符！');
  }
  dropXp(e.x, e.y, e.xp * (e.elite ? 10 : 1));
  const r = rnd();
  if (r < .035) dropPickup('coin', e.x + rand(-8, 8), e.y + rand(-8, 8), e.elite ? 20 : 1);
  else if (r < .047) dropPickup('food', e.x, e.y, 0);
  else if (r < .0485) dropPickup('magnet', e.x, e.y, 0);
}
function dropXp(x, y, v) {
  let xpCount = 0; const L = pickups.list;
  if (L.length > 520) { // 太多：併到一顆現有的
    for (let k = 0; k < 6; k++) { const o = L[(rnd() * L.length) | 0]; if (o.kind === 'xp' && !o.dead) { o.v += v; o.tier = tierOf(o.v); return; } }
  }
  const o = pickups.get(); o.kind = 'xp'; o.x = x; o.y = y; o.v = v; o.tier = tierOf(v); o.mag = false; o.sp = 0; o.dead = false; o.ph = rnd() * TAU;
}
const tierOf = v => v >= 40 ? 3 : v >= 12 ? 2 : v >= 3 ? 1 : 0;
function dropPickup(kind, x, y, v) { const o = pickups.get(); o.kind = kind; o.x = x; o.y = y; o.v = v; o.tier = 0; o.mag = false; o.sp = 0; o.dead = false; o.ph = rnd() * TAU; }
function burst(x, y, n, col) {
  if (parts.list.length > (quality === 0 ? 300 : 900)) n = Math.min(n, 2);
  for (let i = 0; i < n; i++) { const p = parts.get(), a = rnd() * TAU, s = rand(40, 160); p.x = x; p.y = y; p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s; p.life = p.max = rand(.25, .55); p.size = rand(1.5, 3.5); p.col = col; p.add = true; }
}

/* ---------- 經驗與升級 ---------- */
function gainXp(v) {
  G.xp += v * G.p.xpMul;
  while (G.xp >= G.xpNeed) { G.xp -= G.xpNeed; G.level++; G.xpNeed = xpNeedOf(G.level); G.pendingLv++; }
  if (G.pendingLv > 0 && G.state === 'play') openLevelUp();
}
function buildChoices() {
  const opts = [];
  for (const id of W_IDS) {
    if (W_ONLY[id] && W_ONLY[id] !== G.char) continue;
    const w = G.weapons.find(x => x.id === id);
    if (w) { if (w.lv < W_MAX) opts.push({ type: 'w', id, lv: w.lv + 1, wt: 1.2 }); else if (!w.evo && (G.passives[EVO[id].p] || 0) > 0) opts.push({ type: 'e', id, wt: 50 }); }
    else if (G.weapons.length < 6) opts.push({ type: 'w', id, lv: 1, wt: G.weapons.length < 3 ? 1.1 : .7 });
  }
  const nP = Object.keys(G.passives).length;
  for (const id of P_IDS) {
    const l = G.passives[id] || 0;
    if (l > 0 && l < P_MAX) opts.push({ type: 'p', id, lv: l + 1, wt: 1 });
    else if (l === 0 && nP < 6) opts.push({ type: 'p', id, lv: 1, wt: .8 });
  }
  if (mathOn()) { const any = Object.keys(G.sutra).length; // 算經卡：沒開數學（或今晚挑戰）就不會出現；太久沒抽到會保底
    for (const id of C_IDS) if (C[id].g === mathLv()) { const l = cLv(id); if (l < C_MAX) opts.push({ type: 'c', id, lv: l + 1, wt: any ? .9 : G.level >= 4 ? 5 : 1.2 }); } }
  const out = [];
  const count = 3;
  while (out.length < count && opts.length) {
    let tot = 0; opts.forEach(o => tot += o.wt); let r = rnd() * tot, k = 0;
    for (; k < opts.length; k++) { r -= opts[k].wt; if (r <= 0) break; }
    out.push(opts.splice(Math.min(k, opts.length - 1), 1)[0]);
  }
  // 新手友善：武器還沒滿 6 把時，三張裡至少一張是武器
  if (!out.some(o => o.type === 'w')) { const wo = opts.filter(o => o.type === 'w'); if (wo.length && out.length) out[out.length - 1] = wo[(rnd() * wo.length) | 0]; }
  if (G.p.hp < G.p.maxHp * .5 && out.length >= 3) out[2] = { type: 'heal' };
  if (!out.length) out.push({ type: 'heal' }, { type: 'coin' });
  return out;
}
function evoHint(o) { // 這張卡和身上的裝備湊得成進化，就明講
  if (o.type === 'p') { const w = G.weapons.find(x => !x.evo && EVO[x.id].p === o.id); return w ? (o.lv === 1 ? `★ 「${W[w.id].name}」練滿就能進化` : '') : ''; }
  if (o.type === 'w' && G.passives[EVO[o.id].p]) return o.lv === W_MAX ? '★ 練滿了，下一次就能進化' : '★ 已有進化材料，練滿就進化';
  return '';
}
const pipHTML = (l, m) => `<i class="pip">${'<u class="on"></u>'.repeat(l)}${'<u></u>'.repeat(Math.max(0, m - l))}</i>`;
function choiceHTML(o) { // 整張插畫的卡：上面圖、下面名牌；算經卡多一行觀念
  let art, name, ds, tag, pip = '', isNew = o.nw || o.lv === 1, extra = evoHint(o) ? `<span class="ehint">${evoHint(o)}</span>` : '';
  if (o.type === 'e') { const e = EVO[o.id]; art = 'e_' + o.id; name = e.name; tag = '終極進化'; ds = e.info; isNew = false; extra = `<span class="ehint">${W[o.id].name}＋${P[e.p].name}</span>`; }
  else if (o.type === 'w') { const d = W[o.id]; art = 'w_' + o.id; name = d.name; tag = '武器'; ds = d.info(o.lv, d.st(o.lv)); pip = pipHTML(o.lv, W_MAX); }
  else if (o.type === 'p') { const d = P[o.id]; art = 'p_' + o.id; name = d.name; tag = '法寶'; ds = d.info(o.lv); pip = pipHTML(o.lv, P_MAX); }
  else if (o.type === 'c') { const d = C[o.id]; art = o.id; name = d.name; tag = '算經・' + M_LV[d.g]; ds = d.info(o.lv); pip = pipHTML(o.lv, C_MAX); extra = `<span class="cth">${d.th}</span>`; }
  else if (o.type === 'heal') { art = 'heal'; name = '燒肉粽'; tag = '補給'; ds = '回復 50% 血量'; isNew = false; }
  else { art = 'coin'; name = '香油錢'; tag = '補給'; ds = '立即獲得 30 香油錢'; isNew = false; }
  return `<span class="cin"><span class="cbk"></span><span class="cfr"><img src="${cardArt(art)}" alt=""><span class="ctag">${tag}</span>${isNew ? '<span class="cnew">新</span>' : o.type === 'w' && o.lv === W_MAX ? '<span class="cnew">滿級</span>' : ''}<span class="cb"><b class="nm">${name}</b>${pip}<span class="ds">${ds}</span>${extra}</span></span></span>`;
}
const cardKeep = {}; // 先載好這一局會用到的卡圖，翻牌時才不會空白
function preloadCards() { const l = ['back', ...W_IDS.filter(k => !W_ONLY[k] || W_ONLY[k] === G.char).map(k => 'w_' + k), ...P_IDS.map(k => 'p_' + k), ...(mathOn() ? C_IDS.filter(k => C[k].g === mathLv()) : []), ...W_IDS.map(k => 'e_' + k), 'heal', 'coin'].filter(k => !cardKeep[k]); const nx = () => { const k = l.shift(); if (!k) return; const i = cardKeep[k] = new Image(); i.onload = i.onerror = nx; i.src = cardArt(k); }; nx(); nx(); nx(); }
function openLevelUp() {
  healPlayer(Math.round(G.p.maxHp * .1));
  spawnFx('ring', G.p.x, G.p.y, 20, 220, .45, 1); burst(G.p.x, G.p.y - 20, 18, '#ffe36a');
  G.state = 'level'; sfx('lvl'); Music.setDuck(.6);
  const p = G.p; spawnFx('ring', p.x, p.y, 40, 330, .6, 1); spawnFx('dust', p.x, p.y - 20, 60, 140, .7, .9);
  for (const e of enemies.list) { if (e.dead || e.type === 'boss') continue; const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1; if (d < 170) { e.kx += dx / d * 420; e.ky += dy / d * 420; } }
  G.lvUp2 = false;
  if (lvQuiz()) return;
  renderChoices(buildChoices());
  showScreen('level');
}
let lvAt = 0, lvWait = 350; // 剛跳出來的一瞬間不接受點擊，免得移動中的手指選錯
function renderChoices(list) {
  if (G.lvUp2) list.forEach(o => { const mx = { w: W_MAX, p: P_MAX, c: C_MAX }[o.type]; if (mx) { o.nw = o.lv === 1; o.lv = Math.min(mx, o.lv + 1); } }); // 升級題答對：直接升 2 級
  lvAt = performance.now(); lvWait = $('scr-level').classList.contains('show') ? 300 : 420;
  $('lvTitle').textContent = G.lvUp2 ? '答對了！這張升 2 級' : G.pendingLv > 1 ? `選一個加持（還有 ${G.pendingLv} 次）` : '升級！選一個加持';
  $('lvBuild').innerHTML = buildHTML();
  const box = $('cards'); box.innerHTML = '';
  G.choices = list; // 測試機器人讀這裡
  list.forEach(o => { const b = document.createElement('button'); b.className = 'kc k-' + ({ heal: 'x', coin: 'x' }[o.type] || o.type); b.dataset.t = o.type; b.innerHTML = choiceHTML(o); b.onclick = ev => { if (ev && ev.isTrusted && performance.now() - lvAt < lvWait) return; applyChoice(o); }; box.appendChild(b); });
  const rb = $('btnReroll'); rb.textContent = `重抽（剩 ${G.rerolls}）`; rb.disabled = G.rerolls <= 0; rb.style.display = (G.meta.reroll || isMonthly()) ? '' : 'none';
}
function applyChoice(o, silent) {
  if (o.type === 'e') { const w = G.weapons.find(x => x.id === o.id); w.evo = true; G.evos++; save.seen.ev[o.id] = 1; w.s = wStats(w); G.card = { t: 2, max: 2, big: false, top: '武器進化', name: EVO[o.id].name, col: '#ff9af0' }; G.flash = .3; sfx('ready'); spawnFx('ring', G.p.x, G.p.y, 40, 420, .8, 1); G.shake = 8; }
  else if (o.type === 'w') { const w = G.weapons.find(x => x.id === o.id); if (w) { w.lv = o.lv; w.s = wStats(w); } else { addWeapon(o.id); if (o.lv > 1) { const n = G.weapons.find(x => x.id === o.id); n.lv = o.lv; n.s = wStats(n); } } }
  else if (o.type === 'p') { G.passives[o.id] = o.lv; save.seen.p[o.id] = 1; recalc(); }
  else if (o.type === 'c') { const first = !save.seen.c[o.id]; G.sutra[o.id] = o.lv; G.hasC = true; save.seen.c[o.id] = 1; if (first) (G.newC = G.newC || []).push(o.id); recalc(); if (!silent) toast(`${C[o.id].name}：${C[o.id].th}`); }
  else if (o.type === 'heal') healPlayer(Math.round(G.p.maxHp * .5));
  else G.coins += 30;
  if (silent) return;
  if (G.lvUp2) { if (!['w', 'p', 'c'].includes(o.type)) G.coins += 30; G.lvUp2 = false; }
  G.pendingLv--;
  if (G.pendingLv > 0 && lvQuiz()) return;
  if (G.pendingLv > 0) renderChoices(buildChoices());
  else { G.state = 'play'; G.slow = SLOW_MAX * .6; G.p.inv = Math.max(G.p.inv, .5); showScreen(null); Music.setDuck(1); }
}
$('btnReroll').onclick = () => { if (G.rerolls > 0) { G.rerolls--; renderChoices(buildChoices()); } };

function openChest(extra) { // extra：數學加持答對，多拿一個
  sfx('chest');
  spawnFx('dust', G.p.x, G.p.y - 20, 50, 160, .8, 1); spawnFx('ring', G.p.x, G.p.y, 30, 200, .5, .9);
  const ev = evoReady();
  const big = !ev.length && rnd() < .25; let n = big ? 3 : 1;
  if (ev.length) { applyChoice({ type: 'e', id: ev[0].id }, true); if (!extra) return; } else if (extra) n++;
  const got = [];
  for (let i = 0; i < n; i++) { const c = buildChoices().filter(o => o.type === 'w' ? G.weapons.some(x => x.id === o.id) : true)[0] || { type: 'coin' }; applyChoice(c, true); got.push(c.type === 'w' ? W[c.id].name : c.type === 'p' ? P[c.id].name : c.type === 'c' ? C[c.id].name : c.type === 'heal' ? '燒肉粽' : '香油錢'); }
  toast('平安福袋：' + got.join('、') + (big ? '（大吉！）' : ''));
}

/* ---------- 王 ---------- */
function bossUpdate(e, dt) {
  const p = G.p; e.bt -= dt;
  // 12/25：王戰拖太久（玩家一直逃、輸出又不夠）會永遠打不完 → 2 分鐘後魔王暴怒，越來越快、出招越來越密，一定會分出勝負
  e.age = (e.age || 0) + dt;
  const lim = G.sp ? 75 : 120, rage = e.age > lim ? Math.min(2.2, 1 + (e.age - lim) / 60) : 1;
  if (rage > 1 && !e.raged) { e.raged = true; G.card = { t: 1.8, max: 1.8, big: false, top: '拖太久了！', name: G.S.boss.name + '暴怒', col: '#ff6b5a' }; G.shake = 8; }
  if (rage > 1) e.bt -= dt * (rage - 1);
  const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
  if (e.bstate === 0) { // 追擊
    e.x += dx / d * e.spd * rage * dt; e.y += dy / d * e.spd * dt;
    if (e.bt <= 0) {
      const r = rnd();
      if (r < .4) { e.bstate = 1; e.bt = .9; e.dashX = dx / d; e.dashY = dy / d; } // 衝刺預警
      else if (r < .8) { // 彈幕
        const B = G.S.boss, n = B.bul + (G.rule.bul || 0), off = rnd() * TAU, waves = B.spiral ? 2 : 1;
        for (let k = 0; k < waves; k++) for (let i = 0; i < n; i++) { const a = off + (i + k * .5) / n * TAU, sp = B.bulSpd * (1 - k * .25), b = ebul.get(); b.x = e.x; b.y = e.y; b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; b.life = 5; b.r = 7; }
        e.bt = 2.2;
      } else { // 召喚
        const st = G.S.boss.summon;
        for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; spawnEnemy(st, p.x + Math.cos(a) * 260, p.y + Math.sin(a) * 260, false); }
        toast(`${G.S.boss.name}召喚了${eName(st)}！`); e.bt = 2.5;
      }
    }
  } else if (e.bstate === 1) { // 預警
    if (e.bt <= 0) { e.bstate = 2; e.bt = .55; }
  } else if (e.bstate === 2) { // 衝刺
    e.x += e.dashX * G.S.boss.dash * rage * dt; e.y += e.dashY * G.S.boss.dash * rage * dt;
    if (rnd() < .5) burst(e.x, e.y, 1, '#b07aff');
    if (e.bt <= 0) { e.bstate = 0; e.bt = 1.6; }
  }
}
function bossDefeated(e) {
  G.won = true; G.wonT = G.t - G.len; G.shake = 16;
  for (let i = 0; i < 6; i++) burst(e.x + rand(-40, 40), e.y + rand(-40, 40), 20, i % 2 ? '#ffe36a' : '#c9a8ff');
  for (let i = 0; i < 30; i++) dropPickup('coin', e.x + rand(-60, 60), e.y + rand(-60, 60), 10);
  for (const o of enemies.list) if (!o.dead) { o.dead = true; burst(o.x, o.y, 3, '#fff'); }
  G.boss = null;
  toast(G.S.boss.name + '被打倒了！' + (G.sp || G.S.id < STAGES.length ? '過關！' : '天亮了！'));
  G.winT = 2.2; sfx('clear'); // 2.2 秒後結算（放在 update 裡倒數：中途跳出升級卡也不會漏掉結算）
}

/* ---------- 武器 ---------- */
function nearestEnemies(x, y, n, maxD, out) {
  out.length = 0; const L = enemies.list, md2 = maxD * maxD;
  for (let k = 0; k < n; k++) {
    let best = null, bd = md2;
    for (let i = 0; i < L.length; i++) { const e = L[i]; if (e.dead || out.includes(e)) continue; const dx = e.x - x, dy = e.y - y, d2 = dx * dx + dy * dy; if (d2 < bd) { bd = d2; best = e; } }
    if (!best) break; out.push(best);
  }
  return out;
}
const tmpArr = [], tmpArr2 = [];
function fireProj(kind, x, y, ang, spd, r, dmg, pierce, life) {
  const o = projs.get(); o.kind = kind; o.x = x; o.y = y; o.vx = Math.cos(ang) * spd; o.vy = Math.sin(ang) * spd; o.r = r; o.dmg = dmg; o.pierce = pierce; o.life = life; o.ang = ang; o.hits.length = 0; o.phase = 0; o.travel = 0; o.spin = 0;
  return o;
}
function updWeapons(dt) {
  const p = G.p, face = Math.atan2(p.diry, p.dirx);
  // 自動瞄準：最近的怪（520 內），沒有怪才朝移動方向
  const aimAt = () => { const t = nearestEnemies(p.x, p.y, 1, 520, tmpArr); return t.length ? Math.atan2(t[0].y - p.y, t[0].x - p.x) : face; };
  for (const w of G.weapons) {
    const s = w.s; w.cd -= dt;
    const dmg = s.dmg * p.dmgMul, area = p.areaMul;
    switch (w.id) {
      case 'wheel': {
        w.ang += s.spin * dt; w.pos.length = 0;
        const R = s.rad * area, hr = 13 * Math.sqrt(area);
        for (let k = 0; k < s.n; k++) {
          const a = w.ang + k / s.n * TAU, x = p.x + Math.cos(a) * R, y = p.y + Math.sin(a) * R; w.pos.push(x, y);
          const n = query(x, y, hr);
          for (let j = 0; j < n; j++) { const e = enemies.list[qbuf[j]]; if (e.cdWheel <= G.t) { e.cdWheel = G.t + .35; const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1; hurtEnemy(e, dmg, dx / d, dy / d, 160); } }
        }
        if (rnd() < .5 && quality > 0) { const k = (rnd() * s.n) | 0; const q = parts.get(); q.x = w.pos[k * 2]; q.y = w.pos[k * 2 + 1]; q.vx = rand(-20, 20); q.vy = rand(-40, -10); q.life = q.max = .35; q.size = rand(2, 3.5); q.col = '#ffb347'; q.add = true; }
        break;
      }
      case 'incense': {
        w.tick -= dt;
        if (w.tick <= 0) {
          w.tick = s.tick; const R = s.rad * area, n = query(p.x, p.y, R);
          for (let j = 0; j < n; j++) { const e = enemies.list[qbuf[j]]; e.slowT = .7; e.slow = s.slow; hurtEnemy(e, dmg, 0, 0, 0); }
        }
        break;
      }
      case 'paper': {
        if (w.cd > 0) break; w.cd = s.cd * p.cdMul;
        const ts = nearestEnemies(p.x, p.y, s.n, 560, tmpArr);
        for (let k = 0; k < s.n; k++) {
          const t = ts[k % Math.max(1, ts.length)];
          const a = t ? Math.atan2(t.y - p.y, t.x - p.x) + (k >= ts.length ? rand(-.3, .3) : 0) : face + (k - (s.n - 1) / 2) * .25;
          fireProj('paper', p.x, p.y, a, s.spd, 8, dmg, s.pierce, 1.4);
        }
        break;
      }
      case 'slipper': {
        if (w.cd > 0) break; w.cd = s.cd * p.cdMul;
        const aim = aimAt();
        for (let k = 0; k < s.n; k++) { const o = fireProj('boom', p.x, p.y, aim + (k - (s.n - 1) / 2) * .55, 430, 13 * Math.sqrt(area), dmg, 999, 4); o.dist = s.dist * area; }
        break;
      }
      case 'fire': {
        if (w.cd > 0) break; w.cd = s.cd * p.cdMul;
        const n = query(p.x, p.y, 360);
        for (let k = 0; k < s.n; k++) {
          const b = bombs.get(); b.x0 = b.x = p.x; b.y0 = b.y = p.y; b.t = 0; b.dur = .5; b.rad = s.rad * area; b.dmg = dmg; b.done = false;
          if (n) { const e = enemies.list[qbuf[(rnd() * n) | 0]]; b.tx = e.x; b.ty = e.y; } else { const a = rnd() * TAU, r = rand(80, 220); b.tx = p.x + Math.cos(a) * r; b.ty = p.y + Math.sin(a) * r; }
        }
        break;
      }
      case 'salt': {
        if (w.cd > 0) break; w.cd = s.cd * p.cdMul;
        const aim = aimAt();
        for (let k = 0; k < s.n; k++) fireProj('salt', p.x, p.y, aim + rand(-s.spread / 2, s.spread / 2), rand(360, 520), 5 * Math.sqrt(area), dmg, 1, .38 * Math.sqrt(area));
        break;
      }
      case 'thunder': {
        if (w.cd > 0) break;
        tmpArr2.length = 0; const L = enemies.list, hw = VW / 2, hh = VH / 2;
        for (let i = 0; i < L.length; i++) { const e = L[i]; if (!e.dead && Math.abs(e.x - G.camX) < hw && Math.abs(e.y - G.camY) < hh) tmpArr2.push(e); }
        if (!tmpArr2.length) { w.cd = .3; break; }
        w.cd = s.cd * p.cdMul;
        for (let k = 0; k < s.n; k++) {
          const t = tmpArr2[(rnd() * tmpArr2.length) | 0], R = s.rad * area, n = query(t.x, t.y, R);
          for (let j = 0; j < n; j++) hurtEnemy(enemies.list[qbuf[j]], dmg, 0, 0, 0);
          if (FXI.bolt) { const f = fx.get(); f.kind = 'boltimg'; f.x = t.x; f.y = t.y; f.life = f.max = .28; f.r = R; f.img = FXI.bolt; spawnFx('spark', t.x, t.y, R * .8, R * 2.4, .25, .9, rnd() * TAU); }
          else { const f = fx.get(); f.kind = 'bolt'; f.x = t.x; f.y = t.y; f.life = f.max = .22; f.r = R; f.pts = boltPts(t.x, t.y); }
          burst(t.x, t.y, 8, '#fff7a0');
        }
        sfx('zap'); G.shake = Math.max(G.shake, 2);
        break;
      }
      case 'math': {
        if (w.cd > 0) break; w.cd = s.cd * p.cdMul;
        const ts = nearestEnemies(p.x, p.y, s.n, 600, tmpArr);
        for (let k = 0; k < s.n; k++) {
          const t = ts[k % Math.max(1, ts.length)];
          const a = (t ? Math.atan2(t.y - p.y, t.x - p.x) : face + (k - (s.n - 1) / 2) * .3) + (k >= ts.length ? rand(-.25, .25) : 0);
          const sym = (rnd() * 6) | 0, o = fireProj('math', p.x, p.y - 22, a, s.spd, 11 * Math.sqrt(area), dmg * (sym === 2 ? 2 : 1), s.pierce, 1.6);
          o.sym = sym; o.spin = rnd() * TAU; o.boom = w.evo ? 52 * area : 0;
        }
        break;
      }
      case 'spear': {
        if (w.cd > 0) break; w.cd = s.cd * p.cdMul;
        const ts = nearestEnemies(p.x, p.y, s.n, 560, tmpArr);
        for (let k = 0; k < s.n; k++) { const t = ts[k % Math.max(1, ts.length)], a = t ? Math.atan2(t.y - p.y, t.x - p.x) : face, off = ts.length > k ? 0 : (k - (s.n - 1) / 2) * 14, nx = -Math.sin(a), ny = Math.cos(a); fireProj('spear', p.x + nx * off, p.y + ny * off, a, s.spd, 10 * Math.sqrt(area), dmg, s.pierce, 1.1); }
        break;
      }
    }
  }
}
function spawnFx(name, x, y, s0, s1, life, alpha, rot, rs) {
  if (!FXI[name] || fx.list.length > 110) return null;
  const f = fx.get(); f.kind = 'spr'; f.img = FXI[name]; f.x = x; f.y = y; f.s0 = s0; f.s1 = s1; f.life = f.max = life; f.a = alpha == null ? 1 : alpha; f.rot = rot || 0; f.rs = rs || 0;
  return f;
}
function boltPts(x, y) { const pts = []; let cx = x + rand(-30, 30), cy = y - 420; pts.push(cx, cy); for (let i = 1; i <= 8; i++) { const t = i / 8; cx = x + (cx - x) * (1 - t) + rand(-14, 14) * (1 - t); cy = cy + (y - cy) / (9 - i); pts.push(i === 8 ? x : cx, i === 8 ? y : cy); } return pts; }

function updProjs(dt) {
  const p = G.p;
  for (const o of projs.list) {
    if (o.life <= 0) continue;
    o.life -= dt;
    if (o.kind === 'orbit') { // 火輪風暴：繞身旋轉、半徑越來越大
      o.ang += dt * 4.2; o.dist += dt * 70; o.spin += dt * 14; o.x = p.x + Math.cos(o.ang) * o.dist; o.y = p.y + Math.sin(o.ang) * o.dist;
    } else if (o.kind === 'boom') {
      o.spin += dt * 16;
      if (o.phase === 0) { o.x += o.vx * dt; o.y += o.vy * dt; o.travel += 430 * dt; if (o.travel >= o.dist) o.phase = 1; }
      else { const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy) || 1, sp = 470 + o.travel * .3; o.travel += dt * 300; o.x += dx / d * sp * dt; o.y += dy / d * sp * dt; if (d < 16) o.life = 0; }
    } else { o.x += o.vx * dt; o.y += o.vy * dt; if (o.kind === 'paper') o.spin += dt * 10; else if (o.kind === 'math') o.spin += dt * 7; }
    const n = query(o.x, o.y, o.r);
    for (let j = 0; j < n; j++) {
      const e = enemies.list[qbuf[j]]; if (e.dead) continue;
      const len = Math.hypot(o.vx, o.vy) || 1;
      if (o.kind === 'boom' || o.kind === 'orbit') { if (e.cdBoom <= G.t) { e.cdBoom = G.t + .3; hurtEnemy(e, o.dmg, o.vx / len, o.vy / len, 120); } continue; }
      if (o.hits.includes(e.uid)) continue;
      o.hits.push(e.uid); hurtEnemy(e, o.dmg, o.vx / len, o.vy / len, o.kind === 'salt' ? 90 : 140);
      if (o.kind === 'math' && o.boom) { // 微積分風暴：打中炸開
        const bx = o.x, by = o.y, R = o.boom, m2 = query(bx, by, R), bd = o.dmg * .5;
        for (let q = 0; q < m2; q++) { const e2 = enemies.list[qbuf[q]]; if (e2 !== e && !e2.dead) hurtEnemy(e2, bd, 0, 0, 0); }
        spawnFx('ring', bx, by, R * .4, R * 2.2, .3, .8);
      }
      if (--o.pierce <= 0) { o.life = 0; break; }
    }
  }
  projs.sweep(o => o.life <= 0);
  for (const b of bombs.list) {
    b.t += dt; const k = Math.min(1, b.t / b.dur);
    b.x = b.x0 + (b.tx - b.x0) * k; b.y = b.y0 + (b.ty - b.y0) * k - Math.sin(k * Math.PI) * 70;
    if (k >= 1 && !b.done) {
      b.done = true; const n = query(b.tx, b.ty, b.rad);
      for (let j = 0; j < n; j++) { const e = enemies.list[qbuf[j]]; const dx = e.x - b.tx, dy = e.y - b.ty, d = Math.hypot(dx, dy) || 1; hurtEnemy(e, b.dmg, dx / d, dy / d, 200); }
      if (!spawnFx('explode', b.tx, b.ty, b.rad * .9, b.rad * 2.5, .42, 1, rnd() * TAU, rand(-2, 2))) { const f = fx.get(); f.kind = 'ring'; f.x = b.tx; f.y = b.ty; f.life = f.max = .35; f.r = b.rad; f.col = '255,170,60'; }
      burst(b.tx, b.ty, 14, '#ffcf4a'); burst(b.tx, b.ty, 6, '#ff4d4d'); sfx('boom'); G.shake = Math.max(G.shake, 3);
    }
  }
  bombs.sweep(b => b.done);
}

/* ---------- 算經卡的效果 ---------- */
const mostly = (n, R) => nearestEnemies(G.p.x, G.p.y, n, R, tmpArr).slice(); // 最近的幾隻
function hitWhere(test, dmg, kx) { for (const e of enemies.list) if (!e.dead && test(e)) hurtEnemy(e, dmg, kx ? Math.sign(e.x - G.p.x) : 0, 0, kx || 0); }
const inTri = (px, py, T) => { const c = (a, b) => (T[b][0] - T[a][0]) * (py - T[a][1]) - (T[b][1] - T[a][1]) * (px - T[a][0]), a = c(0, 1), b = c(1, 2), d = c(2, 0); return (a >= 0 && b >= 0 && d >= 0) || (a <= 0 && b <= 0 && d <= 0); };
function castC(id, l) { // 回傳 false＝附近沒有怪，先不放
  const p = G.p, x = p.x, y = p.y, D = (44 + 32 * l) * p.dmgMul * (1 + G.level * .025), F = (k, m, o) => { if (G.cf.length < 14) G.cf.push(Object.assign({ k, x, y, t: 0, m }, o)); }, later = (t, fn) => G.uq.push({ t: G.t + t, fn });
  const near = mostly(1, 340)[0]; if (!near) return false;
  switch (id) {
    case 'c_fen': { const L = mostly(2 + 2 * l + 4, 230).filter(e => !e.heavy && e.type !== 'boss').slice(0, 2 + 2 * l); if (L.length < 2) return false;
      let a = 0, b = 0; L.forEach(e => { a += e.x; b += e.y; }); a /= L.length; b /= L.length; { let dx = a - x, dy = b - y, d = Math.hypot(dx, dy); if (d < 120) { if (d < 8) { dx = L[0].x - x; dy = L[0].y - y; d = Math.hypot(dx, dy) || 1; } a = x + dx / d * 120; b = y + dy / d * 120; } } // 合在一起的地方要離自己遠一點
      F(id, .6, { x: a, y: b, pts: L.map(e => [e.x, e.y]) });
      L.forEach(e => { e.x = a + rand(-9, 9); e.y = b + rand(-9, 9); e.kx = e.ky = 0; e.slowT = 1; e.slow = .8; }); later(.3, () => { hitWhere(e => (e.x - a) ** 2 + (e.y - b) ** 2 < 75 * 75, D * 1.8); spawnFx('ring', a, b, 20, 170, .35, 1); }); break; }
    case 'c_circle': { const R = 90 + 20 * l; F(id, .6, { R }); hitWhere(e => (e.x - x) ** 2 + (e.y - y) ** 2 < R * R, D * 1.4); break; }
    case 'c_move': { const L = mostly(3 + 2 * l, 200).filter(e => e.type !== 'boss'); if (!L.length) return false; const pts = [];
      L.forEach(e => { const dx = x - e.x, dy = y - e.y, d = Math.hypot(dx, dy) || 1, a = x + dx / d * 190, b = y + dy / d * 190; pts.push([e.x, e.y, a, b]); if (!e.heavy) { e.x = a; e.y = b; e.kx = e.ky = 0; } }); F(id, .55, { pts }); L.forEach(e => hurtEnemy(e, D, 0, 0, 0)); break; }
    case 'c_axis': { const w = 20 + 4 * l; F(id, .5, { w }); hitWhere(e => (Math.abs(e.x - x) < w + e.r && Math.abs(e.y - y) < VH / 2) || (Math.abs(e.y - y) < w + e.r && Math.abs(e.x - x) < VW / 2), D); break; }
    case 'c_pyth': { const s = 38 + 5 * l, a = Math.atan2(near.y - y, near.x - x), R = (u, v) => [x + (u * Math.cos(a) - v * Math.sin(a)) * s, y + (u * Math.sin(a) + v * Math.cos(a)) * s], T = [R(0, 0), R(0, near.uid % 2 ? 3 : -3), R(4, 0)]; F(id, .6, { T }); hitWhere(e => inTri(e.x, e.y, T) || (e.x - near.x) ** 2 + (e.y - near.y) ** 2 < 900, D * 1.5); break; }
    case 'c_arith': { const a = Math.atan2(near.y - y, near.x - x); for (let i = 1; i <= 5; i++) later(i * .09, () => { const a2 = x + Math.cos(a) * 58 * i, b2 = y + Math.sin(a) * 58 * i; boltAt(a2, b2, 44, D * (.4 + .3 * i)); if (G.cf.length < 14) G.cf.push({ k: id, x: a2, y: b2, i, t: 0, m: .5 }); }); sfx('zap'); break; }
    case 'c_tan': { const R = 78 + 8 * l, a = rnd() * TAU, L = []; for (let i = 0; i < 3; i++) { const q = a + i * TAU / 3, c = Math.cos(q), s = Math.sin(q), h = R * 1.75; L.push([x + c * R - s * h, y + s * R + c * h, x + c * R + s * h, y + s * R - c * h, c, s]); } F(id, .6, { R, L }); hitWhere(e => L.some(q => Math.abs((e.x - x) * q[4] + (e.y - y) * q[5] - R) < 17 + e.r && (e.x - x) ** 2 + (e.y - y) ** 2 < R * R * 4.1), D * 1.2, 160); break; }
    case 'c_para': mostly(8, 320).filter((e, i) => i % 2 === 0).slice(0, l + 1).forEach((e, i) => { const tx = e.x, ty = e.y; F(id, .55 + i * .1, { tx, ty }); later(.55 + i * .1, () => { hitWhere(o => (o.x - tx) ** 2 + (o.y - ty) ** 2 < 62 * 62, D * 1.15); spawnFx('explode', tx, ty, 40, 140, .4, 1, 0); sfx('boom'); }); }); break;
    case 'c_abs': { const R = 100 + 15 * l; F(id, .55, { R }); for (const e of enemies.list) { if (e.dead) continue; const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy) || 1; if (d < R) hurtEnemy(e, D * 1.2, dx / d, dy / d, 460); } break; }
    case 'c_comb': { const L = mostly(3 + l, 280); if (L.length < 2) return false; F(id, .55, { pts: L.map(e => [e.x, e.y]) }); L.forEach(e => hurtEnemy(e, D * .6 * (L.length - 1), 0, 0, 0)); sfx('zap'); break; }
    case 'c_survey': { const R = 170 + 20 * l, a = Math.atan2(near.y - y, near.x - x), T = [0, 1, 2].map(i => [x + Math.cos(a) * R * .35 + Math.cos(a + i * TAU / 3) * R, y + Math.sin(a) * R * .35 + Math.sin(a + i * TAU / 3) * R]); F(id, .75, { T }); later(.25, () => hitWhere(e => inTri(e.x, e.y, T), D * 1.25)); break; }
    case 'c_sine': { const s = near.x < x ? -1 : 1, hit = new Set(); F(id, 1, { s }); for (let i = 0; i < 10; i++) later(i * .09, () => { const wx = x + s * (i * 46 - 40); hitWhere(e => !hit.has(e.uid) && Math.abs(e.x - wx) < 34 && Math.abs(e.y - y - Math.sin(wx / 40) * 60) < 62 && hit.add(e.uid), D * 1.3, 120); }); break; }
    case 'c_int': { const L = mostly(8 + 4 * l, 300).sort((a, b) => a.x - b.x); F(id, .8, { pts: L.map(e => [e.x, e.y]) }); L.forEach((e, i) => later(.03 * i, () => { if (!e.dead) hurtEnemy(e, D * .9, 0, 0, 0); })); break; }
    case 'c_geo': { const R = 112 + 12 * l; for (let i = 0; i < 4; i++) later(i * .22, () => { const r = R * (1 - i * .16); if (G.cf.length < 14) G.cf.push({ k: id, x: p.x, y: p.y, R: r, i, t: 0, m: .4 }); hitWhere(e => (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < r * r, D * .75 / 2 ** i); }); break; }
  }
  return true;
}
function updSutra(dt) {
  for (const f of G.cf) f.t += dt; if (G.cf.length && G.cf.some(f => f.t >= f.m)) G.cf = G.cf.filter(f => f.t < f.m);
  if (G.won) return;
  for (const id in G.sutra) { const d = C[id]; if (!d.cd) continue; const l = G.sutra[id]; G.ct[id] = (G.ct[id] === undefined ? 1 : G.ct[id]) - dt; if (G.ct[id] <= 0) G.ct[id] = castC(id, l) ? d.cd[l - 1] * G.p.cdMul : .4; }
}
function drawSutra(g, l, r, tp, bt) { // 觀念畫在地上：粗底光＋亮線，不用模糊（手機才順）
  g.save(); g.globalCompositeOperation = 'lighter'; g.lineJoin = g.lineCap = 'round';
  const ln = (w, a) => { g.globalAlpha = a; g.lineWidth = w; g.stroke(); }, glow = (w, a) => { ln(w * 3.4, a * .22); ln(w, a); }, poly = T => { g.beginPath(); T.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); }, fill = a => { g.globalAlpha = a; g.fill(); }, lab = (s, x, y, a, z) => { g.globalAlpha = a; drawTxt(g, s, x, y, `900 ${z || 18}px sans-serif`, '#fff', 'rgba(0,0,0,.8)', 4); };
  for (const f of G.cf) {
    const u = f.t / f.m, a = Math.min(1, (1 - u) * 2), k = Math.min(1, u * 4), x = f.x, y = f.y; g.strokeStyle = g.fillStyle = C[f.k].col;
    switch (f.k) {
      case 'c_fen': g.beginPath(); f.pts.forEach(q => { g.moveTo(q[0], q[1]); g.lineTo(x, y); }); glow(3, a); g.beginPath(); g.arc(x, y, 34 * k, 0, TAU); fill(a * .4); break;
      case 'c_circle': g.beginPath(); g.arc(x, y, f.R * k, 0, TAU); fill(a * .22); glow(4, a); g.beginPath(); for (let i = 0; i < 12; i++) { g.moveTo(x, y); g.lineTo(x + Math.cos(i * TAU / 12 + u) * f.R * k, y + Math.sin(i * TAU / 12 + u) * f.R * k); } ln(1.5, a * .7); break;
      case 'c_neg': g.beginPath(); g.moveTo(x - 30, y - 92); g.lineTo(x + 30, y - 92); if (u > .25) { g.moveTo(x, y - 122); g.lineTo(x, y - 62); } glow(9, a); break;
      case 'c_move': g.beginPath(); f.pts.forEach(q => { g.moveTo(q[0], q[1]); g.quadraticCurveTo((q[0] + q[2]) / 2, (q[1] + q[3]) / 2 - 90, q[2], q[3]); }); glow(3, a); break;
      case 'c_axis': g.globalAlpha = a * .25; g.fillRect(l, y - f.w, r - l, f.w * 2); g.fillRect(x - f.w, tp, f.w * 2, bt - tp); g.beginPath(); g.moveTo(l, y); g.lineTo(r, y); g.moveTo(x, tp); g.lineTo(x, bt); glow(5, a); for (let i = -4; i <= 4; i++) if (i) { g.beginPath(); g.moveTo(x + i * 46, y - 8); g.lineTo(x + i * 46, y + 8); g.moveTo(x - 8, y + i * 46); g.lineTo(x + 8, y + i * 46); ln(2, a); } break;
      case 'c_pyth': { const T = f.T; poly(T); fill(a * .3); glow(4, a); const gx = (T[0][0] + T[1][0] + T[2][0]) / 3, gy = (T[0][1] + T[1][1] + T[2][1]) / 3, m = (i, j) => { const X = (T[i][0] + T[j][0]) / 2, Y = (T[i][1] + T[j][1]) / 2, d = Math.hypot(X - gx, Y - gy) || 1; return [X + (X - gx) / d * 18, Y + (Y - gy) / d * 18]; }; [[0, 1, '3'], [0, 2, '4'], [1, 2, '5']].forEach(q => { const c = m(q[0], q[1]); g.globalCompositeOperation = 'source-over'; lab(q[2], c[0], c[1], a, 22); g.globalCompositeOperation = 'lighter'; }); break; }
      case 'c_arith': g.globalAlpha = a * .5; g.fillRect(x - 11, y - 26 * f.i * k, 22, 26 * f.i * k); break;
      case 'c_tan': g.beginPath(); g.arc(x, y, f.R, 0, TAU); glow(3, a * .8); g.beginPath(); f.L.forEach(q => { g.moveTo(q[0], q[1]); g.lineTo(q[2], q[3]); }); glow(6, a); g.beginPath(); f.L.forEach(q => { g.moveTo(x, y); g.lineTo(x + q[4] * f.R, y + q[5] * f.R); }); ln(2, a * .7); break;
      case 'c_para': { g.beginPath(); for (let i = 0; i <= 12; i++) { const t = i / 12, X = x + (f.tx - x) * t, Y = y + (f.ty - y) * t - 4 * 95 * t * (1 - t); i ? g.lineTo(X, Y) : g.moveTo(X, Y); } ln(2, .55); const t = u, X = x + (f.tx - x) * t, Y = y + (f.ty - y) * t - 4 * 95 * t * (1 - t); g.beginPath(); g.arc(X, Y, 11, 0, TAU); fill(1); g.beginPath(); g.arc(X, Y, 20, 0, TAU); fill(.35); break; }
      case 'c_abs': g.beginPath(); g.arc(x, y, f.R * k, 0, TAU); fill(a * .15); glow(7, a); g.beginPath(); g.moveTo(x - f.R * k, y); g.lineTo(x + f.R * k, y); ln(3, a); break;
      case 'c_comb': g.beginPath(); f.pts.forEach((q, i) => { for (let j = i + 1; j < f.pts.length; j++) { g.moveTo(q[0], q[1]); g.lineTo(f.pts[j][0], f.pts[j][1]); } }); glow(3, a); g.beginPath(); f.pts.forEach(q => { g.moveTo(q[0] + 9, q[1]); g.arc(q[0], q[1], 9, 0, TAU); }); fill(a); break;
      case 'c_survey': poly(f.T); fill(a * .22); glow(5, a); f.T.forEach(q => { g.globalAlpha = a * .6; g.fillRect(q[0] - 5, q[1] - 60 * k, 10, 60 * k); }); break;
      case 'c_sine': { g.beginPath(); const e = x + f.s * (-40 + 460 * Math.min(1, u * 1.1)); for (let i = 0; i <= 26; i++) { const X = e - f.s * i * 9, Y = y + Math.sin(X / 40) * 60; i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.lineWidth = 46; g.globalAlpha = a * .22; g.stroke(); glow(6, a); break; }
      case 'c_dot': g.beginPath(); g.moveTo(x, y); g.lineTo(x + 92 * k, y); g.moveTo(x, y); g.lineTo(x, y - 104 * k); g.moveTo(x + 13, y); g.lineTo(x + 13, y - 13); g.lineTo(x, y - 13); glow(4, a); break;
      case 'c_int': g.globalAlpha = a * .5; f.pts.forEach((q, i) => { const h = Math.min(1, Math.max(0, u * 6 - i * .15)) * 70; g.fillRect(q[0] - 7, q[1] - h + 8, 14, h); }); break;
      case 'c_geo': g.beginPath(); g.arc(x, y, f.R * k, 0, TAU); fill(a * .12); glow(7 - f.i * 1.5, a); break;
    }
  }
  g.restore();
}

/* ---------- 主更新 ---------- */
function update(dt) {
  const p = G.p;
  G.t += dt;
  // 移動
  let ix = 0, iy = 0;
  if (keys.KeyA || keys.ArrowLeft) ix -= 1; if (keys.KeyD || keys.ArrowRight) ix += 1;
  if (keys.KeyW || keys.ArrowUp) iy -= 1; if (keys.KeyS || keys.ArrowDown) iy += 1;
  if (joy.active && joy.mode === 'mouse') {
    // 滑鼠：朝游標跑，距離 70px 以上全速，靠近時減速，貼到游標就停
    const sx = Wd / 2 + (p.x - G.camX) * SCALE, sy = Hd / 2 + (p.y - G.camY) * SCALE - 20 * SCALE;
    const dx = joy.mx - sx, dy = joy.my - sy, d = Math.hypot(dx, dy);
    if (d > 10) { const k = Math.min(1, (d - 10) / 60) / d; ix = dx * k; iy = dy * k; }
  } else if (joy.active) { ix = joy.dx; iy = joy.dy; }
  const len = Math.hypot(ix, iy);
  p.moving = len > .12;
  if (p.moving) {
    const f = Math.min(1, len) / len;
    p.x += ix * f * p.speed * dt; p.y += iy * f * p.speed * dt;
    p.dirx = ix / len; p.diry = iy / len; if (Math.abs(p.dirx) > .15) p.face = p.dirx > 0 ? 1 : -1;
  }
  if (G.startPicks && G.t > .8) { // 開局加持：第二關先選 3 次、第三關先選 6 次
    G.pendingLv += G.startPicks; G.lvFree = G.startPicks - 1; toast(`${G.S.no}開局加持：先挑 ${G.startPicks} 個加持！`); G.startPicks = 0; openLevelUp(); return;
  }
  if (mathTick()) return;
  if ((G.mq || mathOn()) && mqTick(dt)) return;
  if (!G.mq) lookAround(p);
  if (G.uq.length) { buildGrid(); for (let i = G.uq.length - 1; i >= 0; i--) if (G.t >= G.uq[i].t) { const f = G.uq[i].fn; G.uq.splice(i, 1); f(); } }
  if (G.ult >= 100 && opt('auto') && !G.won && (G.boss || onScreen().length >= 12)) castUlt();
  if (G.shout && (G.shout.t -= dt) <= 0) G.shout = null;
  if (G.sp && G.sp.target && !G.passed && scoreNow() > G.sp.target) { G.passed = true; G.card = { t: 2, max: 2, big: false, top: '戰帖', name: '超越對手！', col: '#ffe39a' }; sfx('ready'); }
  if (G.card) { G.card.t -= dt; if (G.card.t <= 0) G.card = null; }
  if (G.ultFx > 0) G.ultFx -= dt; if (G.flash > 0) G.flash -= dt;
  if (G.won) { G.winT -= dt; if (G.winT <= 0) { endRun(true); return; } }
  p.anim += dt; p.inv -= dt; if (G.banner > 0) G.banner -= dt;
  G.comboT -= dt; if (G.comboT <= 0) { if (G.combo > G.bestCombo) G.bestCombo = G.combo; G.combo = 0; }
  if (p.moving && quality > 0) { G.dustT -= dt; if (G.dustT <= 0) { G.dustT = .11; const q = parts.get(); q.x = p.x + rand(-6, 6); q.y = p.y + 14; q.vx = -p.dirx * 30 + rand(-15, 15); q.vy = rand(-20, -5); q.life = q.max = .45; q.size = rand(3, 5); q.col = 'rgba(190,170,140,.7)'; q.add = false; } }
  if (p.moving) { G.moved += dt; if (G.moved > 2.5) G.tutDone = true; }
  if (p.regen) p.hp = Math.min(p.maxHp, p.hp + p.regen * dt);
  G.camX += (p.x - G.camX) * Math.min(1, dt * 9); G.camY += (p.y - G.camY) * Math.min(1, dt * 9);
  G.shake = Math.max(0, G.shake - dt * 30); G.hurtFlash = Math.max(0, G.hurtFlash - dt * 2.5);

  spawning(dt);

  // 怪物移動
  const L = enemies.list, far = Math.hypot(VW, VH) * .75, decay = Math.min(1, dt * 7), slowC = G.hasC && cLv('c_diff') ? 1 - .09 * cLv('c_diff') : 0;
  for (let i = 0; i < L.length; i++) {
    const e = L[i]; if (e.dead) continue;
    e.flash -= dt;
    if (e.type === 'boss') { bossUpdate(e, dt); continue; }
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
    let sp = e.spd; if (e.slowT > 0) { e.slowT -= dt; sp *= 1 - e.slow; } if (slowC) sp *= slowC;
    e.x += (dx / d * sp + e.kx) * dt; e.y += (dy / d * sp + e.ky) * dt;
    e.kx -= e.kx * decay; e.ky -= e.ky * decay;
    if (d > far && !e.elite) { const R = Math.hypot(VW, VH) / 2 + 30; e.x = p.x + dx / d * R; e.y = p.y + dy / d * R; } // 跑太遠：移到前方
  }
  buildGrid();
  // 分離（避免疊成一坨）
  for (let i = 0; i < L.length; i++) {
    const e = L[i]; if (e.dead || e.type === 'boss') continue;
    let j = cellHead[cellOf(e.x, e.y)], c = 0;
    while (j !== -1 && c < 12) {
      if (j !== i) { const o = L[j]; const dx = e.x - o.x, dy = e.y - o.y, rr2 = (e.r + o.r) * .8, d2 = dx * dx + dy * dy;
        if (d2 < rr2 * rr2 && d2 > .01) { const d = Math.sqrt(d2), push = (rr2 - d) * (o.heavy && !e.heavy ? .7 : .35); e.x += dx / d * push; e.y += dy / d * push; } c++; }
      j = cellNext[j];
    }
  }
  // 玩家受傷
  if (p.inv <= 0) {
    const n = query(p.x, p.y, p.r * .8); let hit = 0, who = '';
    for (let j = 0; j < n; j++) { const e = enemies.list[qbuf[j]]; if (e.dmg > hit) { hit = e.dmg; who = e.type; } }
    if (hit) { G.lastHit = who; hurtPlayer(hit); }
  }
  updWeapons(dt);
  if (G.hasC) updSutra(dt);
  updProjs(dt);
  // 王子彈
  for (const b of ebul.list) {
    b.life -= dt; const bs = slowC ? dt * slowC : dt; b.x += b.vx * bs; b.y += b.vy * bs;
    const dx = b.x - p.x, dy = b.y - p.y;
    if (dx * dx + dy * dy < (b.r + p.r * .7) ** 2) { b.life = 0; if (p.inv <= 0) { G.lastHit = 'bullet'; hurtPlayer(Math.round(16 * (G.sp ? 1 : G.rule.edmg || 1))); } }
  }
  ebul.sweep(b => b.life <= 0);
  // 撿東西
  const pr = p.pickup;
  for (const o of pickups.list) {
    if (o.dead) continue;
    const dx = p.x - o.x, dy = p.y - o.y, d2 = dx * dx + dy * dy;
    if (!o.mag) {
      const range = o.kind === 'chest' || o.kind === 'food' || o.kind === 'magnet' ? 26 : pr;
      if (d2 < range * range) { o.mag = true; o.sp = 60; }
    }
    if (o.mag) {
      const d = Math.sqrt(d2) || 1; o.sp += dt * 900; const st = Math.min(d, o.sp * dt); o.x += dx / d * st; o.y += dy / d * st;
      if (d < p.r + 6) collect(o);
    }
  }
  pickups.sweep(o => o.dead);
  // 粒子、數字、特效
  for (const q of parts.list) { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= .92; q.vy *= .92; }
  parts.sweep(q => q.life <= 0);
  for (const n of nums.list) { n.life -= dt; n.y -= dt * 30; }
  nums.sweep(n => n.life <= 0);
  for (const f of fx.list) f.life -= dt;
  fx.sweep(f => f.life <= 0);
  enemies.sweep(e => e.dead);
  if (G.boss && G.boss.dead && !G.won) G.boss = null;

  if (p.hp <= 0) {
    if (p.revives > 0) {
      p.revives--; standUp('護體發動！原地復活');
    } else if (mathOn() && !G.mathRev && !G.won) { // 數學加持：每局一次，答對就站起來
      G.mathRev = true; p.hp = 1; askMath(heroSrc(G.char, G.skin), '倒下了……還能訂正！', '答對這一題，原地站起來', ok => ok ? standUp('答對了！站起來繼續守！') : endRun(false));
    } else endRun(false);
  }
}
function healPlayer(v) {
  const p = G.p, before = p.hp; p.hp = Math.min(p.maxHp, p.hp + v); const got = Math.round(p.hp - before);
  if (got > 0) { const n = nums.get(); n.x = p.x; n.y = p.y - 46; n.v = '+' + got; n.life = 1; n.crit = false; n.heal = true; }
  spawnFx('dust', p.x, p.y - 20, 30, 80, .5, .8);
}
function hurtPlayer(dmg) {
  G.dmgTaken = (G.dmgTaken || 0) + dmg; G.hits = (G.hits || 0) + 1;
  if (G.god || G.won) { G.p.inv = .45; return; }
  if (G.hasC) {
    if (rnd() < (cLv('c_dot') ? .1 + .08 * cLv('c_dot') : 0)) { G.p.inv = .6; G.cf.push({ k: 'c_dot', x: G.p.x, y: G.p.y, t: 0, m: .5 }); return; }
    if (rnd() < (cLv('c_neg') ? .14 + .08 * cLv('c_neg') : 0)) { G.p.inv = .6; healPlayer(Math.max(1, Math.round(dmg * .6))); G.cf.push({ k: 'c_neg', x: G.p.x, y: G.p.y, t: 0, m: .6 }); return; }
  }
  const p = G.p; p.hp -= dmg; p.inv = .5; G.hurtFlash = .6; G.shake = Math.max(G.shake, 4); sfx('hurt');
  if (navigator.vibrate && opt('vib') && 'ontouchstart' in window) try { navigator.vibrate(25); } catch (e) {}
}
function collect(o) {
  o.dead = true;
  switch (o.kind) {
    case 'xp': sfx('pick'); gainXp(o.v); break;
    case 'coin': sfx('coin'); G.coins += o.v; break;
    case 'food': { G.foods++; const h = Math.max(30, Math.round(G.p.maxHp * .3)); healPlayer(h); toast(`燒肉粽！回血 ${h}`); break; }
    case 'magnet': for (const q of pickups.list) if (q.kind === 'xp') { q.mag = true; q.sp = 200; } toast('紅包！吸光所有靈光'); break;
    case 'chest': if (mathOn() && !G.won && G.t - (G.quizT || -99) > 20) G.chestQ = (G.chestQ || 0) + 1; else openChest(); break; // 20 秒內不連續出題
  }
}

/* =========================================================
 *  繪圖
 * ========================================================= */
const DCH = 420;
function decorAt(gx, gy) {
  if (hash2(gx, gy) > .62) return null;
  const s = DECOR[Math.floor(hash2(gx + 7, gy - 3) * DECOR.length)], x = gx * DCH + 60 + hash2(gx, gy + 11) * (DCH - 120), y = gy * DCH + 60 + hash2(gx - 5, gy) * (DCH - 120);
  return Math.abs(x) < 80 && Math.abs(y) < 80 ? null : { s, x, y };
}
// 線索：每關有一種街景會發光，走近就寫進手記（一局最多一次；每 0.3 秒看一次腳邊那幾格就好）
const clueProp = () => { const a = CLUE_AT[G.S.id]; return DECOR.some(d => d.id === a) ? a : (DECOR[0] || {}).id; }; // 街景圖沒下載到時，改由第一種街景代替，不會找不到
function lookAround(p) {
  if (G.sawC || G.t < (G.lookT || 0) || (+save.seen.s[CLUE_AT[G.S.id]] || 0) >= 2) { G.sawC = G.sawC || (+save.seen.s[CLUE_AT[G.S.id]] || 0) >= 2; return; } G.lookT = G.t + .3;
  const cx = Math.floor(p.x / DCH), cy = Math.floor(p.y / DCH);
  for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gy = cy - 1; gy <= cy + 1; gy++) {
    const o = decorAt(gx, gy); if (!o || o.s.id !== clueProp()) continue;
    const dx = p.x - o.x, dy = p.y - (o.y - 14); if (dx * dx + dy * dy > 90 * 90) continue;
    const id = CLUE_AT[G.S.id], n = +save.seen.s[id] || 0; save.seen.s[id] = n + 1; G.sawC = true; if (!n && !G.sp) G.coins += 30; sfx('coin'); toast(n ? `「${NOTE.clue[G.S.id].n}」的故事，又多了一段` : `找到線索：${NOTE.clue[G.S.id].n}！寫進手記`); if (!n) burst(o.x, o.y - 30, 18, '#ffe39a'); return;
  }
}
let clueSp = null;
function drawClue(g, x, y, s, t, up) { // 還沒找到的線索：後面一圈金光、上面一個跳動的小書頁
  if (!clueSp) { clueSp = document.createElement('canvas'); clueSp.width = clueSp.height = 128; const c = clueSp.getContext('2d'), r = c.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(255,226,140,.95)'); r.addColorStop(.45, 'rgba(255,190,80,.4)'); r.addColorStop(1, 'rgba(255,170,60,0)'); c.fillStyle = r; c.fillRect(0, 0, 128, 128); }
  const h = s.h || s.half * 2, w = s.w || h; if (!up) { const k = 1.25 + .12 * Math.sin(t * 3); g.globalAlpha = .8; g.drawImage(clueSp, x - w * k / 2 - 20, y - h / 2 - h * k / 2 - 20, w * k + 40, h * k + 40); g.globalAlpha = 1; return; }
  const v = y - h - 20 + Math.sin(t * 4) * 5; g.fillStyle = '#fff3cf'; g.strokeStyle = '#7a4a12'; g.lineWidth = 2; g.beginPath(); g.rect(x - 11, v - 14, 22, 28); g.fill(); g.stroke(); g.strokeStyle = '#b02218'; g.beginPath(); for (let i = -6; i <= 6; i += 6) { g.moveTo(x - 6, v + i); g.lineTo(x + 6, v + i); } g.stroke();
}
let menuT = 0;
const menuSprites = [];
function render(dt) {
  const g = ctx;
  let cx, cy, t;
  if (G) { cx = G.camX; cy = G.camY; t = G.t; } else { menuT += dt; cx = menuT * 22; cy = Math.sin(menuT * .2) * 60; t = menuT; }
  let sx = 0, sy = 0; if (G && G.shake > 0) { sx = (sfxRnd() * 2 - 1) * G.shake; sy = (sfxRnd() * 2 - 1) * G.shake; }
  const k = DPR * SCALE, ox = Wd * DPR / 2 - (cx + sx) * k, oy = Hd * DPR / 2 - (cy + sy) * k;
  const base = (x, y) => g.setTransform(k, 0, 0, k, ox + x * k, oy + y * k);
  g.setTransform(k, 0, 0, k, ox, oy);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  const l = cx - VW / 2 - 60, r = cx + VW / 2 + 60, tp = cy - VH / 2 - 60, bt = cy + VH / 2 + 60;
  drawGround(g, k, ox, oy);
  if (G) drawFormulas(g, l, r, tp, bt);
  // 裝飾
  const CH = DCH;
  for (let gx = Math.floor(l / CH); gx <= Math.floor(r / CH); gx++) for (let gy = Math.floor(tp / CH); gy <= Math.floor(bt / CH); gy++) {
    const o = decorAt(gx, gy); if (!o) continue; const { s, x, y } = o;
    const gl = G && !G.sawC && s.id === clueProp() && (+save.seen.s[CLUE_AT[G.S.id]] || 0) < 2; if (gl) drawClue(g, x, y, s, t, 0);
    if (s.img) g.drawImage(s.c, x - s.w / 2, y - s.h, s.w, s.h); else g.drawImage(s.c, x - s.half, y - s.half, s.half * 2, s.half * 2);
    if (gl) drawClue(g, x, y, s, t, 1);
  }
  if (!G) {
    // 主選單背景：飄浮的鬼火
    if (!menuSprites.length) for (let i = 0; i < 26; i++) menuSprites.push({ x: rand(-700, 700), y: rand(-500, 500), type: ['wisp', 'wisp', 'paper', 'lantern', 'imp'][i % 5], ph: rnd() * TAU, s: rand(10, 30) });
    for (const m of menuSprites) {
      const x = cx + ((m.x - menuT * m.s * .3) % 1400 + 2100) % 1400 - 700, y = cy + m.y + Math.sin(menuT + m.ph) * 8;
      const s = ESPR[m.type]; g.globalAlpha = .55; if (s.img) g.drawImage(s.c, x - s.w / 2, y - s.h / 2, s.w, s.h); else g.drawImage(s.c, x - s.half, y - s.half, s.half * 2, s.half * 2);
    }
    g.globalAlpha = 1;
  } else {
    if (G.cf.length) drawSutra(g, l, r, tp, bt);
    drawWorld(g, base, cx, cy, l, r, tp, bt);
  }
  // ---- 螢幕空間 ----
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawOverlay(g, t);
  if (G) {
    if (G.hurtFlash > 0) { g.fillStyle = `rgba(200,20,20,${G.hurtFlash * .28})`; g.fillRect(0, 0, Wd, Hd); }
    drawDanger(g); drawGuide(g); drawHUD(g); drawMq(g); drawTutorial(g); drawBanner(g); drawShout(g); drawCard(g); drawClear(g); drawUltFx(g);
    if (joy.active && joy.mode === 'mouse' && G.state === 'play') {
      const pulse = 1 + Math.sin(performance.now() / 140) * .12;
      g.strokeStyle = 'rgba(255,227,154,.85)'; g.lineWidth = 2; g.beginPath(); g.arc(joy.mx, joy.my, 12 * pulse, 0, TAU); g.stroke();
      g.fillStyle = 'rgba(255,227,154,.9)'; g.beginPath(); g.arc(joy.mx, joy.my, 3, 0, TAU); g.fill();
    } else if (joy.active && G.state === 'play') {
      g.globalAlpha = .5; g.strokeStyle = '#f2c14e'; g.lineWidth = 2; g.beginPath(); g.arc(joy.ox, joy.oy, JOY_R, 0, TAU); g.stroke();
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fill();
      g.globalAlpha = .85; g.fillStyle = radial(g, joy.ox + joy.dx * JOY_R, joy.oy + joy.dy * JOY_R, 2, 24, [[0, '#fff3c0'], [1, '#c9902a']]);
      g.beginPath(); g.arc(joy.ox + joy.dx * JOY_R, joy.oy + joy.dy * JOY_R, 22, 0, TAU); g.fill(); g.globalAlpha = 1;
    }
  }
  if (DEBUG) { g.fillStyle = '#0f0'; g.font = '12px monospace'; g.textAlign = 'left'; g.fillText(`FPS ${fpsShow} 怪${enemies.list.length} 彈${projs.list.length} 寶${pickups.list.length} 粒${parts.list.length} Q${quality} x${G ? G.timeScale : 1}`, 8, Hd - 10 - SAFE_B); }
}

/* ---------- 數學外表：開數學才有。公式只放該年級（和前一個年級）學過的，照 108 課綱 ---------- */
const MF = {
  el: ['3 × 8 = 24', '1/2 + 1/3 = 5/6', '底 × 高 ÷ 2', '距離 = 速率 × 時間', '25% = 0.25', '先乘除，後加減', '圓周長 = 直徑 × 3.14', '12 = 2 × 2 × 3'],
  7: ['(−3) × (−2) = 6', '|−5| = 5', '2x + 3 = 11', '2³ × 2² = 2⁵', 'a(b + c) = ab + ac', 'x : y = 2 : 3', '−(a − b) = −a + b', '10⁻² = 0.01'],
  8: ['a² + b² = c²', '(a + b)² = a² + 2ab + b²', 'a² − b² = (a + b)(a − b)', '√2 ≈ 1.414', 'y = ax + b', '內角和 = (n − 2) × 180°', '√12 = 2√3', '3² + 4² = 5²'],
  9: ['y = a(x − h)² + k', 'a : b = c : d', '半圓的圓周角 = 90°', '圓周角 = 弧的一半', '重心 2 : 1', '擲出 6 點的機率 = 1/6', '相似：對應邊成比例'],
  10: ['x² + y² = r²', 'log 2 ≈ 0.301', 'sin²θ + cos²θ = 1', '10⁰ = 1', '|x − 3| ≤ 2', 'tan θ = sin θ / cos θ', '1 + 2 + … + n = n(n + 1)/2'],
  11: ['π 弧度 = 180°', 'y = sin x', 'log xy = log x + log y', 'a · b = |a||b| cos θ', 'P(A|B) = P(A∩B) / P(B)', 'ad − bc', 'sin 2θ = 2 sin θ cos θ'],
  12: ['(x²)′ = 2x', '(xⁿ)′ = n xⁿ⁻¹', '∫ 2x dx = x² + C', 'lim 1/n = 0', 'i² = −1', 'E(X) = np'],
};
const MN = { // 怪物的數學名字＋一句提醒（圖鑑用）
  wisp: ['粗心鬼', '明明會做，卻把數字抄錯，就是牠害的。寫完檢查一遍就能趕走。'], paper: ['跳步鬼', '叫你省略計算過程，結果中間算錯。一步一步寫，牠就沒轍。'],
  imp: ['負號鬼', '專偷負號，去括號時最愛出現。看到減號先圈起來。'], lantern: ['括號鬼', '讓你忘記加括號。代入負數時，記得先括起來。'],
  drowned: ['單位鬼', '公分、公尺混在一起算。先把單位換成一樣的。'], stone: ['題目沒看完鬼', '又大又硬，讓你漏看最後一句。先看清楚題目問什麼。'],
};
const eName = t => mathLv() && MN[t] ? MN[t][0] : E[t].name;
let mfKey = '', mfSpr = [], mfTag = [], mfA = .8;
function buildMathLook(lv) {
  mfKey = lv; const o = ['el', '7', '8', '9', '10', '11', '12'], i = o.indexOf(lv), list = MF[lv].concat(i > 0 ? MF[o[i - 1]].slice(0, 4) : []);
  mfSpr = list.map(t0 => {
    const t = window.I18N ? I18N.conv(t0) : t0, c = mk(8, 8), m = c.getContext('2d'), F = '700 40px "Segoe Print","Comic Sans MS","Noto Sans TC",sans-serif'; m.font = F;
    const w = Math.ceil(m.measureText(t).width) + 24; c.width = w; c.height = 72; const q = c.getContext('2d'); q.font = F; q.textBaseline = 'middle'; q.fillStyle = '#f4f1e4'; q.fillText(t, 12, 38);
    q.globalCompositeOperation = 'destination-out'; q.fillStyle = 'rgba(0,0,0,.5)'; for (let k = 0; k < w * 1.4; k++) q.fillRect(sfxRnd() * w, sfxRnd() * 72, 2, 1.5); // 粉筆的顆粒感
    return { c, w: w / 2, h: 36 };
  });
  if (!mfTag.length) mfTag = ['+', '−', '×', '÷', '√', '?', '=', '%'].map(t => {
    const c = mk(48, 48), q = c.getContext('2d'); q.fillStyle = '#17402f'; q.beginPath(); q.arc(24, 24, 20, 0, TAU); q.fill(); q.strokeStyle = '#d9b26a'; q.lineWidth = 4; q.stroke();
    q.fillStyle = '#fff'; q.font = '900 28px sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(t, 24, 26); return c;
  });
}
function drawFormulas(g, l, r, tp, bt) { // 地上的粉筆公式
  const lv = mathLv(); if (!lv) return; if (mfKey !== lv) buildMathLook(lv);
  const C = 230, tgt = G.mq ? .22 : .8; mfA += (tgt - mfA) * .12; g.globalAlpha = mfA; // 出題時變淡，別搶走答案符咒
  for (let gx = Math.floor(l / C) - 1; gx <= Math.floor(r / C); gx++) for (let gy = Math.floor(tp / 130); gy <= Math.floor(bt / 130); gy++) {
    if ((gx + gy) % 2 || hash2(gx + 31, gy - 17) > .85) continue;
    const s = mfSpr[Math.floor(hash2(gx - 9, gy + 23) * mfSpr.length)], x = gx * C + hash2(gx + 3, gy) * 60, y = gy * 130 + hash2(gx, gy - 8) * 80 + 20;
    g.drawImage(s.c, x, y, s.w, s.h);
  }
  g.globalAlpha = 1;
}
function drawWorld(g, base, cx, cy, l, r, tp, bt) {
  const p = G.p, T = G.t;
  // 玩家腳下暖光
  g.globalCompositeOperation = 'lighter';
  const gs = MISC.glow; g.globalAlpha = .55; g.drawImage(gs.c, p.x - 170, p.y - 170, 340, 340); g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  // 撿取物
  for (const o of pickups.list) {
    if (o.x < l || o.x > r || o.y < tp || o.y > bt) continue;
    const s = o.kind === 'xp' ? MISC.gem[o.tier] : MISC[o.kind]; const bob = Math.sin(T * 4 + o.ph) * 1.5;
    if (GUIDE[o.kind]) { // 寶物：腳下圈圈＋頭上跳動的箭頭（和精英怪的黃光圈分開，才不會認錯）
      const c = GUIDE[o.kind], y = o.y - s.half - 6 - Math.abs(Math.sin(T * 5)) * 6; g.strokeStyle = c; g.lineWidth = 2; g.globalAlpha = .75; g.beginPath(); g.ellipse(o.x, o.y + s.half * .7, 19, 8, 0, 0, TAU); g.stroke(); g.globalAlpha = 1;
      g.fillStyle = c; g.strokeStyle = 'rgba(0,0,0,.7)'; g.beginPath(); g.moveTo(o.x - 7, y - 8); g.lineTo(o.x + 7, y - 8); g.lineTo(o.x, y); g.closePath(); g.stroke(); g.fill();
    }
    g.drawImage(s.c, o.x - s.half, o.y - s.half + bob, s.half * 2, s.half * 2);
  }
  // 平安香
  for (const w of G.weapons) if (w.id === 'incense') {
    const R = w.s.rad * p.areaMul * (1 + Math.sin(T * 3) * .03);
    if (FXI.smoke) { g.globalCompositeOperation = 'lighter'; base(p.x, p.y); g.rotate(T * .9); g.globalAlpha = .42; g.drawImage(FXI.smoke, -R * 1.12, -R * 1.12, R * 2.24, R * 2.24); g.rotate(-T * 1.6); g.globalAlpha = .25; g.drawImage(FXI.smoke, -R, -R, R * 2, R * 2); base(0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    else { g.globalAlpha = .9; g.drawImage(MISC.ring.c, p.x - R, p.y - R, R * 2, R * 2); g.globalAlpha = 1; }
    for (let i = 0; i < 3; i++) { const a = T * .8 + i * 2.1; g.fillStyle = 'rgba(220,200,255,.35)'; g.beginPath(); g.arc(p.x + Math.cos(a) * R * .8, p.y + Math.sin(a) * R * .8, 3, 0, TAU); g.fill(); }
  }
  // 影子
  const sh = MISC.shadow, L = enemies.list, mTag = quality > 0 && !G.mq && !!mathLv() && mfTag.length > 0;
  for (let i = 0; i < L.length; i++) { const e = L[i]; if (e.x < l || e.x > r || e.y < tp || e.y > bt) continue; const w = e.r * 2.3; g.drawImage(sh.c, e.x - w / 2, e.y + e.r * .7 - w * .17, w, w * .34); }
  g.drawImage(sh.c, p.x - 17, p.y + 9, 34, 12);
  // 腳步灰塵
  for (const q of parts.list) { if (q.add) continue; g.globalAlpha = q.life / q.max * .8; g.fillStyle = q.col; g.beginPath(); g.arc(q.x, q.y, q.size * (1.6 - q.life / q.max), 0, TAU); g.fill(); }
  g.globalAlpha = 1;
  // 怪物
  for (let i = 0; i < L.length; i++) {
    const e = L[i]; if (e.dead || e.x < l || e.x > r || e.y < tp || e.y > bt) continue;
    const s = ESPR[e.type], bob = Math.sin(T * 7 + e.ph) * (e.type === 'stone' ? .6 : 1.8);
    if (e.elite) { const eg = MISC.eliteGlow, R = e.r * 2; g.drawImage(eg.c, e.x - R, e.y - R, R * 2, R * 2); }
    if (e.type === 'boss') drawBossFx(g, e, T);
    if (s.img) {
      const w = s.w * e.sz, h = s.h * e.sz, sq = 1 + Math.sin(T * 9 + e.ph) * .035;
      const dx0 = e.x - w * sq / 2, dy0 = e.y + e.r * .8 - h / sq + bob * .5;
      const left = e.type !== 'boss' && p.x < e.x;
      g.drawImage(left ? s.cL : s.c, dx0, dy0, w * sq, h / sq);
      if (e.flash > 0) { g.globalAlpha = Math.min(1, e.flash / .07) * (e.type === 'boss' ? .3 : .75); g.drawImage(left ? s.fL : s.f, dx0, dy0, w * sq, h / sq); g.globalAlpha = 1; }
    } else { const h = s.half * e.sz; g.drawImage(e.flash > 0 ? s.f : s.c, e.x - h, e.y - h + bob, h * 2, h * 2); }
    if (mfKey && mTag && s.img && (e.elite || e.type === 'boss' || e.uid % 3 === 0)) { // 數學符號牌
      const z = e.type === 'boss' ? 40 : e.mini ? 34 : e.elite ? 28 : 21; g.drawImage(mfTag[(e.uid * 5 >> 2) % mfTag.length], e.x - z / 2, e.y + e.r * .8 - s.h * e.sz - z * .75 + bob * .5, z, z);
    }
    if (e.elite || e.type === 'boss') { if (e.type !== 'boss' && !e.mini) { const bw = e.r * 2; g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(e.x - bw / 2, e.y - e.r - 10, bw, 4); g.fillStyle = '#f2c14e'; g.fillRect(e.x - bw / 2, e.y - e.r - 10, bw * clamp(e.hp / e.maxHp, 0, 1), 4); } }
  }
  // 拋物線鞭炮
  for (const b of bombs.list) { const s = MISC.bomb; base(b.x, b.y); g.rotate(b.t * 12); g.drawImage(s.c, -s.half, -s.half, s.half * 2, s.half * 2); }
  g.setTransform(DPR * SCALE, 0, 0, DPR * SCALE, 0, 0); base(0, 0);
  // 投射物
  for (const o of projs.list) {
    if (o.x < l || o.x > r || o.y < tp || o.y > bt) continue;
    if (o.kind === 'salt') { g.fillStyle = 'rgba(255,255,255,.95)'; g.fillRect(o.x - 1.8, o.y - 1.8, 3.6, 3.6); continue; }
    if (o.kind === 'math') {
      const s = SYM[o.sym]; base(o.x, o.y); g.rotate(Math.sin(o.spin) * .5);
      const sc = o.r / 11;
      if (s) g.drawImage(s.c, -s.half * sc, -s.half * sc, s.half * 2 * sc, s.half * 2 * sc);
      else { g.font = '900 22px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd36b'; g.fillText('+−×÷√π'[o.sym], 0, 0); }
      continue;
    }
    if (o.kind === 'orbit') { const s = MISC.wheel; base(o.x, o.y); g.rotate(o.spin); const R = o.r * 1.3; g.drawImage(s.c, -R, -R, R * 2, R * 2); continue; }
    const s = o.kind === 'paper' ? MISC.paperProj : o.kind === 'spear' ? MISC.spear : MISC.slipper;
    base(o.x, o.y); g.rotate(o.kind === 'boom' ? o.spin : o.kind === 'paper' ? o.ang + Math.sin(o.spin) * .3 : o.ang);
    const sc = o.kind === 'boom' ? o.r / 13 : o.kind === 'spear' ? o.r / 10 : 1;
    g.drawImage(s.c, -s.half * sc, -s.half * sc, s.half * 2 * sc, s.half * 2 * sc);
  }
  base(0, 0);
  // 風火輪
  for (const w of G.weapons) if (w.id === 'wheel') {
    const s = MISC.wheel, sc = Math.sqrt(p.areaMul);
    for (let k = 0; k < w.pos.length; k += 2) { base(w.pos[k], w.pos[k + 1]); g.rotate(T * 9); g.drawImage(s.c, -s.half * sc, -s.half * sc, s.half * 2 * sc, s.half * 2 * sc); }
  }
  base(0, 0);
  // 王子彈
  if (FXI.orb) { g.globalCompositeOperation = 'lighter'; for (const b of ebul.list) { base(b.x, b.y); g.rotate(T * 6); g.drawImage(FXI.orb, -15, -15, 30, 30); } base(0, 0); g.globalCompositeOperation = 'source-over'; }
  for (const b of ebul.list) { // 紅圈白心：再亂的場面都看得出來要閃
    g.fillStyle = '#ff2f5e'; g.beginPath(); g.arc(b.x, b.y, 7.5, 0, TAU); g.fill(); g.strokeStyle = 'rgba(40,0,10,.85)'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(b.x, b.y, 3.4, 0, TAU); g.fill();
  }
  // 玩家
  base(p.x, p.y);
  if (p.inv > 0 && Math.floor(p.inv * 20) % 2 === 0) g.globalAlpha = .45;
  const hs = heroSprite(G.char, G.skin);
  if (hs) drawHeroSprite(g, hs, G.look, p.anim, p.moving, p.face, p.dirx);
  else drawChar(g, G.look, p.anim, p.moving, p.face);
  g.globalAlpha = 1;
  base(0, 0);
  // 血條
  const hw = 40, hf = clamp(p.hp / p.maxHp, 0, 1); // 白色殘影：看得出剛剛被扣了多少
  p.lag = p.lag === undefined || p.lag < hf ? hf : Math.max(hf, p.lag - .012);
  g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(p.x - hw / 2 - 1.5, p.y + 21, hw + 3, 8);
  g.fillStyle = '#fff'; g.fillRect(p.x - hw / 2, p.y + 22.5, hw * p.lag, 5);
  g.fillStyle = hf > .6 ? '#4fdc7a' : hf > .3 ? '#ffc53d' : '#ff4a3a'; g.fillRect(p.x - hw / 2, p.y + 22.5, hw * hf, 5);
  // 粒子
  g.globalCompositeOperation = 'lighter';
  for (const q of parts.list) { if (!q.add || q.x < l || q.x > r || q.y < tp || q.y > bt) continue; g.globalAlpha = q.life / q.max; g.fillStyle = q.col; g.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size); }
  g.globalAlpha = 1;
  // 特效
  for (const f of fx.list) {
    const a = f.life / f.max;
    if (f.kind === 'bolt') {
      g.strokeStyle = `rgba(255,240,140,${a * .5})`; g.lineWidth = 7; g.beginPath(); g.moveTo(f.pts[0], f.pts[1]); for (let i = 2; i < f.pts.length; i += 2) g.lineTo(f.pts[i], f.pts[i + 1]); g.stroke();
      g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = 2.2; g.stroke();
      g.fillStyle = `rgba(255,240,150,${a * .35})`; g.beginPath(); g.arc(f.x, f.y, f.r, 0, TAU); g.fill();
    } else if (f.kind === 'spr') {
      const k = 1 - a, e = 1 - (1 - k) * (1 - k), sz = f.s0 + (f.s1 - f.s0) * e, w = sz, h = sz * f.img.height / f.img.width;
      g.globalAlpha = f.a * Math.pow(a, .6);
      if (f.rot || f.rs) { base(f.x, f.y); g.rotate(f.rot + f.rs * k); g.drawImage(f.img, -w / 2, -h / 2, w, h); base(0, 0); }
      else g.drawImage(f.img, f.x - w / 2, f.y - h / 2, w, h);
      g.globalAlpha = 1;
    } else if (f.kind === 'boltimg') {
      const h = 300, w = h * f.img.width / f.img.height; g.globalAlpha = Math.min(1, a * 1.6);
      g.drawImage(f.img, f.x - w / 2, f.y - h * .93, w, h); g.globalAlpha = 1;
    } else if (f.kind === 'ring') {
      g.strokeStyle = `rgba(${f.col},${a})`; g.lineWidth = 4 * a + 1; g.beginPath(); g.arc(f.x, f.y, f.r * (1.1 - a * .5), 0, TAU); g.stroke();
      g.fillStyle = `rgba(${f.col},${a * .25})`; g.fill();
    }
  }
  g.globalCompositeOperation = 'source-over';
  // 傷害數字
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.75)';
  const showN = opt('num');
  for (const n of nums.list) {
    if (!showN && !n.heal) continue;
    g.globalAlpha = Math.min(1, n.life * 2.5);
    numText(g, String(n.v), n.x, n.y, n.heal ? 2 : n.crit ? 1 : 0);
  }
  g.globalAlpha = 1;
}
/* 字圖快取：大字、描邊字只畫一次，之後貼圖（手機上描邊字最吃力） */
const TXC = new Map();
function txtSpr(s, font, fill, stroke, lw) {
  const key = DPR + font + fill + s; let o = TXC.get(key); if (o) return o;
  if (TXC.size > 60) TXC.clear();
  const px = +/(\d+(?:\.\d+)?)px/.exec(font)[1]; ctx.save(); ctx.font = font; const w = ctx.measureText(s).width + (lw || 0) * 2 + 8, h = px * 1.5 + (lw || 0) * 2; ctx.restore();
  const z = DPR * 1.15, c = mk(w * z, h * z), q = c.getContext('2d'); q.scale(z, z); q.font = font; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineJoin = 'round';
  if (lw) { q.lineWidth = lw; q.strokeStyle = stroke; q.strokeText(s, w / 2, h / 2); } q.fillStyle = fill; q.fillText(s, w / 2, h / 2);
  o = { c, w, h }; TXC.set(key, o); return o;
}
function drawTxt(g, s, x, y, font, fill, stroke, lw, max) { const o = txtSpr(s, font, fill, stroke, lw), k = max && o.w > max ? max / o.w : 1; g.drawImage(o.c, x - o.w * k / 2, y - o.h * k / 2, o.w * k, o.h * k); }
/* 數字字模：每格重畫描邊字在手機上很吃力，先畫好 0-9 和 +，之後都從同一張圖貼 */
let numA = null; const NUM_CH = '0123456789+', NUM_ST = [['700 11px', 11, '#fff'], ['900 15px', 15, '#ffd84a'], ['900 16px', 16, '#6dff9a'], ['900 30px', 30, '#ffe39a'], ['900 30px', 30, '#ffb340'], ['900 30px', 30, '#ff6bd6']], NS = 2.4;
function buildNum() {
  const c = mk(NUM_CH.length * 24 * NS, NUM_ST.length * 40 * NS), q = c.getContext('2d'), w = []; q.scale(NS, NS); q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineWidth = 3; q.lineJoin = 'round'; q.strokeStyle = 'rgba(0,0,0,.75)';
  NUM_ST.forEach((s, r) => { q.font = s[0] + ' sans-serif'; w[r] = [...NUM_CH].map((ch, i) => { const x = i * 24 + 12, y = r * 40 + 20; q.lineWidth = r > 2 ? 5 : 3; q.strokeStyle = r > 2 ? 'rgba(60,10,0,.85)' : 'rgba(0,0,0,.75)'; q.strokeText(ch, x, y); q.fillStyle = s[2]; q.fillText(ch, x, y); return q.measureText(ch).width; }); });
  numA = { c, w };
}
function numText(g, s, x, y, r, right) {
  if (!numA) buildNum(); const W0 = numA.w[r]; let t = 0; for (let i = 0; i < s.length; i++) t += W0[NUM_CH.indexOf(s[i])] || 0;
  x -= right ? t : t / 2; for (let i = 0; i < s.length; i++) { const k = NUM_CH.indexOf(s[i]); if (k < 0) continue; const w = W0[k]; g.drawImage(numA.c, k * 24 * NS, r * 40 * NS, 24 * NS, 40 * NS, x + w / 2 - 12, y - 20, 24, 40); x += w; }
}
function drawBossFx(g, e, T) {
  g.fillStyle = `rgba(${G.S.boss.glow},${.18 + Math.sin(T * 4) * .06})`; g.beginPath(); g.arc(e.x, e.y, e.r * 1.6, 0, TAU); g.fill();
  if (e.bstate === 1) { // 衝刺預警線
    g.strokeStyle = `rgba(255,60,60,${.3 + Math.sin(T * 30) * .25})`; g.lineWidth = e.r * 1.2; g.lineCap = 'butt';
    g.beginPath(); g.moveTo(e.x, e.y); g.lineTo(e.x + e.dashX * G.S.boss.dash * .55, e.y + e.dashY * G.S.boss.dash * .55); g.stroke(); g.lineCap = 'round';
  }
}

/* 畫面外的寶物與魔王：在螢幕邊緣畫箭頭指路 */
const GUIDE = { chest: '#ffd36b', food: '#7dffa8', magnet: '#ff8a7a' };
const guideArr = [];
function drawGuide(g) {
  if (G.state !== 'play' || G.won) return;
  guideArr.length = 0; const p = G.p;
  for (const o of pickups.list) if (!o.dead && GUIDE[o.kind]) guideArr.push({ x: o.x, y: o.y, d: (o.x - p.x) ** 2 + (o.y - p.y) ** 2, k: o.kind });
  guideArr.sort((a, b) => a.d - b.d); if (guideArr.length > 3) guideArr.length = 3;
  if (G.boss && !G.boss.dead) guideArr.push({ x: G.boss.x, y: G.boss.y, k: 'boss' });
  if (G.mini && !G.mini.dead) guideArr.push({ x: G.mini.x, y: G.mini.y, k: 'mini' });
  const L = 26, R = Wd - 26, T = SAFE_T + (Wd < 560 ? 136 : 116), B = Hd - SAFE_B - (G.boss || G.mini ? 76 : 40), left = opt('left'), up = ultTip() ? 196 : 124, side = ultTip() ? 230 : 118;
  for (const q of guideArr) {
    const sx = Wd / 2 + (q.x - G.camX) * SCALE, sy = Hd / 2 + (q.y - G.camY) * SCALE;
    if (sx > 6 && sx < Wd - 6 && sy > SAFE_T + 60 && sy < Hd - 6) continue;
    const a = Math.atan2(sy - Hd / 2, sx - Wd / 2), x = clamp(sx, L, R); let y = clamp(sy, T, B);
    if (y > Hd - SAFE_B - up && (left ? x < side : x > Wd - side)) y = Hd - SAFE_B - up; // 讓開必殺鈕
    const bs = q.k === 'boss', mn = q.k === 'mini', col = bs ? '#ff5a4a' : mn ? '#ffb340' : GUIDE[q.k], r = 17 + Math.sin(G.t * 6) * 1.2;
    g.save(); g.translate(x, y);
    g.save(); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(r + 9, 0); g.lineTo(r - 1, -8); g.lineTo(r - 1, 8); g.closePath(); g.fill(); g.restore();
    g.fillStyle = bs ? 'rgba(90,10,10,.9)' : 'rgba(8,16,20,.88)'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.strokeStyle = col; g.lineWidth = 2; g.stroke();
    if (bs || mn) { g.font = '900 15px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff6de'; g.fillText('王', 0, 1); }
    else { const s = MISC[q.k], z = 14 / s.half; g.drawImage(s.c, -s.half * z, -s.half * z, s.half * 2 * z, s.half * 2 * z); }
    g.restore();
  }
}
/* 快沒血了：畫面四周跳紅光 */
let dangerC = null;
function drawDanger(g) {
  const p = G.p; if (G.won || p.hp <= 0 || p.hp > p.maxHp * .3) { return; }
  if (!G.lowTip) { G.lowTip = true; toast('快沒血了！先拉開距離，找燒肉粽'); }
  if (!dangerC) { dangerC = mk(128, 128); const v = dangerC.getContext('2d'); v.fillStyle = radial(v, 64, 64, 34, 92, [[0, 'rgba(255,30,20,0)'], [.55, 'rgba(255,30,20,.35)'], [1, 'rgba(255,20,10,.95)']]); v.fillRect(0, 0, 128, 128); }
  g.globalAlpha = .34 + .2 * Math.sin(G.t * 7); g.drawImage(dangerC, 0, 0, Wd, Hd); g.globalAlpha = 1;
}

/* ---------- 霧、暗角 ---------- */
let fogSpr = null, vigC = null, vigKey = '';
function buildFog() {
  fogSpr = mk(256, 256); const g = fogSpr.getContext('2d');
  g.fillStyle = radial(g, 128, 128, 0, 128, [[0, 'rgba(190,220,215,.16)'], [.6, 'rgba(170,205,200,.07)'], [1, 'rgba(160,200,200,0)']]); g.fillRect(0, 0, 256, 256);
}
/* 霧＋暗角：兩者都很模糊，先在小圖上合成（每 4 格更新一次），再放大貼一次，外觀相同 */
let ovC = null, ovKey = '', ovN = 0;
function drawOverlay(g, t) {
  const key = Wd + 'x' + Hd + 'q' + (quality > 0);
  if (ovKey !== key) { ovKey = key; ovC = mk(Math.ceil(Wd / 5), Math.ceil(Hd / 5)); ovN = 0; }
  if (ovN === 0 || (quality > 0 && ovN % 4 === 0)) {
    const o = ovC.getContext('2d'); o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, ovC.width, ovC.height);
    o.setTransform(ovC.width / Wd, 0, 0, ovC.height / Hd, 0, 0); drawFog(o, t); drawVignette(o);
  }
  ovN++; g.drawImage(ovC, 0, 0, Wd, Hd);
}
function drawFog(g, t) {
  if (quality === 0) return;
  const S = Math.max(Wd, Hd);
  for (let i = 0; i < 4; i++) {
    const x = ((t * (8 + i * 5) + i * 400) % (Wd + S)) - S / 2, y = Hd * (.15 + i * .25) + Math.sin(t * .3 + i) * 40;
    g.drawImage(fogSpr, x - S * .5, y - S * .3, S, S * .6);
  }
}
function drawVignette(g) {
  const key = Wd + 'x' + Hd;
  if (vigKey !== key) {
    vigKey = key; vigC = mk(256, 256); const v = vigC.getContext('2d');
    v.fillStyle = radial(v, 128, 128, 60, 182, [[0, 'rgba(0,0,0,0)'], [.6, 'rgba(2,6,10,.25)'], [1, 'rgba(2,5,8,.8)']]); v.fillRect(0, 0, 256, 256);
  }
  g.drawImage(vigC, 0, 0, Wd, Hd);
}

/* ---------- HUD ---------- */
function fmtTime(s) { s = Math.max(0, Math.floor(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
let hudC = null, hudKey = '', hudT = 0, hudG = null; const HUD_H = 130;
function drawHUD(g) {
  const key = Wd + 'x' + DPR + 'x' + SAFE_T, H = HUD_H + SAFE_T, now = performance.now();
  if (hudKey !== key) { hudKey = key; hudC = mk(Wd * DPR, H * DPR); hudT = 0; }
  if (hudG !== G || now - hudT >= 95 || G.hurtFlash > 0) { hudG = G; hudT = now; const q = hudC.getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, hudC.width, hudC.height); q.setTransform(DPR, 0, 0, DPR, 0, 0); hudTop(q); }
  g.drawImage(hudC, 0, 0, hudC.width / DPR, hudC.height / DPR); hudLive(g);
}
function hudTop(g) {
  const top = SAFE_T + 6, p = G.p;
  // 經驗條
  const bw = Wd - 20, bx = 10;
  g.fillStyle = 'rgba(0,0,0,.6)'; rr(g, bx, top, bw, 10, 5); g.fill();
  const f = clamp(G.xp / G.xpNeed, 0, 1);
  if (f > 0) { g.fillStyle = lin(g, bx, 0, bx + bw, 0, [[0, '#2fbf8f'], [.7, '#7ff0c8'], [1, '#e6fff4']]); rr(g, bx, top, Math.max(10, bw * f), 10, 5); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; rr(g, bx + 2, top + 1, Math.max(6, bw * f - 4), 3, 2); g.fill(); }
  g.strokeStyle = 'rgba(242,193,78,.6)'; g.lineWidth = 1; rr(g, bx, top, bw, 10, 5); g.stroke();
  // 等級＋血條
  g.font = '900 13px sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.lineWidth = 3; g.strokeStyle = '#000'; g.strokeText('Lv ' + G.level, 12, top + 24); g.fillStyle = '#9ff7e0'; g.fillText('Lv ' + G.level, 12, top + 24);
  const hbx = 52, hbw = Math.max(70, Math.min(150, Wd / 2 - 52 - hbx)), hby = top + 18, hf = clamp(p.hp / p.maxHp, 0, 1);
  g.fillStyle = 'rgba(0,0,0,.6)'; rr(g, hbx, hby, hbw, 12, 6); g.fill();
  g.fillStyle = lin(g, hbx, 0, hbx + hbw, 0, hf > .35 ? [[0, '#2fbf62'], [1, '#8ff0a8']] : [[0, '#c8322a'], [1, '#ff8a6a']]); if (hf > 0) { rr(g, hbx, hby, Math.max(12, hbw * hf), 12, 6); g.fill(); }
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; rr(g, hbx, hby, hbw, 12, 6); g.stroke();
  g.font = '800 10px sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(Math.max(0, Math.ceil(p.hp)) + ' / ' + p.maxHp, hbx + hbw / 2, hby + 6.5); g.textAlign = 'left';
  // 時間
  const remain = G.len - G.t;
  const txt = G.bossSpawned ? G.S.boss.name : fmtTime(remain);
  g.textAlign = 'center'; let tf = 24; g.font = '900 24px sans-serif';
  const tw = 2 * Math.min(Wd / 2 - hbx - hbw - 5, Wd / 2 - 63 - 64); while (tf > 13 && g.measureText(txt).width > tw) g.font = `900 ${--tf}px sans-serif`; // 魔王名字長也不壓到兩邊
  g.strokeStyle = '#000'; g.lineWidth = 4; g.strokeText(txt, Wd / 2, top + 30);
  g.fillStyle = G.bossSpawned ? '#ff8a7a' : remain < 30 ? (Math.floor(G.t * 4) % 2 ? '#ff8a7a' : '#fff') : '#fff6de'; g.fillText(txt, Wd / 2, top + 30);
  // 擊殺／香油錢
  g.font = '700 13px sans-serif'; g.textAlign = 'right'; g.lineWidth = 3;
  const rx = Wd - 63;
  g.strokeText('擊退 ' + G.kills, rx, top + 22); g.fillStyle = '#e8dcc4'; g.fillText('擊退 ' + G.kills, rx, top + 22);
  g.strokeText('香油錢 ' + G.coins, rx, top + 40); g.fillStyle = '#ffd36b'; g.fillText('香油錢 ' + G.coins, rx, top + 40);
  if (G.sp) { // 今晚挑戰：即時分數（有戰帖時顯示對手分數）
    const sc = scoreNow(), tg = G.sp.target, s1 = sc.toLocaleString() + ' 分' + (tg ? (sc > tg ? '（領先）' : ' / ' + tg.toLocaleString()) : '');
    g.textAlign = 'right'; g.font = '900 15px sans-serif'; g.strokeText(s1, Wd - 10, top + 68); g.fillStyle = tg && sc > tg ? '#8ff0a8' : '#fff6de'; g.fillText(s1, Wd - 10, top + 68);
  }
  // 裝備格（6 武器＋6 被動）
  const is = Wd < 420 ? 27 : 32, is2 = Math.round(is * .78), iy = top + 46;
  for (let k = 0; k < 6; k++) {
    const x = 12 + k * (is + 4), w = G.weapons[k]; if (!w) break; // 空格不畫，留出視野
    g.fillStyle = 'rgba(0,0,0,.42)'; rr(g, x, iy, is, is, 7); g.fill();
    g.strokeStyle = w && w.evo ? '#ff9af0' : 'rgba(242,193,78,.35)'; g.lineWidth = w && w.evo ? 2 : 1; rr(g, x, iy, is, is, 7); g.stroke();
    g.drawImage(wIcon(w.id, w.evo).c, x + 1, iy + 1, is - 2, is - 2);
    const bx = x + is - 7, by = iy + is - 6;
    g.fillStyle = w.evo ? '#ff5fd2' : w.lv >= W_MAX ? '#f2c14e' : '#16303a'; g.beginPath(); g.arc(bx, by, 7, 0, TAU); g.fill();
    g.strokeStyle = '#000'; g.lineWidth = 1; g.stroke();
    g.fillStyle = w.lv >= W_MAX && !w.evo ? '#3a2205' : '#fff'; g.font = '900 9px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(w.evo ? '★' : w.lv, bx, by + .5);
  }
  const pids = Object.keys(G.passives), iy2 = iy + is + 5;
  for (let k = 0; k < 6; k++) {
    const x = 12 + k * (is2 + 4), id = pids[k]; if (!id) break;
    g.fillStyle = 'rgba(0,0,0,.35)'; rr(g, x, iy2, is2, is2, 6); g.fill();
    g.drawImage(ICONS['p_' + id].c, x + 1, iy2 + 1, is2 - 2, is2 - 2);
    drawPips(g, x + 2, iy2 + is2 - 4, is2 - 4, G.passives[id], P_MAX);
  }
  if (G.hasC) Object.keys(G.sutra).forEach((id, k) => { const x = 12 + (pids.length + k) * (is2 + 4) + (pids.length ? 6 : 0), im = cardKeep[id]; // 算經卡接在法寶右邊
    g.fillStyle = '#1b2350'; rr(g, x, iy2, is2, is2, 4); g.fill(); if (im && im.naturalWidth) g.drawImage(im, 20, 70, 290, 290, x + 1.5, iy2 + 1.5, is2 - 3, is2 - 3); g.strokeStyle = C[id].col; g.lineWidth = 1.5; rr(g, x, iy2, is2, is2, 4); g.stroke();
    drawPips(g, x + 2, iy2 + is2 - 4, is2 - 4, G.sutra[id], C_MAX); });
}
function hudLive(g) {
  const top = SAFE_T + 6;
  // 連斬
  if (G.combo >= 10) {
    const cxr = Wd - 16, cyr = Math.min(Hd * .3, 190) + SAFE_T, pulse = 1 + Math.max(0, G.comboT - 2.1) * .9;
    g.save(); g.translate(cxr, cyr); g.scale(pulse, pulse); g.textAlign = 'right'; g.textBaseline = 'alphabetic';
    numText(g, String(G.combo), 0, -11, G.combo >= 200 ? 5 : G.combo >= 100 ? 4 : 3, 1); drawTxt(g, '連斬', -13, 12, '900 13px sans-serif', '#fff', 'rgba(60,10,0,.85)', 3);
    g.fillStyle = 'rgba(255,227,154,.8)'; g.fillRect(-46, 23, 46 * clamp(G.comboT / 2.4, 0, 1), 3);
    g.restore();
  }
  if (!G.bossSpawned && Wd >= 560) { // 倒數下面的小字：第幾關（窄螢幕會擋到裝備格，不畫）
    g.font = '800 11px sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = '#000';
    const sub = `${G.S.no}・王來倒數`; g.strokeText(sub, Wd / 2, top + 47); g.fillStyle = '#ffe39a'; g.fillText(sub, Wd / 2, top + 47);
  }
  // 王／小王血條
  const BE = G.boss && !G.boss.dead ? G.boss : G.mini && !G.mini.dead ? G.mini : null;
  if (BE) {
    // 放在畫面下方：上方已有經驗條、血條、倒數、裝備格，放上面會疊在一起
    const e = BE, w = Math.min(420, Wd - 200), x = (Wd - w) / 2, y = Hd - SAFE_B - 30, isB = e === G.boss; // 左右各留 100，讓開右下角必殺鈕
    g.fillStyle = 'rgba(0,0,0,.65)'; rr(g, x - 2, y - 2, w + 4, 14, 6); g.fill();
    g.fillStyle = lin(g, x, 0, x + w, 0, isB ? [[0, G.S.boss.bar[0]], [1, G.S.boss.bar[1]]] : [[0, '#c9902a'], [1, '#ffe39a']]); rr(g, x, y, Math.max(6, w * clamp(e.hp / e.maxHp, 0, 1)), 10, 5); g.fill();
    if (!isB) { g.font = '900 11px sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = '#000'; const nm = `小王・${eName(e.type)}頭目`; g.strokeText(nm, Wd / 2, y - 9); g.fillStyle = '#ffe39a'; g.fillText(nm, Wd / 2, y - 9); }
    else { g.font = '900 12px sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = '#000'; g.strokeText(G.S.boss.name, Wd / 2, y - 9); g.fillStyle = '#ffd0c8'; g.fillText(G.S.boss.name, Wd / 2, y - 9); }
    g.font = '900 10px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 3; g.strokeText(Math.ceil(e.hp).toLocaleString(), Wd / 2, y + 5.5); g.fillText(Math.ceil(e.hp).toLocaleString(), Wd / 2, y + 5.5);
  }
}
let ultUiKey = '';
function syncUltBtn() {
  const b = $('btnUlt'), show = !!(G && G.state === 'play'), v = G ? Math.floor(G.ult) : 0, key = show + ':' + v;
  if (key === ultUiKey) return; ultUiKey = key;
  b.style.display = show ? 'flex' : 'none'; b.style.setProperty('--p', v + '%'); b.classList.toggle('ready', v >= 100);
}
function drawUltFx(g) {
  if (G.flash > 0) { g.fillStyle = `rgba(255,245,210,${Math.min(.55, G.flash)})`; g.fillRect(0, 0, Wd, Hd); }
  if (!(G.ultFx > 0)) return;
  const t = 1.4 - G.ultFx, inA = Math.min(1, t / .18), outA = Math.min(1, G.ultFx / .25), a = Math.min(inA, outA);
  const cy = Hd * .42, bh = Math.min(150, Hd * .26), slide = (1 - inA) * -Wd * .4;
  g.save(); g.globalAlpha = a;
  g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.moveTo(0, cy - bh * .55); g.lineTo(Wd, cy - bh * .35); g.lineTo(Wd, cy + bh * .55); g.lineTo(0, cy + bh * .35); g.closePath(); g.fill();
  g.strokeStyle = '#ffd36b'; g.lineWidth = 3; g.stroke();
  const im = IMG[heroKey(G.char, G.skin)] || IMG['hero_' + G.char];
  if (im) { const h = bh * 1.35, w = h * im.width / im.height; g.drawImage(im, Wd * .12 + slide - w / 2, cy + bh * .55 - h, w, h); }
  g.textAlign = 'left'; g.textBaseline = 'middle';
  const x0 = Math.max(Wd * .26, Wd * .12 + bh * .55) - slide * .3;
  g.font = '800 13px sans-serif'; g.fillStyle = '#ffe39a'; g.fillText(CHARS[G.char].name + '・必殺技', x0, cy - bh * .2);
  g.font = `900 ${Math.min(44, Wd / 9)}px "Noto Serif TC","PMingLiU",serif`; g.lineWidth = 6; g.strokeStyle = '#3a0a00'; g.strokeText(ULT[G.char].name, x0, cy + bh * .08); g.fillStyle = '#fff6de'; g.fillText(ULT[G.char].name, x0, cy + bh * .08);
  g.restore();
}
function drawCard(g) { // 魔王／小王登場名牌
  const c = G.card; if (!c) return;
  const k = c.max - c.t, a = Math.min(1, k / .2, c.t / .35), cy = Hd * (c.big ? .3 : .26), sc = c.big ? 1 : .75;
  g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.textBaseline = 'middle';
  const bh = 96 * sc, grd = g.createLinearGradient(0, 0, Wd, 0);
  grd.addColorStop(0, 'rgba(60,0,10,0)'); grd.addColorStop(.5, 'rgba(60,0,10,.82)'); grd.addColorStop(1, 'rgba(60,0,10,0)');
  g.fillStyle = grd; g.fillRect(0, cy - bh / 2, Wd, bh + (c.say ? 28 : 0));
  g.fillStyle = c.col; g.fillRect(Wd * .15, cy - bh / 2, Wd * .7, 2); g.fillRect(Wd * .15, cy + bh / 2 - 2 + (c.say ? 28 : 0), Wd * .7, 2);
  if (c.say) { drawTxt(g, c.say, Wd / 2, cy + 56, '800 16px "Noto Serif TC","PMingLiU",serif', '#fff3d2', '', 0, Wd - 24); }
  drawTxt(g, c.top, Wd / 2, cy - 24 * sc, `900 ${13 * sc + 2}px sans-serif`, '#ffb3a8');
  const zoom = 1 + Math.max(0, .25 - k) * 2;
  g.translate(Wd / 2, cy + 10 * sc); g.scale(zoom, zoom);
  drawTxt(g, c.name, 0, 0, `900 ${Math.min(46 * sc, Wd / 7)}px "Noto Serif TC","PMingLiU",serif`, c.col, '#1a0000', 6);
  g.restore();
}
function drawShout(g) { // 連斬大字
  const c = G.shout; if (!c || G.card || G.mq || G.ultFx > 0) return;
  const k = 1.3 - c.t, a = Math.min(1, k / .08, c.t / .3), z = 1 + Math.max(0, .16 - k) * 5;
  g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.textBaseline = 'middle'; g.translate(Wd / 2, Hd * .27 - k * 8); g.scale(z, z); g.rotate(-.04);
  drawTxt(g, c.txt, 0, 0, `900 ${Math.min(50, Wd / 8)}px "Noto Serif TC","PMingLiU",serif`, '#ffd36b', '#4a0f00', 8); drawTxt(g, c.sub, 0, 34, '900 15px sans-serif', '#fff', '#4a0f00', 4);
  g.restore();
}
function drawClear(g) { // 打倒魔王：「過關」大字
  if (!G.won || !(G.winT > 0)) return;
  const k = 2.2 - G.winT, a = Math.min(1, k / .15), z = 1 + Math.max(0, .3 - k) * 3;
  g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.textBaseline = 'middle'; g.translate(Wd / 2, Hd * .38); g.scale(z, z); g.rotate(-.06);
  const txt = G.sp || G.S.id < STAGES.length ? '過　關' : '全　破';
  g.font = `900 ${Math.min(80, Wd / 4.5)}px "Noto Serif TC","PMingLiU",serif`;
  g.lineWidth = 10; g.strokeStyle = '#5a1a00'; g.strokeText(txt, 0, 0);
  const gr = g.createLinearGradient(0, -40, 0, 40); gr.addColorStop(0, '#fff6c8'); gr.addColorStop(.5, '#ffd36b'); gr.addColorStop(1, '#e08a1e');
  g.fillStyle = gr; g.fillText(txt, 0, 0);
  g.restore();
}
function drawBanner(g) { // 開場關卡標題
  if (!(G.banner > 0)) return;
  const a = clamp(Math.min(G.banner, 3.2 - G.banner) * 2.5, 0, 1), cy = Hd * .36;
  g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, cy - 46, Wd, 92);
  g.font = '900 15px sans-serif'; g.fillStyle = '#ffe39a'; g.fillText(G.S.no + (mathOn() && unitOn() ? '・主考 ' + unitName(G.S.id) : ''), Wd / 2, cy - 24);
  g.font = '900 32px "Noto Serif TC","PMingLiU",serif'; g.lineWidth = 5; g.strokeStyle = '#000'; g.strokeText(G.S.name, Wd / 2, cy + 6); g.fillStyle = '#fff6de'; g.fillText(G.S.name, Wd / 2, cy + 6);
  g.font = '700 12px sans-serif'; g.fillStyle = '#cfe3df'; g.fillText(G.sp ? `${G.rule.name}：${G.rule.desc}` : `撐 ${Math.round(G.len / 60)} 分鐘，打倒「${G.S.boss.name}」${!storyOn || Story.has(G.S.id) ? '就過關' : `，找回經書第${Story.NO[G.S.id - 1]}頁`}`, Wd / 2, cy + 34);
  g.restore();
}
function drawTip(g, cx, cy, l1, l2, a) { // 提示框：寬度跟著字走，不會超出
  g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.textBaseline = 'middle';
  let fs = 18; g.font = `900 ${fs}px sans-serif`; while (g.measureText(l1).width > Wd - 60 && fs > 12) g.font = `900 ${--fs}px sans-serif`;
  const w1 = g.measureText(l1).width; g.font = '700 14px sans-serif'; const w = Math.min(Wd - 20, Math.max(w1, g.measureText(l2).width) + 36);
  cx = clamp(cx, w / 2 + 10, Wd - w / 2 - 10);
  g.fillStyle = 'rgba(6,12,16,.82)'; rr(g, cx - w / 2, cy - 32, w, 64, 16); g.fill(); g.strokeStyle = 'rgba(242,193,78,.75)'; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = '#e6f0ee'; g.fillText(l2, cx, cy + 15); g.fillStyle = '#ffe39a'; g.font = `900 ${fs}px sans-serif`; g.fillText(l1, cx, cy - 10);
  g.restore();
}
const ultTip = () => G.ult >= 100 && !opt('auto') && (save.tipUlt || 0) < 2 && !G.won && !G.mq;
function drawTutorial(g) {
  const cx = Wd / 2, cy = Hd - SAFE_B - (Hd > Wd ? 165 : 56);
  if (G.state !== 'play') return;
  if (ultTip()) { // 頭兩次集滿：直接指著按鈕說
    const L = opt('left'), by = Hd - SAFE_B - 132 + Math.sin(G.t * 6) * 3;
    drawTip(g, L ? 0 : Wd, by, IS_TOUCH ? '點「必殺」放大招！' : '按空白鍵放大招！', '被包圍的時候最好用', 1); return;
  }
  if (!G.tut || G.banner > 0) return;
  if (G.moved < 1.5) { // 第一步：學會移動（學會之前不會消失）
    drawTip(g, cx, cy, IS_TOUCH ? '手指按住螢幕，往想去的方向拖' : '按住滑鼠左鍵，角色就朝游標跑', IS_TOUCH ? '哪裡都可以按，不用找搖桿' : '也可以用鍵盤 WASD', 1);
    const k = Math.sin(G.t * 3), hx = cx + k * 34, hy = cy - 62; g.globalAlpha = .9;
    g.strokeStyle = 'rgba(255,227,154,.55)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, hy, 24, 0, TAU); g.stroke();
    g.fillStyle = '#ffe39a'; g.beginPath(); g.arc(hx * .6 + cx * .4, hy, 11, 0, TAU); g.fill(); g.globalAlpha = 1; G.tut2 = G.t;
  } else if (G.t - (G.tut2 || (G.tut2 = G.t)) < 6 && G.level < 3) drawTip(g, cx, cy, '攻擊是自動的，專心閃就好', '撿綠色靈光可以升級變強', clamp(6 - (G.t - G.tut2), 0, 1));
}
function drawPips(g, x, y, w, lv, max) { const pw = (w - (max - 1)) / max; for (let i = 0; i < max; i++) { g.fillStyle = i < lv ? '#f2c14e' : 'rgba(0,0,0,.5)'; g.fillRect(x + i * (pw + 1), y, pw, 2.5); } }

/* =========================================================
 *  數學加持（可開關，預設關）：開福袋、倒下復活、魔王半血時答題。題庫是 quiz.js（和守城戰同一份，改題目請改那邊再複製過來）
 *  今晚挑戰要比分數，為了公平不出題。答題時遊戲完全暫停、不限時。
 * ========================================================= */
// 每個題型是哪一年級學的（照 108 課綱；順序對應 quiz.js 的題型順序，新增題型要一起補）
const Q_GRADE = {
  jh: [7, 7, 8, 8, 8, 9, 8, 8, 7, 7, 7, 7, 7, 8, 7, 9, 8, 8, 8, 8, 9, 9, 9, 8, 8, 8, 8, 7, 9, 7, 9, 9, 8, 7, 8, 7],
  sh: [11, 11, 10, 10, 10, 10, 10, 10, 10, 10, 10, 11, 10, 10, 10, 10, 11, 10, 10, 12, 10, 10, 10, 12, 12, 12, 10, 10, 11, 11, 11, 11, 10, 12],
};
const M_LV = { el: '國小', 7: '國一', 8: '國二', 9: '國三', 10: '高一', 11: '高二', 12: '高三' };
const mathLv = () => typeof QUIZ !== 'undefined' && typeof QUICK !== 'undefined' && M_LV[save.settings.math] ? String(save.settings.math) : '';
const mathOn = () => !!(G && !G.sp && mathLv());
const mBag = {};
const unitOn = () => typeof UNITS !== 'undefined' && !!mathLv(), unitName = id => unitOn() ? UNITS.name(mathLv(), id) : '';
function mathMake() { // 每關主考一個單元（units.js）；沒有 units.js 才用舊題庫：七成出本年級、三成複習以前的；同一批題型抽完才會重複
  if (unitOn() && G) return UNITS.make(mathLv(), G.S.id, 4);
  const lv = mathLv(); let bank = 'el', ids = QUIZ.B.el.map((_, i) => i), key = 'el';
  if (lv !== 'el') {
    bank = +lv < 10 ? 'jh' : 'sh'; const gs = Q_GRADE[bank], own = Math.random() < .7 || +lv === 7 || +lv === 10;
    ids = gs.map((_, i) => i).filter(i => own ? gs[i] === +lv : gs[i] < +lv); key = lv + own;
  }
  if (!mBag[key] || !mBag[key].length) mBag[key] = ids.sort(() => Math.random() - .5);
  return QUIZ.build(bank, mBag[key].pop());
}
/* ---------- 算術符：打鬼途中的速算題（quick.js，和守城戰同一份），三張答案符咒掉在四周，跑去踩對的那張 ---------- */
const QK_GRADE = {
  jh: { calc: [7, 7, 7, 7, 8, 7, 7, 7, 7], geo: [8, 8, 8, 8, 9], alg: [7, 7, 7, 7], prob: [9, 9, 9], func: [8, 8, 9], stat: [7, 7, 7] },
  sh: { calc: [11, 10, 10, 10, 12], geo: [10, 11, 11, 10], alg: [11, 10, 10], prob: [10, 10, 10, 10], func: [10, 10, 11], stat: [10, 10, 10] },
};
const MQ_GAP = 35, MQ_LIFE = 20;
function quickMake(short) { // short：踩符咒題，邊跑邊看，只出短的
  if (unitOn() && G) { let q; for (let i = 0; i < 12; i++) { q = UNITS.make(mathLv(), G.S.id, 3); if (!short || (q.txt.length <= 22 && q.o.every(t => t.length <= 8))) break; } return q; }
  const lv = mathLv(), bank = lv === 'el' ? 'el' : +lv < 10 ? 'jh' : 'sh', all = [];
  for (const c in QUICK.B[bank]) QUICK.B[bank][c].forEach((_, i) => all.push([c, i, bank === 'el' ? 0 : QK_GRADE[bank][c][i]]));
  let own = bank === 'el' ? all : all.filter(x => x[2] === +lv); const ok = bank === 'el' ? all : all.filter(x => x[2] <= +lv);
  const pool = own.length < 4 || Math.random() < .35 ? ok : own, key = 'q' + lv + (pool === own);
  if (!mBag[key] || !mBag[key].length) mBag[key] = pool.slice().sort(() => Math.random() - .5);
  const [c, i] = mBag[key].pop(), q = QUICK.build(bank, c, i);
  q.txt = /？/.test(q.q) ? q.q : /□/.test(q.q) ? q.q + '，□ 是多少？' : /=/.test(q.q) ? q.q + '，x = ？' : /[\u4e00-\u9fff]/.test(q.q) ? q.q + '？' : q.q + ' = ？';
  return q;
}
function mathMark(ok, rec) {
  const M = G.math || (G.math = { n: 0, ok: 0, bad: [] }), D = mathDay();
  if (rec.u !== undefined) { const U = save.units[mathLv()] || (save.units[mathLv()] = {}), z = U[rec.u] || (U[rec.u] = [0, 0]); z[0]++; if (ok) z[1]++; if (z[0] > 40) { z[0] /= 2; z[1] /= 2; } } // 單元戰力：最近的表現比較重要
  M.n++; D.n++; if (ok) { M.ok++; D.ok++; D.streak++; G.coins += 10; } else { D.streak = 0; M.bad.push(rec); } persist(); return D.streak;
}
function mqTick(dt) { // 回傳 true＝這一格到此為止（可能跳出升級卡）
  const p = G.p; let m = G.mq;
  if (!m) {
    if (G.mqAt === undefined) G.mqAt = 5;
    if (G.won || G.startPicks || G.t < G.mqAt || G.banner > 0 || G.card || (!G.bossSpawned && G.len - G.t < MQ_LIFE)) return false; // 魔王快登場、或字卡還在時不出題，免得疊在一起
    const q = quickMake(true), R = Math.min(VW * .4, VH * .3, 175), a0 = rnd() * TAU;
    m = G.mq = { q, t: MQ_LIFE, age: 0, res: 0, opt: q.o.map((s, i) => ({ s, ...(Wd > Hd ? { x: p.x + [1, 0, -1][i] * R * 1.7, y: p.y + [.15, 1, .15][i] * R } : { x: p.x + Math.cos(a0 + i * TAU / 3) * R, y: p.y + Math.sin(a0 + i * TAU / 3) * R }) })) };
    sfx('ready'); document.body.classList.add('mq'); return false;
  }
  m.age += dt;
  if (m.res) { m.t -= dt; if (m.t <= 0) mqEnd(); return false; }
  m.t -= dt;
  if (m.t <= 0 || G.won) { m.res = 3; m.t = 3; m.say = `時間到：答案是 ${m.q.a}`; return false; }
  if (m.age < .8) return false; // 剛出現先不判定，免得一出來就踩到
  const o = m.opt.find(o => (o.x - p.x) ** 2 + (o.y - p.y) ** 2 < 36 * 36); if (!o) return false;
  const ok = o.s === m.q.a, st = mathMark(ok, { q: m.q.txt, ans: m.q.a, why: m.q.t, u: m.q.u }); m.pick = o;
  if (!ok) { m.res = 2; m.t = 4.2; m.say = `答案是 ${m.q.a}`; sfx('hurt'); return false; }
  m.res = 1; m.t = 1.5; m.say = st > 1 ? `答對！連對 ${st} 題` : '答對！落雷！';
  G.flash = .3; G.shake = 10; sfx('zap'); healPlayer(Math.round(p.maxHp * .06)); spawnFx('ring', p.x, p.y, 40, 420, .7, 1); buildGrid();
  const L = onScreen().slice().sort((a, b) => (a.x - p.x) ** 2 + (a.y - p.y) ** 2 - (b.x - p.x) ** 2 - (b.y - p.y) ** 2).slice(0, 12), d = ultDmg() * .55;
  for (const e of L) if (!e.dead) boltAt(e.x, e.y, 46, d);
  if (G.boss && !G.boss.dead) hurtEnemy(G.boss, G.boss.maxHp * .04, 0, 0, 0);
  if (st % 3 === 0 && !G.won) openChest(); // 每連對三題，送一個福袋
  return true;
}
function mqEnd() { G.mq = null; G.mqAt = G.t + MQ_GAP; document.body.classList.remove('mq'); }
function drawMq(g) {
  const m = G.mq; if (!m || G.ultFx > 0 || G.state !== 'play') return; // 升級、暫停時收起，畫面上一次只有一題
  g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  // 題目橫幅
  const cy = SAFE_T + (Hd > Wd ? 134 : 94), max = Math.min(Wd - 20, 520), l2 = m.res ? m.say + (m.res > 1 ? '　' + m.q.t : '') : '經書殘頁！踩對答案，落雷劈鬼';
  const mk0 = m.res + '|' + Wd; if (m.mk !== mk0) {
    let fs = 23; g.font = `900 ${fs}px sans-serif`; while (g.measureText(m.q.txt).width > max - 24 && fs > 13) g.font = `900 ${--fs}px sans-serif`;
    let f2 = 14; g.font = `800 ${f2}px sans-serif`; while (g.measureText(l2).width > max - 20 && f2 > 10) g.font = `800 ${--f2}px sans-serif`;
    const w2 = g.measureText(l2).width; g.font = `900 ${fs}px sans-serif`; m.w = Math.min(max, Math.max(g.measureText(m.q.txt).width + 34, w2 + 28, 190)); m.fs = fs; m.f2 = f2; m.mk = mk0;
    g.font = '900 21px sans-serif'; m.opt.forEach(o => { o.bw = Math.max(46, g.measureText(o.s).width + 20); });
  }
  const f2 = m.f2, w = m.w, x0 = Wd / 2 - w / 2;
  g.globalAlpha = Math.min(1, m.age * 5); g.fillStyle = m.res === 1 ? 'rgba(18,84,48,.95)' : m.res ? 'rgba(96,34,20,.95)' : 'rgba(250,242,220,.96)'; rr(g, x0, cy - 29, w, 58, 13); g.fill(); g.strokeStyle = '#c8322a'; g.lineWidth = 2; g.stroke();
  g.font = `900 ${m.fs}px sans-serif`; g.fillStyle = m.res ? '#fff' : '#1d2a2f'; g.fillText(m.q.txt, Wd / 2, cy - 8);
  g.font = `800 ${f2}px sans-serif`; g.fillStyle = m.res ? '#ffe9a8' : '#a8261c'; g.fillText(l2, Wd / 2, cy + 15);
  if (!m.res) { g.fillStyle = m.t < 5 ? '#e8412e' : '#2f9e6b'; rr(g, x0 + 10, cy + 24, Math.max(3, (w - 20) * m.t / MQ_LIFE), 3, 1.5); g.fill(); }
  // 三張答案符咒：在畫面外就貼在邊緣、加箭頭
  if (m.res !== 1 || m.t > 1) for (const o of m.opt) {
    if (m.res && o !== m.pick && o.s !== m.q.a) continue;
    let sx = Wd / 2 + (o.x - G.camX) * SCALE, sy = Hd / 2 + (o.y - G.camY) * SCALE; g.font = '900 21px sans-serif';
    const bw = o.bw, bh = 38, L = bw / 2 + 8, R = Wd - bw / 2 - 8, T = cy + 56, B = Hd - SAFE_B - 34;
    const off = sx < L - 20 || sx > R + 20 || sy < T - 20 || sy > B + 20, a = Math.atan2(sy - Hd / 2, sx - Wd / 2); if (m.res && off) continue;
    sx = clamp(sx, L, R); sy = clamp(sy, T, B); const bx = opt('left') ? sx - bw / 2 < 100 : sx + bw / 2 > Wd - 100; if (bx && sy > Hd - SAFE_B - 128) sy = Hd - SAFE_B - 128;
    const good = m.res && o.s === m.q.a; g.save(); g.globalAlpha = Math.min(1, m.age * 4); g.translate(sx, sy + (off ? 0 : Math.sin(G.t * 5 + o.x) * 3));
    if (off) { g.save(); g.rotate(a); g.fillStyle = '#ffd36b'; const q = Math.min(bw / 2 / Math.max(.01, Math.abs(Math.cos(a))), bh / 2 / Math.max(.01, Math.abs(Math.sin(a)))); g.beginPath(); g.moveTo(q + 12, 0); g.lineTo(q + 1, -8); g.lineTo(q + 1, 8); g.closePath(); g.fill(); g.restore(); }
    else { g.strokeStyle = 'rgba(255,211,107,.85)'; g.lineWidth = 3; ell(g, 0, 27, 30, 10); g.stroke(); }
    g.fillStyle = good ? '#7ff0a8' : m.res ? '#e07a6a' : '#ffe08a'; rr(g, -bw / 2, -bh / 2, bw, bh, 7); g.fill(); g.strokeStyle = '#b3261e'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#b3261e'; g.fillRect(-bw / 2 + 5, -bh / 2 + 4, bw - 10, 2); g.fillRect(-bw / 2 + 5, bh / 2 - 6, bw - 10, 2);
    g.fillStyle = '#2a0d05'; g.fillText(o.s, 0, 1); g.restore();
  }
  g.restore();
}
const mathDay = () => { const d = new Date().toDateString(); if (!save.math || save.math.d !== d) save.math = { d, n: 0, ok: 0, streak: (save.math && save.math.streak) || 0 }; return save.math; };
// 每次升級先答一題短題，答對這次的加持升 2 級；開局一次連挑好幾個時只問第一題。回傳 true＝先答題
function lvQuiz() {
  if (!mathOn()) return false;
  if (G.lvAsked && G.lvFree > 0) { G.lvFree--; return false; }
  G.lvAsked = true; const q = quickMake();
  askMath(heroSrc(G.char, G.skin), '讀懂一行經書，就升級！', '答對，這次的加持直接升 2 級', ok => {
    G.lvUp2 = ok; if (!G.mq) G.mqAt = Math.max(G.mqAt || 5, G.t + 6); renderChoices(buildChoices()); showScreen('level');
  }, { q: q.txt, ans: q.a, o: q.o, why: q.t, u: q.u });
  return true;
}
function askMath(who, title, sub, done, lvq) { // lvq＝升級題：答完接著選卡，不回到打鬼
  const q = lvq || mathMake(), box = $('quizBox'), at = performance.now(); let picked = false;
  G.state = 'quiz'; if (!lvq) G.quizT = G.t; if (lvq) showScreen(null); Music.setDuck(.5); sfx('ready');
  $('qzImg').src = who; $('qzT').textContent = title; $('qzS').textContent = sub; $('qzQ').textContent = q.q; $('qzR').textContent = ''; $('qzR').className = 'qzr'; $('qzGo').style.display = 'none';
  const ops = $('qzOps'); ops.innerHTML = ''; ops.classList.toggle('three', q.o.length === 3);
  q.o.forEach(t => {
    const b = document.createElement('button'); b.className = 'btn'; b.textContent = t;
    b.onclick = ev => {
      if (picked || (ev && ev.isTrusted && performance.now() - at < 350)) return; picked = true;
      const ok = t === q.ans, st = mathMark(ok, q);
      [...ops.children].forEach(c => { c.disabled = true; if (c.textContent === q.ans) c.classList.add('right'); else if (c === b) c.classList.add('wrong'); });
      $('qzR').className = 'qzr ' + (ok ? 'ok' : 'no'); $('qzR').textContent = (ok ? (st > 1 ? `答對了！連對 ${st} 題` : '答對了！') : '差一點，看一下怎麼算：') + (lvq && ok ? '' : '\n' + q.why);
      sfx(ok ? 'chest' : 'hurt'); const go = $('qzGo');
      if (lvq) { const R0 = G, nx = () => { if (G !== R0 || G.state !== 'quiz' || !box.classList.contains('show')) return; box.classList.remove('show'); G.state = 'level'; Music.setDuck(.6); done(ok); }; // 答對自動接著選卡，答錯看完解法再按
        if (ok) { setTimeout(nx, 650); return; } const at3 = performance.now(); go.style.display = ''; go.textContent = '我懂了，選加持'; go.onclick = e3 => { if (!(e3 && e3.isTrusted && performance.now() - at3 < 350)) nx(); }; return; } go.style.display = ''; go.textContent = ok ? '繼續守夜' : '我懂了，繼續';
      const at2 = performance.now();
      go.onclick = e2 => { if (e2 && e2.isTrusted && performance.now() - at2 < 350) return; box.classList.remove('show'); G.state = 'play'; G.slow = SLOW_MAX; G.p.inv = Math.max(G.p.inv, .8); Music.setDuck(1); last = performance.now(); done(ok); };
    };
    ops.appendChild(b);
  });
  $('toast').classList.remove('show'); box.classList.add('show');
}
const M_LAO = AS('hero_zhuang');
function mathTick() { // 回傳 true＝這一格先停下來答題
  if (!mathOn() || G.won) return false;
  if (G.chestQ) { const k = G.chestQ; G.chestQ = 0; askMath(ICONS.i_chest ? ICONS.i_chest.url : M_LAO, '福袋裡夾著半張殘頁', '答對，多拿一個加持', ok => { openChest(ok); for (let i = 1; i < k; i++) openChest(); }); return true; }
  const b = G.boss;
  if (b && !b.dead && !G.bossQ && b.hp < b.maxHp * .5) {
    G.bossQ = true;
    askMath(M_LAO, '守書人莊老趕來了！', `答對，幫你重創「${G.S.boss.name}」！`, ok => { if (!ok || b.dead) return; G.flash = .4; G.shake = 14; sfx('ult'); spawnFx('ring', b.x, b.y, 40, 420, .8, 1); burst(b.x, b.y, 30, '#ffd36b'); G.card = { t: 1.8, max: 1.8, big: false, top: '答對了', name: '莊老一擊！', col: '#ffe39a' }; hurtEnemy(b, b.maxHp * .2, 0, 0, 0); });
    return true;
  }
  return false;
}
function standUp(msg) { // 原地復活：清開身邊的怪
  const p = G.p; p.hp = p.maxHp * .6; p.inv = 2; G.shake = 8; toast(msg);
  for (const e of enemies.list) { const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1; if (d < 220 && e.type !== 'boss') hurtEnemy(e, 9999, dx / d, dy / d, 0); }
}
let mathAsked = false, mathStart = false; // true＝按「開始守夜」時跳出來的：選完直接開打
function renderMath() {
  $('mathClose').style.display = mathStart ? 'none' : ''; $('mathH').textContent = mathStart ? '先選年級，再開打！' : '數學加持';
  const lv = mathLv(), b = $('mathGrid'); b.innerHTML = '';
  [['', '不要數學'], ...Object.keys(M_LV).sort((x, y) => (x === 'el' ? 0 : +x) - (y === 'el' ? 0 : +y)).map(k => [k, M_LV[k]])].forEach(([k, n]) => {
    const d = document.createElement('button'); d.className = 'btn' + (lv === k && !mathStart ? ' gold' : ''); d.textContent = n; d.setAttribute('aria-pressed', lv === k);
    d.onclick = () => { save.settings.math = k; mathAsked = true; save.mathSeen = 1; persist(); renderMath(); refreshMath(); if (mathStart) { mathStart = false; $('mathBox').classList.remove('show'); SP = null; startRun(); if (!k) toast('這局沒有數學題，想開可以回首頁按「數學」'); } }; b.appendChild(d);
  });
  const D = mathDay(); $('mathDay').textContent = D.n ? `今天答了 ${D.n} 題，答對 ${D.ok} 題` : '';
  $('mathUnits').innerHTML = !mathStart && unitOn() ? unitHTML() : '';
}
function unitHTML() { // 單元戰力：每關主考哪個單元、答對幾成
  const lv = mathLv(), U = save.units[lv] || {}, L = UNITS.B[lv].map((u, i) => ({ i, n: u.n, z: U[i], p: U[i] ? Math.round(U[i][1] / U[i][0] * 100) : -1 })), weak = L.filter(x => x.z && x.z[0] >= 4 && x.p < 70).sort((a, b) => a.p - b.p)[0];
  return `<div class="ut">${M_LV[lv]}單元戰力</div>` + L.map(x => `<div class="ur${weak && weak.i === x.i ? ' wk' : ''}"><span>${'一二三四五六七'[x.i]}　${x.n}</span><i><u style="width:${Math.max(0, x.p)}%"></u></i><b>${x.p < 0 ? '－' : x.p + '%'}</b></div>`).join('') + `<small>${weak ? `「${weak.n}」最需要練，選第${'一二三四五六七'[weak.i]}關多打幾次` : '第幾關就主考第幾個單元，第八關是總複習'}</small>`;
}
function refreshMath() { if (typeof STAGES !== 'undefined' && !G) renderStageSel();  const lv = mathLv(); $('ngMath').textContent = lv ? '（不出數學題）' : ''; $('mathTxt').textContent = lv ? '數學：' + M_LV[lv] : '數學：關'; $('mathTile').classList.toggle('on', !!lv); $('mathNew').style.display = save.mathSeen ? 'none' : 'flex'; if (ICONS.w_math) $('icMath').src = ICONS.w_math.url; }
$('mathTile').onclick = () => { mathStart = false; save.mathSeen = 1; persist(); renderMath(); refreshMath(); $('mathBox').classList.add('show'); trap(); };
$('mathClose').onclick = () => $('mathBox').classList.remove('show');
function renderMistakes() { // 結算：這局答題成績＋錯題訂正
  const M = G.math, el = $('resMath'); el.innerHTML = '';
const nw = dexNews(); if (nw) { const d = document.createElement('button'), f = nw.L[0]; d.type = 'button'; d.className = 'rnew rdex'; d.innerHTML = `${f[3] ? `<img src="${AS('ns_' + (f[0] === 'e' ? '' : f[0] === 'h' ? 'h_' : f[0] === 'q' ? 'c' : 'g') + f[1])}" alt="">` : ''}<span><b>手記多了 ${nw.n} 段</b>${nw.L.slice(0, 3).map(x => x[2]).join('、')}${nw.L.length > 3 ? '…' : ''}</span><em>看故事 ›</em>`; d.onclick = () => dexOpen(f[0], f[1]); el.appendChild(d); }
  if (G.newC) { const d = document.createElement('div'); d.className = 'rnew'; d.innerHTML = `<b>新收集到的算經卡</b><span>${G.newC.map(k => `<i class="kc k-c mini"><span class="cfr"><img src="${cardArt(k)}" alt=""><span class="cb"><b class="nm">${C[k].name}</b></span></span></i>`).join('')}</span>`; el.appendChild(d); }
  if (!M || !M.n) return;
  const t = document.createElement('div'); t.className = 'rmt'; t.textContent = `${unitOn() ? '主考 ' + unitName(G.S.id) + '：' : '數學加持：'}答對 ${M.ok} / ${M.n} 題` + (M.ok === M.n ? '，全對！' : ''); el.appendChild(t);
  M.bad.slice(0, 8).forEach(q => { const d = document.createElement('div'); d.className = 'rmq'; [['', q.q], ['b', '答案：' + q.ans], ['small', q.why]].forEach(([k, s]) => { const e = document.createElement(k || 'div'); e.textContent = s; d.appendChild(e); }); el.appendChild(d); });
}

/* =========================================================
 *  流程：暫停、結算
 * ========================================================= */
function pauseGame() {
  if (!G || G.state !== 'play') return;
  G.state = 'pause'; joy.active = false; Music.setDuck(.35);
  $('pauseBuild').innerHTML = buildHTML();
  $('btnSfx').textContent = '音效：' + (save.settings.sfx ? '開' : '關'); musicLabel();
  showScreen('pause');
}
function resumeGame() { if (G && G.state === 'pause') { G.state = 'play'; G.slow = SLOW_MAX; showScreen(null); last = performance.now(); Music.setDuck(1); } }
function buildHTML() {
  return G.weapons.map(w => `<span${w.evo ? ' class="evo"' : ''}><img src="${wIcon(w.id, w.evo).url}" alt="">${wName(w)} ${w.evo ? '★' : w.lv}</span>`).join('') +
    Object.keys(G.passives).map(id => `<span><img src="${ICONS['p_' + id].url}" alt="">${P[id].name} ${G.passives[id]}</span>`).join('') +
    Object.keys(G.sutra).map(id => `<span class="su"><img src="${cardArt(id)}" alt="">${C[id].name} ${G.sutra[id]}</span>`).join('');
}
let lastEarn = 0, doubled = false;
function endRun(win) {
  if (!G || G.state === 'result') return;
  G.endCalls = (G.endCalls || 0) + 1; // 測試用：同一局真正結算了幾次（應該只有 1）
  G.state = 'result'; document.body.classList.remove('mq'); joy.active = false; $('btnPause').style.display = 'none';
  Music.setDuck(1); Music.stinger(win ? 'win' : 'lose');
  const luck = 1 + .1 * (save.meta.luck || 0), mon = isMonthly() ? 1.2 : 1;
  const earn = Math.round((G.coins + Math.floor(G.kills / 8) + Math.floor(G.t / 6) + (win ? (G.sp ? 500 : 250 + 150 * G.S.id) : 0)) * luck * mon * DIFF[G.df].pay);
  const score = scoreNow(), sp = G.sp; let newBest = false;
  lastEarn = earn; doubled = false;
  save.coins += earn;
  recordRun(win);
  if (!DEBUG) PlayLog.run({ st: G.S.id, ch: G.char, win: !!win, quit: !!G.quit, t: Math.floor(G.t), lv: G.level, k: G.kills }); // 本機試玩紀錄
  if (G.t > save.best.time) save.best.time = Math.floor(G.t);
  if (G.kills > save.best.kills) save.best.kills = G.kills;
  if (G.level > save.best.level) save.best.level = G.level;
  let goldMsg = '', next = null, gift = 0;
  if (sp) {
    if (sp.n === todayN() && !G.quit) {
      const r = nightRec(); if (!r.plays) { const st = save.nightStreak || { n: 0, c: 0 }; st.c = st.n === sp.n - 1 ? st.c + 1 : 1; st.n = sp.n; save.nightStreak = st; gift = 150 + Math.min(5, st.c) * 50; save.coins += gift; }
      r.plays++; newBest = r.plays > 1 && score > r.best; r.best = Math.max(r.best, score); save.night = r;
    }
  } else { save.sc = save.sc || {}; const o = save.sc[G.S.id] || 0; newBest = o > 0 && score > o; save.sc[G.S.id] = Math.max(o, score); }
  if (win && !sp) {
    const old = diffMax(G.S.id); save.stageClears[G.S.id] = true;
    if (G.df) (save.dclears = save.dclears || {})[G.S.id + DIFF[G.df].key] = true;
    if (diffMax(G.S.id) > old) goldMsg += `　開啟「${DIFF[diffMax(G.S.id)].name}」難度！`;
    if (G.S.id < STAGES.length) {
      next = stageOf(G.S.id + 1);
      if ((save.stage || 1) < next.id) { save.stage = next.id; goldMsg += `　解鎖${next.no}「${next.name}」！`; }
    }
  }
  if (win) (save.heroW = save.heroW || {})[G.char] = heroWin(G.char) + 1;
  if (win && !sp && !save.clears[G.char]) { save.clears[G.char] = true; goldMsg += `　解鎖「${CHARS[G.char].name}・金身」造型！`; }
  persist(true);
  $('resTitle').textContent = sp && sp.target ? (score > sp.target ? '戰帖　你贏了！' : '差一點就贏了') : win ? (sp ? '今晚守住了！' : next ? `${G.S.no}　過關！` : '全破！天亮了！') : '倒下了…';
  $('resTitle').className = 'res-title ' + (win || (sp && sp.target && score > sp.target) ? 'win' : 'lose');
  $('resSub').textContent = sp ? (sp.target ? `對手 ${sp.target.toLocaleString()} 分，你 ${score.toLocaleString()} 分` : `${sp.label} 今晚挑戰・${sp.rule.name}`) + (gift ? `　今日獎勵：香油錢 +${gift}（連續 ${save.nightStreak.c} 天）` : '') : (win ? (next ? `${G.S.boss.name}退散了！` : `${STAGES.length} 關全破！魍神王退散，鬼門關上了。`) : `${G.S.no}撐了 ${fmtTime(G.t)}，再接再厲！`) + goldMsg;
  const nb = $('btnNext'); nb.style.display = next ? '' : 'none'; nb.dataset.next = next ? next.id : '';
  const hb = $('btnHard'), hd = win && !sp && G.df < diffMax(G.S.id) ? G.df + 1 : 0; hb.style.display = hd ? '' : 'none'; hb.dataset.d = hd; hb.textContent = hd ? `太簡單？挑戰${DIFF[hd].name} ›` : '';
  if (next) nb.textContent = `下一關：${next.name} ›`;
  $('btnAgain').textContent = win && !sp ? '再打一次' : '再挑戰';
  $('resScore').innerHTML = `<small>${rankOf(score)}</small><b>${score.toLocaleString()}</b><span>分</span>${newBest ? '<em>新紀錄！</em>' : ''}`;
  $('resTip').textContent = !win && !G.quit && TIPS[G.lastHit] ? (G.lastHit === 'bullet' ? '倒在魔王的彈幕' : '倒在「' + (G.lastHit === 'boss' ? G.S.boss.name : E[G.lastHit].name) + '」手上') + '：' + TIPS[G.lastHit] : '';
  LR = { score, sp, win, kills: G.kills, t: G.t, combo: Math.max(G.bestCombo, G.combo), lv: G.level, char: G.char, skin: G.skin, S: G.S, w: G.weapons.map(w => ({ id: w.id, evo: w.evo, lv: w.lv })) };
  $('btnVs').textContent = sp ? '下戰帖給同學' : '玩今晚挑戰';
  renderGoal(); renderMistakes();
  const bestC = Math.max(G.bestCombo, G.combo);
  $('resHero').src = heroSrc(G.char, G.skin);
  $('resStats').innerHTML = [['撐過時間', fmtTime(G.t)], ['擊退鬼怪', G.kills], ['最高連斬', bestC], ['必殺技', G.ultCount || 0], ['等級', G.level], ['獲得香油錢', '<span id="earnTxt">' + earn + '</span>' + (mon > 1 ? '<small style="font-size:11px;color:#9fb"> 月卡+20%</small>' : '')]]
    .map(([k, v]) => `<div class="stat"><div class="v">${v}</div><div class="k">${k}</div></div>`).join('');
  $('resBuild').innerHTML = buildHTML();
  const db = $('btnDouble'); db.disabled = false;
  db.textContent = (isNoAds() || isMonthly()) ? '領取：香油錢翻倍' : '';
  updateCoins();
  $('scr-result').classList.toggle('won', !!win); showScreen('result');
  if (win && !sp && storyOn) Story.win(G.S.id); // 第一次過關：找回這一頁經書
}
$('btnDouble').onclick = () => {
  if (doubled) return;
  const give = () => { doubled = true; save.coins += lastEarn; persist(true); $('earnTxt').textContent = lastEarn * 2; $('btnDouble').disabled = true; $('btnDouble').textContent = '已翻倍！'; updateCoins(); toast(`多拿 ${lastEarn} 香油錢`); };
  if (isNoAds() || isMonthly()) give(); else showAd().then(give);
};
function afterRunNav(fn) {
  // 插頁廣告：每 3 局一次（有去廣告／月卡就不顯示）
  if (save.runs % 3 === 0 && !isNoAds() && !isMonthly()) showAd(true).then(fn); else fn();
}
$('btnAgain').onclick = () => { SP = G && G.sp; afterRunNav(startRun); };
$('btnNext').onclick = () => { const n = +$('btnNext').dataset.next; if (n) { save.stageSel = n; persist(); } SP = null; afterRunNav(startRun); };
$('btnHard').onclick = () => { save.diff = +$('btnHard').dataset.d; persist(); SP = null; afterRunNav(startRun); };
$('btnHome').onclick = () => afterRunNav(goHome);
$('btnResume').onclick = resumeGame;
$('btnUlt').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); audioInit(); castUlt(); });
// 防誤觸：正在拖曳移動時、或剛放開 0.4 秒內，暫停鈕不反應（避免另一根手指或手掌碰到）
let pauseAsk = 0;
$('btnPause').onclick = () => { const n = performance.now(); if ((joy.active || n - (joy.endT || 0) < 400) && n - pauseAsk > 1500) { pauseAsk = n; toast('再按一次就暫停'); return; } pauseGame(); };
$('btnQuit').onclick = () => { G.state = 'play'; G.quit = true; endRun(false); };
$('btnRestart').onclick = () => confirmBox('重新開始', '這一局會重來，已經撿到的香油錢照樣給你。', () => { SP = G.sp; G.state = 'play'; G.quit = true; endRun(false); startRun(); });
$('btnSfx').onclick = () => { save.settings.sfx = !save.settings.sfx; persist(); $('btnSfx').textContent = '音效：' + (save.settings.sfx ? '開' : '關'); };
function musicLabel() { const on = Music.on(); $('btnMusic').textContent = '音樂：' + (on ? '開' : '關'); $('btnMusicT').textContent = on ? '♪ 開' : '♪ 關'; $('btnMusicT').classList.toggle('off', !on); }
$('btnMusic').onclick = () => { audioInit(); Music.setOn(!Music.on()); musicLabel(); };
$('btnMusicT').onclick = () => { audioInit(); Music.setOn(!Music.on()); musicLabel(); };
// 繁簡切換（切換後重新載入；進行中的這局會結束，所以暫停畫面切換前先確認）
const LANG = window.I18N ? window.I18N.lang : 'hant';
$('btnLangT').textContent = LANG === 'hans' ? '繁體' : '简体';
$('btnLangT').onclick = () => window.I18N && I18N.set(LANG === 'hans' ? 'hant' : 'hans');

const showAd = () => Promise.resolve(true);

/* =========================================================
 *  選單畫面
 * ========================================================= */
// 每一頁都有自己專屬的背景圖（assets/web/bg_*.webp），不共用
const PAGE_BG = { char: 'char', meta: 'meta', quest: 'daily', settings: 'set', level: 'level', pause: 'pause', result: 'win' };
const bgUrl = k => `url(${AS('bg_' + k)})`;
function pageBg(name) {
  const menu = ['title', 'char', 'meta', 'quest', 'settings'].includes(name), k = $('kv'); k.classList.toggle('show', menu); k.classList.toggle('pg', name !== 'title');
  if (menu) k.style.backgroundImage = name === 'title' ? '' : bgUrl(name === 'quest' ? { daily: 'daily', ach: 'ach', codex: 'codex' }[questTab] : PAGE_BG[name]);
  else if (PAGE_BG[name]) $('scr-' + name).style.setProperty('--bg', bgUrl(name === 'result' && !$('scr-result').classList.contains('won') ? 'lose' : PAGE_BG[name]));
}
let bgPre = 0; const bgKeep = []; // 留著參照，圖才不會被瀏覽器丟掉又重解一次
function preloadBg() {
  if (bgPre) return; bgPre = 1; const l = ['level', 'pause', 'win', 'lose', 'char', 'meta', 'daily', 'ach', 'codex', 'set'];
  const nx = () => { if (G && G.state === 'play' && l.length < 8) { setTimeout(nx, 3000); return; } const k = l.shift(); if (!k) return; const i = new Image(); i.onload = i.onerror = () => { if (i.decode) i.decode().catch(() => {}); setTimeout(nx, 200); }; i.src = AS('bg_' + k); if (l.length > 6) bgKeep.push(i); };
  setTimeout(nx, 600);
}
const SCREENS = ['title', 'char', 'meta', 'quest', 'settings', 'level', 'pause', 'result'];
function showScreen(name) {
  if (name !== 'title') trap();
  if (name === 'pause' || name === 'result' || name === 'level') $('toast').classList.remove('show'); // 戰鬥中的提示不要蓋在這兩頁上
  SCREENS.forEach(s => $('scr-' + s).classList.toggle('show', s === name));
  pageBg(name); covered = SCREENS.includes(name);
  if (name === 'title') { refreshTitle(); preloadBg(); if (storyOn) setTimeout(() => { if (!G) Story.preload(Math.min(save.stageSel || 1, save.stage || 1)); }, 300); }
  if (name === 'char') renderChars();
  if (name === 'meta') renderMeta();
  if (name === 'quest') renderQuest();
  if (name === 'settings') renderSettings();
}
let questTab = 'daily';
/* ---------- 圖鑑＝守夜人手記（12/30：每則一張專屬大圖＋分段解鎖的故事，內容在 note.js；寧少勿濫） ---------- */
const CLUE_AT = {}; if (NOTE) for (const i in NOTE.clue) CLUE_AT[i] = NOTE.clue[i].at; // 第幾關的線索藏在哪個街景旁邊
const DEX_GIFT = [[15, 100], [35, 200], [60, 300], [90, 400], [115, 500]]; // 寫下幾段送多少；最後一份＝全寫完
const NO4 = '一二三四';
let dexTab = 'e', dexWas = null, dexL = [], dexI = 0, dexC = null;
const bossBeat = i => Math.max(+save.seen.b[i] || 0, save.stageClears[i] ? 1 : 0), heroWin = k => Math.max(+(save.heroW || {})[k] || 0, save.clears[k] ? 1 : 0);
function dexCats() { // parts＝每一段 [解鎖了沒, 怎麼解鎖, 目前進度]
  const sn = save.seen, m = mathLv(), dc = save.dclears || {}, N = v => (+v || 0).toLocaleString();
  const sto = (d, img, parts, key) => ({ k: key, got: parts.some(p => p[0]), d, img, name: d.n, sub: d.t, parts, cnt: parts.filter(p => p[0]).length, all: parts.length });
  const card = (k, img, name, sub, ds, how) => { const got = !!img[1]; return { k, got, img: cardArt(img[0]), name, sub, ds: `<i class="cst${got ? '' : ' no'}">${got ? NOTE.card[img[0]] : '收錄以後，就看得到它的故事。'}</i>` + ds, how, cnt: got ? 1 : 0, all: 1 }; };
  const lv = (a, b) => `<b>第 1 級</b>　${a}<br><b>滿級</b>　${b}`;
  return [
    { id: 'e', n: '鬼怪', st: 1, d: '每一隻鬼，原本都是一題。', l: ENEMY_IDS.map(k => { const d = NOTE.foe[k], n = +sn.e[k] || 0, bs = stageOf(d.boss); return sto(d, 'n_' + k, [[n > 0, '第一次打倒牠'], ...d.need.map(x => [n >= x, `擊退 ${x} 隻`, n]), [bossBeat(d.boss) > 0, `打倒${bs.no}的${bs.boss.name}`]], k); }) },
    { id: 'h', n: '守夜人', st: 1, d: '守夜的人，都有睡不著的理由。', l: CHAR_IDS.map(k => { const n = heroWin(k), c = CHARS[k]; return sto(NOTE.hero[k], 'n_h_' + k, [[owns(k), `請他加入（${N(c.price)} 香油錢）`], [n >= 1, '用他過關 1 次'], [n >= 3, '用他過關 3 次', n]], k); }) },
    { id: 'q', n: '線索', st: 1, d: '找到發光的街景，走過去。', l: STAGES.map(S => { const d = NOTE.clue[S.id], n = +sn.s[d.at] || 0; return sto(d, 'n_c' + S.id, [[n > 0, `在${S.no}找到發光的${d.where}`], [n >= 2, '下一局，再回來看它一次'], [n > 0 && (!!(sn.m || {})[S.id] || bossBeat(S.id) > 0), n || !bossBeat(S.id) ? '找到線索後，撐到魔王出現' : '先找到線索']], S.id); }) },
    { id: 'g', n: '信物', st: 1, d: '魔王離開以後，留下來的東西。', l: STAGES.map(S => { const n = bossBeat(S.id), w = S.boss.name; return sto(NOTE.gift[S.id], 'n_g' + S.id, [[n >= 1, `打倒${w}`], [n >= 2, '再打倒牠一次'], [!!(dc[S.id + 'h'] || dc[S.id + 'n']), '在困難以上打倒牠']], S.id); }) },
    { id: 'w', n: '武器', d: '練到滿級，再配對的法寶，就能進化。', l: W_IDS.map(k => card(k, ['w_' + k, sn.w[k]], W[k].name, W_ONLY[k] ? CHARS[W_ONLY[k]].name + '專屬武器' : '武器', `<b>進化</b>　滿級＋${P[EVO[k].p].name}＝${EVO[k].name}<br><b>滿級</b>　${W[k].info(W_MAX, W[k].st(W_MAX))}`, W_ONLY[k] ? `用${CHARS[W_ONLY[k]].name}出巡` : '升級時挑到它')) },
    { id: 'v', n: '進化', d: '武器的最終型態。', l: W_IDS.map(k => { const ev = EVO[k]; return card(k, ['e_' + k, sn.ev[k]], ev.name, '進化武器', `<b>配方</b>　${W[k].name}滿級＋${P[ev.p].name}<br><b>效果</b>　${ev.info}`, '照配方湊齊，升級時就能進化'); }) },
    { id: 'p', n: '法寶', d: '帶在身上就有效，也是武器進化的材料。', l: P_IDS.map(k => card(k, ['p_' + k, sn.p[k]], P[k].name, '法寶', lv(P[k].info(1), P[k].info(P_MAX)) + `<br><b>可以進化</b>　${W_IDS.filter(w => EVO[w].p === k).map(w => W[w].name).join('、') || '無'}`, '升級時挑到它')) },
    { id: 'c', n: '算經卡', d: '開數學才收集得到，每個年級 3 張。', l: C_IDS.map(k => card(k, [k, sn.c[k]], C[k].name, '算經卡・' + M_LV[C[k].g], `<b>${C[k].th}</b><br><b>滿級</b>　${C[k].info(C_MAX)}`, m === C[k].g ? '升級時抽到它' : `「數學」選${M_LV[C[k].g]}，升級時抽到它`)) },
  ];
}
const dexGot = () => { const o = {}; dexCats().forEach(c => c.l.forEach(x => o[c.id + '_' + x.k] = x.cnt)); return o; };
function dexGift() { // 現在可以領的那一份
  let n = 0, all = 0; dexCats().forEach(c => c.l.forEach(x => { n += x.cnt; all += x.all; }));
  const L = DEX_GIFT.concat([[all, 1000, 'all']]), i = L.findIndex(g => !(save.ach || {})['dx' + (g[2] || g[0])]);
  dexGift.v = { n, all, g: L[i] || null }; return i >= 0 && n >= L[i][0];
}
function dexNews() { // 結算：這一局手記多了什麼（算經卡另外有卡片秀出來）
  if (!dexWas) return null; let n = 0; const L = [];
  dexCats().filter(c => c.id !== 'c').forEach(c => c.l.forEach(x => { const a = x.cnt - (dexWas[c.id + '_' + x.k] || 0); if (a > 0) { n += a; L.push([c.id, x.k, x.name, !!c.st]); } }));
  L.sort((a, b) => b[3] - a[3]); return n ? { n, L } : null;
}
function dexShow(i) { // 卡牌頁
  dexI = (i + dexL.length) % dexL.length; const x = dexL[dexI];
  $('dexImg').src = x.img; $('dexImg').className = 'cardimg' + (x.got ? '' : ' off'); $('dexN').textContent = x.name; $('dexS').textContent = x.sub; $('dexD').innerHTML = x.ds;
  $('dexH').textContent = x.got ? '已收錄' : '怎麼收錄：' + x.how; $('dexH').className = x.got ? 'got' : ''; $('dexBox').classList.add('show'); $('dexBox').querySelector('.box').scrollTop = 0;
}
$('dexOk').onclick = () => $('dexBox').classList.remove('show'); $('dexBox').addEventListener('click', e => { if (e.target.id === 'dexBox') $('dexBox').classList.remove('show'); });
$('dexPrev').onclick = () => dexShow(dexI - 1); $('dexNext').onclick = () => dexShow(dexI + 1);
/* 故事頁：上圖下文（橫拿左圖右文），一段一段浮出來；還沒解鎖的那段寫怎麼解鎖 */
let ntI = 0, ntP = 0, ntRaf = 0;
function noteShow(i, at) {
  ntI = (i + dexL.length) % dexL.length; const x = dexL[ntI], d = x.d, y = d.y || 88;
  const nw = x.parts.findIndex((p, j) => p[0] && j >= (save.dexR[dexC + '_' + x.k] || 0)); ntP = at != null ? at : Math.max(0, nw);
  $('ntPic').innerHTML = `<div style="--y:${y}%"></div>` + (d.end ? `<div style="--y:${d.ye || 88}%"></div>` : '');
  [x.img].concat(d.end && x.parts[3][0] ? [x.img + '_end'] : []).forEach((k, j) => { const im = new Image(), el = $('ntPic').children[j]; im.onload = () => { el.style.backgroundImage = `url(${AS(k)})`; el.classList.add('rd'); }; im.src = AS(k); });
  const hs = LANG === 'hans'; $('ntTi').src = AS(x.img.replace('n_', 'nt_')); $('ntTi').alt = d.n; $('ntRed').src = AS(x.img.replace('n_', 'nn_')); $('ntRed').alt = '莊老朱批：' + d.note;
  $('noteBox').classList.toggle('hs', hs); $('ntTx').textContent = d.tt || d.n; $('ntRt').textContent = d.note; // 簡體版不用書法圖，改用文字
  if (!$('noteBox').classList.contains('show')) { $('noteBox').classList.add('show'); trap(); noteFx(); }
  notePage();
}
function notePage() {
  const x = dexL[ntI], d = x.d, L = x.parts.length, p = x.parts[ntP], last = ntP === L - 1, rk = dexC + '_' + x.k;
  $('ntSub').innerHTML = `${d.s}<b>${d.t}</b>`; $('noteBox').classList.toggle('lk', !x.got);
  $('ntTxt').innerHTML = p[0] ? d.p[ntP].map((t, i) => `<span style="animation-delay:${i * .28}s">${t}</span>`).join('') : `<div class="lock"><small>這一段還沒寫下來</small><b>${p[1]}</b>${p[2] != null ? `<em>現在：${(+p[2]).toLocaleString()}</em>` : ''}</div>`;
  $('ntNote').classList.remove('on'); void $('ntNote').offsetWidth; $('ntNote').classList.toggle('on', last && p[0]);
  [...$('ntPic').children].forEach((e, i) => e.classList.toggle('on', d.end && last && p[0] ? i === 1 : i === 0));
  if (p[0] && (save.dexR[rk] || 0) < ntP + 1) { save.dexR[rk] = ntP + 1; persist(); }
  const nav = $('ntNav'); nav.innerHTML = '';
  x.parts.forEach((q, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'd' + (i === ntP ? ' on' : '') + (q[0] ? '' : ' no'); b.textContent = d.end && i === L - 1 ? '終' : NO4[i]; b.setAttribute('aria-label', `第${NO4[i]}段${q[0] ? '' : '，還沒解鎖'}`); b.onclick = () => { ntP = i; notePage(); }; nav.appendChild(b); });
  const b = document.createElement('button'); b.type = 'button'; b.className = 'nx'; b.textContent = last ? '下一則' : '翻頁'; b.onclick = () => { sfx('ui'); if (last) noteShow(ntI + 1); else { ntP++; notePage(); } }; nav.appendChild(b);
}
function noteShut() { $('noteBox').classList.remove('show'); if ($('scr-quest').classList.contains('show')) { const b = $('questList'), y = b.scrollTop; renderDex(b); b.scrollTop = y; } }
$('ntBack').onclick = noteShut;
{ let x0 = 0, y0 = 0; const e = $('noteBox'); e.addEventListener('touchstart', v => { x0 = v.touches[0].clientX; y0 = v.touches[0].clientY; }, { passive: true }); // 左右滑也能翻頁
  e.addEventListener('touchend', v => { const dx = v.changedTouches[0].clientX - x0, dy = v.changedTouches[0].clientY - y0; if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return; const L = dexL[ntI].parts.length; if (dx < 0) { if (ntP < L - 1) { ntP++; notePage(); } else noteShow(ntI + 1); } else if (ntP > 0) { ntP--; notePage(); } else noteShow(ntI - 1); }, { passive: true }); }
function noteFx() { // 金色火星，每秒 24 張就好
  const c = $('ntCv'), g = c.getContext('2d'), E = Array.from({ length: 22 }, () => ({ x: Math.random(), y: Math.random(), v: .02 + Math.random() * .04, s: .8 + Math.random() * 1.8, f: Math.random() * 6 })); let l = 0;
  cancelAnimationFrame(ntRaf); if (matchMedia('(prefers-reduced-motion:reduce)').matches || opt('fast')) return;
  (function t(n) { if (!$('noteBox').classList.contains('show')) return; ntRaf = requestAnimationFrame(t); if (n - l < 40) return; const dt = Math.min((n - l) / 1000, .1); l = n;
    if (c.width !== c.clientWidth || c.height !== c.clientHeight) { c.width = c.clientWidth; c.height = c.clientHeight; } g.clearRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'lighter';
    for (const e of E) { e.y -= e.v * dt; if (e.y < -.02) { e.y = 1.02; e.x = Math.random(); } g.fillStyle = `rgba(255,214,130,${.35 + .35 * Math.sin(n / 700 + e.f)})`; g.beginPath(); g.arc((e.x + Math.sin(n / 2600 + e.f) * .015) * c.width, e.y * c.height, e.s, 0, 7); g.fill(); } })(0);
}
function renderDex(box) {
  const cats = dexCats(), can = dexGift(), { n, all, g } = dexGift.v, cur = cats.find(c => c.id === dexTab) || cats[0];
  if (!save.dexR) { save.dexR = {}; if (save.runs > 3) cats.filter(c => !c.st).forEach(c => c.l.forEach(x => { if (x.cnt) save.dexR[c.id + '_' + x.k] = 1; })); } // 讀到第幾段；還沒讀的標「新」
  const isNew = (c, x) => x.cnt > (save.dexR[c.id + '_' + x.k] || 0);
  box.innerHTML = `<div class="dexp"><div>已寫下 ${n} / ${all} 段${g ? `　${n >= g[0] ? '可以領獎了！' : `再 ${g[0] - n} 段送 ${g[1]} 香油錢`}` : '　整本寫完，太強了！'}<div class="qbar"><i style="width:${Math.round(n / all * 100)}%"></i></div></div>${can ? `<button class="btn small gold" id="dexGet">領 ${g[1]}</button>` : ''}</div>`;
  if (can) $('dexGet').onclick = () => { (save.ach = save.ach || {})['dx' + (g[2] || g[0])] = 1; save.coins += g[1]; persist(true); toast(`手記獎勵：香油錢 +${g[1]}`); updateCoins(); refreshBadge(); renderDex(box); };
  const bar = document.createElement('div'); bar.className = 'dexc';
  cats.forEach(c => { let k = 0, t = 0; c.l.forEach(x => { k += x.cnt; t += x.all; }); const b = document.createElement('button'); b.type = 'button'; b.className = (c === cur ? 'sel' : '') + (k === t ? ' full' : '') + (c !== cur && c.l.some(x => isNew(c, x)) ? ' nw' : ''); b.innerHTML = `${c.n}<small>${k}/${t}</small>`; b.setAttribute('aria-pressed', c === cur); b.onclick = () => { dexTab = c.id; box.scrollTop = 0; renderDex(box); }; bar.appendChild(b); });
  box.appendChild(bar); box.insertAdjacentHTML('beforeend', `<div class="dexd${cur.st ? ' q' : ''}">${cur.d}</div>`);
  const gd = document.createElement('div'); gd.className = cur.st ? 'ntg' : 'dexg'; dexL = cur.l; dexC = cur.id;
  cur.l.forEach((x, i) => { const b = document.createElement('button'), nw = isNew(cur, x); b.type = 'button';
    if (cur.st) { b.className = 'ntc' + (x.got ? '' : ' off'); b.innerHTML = `<img src="${AS(x.img.replace('n_', 'ns_'))}" alt="" loading="lazy">${nw ? '<u>新</u>' : ''}<b>${x.name}</b><i>${x.got ? x.sub : x.parts.find(p => !p[0])[1]}</i><s>${x.parts.map(p => `<q class="${p[0] ? 'y' : ''}"></q>`).join('')}</s>`; b.onclick = () => noteShow(i); }
    else { b.className = 'dex' + (x.got ? ' got' : ''); b.innerHTML = `${nw ? '<i class="nx" style="font-style:normal">新</i>' : ''}<img src="${x.img}" alt="" loading="lazy" class="cardimg"><b>${x.name}</b>`; b.onclick = () => { dexShow(i); trap(); }; if (nw) save.dexR[cur.id + '_' + x.k] = 1; }
    b.setAttribute('aria-label', x.name + (x.got ? '' : '，還沒收錄')); gd.appendChild(b); });
  box.appendChild(gd); persist();
}
function dexOpen(c, k) { questTab = 'codex'; dexTab = c; showScreen('quest'); pageBg('quest'); const i = dexL.findIndex(x => String(x.k) === String(k)); if (i >= 0 && dexL[i].parts) noteShow(i); }
function renderQuest() {
  updateCoins();
  document.querySelectorAll('#questTabs [data-tab]').forEach(b => b.classList.toggle('sel', b.dataset.tab === questTab));
  const box = $('questList'); box.innerHTML = '';
  $('scr-quest').classList.toggle('cx', questTab === 'codex'); // 圖鑑東西多，清單拉高
  const row = (icon, name, ds, pct, btnTxt, can, onClaim, dim) => {
    const d = document.createElement('div'); d.className = 'item' + (dim ? ' dim' : '');
    d.innerHTML = `${icon}<div class="tx"><div class="nm">${name}</div><div class="ds">${ds}</div>${pct == null ? '' : `<div class="qbar"><i style="width:${Math.round(Math.min(1, pct) * 100)}%"></i></div>`}</div>` + (btnTxt ? `<button class="btn small ${can ? 'gold' : ''}" ${can ? '' : 'disabled'}>${btnTxt}</button>` : '');
    if (btnTxt && can) d.querySelector('button').onclick = onClaim;
    box.appendChild(d);
  };
  const coinIc = `<img src="${ICONS.i_coin ? ICONS.i_coin.url : ''}" alt="">`;
  const give = (n, msg) => { save.coins += n; persist(true); toast(`${msg}：香油錢 +${n}`); renderQuest(); refreshBadge(); };
  if (questTab === 'daily') {
    const d = ensureDaily();
    d.ids.forEach(id => {
      const q = DAILY_POOL.find(x => x.id === id), v = d.prog[q.m] || 0, done = v >= q.goal, got = d.claimed[id];
      row(coinIc, q.text, `進度 ${Math.min(v, q.goal).toLocaleString()} / ${q.goal.toLocaleString()}　獎勵 ${q.rw} 香油錢`, v / q.goal, got ? '已領' : '領取', done && !got, () => { d.claimed[id] = true; give(q.rw, '每日任務'); });
    });
    box.insertAdjacentHTML('beforeend', '<div class="note">每天換 3 個新任務（依手機日期）。</div>');
  } else if (questTab === 'ach') {
    STAGES.forEach(S => { const k = 'st' + S.id, done = !!save.stageClears[S.id], got = !!(save.ach || {})[k], rw = 150 + 100 * S.id;
      row(coinIc, `過關：${S.no}${S.name}`, `打倒「${S.boss.name}」　獎勵 ${rw}`, done ? 1 : 0, got ? '已領' : '領取', done && !got, () => { (save.ach = save.ach || {})[k] = 1; give(rw, '成就'); }); });
    ACH.forEach(a => { const v = statOf(a.m), done = achDone(a), got = !!(save.ach || {})[a.id];
      row(coinIc, a.text, (a.goal ? `進度 ${Math.min(v, a.goal).toLocaleString()} / ${a.goal.toLocaleString()}　` : '') + `獎勵 ${a.rw}`, a.goal ? v / a.goal : (done ? 1 : 0), got ? '已領' : '領取', done && !got, () => { (save.ach = save.ach || {})[a.id] = 1; give(a.rw, '成就'); }); });
  } else {
    renderDex(box);
  }
}
document.querySelectorAll('#questTabs [data-tab]').forEach(b => b.onclick = () => { questTab = b.dataset.tab; pageBg('quest'); renderQuest(); $('questList').scrollTop = 0; });
function renderSettings() {
  $('setMusic').textContent = '音樂：' + (Music.on() ? '開' : '關'); $('setSfx').textContent = '音效：' + (save.settings.sfx ? '開' : '關');
  $('setLang').textContent = (window.I18N && I18N.lang === 'hans') ? '文字：簡體（點我換繁體）' : '文字：繁體（點我換簡體）';
  const v = PlayLog.get(), days = Object.keys(v.days).sort().reverse(), fm = t => Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  const tot = days.reduce((a, d) => a + v.days[d].runs, 0);
  let h = `<div class="ds">共 ${days.length} 天、${tot} 局</div>`;
  if (days.length) h += '<table class="logt"><tr><th>日期</th><th>開啟</th><th>局數</th></tr>' + days.slice(0, 14).map(d => `<tr><td>${d}</td><td>${v.days[d].opens}</td><td>${v.days[d].runs}</td></tr>`).join('') + '</table>';
  const rs = v.runs.slice(-20).reverse();
  if (rs.length) h += '<div class="ds" style="margin-top:8px">最近 20 局</div><table class="logt"><tr><th>日期</th><th>關卡</th><th>角色</th><th>結果</th></tr>' + rs.map(r => `<tr><td>${r.d.slice(5)}</td><td>${stageOf(r.st).no}</td><td>${(CHARS[r.ch] || {}).name || r.ch}</td><td>${r.win ? '過關' : (r.quit ? '放棄 ' : '倒在 ') + fm(r.t)}</td></tr>`).join('') + '</table>';
  $('logBox').innerHTML = h;
}
// 操作設定：設定頁和暫停畫面共用
const OPT_TXT = { fast: v => '畫面：' + (v ? '順暢優先' : '自動調整'), vib: v => '震動：' + (v ? '開' : '關'), num: v => '傷害數字：' + (v ? '開' : '關'), left: v => '必殺鈕：' + (v ? '左邊' : '右邊'), auto: v => '必殺技：' + (v ? '自動放' : '自己按') };
function syncOpt() { document.querySelectorAll('[data-opt]').forEach(b => { b.textContent = OPT_TXT[b.dataset.opt](opt(b.dataset.opt)); if (b.dataset.opt === 'vib' && !navigator.vibrate) b.style.display = 'none'; }); document.body.classList.toggle('lefty', opt('left')); }
document.querySelectorAll('[data-opt]').forEach(b => b.onclick = () => { const k = b.dataset.opt; save.settings[k] = !opt(k); persist(); syncOpt(); if (k === 'fast') resize(); });
/* 橫著玩：手機鎖定直向、或在 LINE 裡打開時，畫面轉不過去，由 land.html 幫忙轉 90 度 */
if (LAND) { // 轉過 90 度的畫面，瀏覽器自己的捲動不可靠：清單改由這裡跟著手指捲，放開後再滑一小段
  let el = null, y = 0, v = 0, t = 0, raf = 0;
  const find = e => { for (; e && e !== document.body; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e; return null; };
  document.addEventListener('touchstart', e => { cancelAnimationFrame(raf); el = e.touches.length === 1 && e.target !== cv ? find(e.target) : null; y = e.touches[0].clientY; v = 0; t = performance.now(); }, { passive: true });
  document.addEventListener('touchmove', e => { if (!el) return; const n = e.touches[0].clientY, now = performance.now(), d = y - n; el.scrollTop += d; v = v * .6 + d / Math.max(8, now - t) * .4; y = n; t = now; if (e.cancelable) e.preventDefault(); }, { passive: false });
  document.addEventListener('touchend', () => { if (!el || performance.now() - t > 80) return; const k = el; let l = performance.now(); const go = n => { const d = n - l; l = n; k.scrollTop += v * d; v *= Math.pow(.996, d); if (Math.abs(v) > .03) raf = requestAnimationFrame(go); }; raf = requestAnimationFrame(go); });
}
if (LAND) { document.body.classList.add('land'); const b = document.createElement('base'); b.target = '_top'; document.head.appendChild(b); }
function syncLand() { const on = IS_TOUCH && (LAND || innerHeight > innerWidth); document.querySelectorAll('.btnLand').forEach(b => { b.style.display = on ? '' : 'none'; b.textContent = LAND ? '直著玩' : '橫著玩'; }); }
document.querySelectorAll('.btnLand').forEach(b => b.onclick = () => { persist(); if (LAND) top.location.replace('index.html'); else location.replace('land.html'); });
syncLand(); addEventListener('resize', syncLand);
syncOpt();
$('setMusic').onclick = () => { audioInit(); Music.setOn(!Music.on()); musicLabel(); renderSettings(); };
$('setSfx').onclick = () => { save.settings.sfx = !save.settings.sfx; persist(); renderSettings(); };
$('setLang').onclick = () => window.I18N && I18N.set(I18N.lang === 'hans' ? 'hant' : 'hans');
$('logExport').onclick = () => {
  const blob = new Blob([JSON.stringify(PlayLog.get(), null, 1)], { type: 'application/json' }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `百鬼守夜人_試玩紀錄_${PlayLog.day()}.json`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
};
$('logClear').onclick = () => confirmBox('清除試玩紀錄', '只會清除這台裝置上的試玩紀錄，遊戲進度、香油錢不受影響。確定清除嗎？', () => { PlayLog.clear(); renderSettings(); toast('試玩紀錄已清除'); });
function refreshBadge() { const n = questBadge(), b = $('questDot'); b.textContent = n; b.style.display = n ? 'flex' : 'none'; }
function showLoading(on) { $('stageLoading').classList.toggle('show', !!on); }
// 手機常留著舊版頁面：在首頁時檢查官網有沒有新版，有就自動換新（只換一次，進度存在手機裡不受影響）
function checkNew() {
  const el = document.querySelector('script[src^="game.js"]'), cur = el && /v=(\w+)/.exec(el.getAttribute('src')); if (G || !cur || !/^http/.test(location.protocol) || document.hidden) return;
  fetch(location.pathname + '?u=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(t => {
    const m = /src="game\.js\?v=(\w+)"/.exec(t), u = new URL(location.href); if (G || !m || m[1] === cur[1] || u.searchParams.get('v') === m[1] || document.querySelector('.modal.show')) return;
    u.searchParams.set('v', m[1]); location.replace(u.href);
  }).catch(() => {});
}
setTimeout(checkNew, 1500); document.addEventListener('visibilitychange', checkNew);
function goHome() { G = null; $('btnPause').style.display = 'none'; showScreen('title'); Music.play('title'); }
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => showScreen(b.dataset.go));
$('btnStart').onclick = () => { SP = null; startRun(); };
$('btnNight').onclick = () => { SP = nightOf(todayN()); startRun(); };

/* ---------- 結算：下一個目標、成績圖、戰帖 ---------- */
const GAME_URL = 'https://wade-chuang.github.io/jenfoo/games/night/';
let LR = null; // 最近一局的成績（畫成績圖、下戰帖用）
function renderGoal() { // 告訴玩家香油錢可以做什麼：買得起的先講，買不起就講還差多少
  const b = $('resGoal'), c = CHAR_IDS.filter(i => !owns(i)).sort((x, y) => CHARS[x].price - CHARS[y].price)[0];
  const m = META.filter(x => (save.meta[x.id] || 0) < x.max).map(x => ({ x, c: metaCost(x, save.meta[x.id] || 0) })).sort((p, q) => p.c - q.c)[0];
  let txt = '', to = '';
  if (c && save.coins >= CHARS[c].price) { txt = `香油錢夠了！可以解鎖「${CHARS[c].name}」`; to = 'char'; }
  else if (m && save.coins >= m.c) { txt = `可以升級「${m.x.name}」，下一局更強`; to = 'meta'; }
  else if (c) { txt = `再存 ${(CHARS[c].price - save.coins).toLocaleString()} 香油錢，解鎖「${CHARS[c].name}」`; to = 'char'; }
  b.style.display = txt ? '' : 'none'; b.textContent = txt + ' ›'; b.onclick = () => { goHome(); showScreen(to); };
}
async function makeCard() {
  const c = mk(1080, 1350), g = c.getContext('2d'), R = LR, SF = '"Noto Serif TC","PMingLiU",serif', TF = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';
  const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
  const [bg, qr] = await Promise.all([load(AS('title_portrait')), load(AS('qr_night'))]);
  g.fillStyle = '#0a1417'; g.fillRect(0, 0, 1080, 1350);
  if (bg) { const k = Math.max(1080 / bg.width, 1350 / bg.height), w = bg.width * k, h = bg.height * k; g.globalAlpha = .55; g.drawImage(bg, (1080 - w) / 2, (1350 - h) * .3, w, h); g.globalAlpha = 1; }
  g.fillStyle = lin(g, 0, 0, 0, 1350, [[0, 'rgba(8,10,24,.72)'], [.4, 'rgba(8,10,24,.25)'], [.62, 'rgba(8,10,18,.8)'], [1, 'rgba(6,8,14,.96)']]); g.fillRect(0, 0, 1080, 1350);
  g.strokeStyle = '#f2c14e'; g.lineWidth = 6; rr(g, 24, 24, 1032, 1302, 34); g.stroke();
  const T = (s, x, y, f, col, al, st) => { g.font = f; g.textAlign = al || 'left'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; if (st) { g.lineWidth = st; g.strokeStyle = '#2a0800'; g.strokeText(s, x, y); } g.fillStyle = col; g.fillText(s, x, y); };
  T('百鬼守夜人', 540, 142, `900 84px ${SF}`, '#ffd36b', 'center', 14);
  T(R.sp ? `${R.sp.label} 今晚挑戰・${R.sp.rule.name}` : `${R.S.no}・${R.S.name}`, 540, 204, `800 38px ${TF}`, '#fff6de', 'center', 8);
  const im = IMG[heroKey(R.char, R.skin)] || IMG['hero_' + R.char];
  g.fillStyle = radial(g, 290, 520, 10, 300, [[0, 'rgba(255,190,90,.55)'], [1, 'rgba(255,190,90,0)']]); g.fillRect(0, 220, 620, 620);
  if (im) { const h = 520, w = h * im.width / im.height; g.imageSmoothingQuality = 'high'; g.drawImage(im, 290 - w / 2, 262, w, h); }
  T(CHARS[R.char].name, 290, 830, `900 44px ${SF}`, '#fff6de', 'center', 8);
  T(rankOf(R.score), 770, 370, `900 62px ${SF}`, '#ffe39a', 'center', 10);
  const sc = R.score.toLocaleString(); let fs = 150; g.font = `900 ${fs}px ${TF}`; while (g.measureText(sc).width > 470) g.font = `900 ${fs -= 6}px ${TF}`;
  T(sc, 770, 540, `900 ${fs}px ${TF}`, '#ffffff', 'center', 14); T('分', 770, 612, `900 48px ${TF}`, '#ffd36b', 'center', 8);
  if (R.win) { g.save(); g.translate(770, 716); g.rotate(-.07); g.fillStyle = '#c8322a'; rr(g, -165, -48, 330, 92, 16); g.fill(); g.strokeStyle = '#ffd36b'; g.lineWidth = 5; g.stroke(); T('守到天亮', 0, 20, `900 58px ${SF}`, '#fff6de', 'center'); g.restore(); }
  [['擊退', R.kills], ['最高連斬', R.combo], ['撐過', fmtTime(R.t)], ['等級', R.lv]].forEach(([k, v], i) => { const x = 62 + i * 242; g.fillStyle = 'rgba(20,34,42,.9)'; rr(g, x, 868, 230, 132, 20); g.fill(); T(String(v), x + 115, 938, `900 54px ${TF}`, '#ffe39a', 'center'); T(k, x + 115, 980, `700 28px ${TF}`, '#b9c9cb', 'center'); });
  R.w.forEach((w, i) => { const x = 62 + i * 118, ic = wIcon(w.id, w.evo); g.fillStyle = w.evo ? 'rgba(120,40,110,.9)' : 'rgba(20,34,42,.9)'; rr(g, x, 1026, 106, 106, 18); g.fill(); if (ic) g.drawImage(ic.c, x + 9, 1035, 88, 88); if (w.evo) T('★', x + 90, 1054, `900 34px ${TF}`, '#ff9af0', 'center', 5); });
  T('換你守一晚，看你能撐到幾分？', 62, 1212, `900 42px ${TF}`, '#fff6de', 'left', 6);
  T('免費玩，掃右邊就開始', 62, 1262, `700 30px ${TF}`, '#ffd36b'); T('莊老數學教室｜正賦文理', 62, 1302, `700 24px ${TF}`, '#b9c9cb');
  if (qr) { g.imageSmoothingEnabled = false; g.fillStyle = '#fff'; rr(g, 846, 1114, 186, 186, 14); g.fill(); g.drawImage(qr, 853, 1121, 172, 172); }
  return c;
}
let picBlob = null;
$('btnPic').onclick = async () => {
  if (!LR) return; const c = await makeCard(); c.toBlob(b => { picBlob = b; $('picImg').src = c.toDataURL('image/jpeg', .85); $('picBox').classList.add('show'); }, 'image/jpeg', .92);
};
const tr = s => window.I18N ? I18N.conv(s) : s;
$('picClose').onclick = () => $('picBox').classList.remove('show');
$('picShare').onclick = async () => {
  if (!picBlob) return; const f = new File([picBlob], 'night-score.jpg', { type: 'image/jpeg' });
  try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text: tr(`百鬼守夜人 ${LR.score.toLocaleString()} 分，換你！`) + ' ' + GAME_URL }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(picBlob); a.download = 'night-score.jpg'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800); toast('成績圖已存下來');
};
$('btnVs').onclick = async () => {
  if (!LR || !LR.sp) { SP = nightOf(todayN()); afterRunNav(startRun); return; }
  const url = `${GAME_URL}?vs=${LR.sp.n}.${LR.score}`, text = tr(`我在「百鬼守夜人」今晚挑戰拿了 ${LR.score.toLocaleString()} 分，同一關、同一個角色，敢不敢來比？`);
  try { if (navigator.share && IS_TOUCH) { await navigator.share({ text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text + '\n' + url); toast('戰帖複製好了，貼給同學吧！'); } catch (e) { window.prompt(tr('複製這段貼給同學'), text + ' ' + url); }
};
function renderNight() {
  const N = nightOf(todayN()), r = nightRec();
  $('ngInfo').textContent = `${N.S.name.split('・').pop()}・${CHARS[N.char].name}・${N.rule.name}`;
  $('ngBest').textContent = r.plays ? `今天最高\n${r.best.toLocaleString()} 分` : `打一場送\n${150 + Math.min(5, save.nightStreak && save.nightStreak.n === N.n - 1 ? save.nightStreak.c + 1 : 1) * 50} 香油錢`;
  $('ngImg').src = heroSrc(N.char, 'default');
}
function openChallenge() { // 同學傳來的戰帖連結 ?vs=日期序號.分數
  const m = /^(\d{5})\.(\d{1,6})$/.exec(QS.get('vs') || ''); if (!m) return;
  try { history.replaceState(history.state, '', location.pathname); } catch (e) {}
  const n = +m[1], sc = +m[2]; if (n > todayN() + 1 || n < todayN() - 60 || !sc) { toast('這張戰帖過期了，來玩今晚挑戰吧！'); return; }
  const N = nightOf(n); N.target = sc;
  $('vsTxt').innerHTML = `同學守到 <b>${sc.toLocaleString()} 分</b><br>${N.S.name}・${CHARS[N.char].name}<br>規則「${N.rule.name}」：${N.rule.desc}`;
  $('vsImg').src = heroSrc(N.char, 'default'); $('vsBox').classList.add('show');
  $('vsGo').onclick = () => { $('vsBox').classList.remove('show'); SP = N; startRun(); }; $('vsNo').onclick = () => $('vsBox').classList.remove('show');
}
/* ---------- 手機返回鍵：先回上一層，不會一按就離開遊戲 ---------- */
let trapped = false;
function trap() { if (trapped) return; try { history.pushState({ night: 1 }, ''); trapped = true; } catch (e) {} }
addEventListener('popstate', () => {
  if (!trapped) return; trapped = false;
  const md = document.querySelector('.modal.show:not(#stageLoading)');
  if (md && md.id === 'storyBox') { trap(); Story.skip(); return; }
  if (md && md.id === 'noteBox') { trap(); noteShut(); return; }
  if (md && md.id === 'bkBox') { trap(); Story.shut(); return; }
  if (md && md.id === 'quizBox') { trap(); return; } // 答題中不能用返回鍵跳過
  if (md) { if (!md.querySelector('#adSkip')) md.classList.remove('show'); trap(); return; }
  if (G && G.state === 'play') { pauseGame(); trap(); return; }
  if (G && G.state === 'pause') { resumeGame(); trap(); return; }
  if (G && G.state === 'level') { trap(); return; }
  if (!$('scr-title').classList.contains('show')) { goHome(); return; }
  history.back(); // 已經在首頁：真的離開
});

let toastT = 0;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200); }
function confirmBox(title, text, yes) {
  $('cfT').textContent = title; $('cfP').innerHTML = text; $('confirmBox').classList.add('show');
  $('cfYes').onclick = () => { $('confirmBox').classList.remove('show'); yes(); };
  $('cfNo').onclick = () => $('confirmBox').classList.remove('show');
}
function updateCoins() { document.querySelectorAll('.coinTxt').forEach(e => e.textContent = save.coins.toLocaleString()); }

function owns(cid) { return !!save.unlocked[cid] || ent('survivor.full') || ent('survivor.char.' + cid); }
function skinOwned(cid, sk) { const S = SKINS[sk]; if (S && S.sku) return S.only === cid && (!!(save.skinOwn || {})[sk] || ent(S.sku)); return sk === 'default' || (sk === 'gold' && !!save.clears[cid]) || (sk === 'night' && !!(save.skinOwn || {}).night); }

let heroT = 0;
function drawPortrait(cvs, cid, skin, t, locked) {
  const g = cvs.getContext('2d'), s = cvs.width;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, s, s);
  g.fillStyle = radial(g, s / 2, s * .62, 2, s * .5, [[0, locked ? 'rgba(80,80,90,.4)' : 'rgba(255,190,100,.35)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(0, 0, s, s);
  const im = IMG[heroKey(cid, skin)] || IMG['hero_' + cid];
  if (im) {
    let src = im; if (SKIN_TINT[skin]) src = tintCanvas(scaledCanvas(im, im.width, im.height), SKIN_TINT[skin][0], SKIN_TINT[skin][1]);
    const L = lookFor(cid, skin);
    if (L.aura) { g.fillStyle = radial(g, s / 2, s * .5, 2, s * .48, [[0, L.aura + '.55)'], [1, L.aura + '0)']]); g.fillRect(0, 0, s, s); }
    const h = s * .9, w = h * im.width / im.height, bob = Math.sin(t * 2.4) * s * .01;
    g.fillStyle = 'rgba(0,0,0,.4)'; ell(g, s / 2, s * .94, w * .32, s * .03); g.fill();
    g.drawImage(src, s / 2 - w / 2, s * .95 - h + bob, w, h);
    return;
  }
  const k = s / 64;
  g.setTransform(k, 0, 0, k, s / 2, s * .64);
  g.fillStyle = 'rgba(0,0,0,.35)'; ell(g, 0, 16, 13, 4); g.fill();
  drawChar(g, lookFor(cid, skin), t, false, 1);
  g.setTransform(1, 0, 0, 1, 0, 0);
}
function renderStageSel() {
  const max = save.stage || 1; let id = clamp(save.stageSel || 1, 1, STAGES.length);
  const S = stageOf(id), locked = id > max;
  $('stNo').textContent = S.no + (starsOf(id) ? '　' + '★★★'.slice(0, starsOf(id)) + '☆☆☆'.slice(starsOf(id)) : '');
  $('stName').textContent = locked ? '？？？' : S.name;
  $('stBoss').textContent = locked ? `打倒${stageOf(id - 1).no}的王才能解鎖` : (unitOn() ? `主考 ${unitName(S.id)}・王 ${S.boss.name}` : `${S.sub}・王：${S.boss.name}`);
  $('stPrev').disabled = id <= 1; $('stNext').disabled = id >= STAGES.length;
  $('stageSel').classList.toggle('lock', locked);
  const mx = locked ? -1 : diffMax(id), cur = diffOf(id);
  document.querySelectorAll('#diffSel button').forEach((d, i) => { d.classList.toggle('sel', !locked && i === cur); d.classList.toggle('lock', i > mx); d.textContent = DIFF[i].name; d.setAttribute('aria-pressed', i === cur); });
  const b = $('btnStart'); b.disabled = locked; b.textContent = locked ? '尚未解鎖' : '開始守夜';
  if (!locked) { if (stageReady(id)) setStageVisual(id); else ensureStage(id).then(() => { if ((save.stageSel || 1) === id && !G) setStageVisual(id); }); }
}
document.querySelectorAll('#diffSel button').forEach((d, i) => d.onclick = () => { const id = save.stageSel || 1; if (id > (save.stage || 1)) return; if (i > diffMax(id)) { toast(`先過這一關的「${DIFF[i - 1].name}」，才能挑戰${DIFF[i].name}`); return; } save.diff = i; persist(); renderStageSel(); });
$('stPrev').onclick = () => { save.stageSel = clamp((save.stageSel || 1) - 1, 1, STAGES.length); persist(); renderStageSel(); };
$('stNext').onclick = () => { save.stageSel = clamp((save.stageSel || 1) + 1, 1, STAGES.length); persist(); renderStageSel(); };
function refreshTitle() {
  updateCoins(); musicLabel(); renderStageSel(); refreshBadge(); renderNight(); refreshMath(); refreshBook();
  if (ICONS.i_coin) $('icQuest').src = ICONS.i_coin.url;
  const c = CHARS[save.sel];
  $('heroName').textContent = `${c.name}・${c.title}`;
  $('selHeroImg').src = heroSrc(save.sel, save.skinSel[save.sel]);
  if (ICONS.w_wheel) { $('icChar').src = ICONS[`w_${CHARS[save.sel].weapon}`].url; $('icMeta').src = ICONS.m_might.url; }
  $('bestTxt').innerHTML = save.runs ? `最佳紀錄　撐過 ${fmtTime(save.best.time)}・擊退 ${save.best.kills}・Lv ${save.best.level}` : (IS_TOUCH ? '第一次出巡？手指按住畫面拖曳就能移動，攻擊是自動的！' : '第一次出巡？按住滑鼠左鍵（或 WASD）移動，攻擊是自動的！');
  const u = Acc && accReady ? Acc.getUser() : null;
  $('btnAcc').textContent = u ? `${u.name}（登出）` : (Wd < 420 ? '登入' : '登入／雲端存檔');
}
/* ---------- 雲端存檔：兩邊都有進度時讓玩家自己選，不默默蓋掉 ---------- */
function applyCloudSave(data) { // 套用雲端那份（玩家選「用雲端的」）
  if (!data || data.v !== 1) return false;
  save = migrateSave(Object.assign(defSave(), data)); selChar = save.sel; cloudHold = false;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
  if (!G) { setStageVisual(save.stageSel || 1); const cur = SCREENS.find(n => $('scr-' + n).classList.contains('show')) || 'title'; showScreen(cur); }
  updateCoins();
  return true;
}
const saveFinger = sv => JSON.stringify([sv.coins || 0, sv.meta || {}, Object.keys(sv.unlocked || {}).sort(), Object.keys(sv.stageClears || {}).sort(), sv.runs || 0, Object.keys(sv.skinOwn || {}).sort()]);
function saveSummary(sv) {
  const clears = Object.keys(sv.stageClears || {}).filter(k => sv.stageClears[k]).length;
  return `過關 <b>${clears}</b> 關・出巡 <b>${Math.max(sv.runs || 0, (sv.stats && sv.stats.runs) || 0)}</b> 次・香油錢 ${(sv.coins || 0).toLocaleString()}・角色 ${Object.keys(sv.unlocked || {}).length} 位`;
}
const fmtWhen = t => { if (!t) return '時間不明'; const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`; };
function askSync(localSv, cloudSv, cloudMeta) { // 回傳 'cloud' | 'local' | 'cancel'
  return new Promise(res => {
    $('syLocal').innerHTML = saveSummary(localSv);
    $('syCloud').innerHTML = saveSummary(cloudSv) + `<br><small>${(cloudMeta && cloudMeta.device) || '另一台裝置'}　${fmtWhen((cloudMeta && cloudMeta.updatedAt) || cloudSv.updatedAt)}</small>`;
    const box = $('syncBox'); box.classList.add('show');
    const done = c => { box.classList.remove('show'); res(c); };
    $('syUseCloud').onclick = () => done('cloud'); $('syUseLocal').onclick = () => done('local'); $('syLater').onclick = () => done('cancel');
  });
}
// 登入後（或開遊戲時已經是登入狀態）檢查雲端
function syncWithCloud(fromLogin) {
  return Acc.loadCloudInfo().then(info => {
    const cloud = info && info.data && info.data.v === 1 ? info.data : null, lp = progressOf(save);
    if (!cloud) { if (lp > 0 || fromLogin) persist(true); if (fromLogin) toast('登入成功，已把這台的進度存到雲端'); return; }
    const cp = info.progress != null ? info.progress : progressOf(cloud);
    if (lp === 0) { applyCloudSave(cloud); toast('已載入雲端存檔'); return; }      // 新裝置沒進度：直接載回雲端
    if (cp === lp && saveFinger(cloud) === saveFinger(save)) { // 兩份其實一樣：不用問
      persist(true); if (fromLogin) toast('登入成功，存檔已同步'); return;
    }
    return askSync(save, cloud, info).then(c => {
      if (c === 'cloud') { applyCloudSave(cloud); toast('已改用雲端的進度'); }
      else if (c === 'local') { cloudHold = false; Promise.resolve(Acc.saveCloud(save, { progress: lp, force: true })).then(() => toast('已用這台的進度蓋過雲端（舊的雲端存檔有留備份）')); }
      else { cloudHold = true; toast('先不同步：這次不會上傳，下次登入會再問你'); }
    });
  });
}
$('btnAcc').onclick = () => {
  if (Acc && !accReady && accInitP) { toast('連線中…'); accInitP.then(() => $('btnAcc').click()); return; }
  if (!Acc || !accReady) { toast('帳號系統尚未就緒'); return; }
  if (Acc.getUser()) { Acc.logout().then(() => { cloudHold = false; toast('已登出'); refreshTitle(); }); return; }
  Acc.login().then(() => syncWithCloud(true)).then(() => refreshTitle()).catch(e => toast('登入失敗：' + (e && e.message || e)));
};

let selChar = save.sel;
function renderChars() {
  updateCoins();
  const grid = $('charGrid'); grid.innerHTML = '';
  CHAR_IDS.forEach(cid => {
    const c = CHARS[cid], own = owns(cid);
    const d = document.createElement('button'); d.className = 'cc' + (cid === selChar ? ' sel' : '') + (own ? '' : ' lock');
    const cvs = mk(160, 160); drawPortrait(cvs, cid, save.skinSel[cid] || 'default', 0, !own);
    d.appendChild(cvs);
    d.insertAdjacentHTML('beforeend', `<div class="nm">${c.name}</div><div class="tt">${c.title}</div>${own ? '' : `<div class="lk">${c.price.toLocaleString()}</div>`}`);
    d.onclick = () => { selChar = cid; if (owns(cid)) { save.sel = cid; persist(); } renderChars(); };
    grid.appendChild(d);
  });
  const c = CHARS[selChar], own = owns(selChar);
  let html = `<div><b>${c.name}</b>・${c.title}</div><div style="color:#c5d3d2">${c.desc}</div>
    <div>初始武器：<b>${W[c.weapon].name}</b></div><div>特性：<b>${c.bonus}</b><span class="nw">　血量 ${c.hp}</span></div>
    <div>必殺技：<b>${ULT[selChar].name}</b>　${ULT[selChar].desc}</div>`;
  if (own) {
    html += `<div class="skins">` + skinsFor(selChar).map(sk => {
      const o = skinOwned(selChar, sk), cur = (save.skinSel[selChar] || 'default') === sk;
      return `<button class="skin${cur ? ' sel' : ''}" data-skin="${sk}"><i style="background:${SKINS[sk].col || c.look.outfit}"></i>${SKINS[sk].name}${o ? '' : '🔒'}</button>`;
    }).join('') + `</div>`;
  } else {
    html += `<div class="acts"><button class="btn small gold" id="btnUnlockCoin" ${save.coins >= c.price ? '' : 'disabled'}>用 ${c.price.toLocaleString()} 香油錢解鎖</button></div>`;
  }
  $('charDet').innerHTML = html;
  if (!own) {
    $('btnUnlockCoin').onclick = () => { if (save.coins < c.price) return; save.coins -= c.price; save.unlocked[selChar] = true; save.sel = selChar; persist(true); toast(`${c.name} 加入守夜！`); renderChars(); };
  } else {
    document.querySelectorAll('[data-skin]').forEach(b => b.onclick = () => {
      const sk = b.dataset.skin;
      if (skinOwned(selChar, sk)) { save.skinSel[selChar] = sk; persist(); renderChars(); }
      else if (sk === 'gold') toast('用這個角色通關一次就能解鎖金身');
      else if (SKINS[sk].sku) { // 換衣服造型：香油錢夠就用香油錢，不夠就付費
        const S = SKINS[sk], done = () => { save.skinSel[selChar] = sk; persist(true); renderChars(); };
        if (save.coins >= S.price) confirmBox('解鎖造型', `用 <b>${S.price.toLocaleString()}</b> 香油錢解鎖「${CHARS[selChar].name}・${S.name}」？`, () => { save.coins -= S.price; (save.skinOwn = save.skinOwn || {})[sk] = true; toast(`解鎖「${S.name}」造型！`); done(); });
        else toast(`存到 ${S.price.toLocaleString()} 香油錢就能解鎖「${S.name}」`);
      }
      else if (save.coins >= 2000) confirmBox('解鎖造型', '用 <b>2,000</b> 香油錢解鎖「夜光」？全部角色都能用。', () => { save.coins -= 2000; (save.skinOwn = save.skinOwn || {}).night = true; save.skinSel[selChar] = 'night'; toast('解鎖「夜光」造型！'); persist(true); renderChars(); });
      else toast('存到 2,000 香油錢就能解鎖夜光造型');
    });
  }
}

function renderMeta() {
  updateCoins();
  const box = $('metaList'); box.innerHTML = '';
  META.forEach(m => {
    const l = save.meta[m.id] || 0, maxed = l >= m.max, cost = metaCost(m, l);
    const d = document.createElement('div'); d.className = 'item';
    d.innerHTML = `<img src="${ICONS['m_' + m.id].url}" alt=""><div class="tx"><div class="nm">${m.name}</div><div class="ds">${l ? '現在：' + m.info(l) : ''}${l && !maxed ? '<br>' : ''}${maxed ? '' : '下一級：' + m.info(l + 1)}</div>
      <div class="pips">${Array.from({ length: m.max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div></div>
      <button class="btn small ${maxed ? '' : 'gold'}" ${maxed || save.coins < cost ? 'disabled' : ''}>${maxed ? '已滿' : save.coins < cost ? `還差<br>${(cost - save.coins).toLocaleString()}` : `<i class="coin"></i>${cost.toLocaleString()}`}</button>`;
    d.querySelector('button').onclick = () => { if (maxed || save.coins < cost) return; save.coins -= cost; save.meta[m.id] = l + 1; persist(true); renderMeta(); };
    box.appendChild(d);
  });
}

/* =========================================================
 *  效能監控（自動降畫質）
 * ========================================================= */
let fpsAcc = 0, fpsN = 0, fpsShow = 60, slowTime = 0, hz = 0; // hz：選單裡量到的更新率（iPhone 省電模式只有 30，不能當成卡）
function perfMon(dt) {
  fpsAcc += dt; fpsN++;
  if (fpsAcc >= .5) {
    fpsShow = Math.round(fpsN / fpsAcc);
    if (G && G.state === 'play') {
      const full = clamp(hz || 60, 30, 60);
      if (fpsShow < full * .85) slowTime += fpsAcc * (fpsShow < full * .6 ? 2 : 1); else slowTime = Math.max(0, slowTime - fpsAcc);
      if (slowTime > 1.4 && (quality > 0 || (!lowRes && fpsShow < full * .6))) {
        if (quality > 0) quality--; else lowRes = true; slowTime = 0; resize(); console.info('[效能] 自動降畫質 →', quality);
        if (!DEBUG) try { localStorage.setItem(Q_KEY, JSON.stringify({ q: quality, low: lowRes, at: Date.now() })); } catch (e) {}
      }
    } else if (covered && !G) hz = Math.max(hz, fpsShow);
    fpsAcc = 0; fpsN = 0;
  }
}

/* =========================================================
 *  主迴圈
 * ========================================================= */
let last = performance.now();
let covered = false, coverN = 0; // 選單、升級、暫停、劇情會整個蓋住戰場：底下不用一直重畫，省電也不發燙
function frame(now) {
  if (now - last < 9.5 && now >= last) { requestAnimationFrame(frame); return; } // 120／144Hz 手機：隔一格畫，避免發燙降速
  let dt = (now - last) / 1000; last = now;
  syncUltBtn();
  if (dt < 0) dt = 0; if (dt < .5) perfMon(dt); // 用真實時間算，慢的機器才會馬上降畫質
  if (dt > .15) dt = .15; const sub = Math.ceil(dt / .05) || 1; // 掉格時拆成小步補算，遊戲時間不會變慢
  if (G && G.state === 'play') {
    if (G.hitstop > 0) G.hitstop -= dt;
    else { const n = G.timeScale || 1; let k = 1; if (G.slow > 0) { k = 1 - .75 * Math.min(1, G.slow / SLOW_MAX * 1.4); G.slow -= dt; } for (let i = 0; i < n * sub && G.state === 'play'; i++) update(dt * k / sub); }
  }
  const cv0 = covered || (typeof Story !== 'undefined' && Story.open), still = G && G.state === 'quiz';
  if (cv0 || still) { if (coverN++ % (cv0 ? 30 : 6) === 0) render(dt); } else { coverN = 0; render(dt); }
  if (covered && !G && !document.getElementById('loader')) warmUp(ctx);
  requestAnimationFrame(frame);
}

/* 暖機：圖片第一次畫到畫面上，手機才會真的解圖，開打時就會頓一下。趁還在主選單，每格先畫幾張 */
let warmQ = null, warmKey = '';
function warmUp(g) {
  const key = String(save.stageSel || 1) + (stageReady(save.stageSel || 1) ? 'y' : 'n');
  if (warmKey !== key) {
    warmKey = key; if (!numA) buildNum(); const S = stageOf(save.stageSel || 1), l = [numA.c], add = o => { if (!o) return; if (Array.isArray(o)) o.forEach(add); else ['c', 'f', 'cL', 'fL'].forEach(k => o[k] && l.push(o[k])); };
    ENEMY_IDS.forEach(k => add(ESPR[k])); add(BOSS_SPR[S.id]); S.props.forEach(p => add(PROP_SPR[p])); add(heroSprite(save.sel, save.skinSel[save.sel] || 'default')); Object.values(MISC).forEach(add); SYM.forEach(add); Object.values(FXI).forEach(o => o && l.push(o.c || o)); Object.values(ICONS).forEach(add);
    warmQ = [...new Set(l)].filter(o => o && o.width);
  }
  if (!warmQ.length) return; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = .01; for (let i = 0; i < 3 && warmQ.length; i++) try { g.drawImage(warmQ.pop(), 0, 0, 8, 8); } catch (e) {} g.globalAlpha = 1;
}

/* =========================================================
 *  啟動
 * ========================================================= */
function boot() {
  resize(); buildEnemySprites(); buildMiscSprites(); buildBackground(); buildDecor(); buildIcons(); buildFog();
  if (!owns(save.sel)) save.sel = 'azhe';
  selChar = save.sel;
  if (!DEBUG) PlayLog.open(); // 本機試玩紀錄：這天開了幾次
  loadAssets(f => { $('loadBar').style.width = Math.round(f * 100) + '%'; $('loadTxt').textContent = `載入美術素材 ${Math.round(f * 100)}%`; }).then(() => {
    applyImageArt();
    showScreen('title'); Music.play('title'); openChallenge();
    const ld = $('loader'); ld.style.opacity = 0; setTimeout(() => ld.remove(), 450);
  });
  requestAnimationFrame(frame);
  if (Acc) {
    accInitP = Promise.resolve(Acc.init({ gameId: 'survivor' })).then(() => {
      accReady = true;
      if (Acc.onChange) Acc.onChange(() => { if ($('scr-title').classList.contains('show')) refreshTitle(); });
      // 平常存檔時遇到別台裝置改過雲端：用遊戲自己的選擇畫面；選「用雲端的」就套進遊戲
      if (Acc.onSaveConflict) Acc.onSaveConflict(info => askSync(info.local.data || save, (info.cloud && info.cloud.data) || {}, info.cloud).then(c => { if (c === 'cancel') cloudHold = true; return c; }));
      if (Acc.onCloudRestore) Acc.onCloudRestore(data => { applyCloudSave(data); toast('已改用雲端的進度'); });
      if (Acc.getUser() && Acc.loadCloudInfo) syncWithCloud(false).catch(e => console.warn('雲端同步失敗', e));
      refreshTitle();
    }).catch(e => console.warn('GameAccount 初始化失敗', e));
  }
  window.__survivor = { get G() { return G; }, night: { nightOf, todayN, RULES, scoreNow, makeCard, set SP(v) { SP = v; }, get LR() { return LR; } }, joyRef: joy, pauseGame, resumeGame, quitRun: () => $('btnQuit').click(), resize, SAVE_KEY, sim: { enemies, pickups, ebul, applyChoice, buildChoices, renderChoices: l => { G.state = 'level'; renderChoices(l); showScreen('level'); }, C, castC, cardArt, castUlt, update, dexCats, dexGift, decorAt, dexNews, noteShow, dexOpen, META, metaCost, EVO, W, P, CHARS, STAGES, ULT, stageOf }, step: n => { for (let i = 0; i < n; i++) if (G && G.state === 'play') update(1 / 60); render(1 / 60); }, music: () => ({ current: Music.current, playing: Music.playing, on: Music.on(), ac: AC && AC.state }), lvUp: () => gainXp(G.xpNeed - G.xp + .01), give: (id, lv, evo) => { let w = G.weapons.find(x => x.id === id); if (!w) w = addWeapon(id); w.lv = lv; w.evo = !!evo; w.s = wStats(w); }, setPassives: o => { G.passives = o; recalc(); }, end: w => endRun(w), save: () => save, startRun, stage: n => { save.stage = Math.max(save.stage || 1, n); save.stageSel = n; persist(); if ($('scr-title').classList.contains('show')) renderStageSel(); }, spawnEnemy, setQuality: q => { quality = q; resize(); },
    bench(frames, fill, noRender) { // 效能測試：同步跑 frames 幀，回傳每幀平均毫秒
      if (!G) startRun(true);
      if (fill) { for (let i = 0; i < fill; i++) { const [x, y] = spawnRingPos(); spawnEnemy(pickType(rnd() * 10), G.p.x + (x - G.p.x) * rand(.2, 1), G.p.y + (y - G.p.y) * rand(.2, 1), false); } }
      const t0 = performance.now(); let tu = 0;
      for (let i = 0; i < frames; i++) { const a = performance.now(); if (G.state === 'play') { // 簡易機器人：遠離附近怪物、撿經驗
          let fx2 = 0, fy2 = 0; const P0 = G.p;
          for (const e of enemies.list) { const dx = P0.x - e.x, dy = P0.y - e.y, d2 = dx * dx + dy * dy; if (d2 < 200 * 200) { const w = (e.type === 'boss' ? 6 : 1) / (d2 + 50); fx2 += dx * w; fy2 += dy * w; } }
          for (const b of ebul.list) { const dx = P0.x - b.x, dy = P0.y - b.y, d2 = dx * dx + dy * dy; if (d2 < 120 * 120) { fx2 += dx * 3 / (d2 + 30); fy2 += dy * 3 / (d2 + 30); } }
          const fl = Math.hypot(fx2, fy2); const ang = i / 400;
          let mx = Math.cos(ang) * .3, my = Math.sin(ang) * .3;
          let best = null, bd = 380 * 380; for (const o of pickups.list) { const dx = o.x - P0.x, dy = o.y - P0.y, d2 = dx * dx + dy * dy; if (d2 < bd) { bd = d2; best = o; } }
          if (best) { const d = Math.sqrt(bd) || 1; mx += (best.x - P0.x) / d * .9; my += (best.y - P0.y) / d * .9; }
          if (fl > .004) { const ux = fx2 / fl, uy = fy2 / fl, k2 = Math.min(1, fl * 60); mx = mx * .3 + (-uy * .55 + ux * .9) * (1 + k2); my = my * .3 + (ux * .55 + uy * .9) * (1 + k2); } // 繞著怪群走（像真人風箏）
          const ml = Math.hypot(mx, my) || 1; joy.active = true; joy.mode = 'touch'; joy.dx = mx / ml; joy.dy = my / ml;
        } if (G.state === 'level') $('cards').children[0].click(); if (G.state === 'play') update(1 / 60); tu += performance.now() - a; if (!noRender) render(1 / 60); }
      joy.active = false; joy.dx = joy.dy = 0;
      const tot = performance.now() - t0;
      return { msPerFrame: +(tot / frames).toFixed(2), updateMs: +(tu / frames).toFixed(2), enemies: enemies.list.length, projs: projs.list.length, pickups: pickups.list.length, parts: parts.list.length, state: G.state, dpr: DPR, canvas: cv.width + 'x' + cv.height };
    } };
}
boot();
})();
