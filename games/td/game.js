'use strict';
/* 正賦守城戰：塔防。邏輯座標固定 8 欄 × 13 列（直式），橫式畫面只在繪製時把 x、y 對調。 */
const $=i=>document.getElementById(i),W=8,H=13,TAU=Math.PI*2,rnd=(a=1,b=0)=>b+Math.random()*(a-b);

/* ---------- 資料 ---------- */
// lv: [攻擊, 間隔秒, 射程(格), 花費（只有第一隻要買）, 其他]；兩隻一樣的合成下一階，第四階是莊老
const TOWERS={
 sprout:{n:'角角芽',d:'便宜、射得快',el:'n',lv:[[9,.5,2.3,50],[21,.48,2.5],[48,.44,2.8],[42,.36,3.2]]},
 drop:{n:'未知滴',d:'水系，讓敵人變慢',el:'w',lv:[[6,.9,2.2,70,.35],[13,.85,2.4,0,.45],[28,.8,2.7,0,.55],[85,.75,3.1,0,.7]]},
 fox:{n:'零火狐',d:'火系，範圍爆炸',el:'f',lv:[[17,1.1,2.2,100,.95],[40,1.05,2.4,0,1.1],[92,1,2.7,0,1.3],[210,.95,3.1,0,1.8]]},
 bunny:{n:'骰骰兔',d:'閃電連跳多隻',el:'n',lv:[[15,1,2.4,120,3],[34,.95,2.6,0,4],[74,.9,2.9,0,6],[165,.85,3.3,0,10]]},
 xuanwu:{n:'玄武龜',d:'替旁邊夥伴加攻擊',el:'n',lv:[[8,1.4,1.6,110,.2],[18,1.4,1.75,0,.35],[40,1.3,2.3,0,.5],[120,1.2,2.9,0,.8]]},
 baihu:{n:'白虎',d:'超遠狙擊，打穿石頭',el:'n',lv:[[62,2.2,3.8,150],[150,2.1,4.2],[350,2,4.8],[820,1.9,5.6]]},
 lao:{n:'莊老',d:'丟數學符號，每次效果都不同',el:'n',lv:[[14,.9,2.4,90,.04],[32,.86,2.6,0,.06],[72,.82,2.9,0,.08],[165,.78,3.4,0,.12]]},
 /* 隱藏夥伴：打贏「藍白拖之夜」才會出現；其他＝飛行寬度 */
 flip:{n:'藍白拖',d:'飛出去再飛回來，來回打兩次',el:'n',hid:1,lv:[[16,1.3,2.6,130,.5],[36,1.25,2.8,0,.55],[82,1.2,3.1,0,.6],[92,1.1,3.6,0,.7]]}};
const TK=()=>Object.keys(TOWERS).filter(k=>!TOWERS[k].hid||sv.fl);
/* 第四階：六種屬性莊老；莊老自己的合成路線是小孩→學生→成年→老年 */
const ZF={sprout:['青葉莊老','一次射三發，射速最快','每天進步一點點，就會長成大樹！'],drop:['寒冰莊老','大片水花減速 70%，還會凍住小怪','先冷靜，答案就看得見。'],fox:['火焰莊老','大爆炸，打中後繼續燃燒','把不會的題目，一題一題燒光！'],bunny:['雷電莊老','閃電連跳 10 隻，還會電暈小怪','靈感來了，像閃電一樣快！'],xuanwu:['軍師莊老','旁邊夥伴攻擊 +80%、攻速 +25%，每波多 45 金幣','先看清題目，再出手。'],baihu:['白虎莊老','打魔王和石頭加 80%，旁邊的也受傷','看準重點，一擊就中！'],lao:['老年莊老','一次丟兩個符號，效果最強','教了一輩子，最厲害的還是你們。'],flip:['藍白拖莊老','一次飛三隻，來回打還會把怪物拍退','拖鞋不只用來穿，方法也不只一種！']};
const LAO=['小孩莊老','學生莊老','成年莊老','老年莊老'],nameOf=(k,l)=>k=='lao'?LAO[l]:l==3?ZF[k][0]:TOWERS[k].n+['','・二階','・三階'][l];
const OPS={plus:'＋ 傷害加倍',sqrt:'√ 讓敵人變慢',times:'× 連打',div:'÷ 扣掉一部分血量'};
/* 親手丟的道具：dm 傷害（以當波小怪血量為 1）、bs 對魔王扣最大血量的比例、r 範圍、cd 冷卻秒數 */
const THROW={chalk:{n:'粉筆',d:'丟中一隻，頭暈 1.5 秒',cd:10,r:.3,dm:.6,bs:.004,ic:'#ffd3e2'},eraser:{n:'板擦',d:'一片粉筆灰，裡面的怪物走很慢',cd:28,r:1.5,dm:.3,bs:.005,ic:'#fff6dc'},slipper:{n:'藍白拖',d:'大力一拍，整群打退',cd:45,r:1.25,dm:1.3,bs:.015,ic:'#8fc4ff'}};
const OUCH={chalk:'那是我的粉筆！',eraser:'咳咳……誰丟板擦？',slipper:'我的藍白拖怎麼在你們那裡！'};
/* 能力點：每場開局 3 點，答對 10 題再送 1 點；攻擊、範圍各最多 5 點，只算這一場。ABK＝因此怪物加硬的倍率 */
const ABM=5,ABS=3,ABQ=10,ABV={a:.06,r:.08};let ABK=1.08;const ABH=1.3;
const abFull=g=>g.pa.a>=ABM&&g.pa.r>=ABM,abOn=g=>!g.S.daily&&!g.nab;
function abAdd(g,k){if(g.pt<=0||g.pa[k]>=ABM)return false;g.pt--;g.pa[k]++;return true}
function abAuto(g){let n=0;while(g.pt>0&&!abFull(g)&&abAdd(g,g.pa.r<g.pa.a?'r':g.pa.a<ABM?'a':'r'))n++;return n}
function abGain(g){if(!abOn(g)||g.right%ABQ)return;if(g.pt+g.pa.a+g.pa.r>=ABM*2){g.gold+=30;float(g,3.5,4.2,'能力已滿，金幣 +30','#ffd95a')}else{g.pt++;float(g,3.5,4.2,`答對 ${g.right} 題！能力點 +1`,'#7dffea')}}
const far=g=>.03*g.tr.rng+.08*g.pk.rng+ABV.r*g.pa.r;
const reach=t=>TOWERS[t.k].lv[t.l][2]*(1+far(t.G));
const AIM=['最前面','血最多','血最少'];
/* 每三波一次的三選一強化（只算這一局） */
const PERK={atk:['火力全開','全隊攻擊 +12%','fox3'],rng:['千里眼','全隊範圍 +8%','baihu3'],spd:['手感來了','全隊攻速 +10%','bunny3'],crit:['靈光一閃','每次攻擊多 8% 機會變 2.5 倍','sprout3'],coin:['零用錢加倍','打倒敵人金幣 +20%','coin'],gold:['紅包','馬上拿一筆金幣','coin'],life:['修好教室','正賦血量 +25','npc_owl'],
 f:['火系專精','零火狐攻擊 +35%','fox3'],w:['水系專精','未知滴攻擊 +35%，減速更久','drop3'],bolt:['雷系專精','骰骰兔攻擊 +35%','bunny3'],boss:['魔王剋星','打魔王傷害 +20%','hat_crown'],cd:['精神百倍','技能冷卻少 15%','tr_girl_go']};
/* 星星換的永久強化：第 1、2、3 級各花 1、2、3 顆星 */
const TR={atk:['殺傷力','全隊攻擊 +4%'],rng:['範圍','全隊範圍 +3%'],gold:['零用錢','開局金幣 +20'],life:['血量','正賦血量 +10'],cd:['技能','技能冷卻 -8%']};
const ELITE={guard:['護盾','#ffe08a'],rush:['衝刺','#ff6b5d'],regen:['回血','#7ee081']};
const FOES={
 imp:{n:'粗心小鬼',hp:1,sp:.95,w:1,h:.85},
 wisp:{n:'恍神火',hp:.65,sp:1.65,w:.9,h:.8},
 paper:{n:'抄錯紙人',hp:1.1,sp:1,w:1.6,h:.95},
 drowned:{n:'拖延水怪',hp:2.4,sp:.7,w:2.4,h:1},
 stone:{n:'段考壓力石',hp:3.4,sp:.55,w:3.4,h:1.1},
 /* 數學怪物：m＝本領，c＝剋制方法 */
 exam:{n:'考卷怪',hp:1.6,sp:.85,w:1.7,h:1.1,m:'分數越高越難打',c:'答對一題，場上每張考卷怪都掉一大截血'},
 geo:{n:'幾何怪',hp:1.5,sp:.75,w:2,h:1.12,m:'外殼要挨 5 下才會破',c:'用角角芽、骰骰兔連打破殼；白虎可以直接穿透'},
 alg:{n:'代數怪',hp:1.4,sp:.8,w:1.9,h:1.08,m:'會「移項」往前跳',c:'用未知滴減速，牠就跳不起來'},
 dice:{n:'機率怪',hp:1.05,sp:.95,w:1.8,h:1.05,m:'三次裡面會閃過一次',c:'多放幾隻夥伴，打的次數越多越準'},
 func:{n:'函數怪',hp:1.1,sp:1,w:1.6,h:1.12,m:'速度像波浪，忽快忽慢',c:'放在轉彎處，等牠變慢再集火'},
 stat:{n:'統計怪',hp:1.9,sp:.65,w:2.3,h:1.15,m:'把旁邊怪物的血量拉成平均',c:'優先打倒牠，別讓牠替同伴補血'}};
const MATH=Object.keys(FOES).slice(5),DEX={imp:'最常見，一大群一起來',wisp:'跑得很快，用未知滴減速',paper:'打倒後會分裂成兩隻小鬼',drowned:'會慢慢回血，要一口氣打倒',stone:'又硬又慢，白虎最會對付'};
const Z=['這題我上課講過！','觀念要對，數學不難！','考卷發下去——','同學，上台寫！','不要用背的！'];
const STAGES=[
 {n:'新手森林',s:'粗心小鬼來襲',bg:'forest',road:['#8a6a3f','#d2ad73'],pr:['prop_bamboo','prop_rocks','prop_ny_flower'],waves:7,mul:2.55,gold:230,
  path:[[[1,-1],[1,3],[6,3],[6,7],[1,7],[1,10],[5,10],[5,12]]],boss:{k:'boss_forest',n:'懶惰樹王',hp:36,sk:['summon']}},
 {n:'深海教室',s:'恍神火跑得很快',bg:'sea',road:['#2a5a68','#e0cf9a'],pr:['prop_rocks','prop_ny_pillar'],waves:8,mul:5.78,gold:240,
  path:[[[6,-1],[6,2],[1,2],[1,5],[6,5],[6,8],[2,8],[2,11],[5,11],[5,12]]],boss:{k:'boss_sea',n:'分心章魚',hp:44,sk:['seal','summon']}},
 {n:'雷雲古堡',s:'抄錯紙人會分裂',bg:'storm',road:['#2f2058','#a596cf'],pr:['prop_mo_lamp','prop_rocks'],waves:9,mul:6.05,gold:260,
  path:[[[3,-1],[3,2],[6,2],[6,6],[1,6],[1,10],[6,10],[6,12]]],boss:{k:'boss_storm',n:'急躁獅王',hp:52,sk:['haste','seal']}},
 {n:'火山試煉',s:'兩條路同時進攻',bg:'volcano',road:['#2b1210','#8e6a5c'],pr:['prop_rocks'],waves:10,mul:6.4,gold:300,
  path:[[[1,-1],[1,4],[6,4],[6,9],[3,9],[3,12]],[[6,-1],[6,9],[3,9],[3,12]]],boss:{k:'boss_volcano',n:'熬夜火龍',hp:56,sk:['summon','seal','haste']}},
 {n:'天宮大考',s:'段考壓力石很硬',bg:'sky',road:['#8b5b34','#f4dfb0'],pr:['prop_bj_tree','prop_ny_flower'],waves:10,mul:7.26,gold:320,
  path:[[[1,-1],[1,6],[4,6],[4,9],[1,9],[1,11],[5,11],[5,12]],[[6,-1],[6,3],[4,3],[4,9],[1,9],[1,11],[5,11],[5,12]]],boss:{k:'boss_sky',n:'大考麒麟',hp:70,sk:['shield','seal','summon']}},
 {n:'最終關：莊老',s:'大魔王親自出考卷',bg:'class',img:'s5',road:['#6d4a2a','#d9b27c'],pr:['prop_s_board','prop_s_exam'],waves:12,mul:6.72,gold:360,fin:1,
  path:[[[3,-1],[3,1],[6,1],[6,4],[1,4],[1,7],[6,7],[6,10],[3,10],[3,12]]],boss:{k:'zhuang',n:'大魔王 莊老',hp:125,z:1,sk:['quiz','seal','summon','haste'],q:'「想贏過老師？先把觀念弄懂！」'}},
 {n:'隱藏關：莊老・熱雪',s:'一半是火，一半是雪',bg:'snow',img:'s6',road:['#4b2a2a','#b5a6a6'],pr:['prop_s_fire','prop_s_ice'],waves:12,mul:7,gold:420,fin:1,hid:1,
  path:[[[1,-1],[1,2],[6,2],[6,5],[3,5],[3,8],[6,8],[6,10],[1,10],[1,12]],[[6,-1],[6,5],[3,5],[3,8],[6,8],[6,10],[1,10],[1,12]]],boss:{k:'zhuang_mix',n:'莊老・熱雪',hp:170,z:2,sk:['seal','quiz','summon','haste'],q:'「熱的時候怕水，雪的時候怕火。記好了！」'}},
 {n:'無盡補考',s:'沒有終點，看你撐到第幾波',bg:'night',img:'s7',road:['#5b3f7a','#cdb6ea'],pr:['prop_s_book','prop_s_hour'],waves:Infinity,mul:3.42,gold:320,fin:1,end:1,
  path:[[[1,-1],[1,2],[6,2],[6,5],[1,5],[1,8],[6,8],[6,11],[3,11],[3,12]]],boss:{k:'boss_storm',n:''}},
 /* 第二章「宜蘭打通關」：12 鄉鎮。num＝怪物數量倍率（血量與金幣會跟著分攤），tier＝怪物種類階段 */
 {n:'員山・望龍埤',town:'員山',gift:'魚丸米粉',s:'湖邊的小鬼成群結隊',bg:'lake',img:'s8',pr:['prop_s_lotus','prop_s_pavi'],waves:7,mul:5.88,gold:250,num:1.3,tier:0,
  path:[[[6,-1],[6,3],[2,3],[2,6],[6,6],[6,10],[3,10],[3,12]]],boss:{k:'butterfly3',n:'發呆湖精靈',hp:36,sk:['summon']}},
 {n:'三星・蔥田',town:'三星',gift:'三星蔥',s:'恍神火在蔥田裡亂竄',bg:'field',img:'s9',pr:['prop_s_leek','prop_s_crow'],waves:7,mul:7.31,gold:255,num:1.6,tier:1,
  path:[[[1,-1],[1,2],[5,2],[5,5],[1,5],[1,8],[5,8],[5,12]]],boss:{k:'boss_forest',n:'懶得動樹王',hp:40,sk:['summon']}},
 {n:'冬山・冬山河',town:'冬山',gift:'素馨茶',s:'順著河道一路衝下來',bg:'river',img:'s10',pr:['prop_s_dragon','prop_s_tea'],waves:8,mul:5.93,gold:265,num:1.5,tier:1,
  path:[[[4,-1],[4,2],[1,2],[1,6],[6,6],[6,10],[2,10],[2,12]]],boss:{k:'jelly3',n:'拖拖拉拉水母',hp:44,sk:['seal','summon']}},
 {n:'五結・傳統藝術中心',town:'五結',gift:'傳統童玩',s:'兩邊同時進場，看好戲',bg:'craft',img:'s11',pr:['prop_s_house','prop_s_top'],waves:8,mul:7.22,gold:290,num:1.9,tier:2,
  path:[[[1,-1],[1,3],[4,3],[4,7],[1,7],[1,10],[4,10],[4,12]],[[6,-1],[6,3],[4,3],[4,7],[1,7],[1,10],[4,10],[4,12]]],boss:{k:'boss_storm',n:'搶快舞獅王',hp:48,sk:['haste','summon']}},
 {n:'宜蘭市・幾米公園',town:'宜蘭市',gift:'牛舌餅',s:'紙人會分裂，越打越多',bg:'city',img:'s12',pr:['prop_s_case','prop_s_train'],waves:9,mul:6.83,gold:290,num:1.7,tier:2,
  path:[[[3,-1],[3,2],[6,2],[6,5],[1,5],[1,9],[5,9],[5,12]]],boss:{k:'boss_volcano',n:'粗心大意火龍',hp:52,sk:['haste','seal']}},
 {n:'壯圍・沙丘',town:'壯圍',gift:'哈密瓜',s:'拖延水怪從海邊爬上來',bg:'sand',img:'s13',pr:['prop_s_drift','prop_s_melon'],waves:9,mul:7.06,gold:300,num:1.85,tier:3,
  path:[[[6,-1],[6,2],[3,2],[3,5],[6,5],[6,8],[1,8],[1,12]]],boss:{k:'dragon3',n:'火氣很大沙龍',hp:54,sk:['summon','haste']}},
 {n:'蘇澳・南方澳漁港',town:'蘇澳',gift:'南方澳鯖魚',s:'兩條航道同時靠岸',bg:'harbor',img:'s14',pr:['prop_s_boat','prop_s_fish'],waves:9,mul:4.86,gold:320,num:2,tier:3,
  path:[[[1,-1],[1,4],[3,4],[3,8],[1,8],[1,10],[4,10],[4,12]],[[6,-1],[6,10],[4,10],[4,12]]],boss:{k:'boss_sea',n:'漏寫單位章魚',hp:56,sk:['seal','summon']}},
 {n:'礁溪・溫泉',town:'礁溪',gift:'溫泉番茄',s:'熱氣裡什麼都看不清楚',bg:'spring',img:'s15',pr:['prop_s_tub','prop_s_tomato'],waves:10,mul:6.84,gold:320,num:2,tier:3,
  path:[[[2,-1],[2,3],[6,3],[6,7],[2,7],[2,10],[5,10],[5,12]]],boss:{k:'zhuque3',n:'三分鐘熱度鳥',hp:62,sk:['haste','summon','seal']}},
 {n:'頭城・龜山島',town:'頭城',gift:'芋冰',s:'壓力石像海浪一波一波來',bg:'isle',img:'s16',pr:['prop_s_turtle','prop_s_surf'],waves:10,mul:6.17,gold:330,num:2.1,tier:4,
  path:[[[5,-1],[5,2],[1,2],[1,5],[6,5],[6,8],[1,8],[1,10],[4,10],[4,12]]],boss:{k:'qinglong3',n:'跳步驟青龍',hp:68,sk:['shield','summon','seal']}},
 {n:'南澳・山林古道',town:'南澳',gift:'馬告',s:'雲豹出沒，請小心',bg:'jungle',img:'s17',pr:['prop_s_fern','prop_s_bridge'],waves:10,mul:6.59,gold:340,num:2.3,tier:4,
  path:[[[1,-1],[1,3],[6,3],[6,6],[3,6],[3,9],[6,9],[6,12]]],boss:{k:'cat3',n:'不敢發問雲豹',hp:72,sk:['haste','seal','summon']}},
 {n:'大同・太平山',town:'大同',gift:'高山高麗菜',s:'雪地上兩路夾攻',bg:'alpine',img:'s18',pr:['prop_s_cedar','prop_s_tram'],waves:11,mul:6.47,gold:360,num:2,tier:5,
  path:[[[1,-1],[1,5],[4,5],[4,8],[1,8],[1,10],[5,10],[5,12]],[[6,-1],[6,3],[4,3],[4,8],[1,8],[1,10],[5,10],[5,12]]],boss:{k:'boss_sky',n:'不驗算麒麟',hp:80,sk:['shield','seal','summon']}},
 {n:'羅東・羅東夜市',town:'羅東',gift:'包心粉圓',s:'全宜蘭的怪物都來了',bg:'market',img:'s19',pr:['prop_s_stall','prop_s_bowl'],waves:12,mul:6.5,gold:400,num:1.95,tier:5,fin:1,
  path:[[[4,-1],[4,1],[1,1],[1,4],[6,4],[6,7],[2,7],[2,10],[5,10],[5,12]]],boss:{k:'zhuang',n:'莊老・羅東主場',hp:125,sk:['quiz','seal','summon','haste'],z:1,q:'「歡迎回到羅東！打得贏我，才算打通宜蘭！」'}},
 /* 第二個隱藏關：用藍白拖丟中大魔王莊老 3 次才會出現 */
 {n:'隱藏關：藍白拖之夜',s:'燈一關，拖鞋就飛過來了',bg:'slip',img:'s20',pr:['prop_s_slip','prop_s_rack'],waves:12,mul:9.8,gold:420,num:1.7,tier:5,fin:1,hid:2,
  path:[[[1,-1],[1,3],[4,3],[4,6],[1,6],[1,9],[6,9],[6,12]],[[6,-1],[6,6],[4,6],[1,6],[1,9],[6,9],[6,12]]],boss:{k:'zhuang_slip',n:'莊老・藍白拖',hp:150,z:3,sk:['volley','quiz','haste','volley','summon'],q:'「白天你們丟我，晚上換我丟你們！」'}}];
/* 今日挑戰：每天換地圖和規則，全部人同一題；不吃星星強化，純比分數 */
const DY=STAGES.length,RULES=[{n:'急行軍',d:'怪物跑得快，但血比較少',mk:.72,vk:1.3},{n:'發財日',d:'金幣雙倍，怪物也更硬',mk:1.94,gk:2},{n:'丟個夠',d:'粉筆、板擦、藍白拖冷卻只要一半',mk:1.45,ck:.5},{n:'雷霆日',d:'答對題目的閃電威力兩倍',mk:1.52,zk:2},{n:'一線之間',d:'正賦血量只有 50，撐住',mk:.85,hp:50}];
const dayKey=(d=new Date())=>[d.getFullYear(),d.getMonth()+1,d.getDate()].join('-');
STAGES.push({daily:1});
function setDaily(k=dayKey()){const[y,m,d]=k.split('-').map(Number),n=Math.round(Date.UTC(y,m-1,d)/864e5),B=STAGES[[0,9,1,12,8,2,15,10,4,13,16,3,17,11][n%14]],q=RULES[n%5];
 return Object.assign(STAGES[DY],{n:'今日挑戰・'+q.n,s:q.d,rule:q,dk:k,md:`${m}/${d}`,base:B.n,bg:B.bg,img:B.img||B.bg,pr:B.pr,path:B.path,waves:6,mul:18.2*q.mk,vk:q.vk||1,gold:420,num:1.6,tier:3,boss:{...B.boss,hp:26}})}
STAGES.forEach((s,i)=>{if(i>2&&i<DY)s.mul*=1.25});setDaily();// 有粉筆、板擦、藍白拖可以丟，第四關起怪物加硬兩成五
const MK=1.22,GM=8;// MK＝有開弱點題時怪物加硬；GM＝集滿幾格放大招
const Y0=8,YN=12,HS=20,HN=3;// HS＝藍白拖之夜；HN＝要丟中莊老幾次

/* ---------- 存檔 ---------- */
const KEY='jf_td_v1';let sv={stars:[],lv:'jh',mute:false,hid:false,best:0,tr:{}};
try{Object.assign(sv,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
if(sv.tlv!=2){sv.tl={};sv.tlv=2}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(sv))}catch(e){}};
const NEED=12,sum=()=>sv.stars.slice(0,6).reduce((a,b)=>a+(b||0),0);
const stars=()=>sv.stars.reduce((a,b)=>a+(b||0),0)+[10,20,25].filter(n=>sv.best>=n).length,spent=()=>Object.values(sv.tr).reduce((a,n)=>a+n*(n+1)/2,0);
const open=i=>i==DY?true:i==HS?!!sv.hs:i>=Y0?i==Y0?sv.stars[5]>0:sv.stars[i-1]>0:i==7?sv.stars[2]>0:i==0||(i<6?sv.stars[i-1]>0:sv.hid||(sv.stars[5]>0&&sum()>=NEED));

/* ---------- 圖片與聲音 ---------- */
const IM={},names=[...Object.keys(TOWERS).flatMap(k=>[1,2,3,4].map(i=>k+i)),...Object.keys(FOES).map(k=>'enemy_'+k),...STAGES.map(s=>s.boss.k),'zhuang_hot','zhuang_snow','hat_crown','coin','castle','th_chalk','th_eraser','th_slipper','tr_boy_go','tr_girl_go','p_boy_go','p_girl_go',...'explode orb ring swirl spark beam fire leaf water'.split(' ').map(k=>'fx_'+k),...'pi plus times div sqrt'.split(' ').map(k=>'sym_'+k)];
let G=null,bgKey='';
/* 圖片排隊下載：一次最多 8 張，正要玩的那一關插隊到最前面 */
const WQ=[];let wn=0;const pump=()=>{while(wn<(G?8:4)&&WQ.length){const i=WQ.shift();i.on=1;wn++;i.src=i.u}};
const load=(k,src,hi)=>{const i=new Image();let n=0,d=0;const out=()=>{if(!d){d=1;wn--;pump()}};i.u=src;i.onload=()=>{if(/^(g_|r_|prop)/.test(k))bgKey='';out()};i.onerror=()=>{out();if(src.startsWith('data:')||++n>4)return i.bad=1;setTimeout(()=>i.src=src+'?r='+n,n*1200)};/* 網路斷一下就再抓一次 */IM[k]=i;hi?WQ.unshift(i):WQ.push(i)};
const first=L=>{const f=L.map(k=>IM[k]).filter(i=>i&&!i.on);for(const i of f)WQ.splice(WQ.indexOf(i),1);WQ.unshift(...f);pump()};

{const late=/[34]$|^boss_|^zhuang|^p_|^flip|^lao|^hat_/;[...new Set(names)].sort((a,b)=>late.test(a)-late.test(b)).forEach(n=>load(n,`assets/${n}.webp`))}
/* 地圖素材分關載入：進到哪一關才下載哪一關，開頁比較快 */
const stageIm=i=>{const S=STAGES[i];const b=THEME[S.bg].im||S.bg;return['g_'+b,'r_'+b,...new Set([...S.pr,...THEME[S.bg].big])]};
function want(i){if(!STAGES[i])return;for(const k of stageIm(i))if(!IM[k])load(k,k.startsWith('prop')?`assets/${k}.webp`:`assets/${k}.jpg`,1);if(!(G&&G.sim))first([...stageIm(i),'castle','tr_girl_go','tr_boy_go','fx_swirl','fx_orb',...Object.keys(TOWERS).map(k=>k+1),'enemy_imp','enemy_paper','enemy_wisp',...(STAGES[i].boss?[STAGES[i].boss.k]:[])])}
const ready=g=>g.rdy||(g.rdy=stageIm(g.si).every(k=>IM[k]&&(IM[k].bad||IM[k].complete&&IM[k].naturalWidth>0)));
const ok=i=>i&&i.complete&&i.naturalWidth;
const snd={},last={};let bgm=null,bgmN='';
function sfx(n,vol=.5,gap=.07,rate=1){if(sv.mute||(G&&G.sim))return;const t=performance.now()/1000;if(t-(last[n]||0)<gap)return;last[n]=t;
 if(AC&&AB[n]!==0){const b=AB[n];if(b&&b.duration)return ply(b,vol,rate);if(!b)getS(n).then(b=>{if(b&&performance.now()/1000-t<.4)ply(b,vol,rate)});return}
 const p=snd[n]||(snd[n]=[0,1,2].map(()=>new Audio(`audio/${n}.mp3`)));const a=p.find(a=>a.paused||a.ended)||p[0];a.volume=vol;try{a.preservesPitch=a.webkitPreservesPitch=false;a.playbackRate=rate;a.currentTime=0}catch(e){}a.play().catch(()=>{})}
/* 音效先解碼好放在記憶體，放的時候不會卡住畫面（手機最有感）；第一次碰螢幕才能打開 */
let AC=null,vo=0;const AB={};
function ply(b,v,r){if(vo>11||AC.state!='running')return;const q=AC.createBufferSource(),g=AC.createGain();q.buffer=b;q.playbackRate.value=r;g.gain.value=v;q.connect(g);g.connect(AC.destination);vo++;q.onended=()=>{vo--;q.disconnect();g.disconnect()};q.start()}
function getS(n){if(AB[n]&&AB[n].then)return AB[n];const u=`audio/${n}.mp3`;return AB[n]=(u.startsWith('data:')?Promise.resolve(Uint8Array.from(atob(u.split(',')[1]),c=>c.charCodeAt(0)).buffer):fetch(u).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()})).then(d=>new Promise((y,n)=>AC.decodeAudioData(d,y,n))).then(b=>AB[n]=b).catch(()=>{AB[n]=0;return null})}
function wake(){try{if(!AC){const K=window.AudioContext||window.webkitAudioContext;if(!K)return;AC=new K();const L='hit coin leaf water fire bolt ok no tap crit lv boom roar ult'.split(' ');const go=()=>{const n=L.shift();if(n)getS('sfx_'+n).then(()=>setTimeout(go,60))};go()}if(AC.state!='running')AC.resume().catch(()=>{})}catch(e){}}
addEventListener('pointerdown',wake,true);addEventListener('pointerup',wake,true);
const hush=()=>sv.mute||sv.nomu,sndT=()=>sv.mute?'關':sv.nomu?'只音效':'開';
/* 音樂檔最大，等這一關的圖都到了再下載，才不會搶網路 */
let mt=0;function music(n){if(bgmN==n&&(bgm||mt)){if(bgm&&!hush())bgm.play().catch(()=>{});return}if(bgm)bgm.pause();bgm=null;bgmN=n;clearTimeout(mt);const t0=performance.now(),go=()=>{mt=0;if(bgmN!=n)return;if(hush()||navigator.userActivation&&!navigator.userActivation.hasBeenActive&&window.parent==window||(G&&!ready(G)||WQ.length>20)&&performance.now()-t0<15000)return mt=setTimeout(go,250);bgm=new Audio(`audio/${n}.mp3`);bgm.loop=true;bgm.volume=.35;if(!document.hidden)bgm.play().catch(()=>{})};go()}
document.addEventListener('visibilitychange',()=>{if(document.hidden){bgm&&bgm.pause();if(G)snap(G);if(G&&!G.over&&!G.pause)pauseMenu()}else if(bgm&&!hush())bgm.play().catch(()=>{})});

/* ---------- 路線 ---------- */
function mkPath(pts){const s=[];let L=0;for(let i=1;i<pts.length;i++){const[a,b]=pts[i-1],[c,d]=pts[i],l=Math.hypot(c-a,d-b);s.push([a,b,(c-a)/l,(d-b)/l,l,L]);L+=l}
 return{L,at(d){let k=s[0];for(const q of s)if(d>=q[5])k=q;const t=Math.min(d-k[5],k[4]);return[k[0]+k[2]*t,k[1]+k[3]*t,k[2],k[3]]}}}

/* ---------- 開局 ---------- */
/* 關卡接力：上一關的星星變成補給，上一關的魔王變成老朋友 */
const PREV=i=>i==0||i==7||i==DY?-1:i==6?4:i==Y0||i==HS?5:i-1;
function newGame(si,tr=sv.tr){want(si);const S=STAGES[si];tr={atk:0,rng:0,gold:0,life:0,cd:0,...(S.daily?{}:tr)};const max=(S.rule&&S.rule.hp||100)+10*tr.life,paths=S.path.map(mkPath),road=new Set();
 paths.forEach(p=>{for(let d=0;d<=p.L;d+=.25){const[x,y]=p.at(d);road.add(Math.round(x)+','+Math.round(y))}});
 const g={si,S,paths,road,tr,pk:Object.fromEntries(Object.keys(PERK).map(k=>[k,0])),max,gold:S.gold+20*tr.gold,life:max,wave:0,q:[],foes:[],tw:[],shots:[],fx:[],txt:[],t:0,cool:20,busy:false,speed:1,pause:false,over:false,cd:{a:0,b:0,q:8,chalk:0,eraser:0,slipper:0},toss:[],dust:[],boom:[],aim:null,boost:0,stun:0,boss:null,shake:0,kills:0,right:0,tot:0,streak:0,top:0,gauge:0,miss:[],wk:null,qk:null,lock:0,wkT:1,sup:0,mq:false,props:[],sel:null,pick:null,hover:null,pa:{a:0,r:0},pt:0,nab:!!(window.TD&&TD.noAb)};
 if(abOn(g))g.pt=ABS;
 const pv=PREV(si),ps=pv<0?0:sv.stars[pv]||0;g.carry=ps*10;g.gold+=g.carry;g.ally=ps?STAGES[pv].boss:null;
 let r=si*97+13;const rr=()=>(r=(r*16807)%2147483647)/2147483647;
 for(let k=0;k<40&&g.props.length<7;k++){const x=Math.floor(rr()*W),y=Math.floor(rr()*H),near=[...road].filter(c=>{const[a,b]=c.split(',');return Math.abs(a-x)<=1&&Math.abs(b-y)<=1}).length;
  if(!road.has(x+','+y)&&near<=2&&!g.props.some(p=>p.x==x&&p.y==y)&&y<12)g.props.push({x,y,k:S.pr[g.props.length%S.pr.length]})}
 return g}
const count=S=>{const g={S,si:STAGES.indexOf(S),paths:S.path};let n=0;for(let w=0;w<S.waves;w++)n+=waveList(g,w).length;return n};
const bossDef=(g,w)=>g.S.end?STAGES[Math.floor(w/5)%6].boss:g.S.boss;
function waveList(g,w){const S=g.S,i=S.end?3:S.tier??g.si,N=S.num||1,pool=Object.keys(FOES).slice(0,Math.min(5,2+i)),bud=(7+Math.min(w,24)*1.7+i*.8)*N,out=[],a=pool[w%pool.length],b=pool[(w*2+1)%pool.length],mp=MATH.slice(0,Math.min(6,2+i)),m=mp[(w-1+(S.end?0:g.si))%mp.length];
 const add=(t,share,at)=>{const n=Math.max(1,Math.round(bud*share/FOES[t].w)),gap=Math.max(.38,.95-w*.03)/N**.75*(t=='stone'||t=='drowned'?1.5:1);for(let k=0;k<n;k++)out.push({t,at:at+k*gap,p:k%g.paths.length})};
 add(w<1?'imp':a,w<1?1:.42,0);if(w>0){add(b,.32,2.5);add(m,.4,4.5)}
 if(S.end?w%5==4:w==S.waves-1)out.push({t:'boss',at:3,p:0});
 out.sort((x,y)=>x.at-y.at);if(w>=3)out.forEach((o,n)=>{if(o.t!='boss'&&n%7==3)o.el=Object.keys(ELITE)[(w+(n/7|0))%3]});return out}
/* 學霸模式：過關後可以重打的加硬版，血量一波一波往上加，要靠答題才守得住 */
const HK=[3.8,2.8,2.7,1.8,2,2,2.4,0,1.7,1.5,1.4,1.5,1.8,1.6,1.6,1.7,2.2,2.2,2,2.1,0,0],canHard=i=>HK[i]>0&&sv.stars[i]>0,isHard=i=>!!sv.hm&&sv.lv!='off'&&canHard(i)&&!(VS&&VS.si==i),crN=()=>Object.keys(sv.cr||{}).length,CRS=HK.filter(k=>k).length,hardK=(g,w)=>g.hard?1+(HK[g.si]*(abOn(g)?ABH:1)-1)*Math.min(1,w/(g.S.waves*.55)):1;
const hpOf=(g,w)=>hardK(g,w)*(abOn(g)?ABK:1)*(g.mq?MK:1)*27*g.S.mul/(g.S.num||1)**.5*(1+.2*w+.028*w*w)*(g.S.end&&w>8?1.22**(w-8):1);

/* ---------- 戰鬥 ---------- */
function spawn(g,t,p,d=0,hpK=1,el=''){const S=g.S;let e;
 if(t=='boss'){const b=bossDef(g,g.wave-1);e={t,b,p,d,hp:S.end?hpOf(g,g.wave-1)*14:hardK(g,g.wave)*(abOn(g)?ABK:1)*(g.mq?MK:1)*27*S.mul*b.hp,sp:b.z?.33:.38,h:b.z?2.15:1.9,w:40,skT:6,skI:0,ph:0,form:b.z==2?'hot':'',ft:0};g.boss=e;bossIn(g,b)}
 else{const f=FOES[t];e={t,p,d,hp:hpOf(g,g.wave-1)*f.hp*hpK,sp:f.sp,h:f.h*(hpK<1?.7:1),w:f.w*hpK};if(el){e.el=el;e.hp*=2;e.h*=1.3;e.w*=2.5;if(el=='rush')e.sp*=1.35}}
 Object.assign(e,{mx:e.hp,slow:0,sk:0,hit:0,burn:0,haste:0,shield:0,o:rnd(6),ab:3+rnd(2),sh:t=='geo'?5:0});pos(g,e);g.foes.push(e);return e}
function pos(g,e){[e.x,e.y,e.dx,e.dy]=g.paths[e.p].at(e.d)}
const rem=(g,e)=>g.paths[e.p].L-e.d;
function hit(g,e,dmg,el,o={}){if(e.dead)return;let k=1;
 if(e.t=='stone'&&!o.pierce)k*=.6;
 if(e.t=='dice'&&o.by&&Math.random()<1/3){float(g,e.x,e.y-.3,'閃過','#ffd0d6');return}
 if(e.sh>0&&o.by&&!o.pierce){k*=.25;if(--e.sh==0){float(g,e.x,e.y-.3,'破殼！','#ffd95a');puff(g,e.x,e.y,14,'#ffb45c',2.4)}}
 if(e.form=='hot')k*=el=='w'?5:el=='f'?.15:.75;else if(e.form=='snow')k*=el=='f'?2:el=='w'?.15:.75;
 if(e.shield>0)k*=.35;
 if(e.t=='boss')k*=1+.2*g.pk.boss;const cr=o.by&&g.pk.crit&&Math.random()<.08*g.pk.crit;if(cr)k*=2.5;
 if(o.by)o.by.dealt=(o.by.dealt||0)+Math.min(e.hp,dmg*k);e.hp-=dmg*k;e.hit=.12;
 if(el=='w'&&o.slow&&e.form!='snow'){const s=e.t=='boss'?o.slow*.45:o.slow;if(e.slow<=0||s>=e.sk)e.sk=s;e.slow=1.6*(1+.3*g.pk.w)}
 if(o.big||k>=2||cr)float(g,e.x,e.y,Math.round(dmg*k),k>=2||cr?'#fff06a':'#fff');
 if(e.hp<=0)kill(g,e)}
function kill(g,e){if(e.dead)return;e.dead=true;g.kills++;if(!g.sim&&e.t!='boss'){sv.km=sv.km||{};sv.km[e.t]=(sv.km[e.t]||0)+1}const boss=e.t=='boss',v=(g.S.rule&&g.S.rule.gk||1)*(boss?150:Math.max(1,Math.round(e.w*5.5/(g.S.num||1)**.9*(1+.2*g.pk.coin))));g.gold+=v;float(g,e.x,e.y,'+'+v,'#ffd95a');if(!g.sim){puff(g,e.x,e.y,boss?70:8,boss?'#ffd95a':'#ffe9b0',boss?4:1.8);g.fx.push({die:boss?(e.b.z==2?'zhuang_mix':e.b.k):'enemy_'+e.t,x:e.x,y:e.y,h:e.h*1.2,dx:rnd(.8,.3)*(Math.random()<.5?-1:1),l:boss?1.3:.5,m:boss?1.3:.5});fxi(g,'fx_swirl',e.x,e.y,boss?4.500:1.1,.5,{vr:3,a:.8});for(let i=0;i<(boss?16:Math.min(3,1+e.w));i++)g.fx.push({coin:1,x:e.x,y:e.y,dx:rnd(boss?2.500:.7,boss?-2.500:-.7),l:.7,m:.7});if(boss){for(let i=0;i<7;i++)fxi(g,'fx_explode',e.x+rnd(1.2,-1.2),e.y+rnd(1.2,-1.2),rnd(3,1.6),.5+i*.13);fxi(g,'fx_ring',e.x,e.y,7,.9);g.slow=1.1;g.flash=.35}}sfx('sfx_coin',.25,.12);
 if(e.t=='paper'&&!e.mini){for(const o of[-.25,.2]){const m=spawn(g,'imp',e.p,Math.max(0,e.d+o),.4);m.mini=1}}
 if(boss){g.boss=null;if(g.S.end&&!g.sim)music('bgm_battle');g.shake=.8;sfx('sfx_ult',.8);if(e.b.z)say(g,'好，你們真的學會了！',3)}}
function fxi(g,img,x,y,z,l=.4,o={}){if(g.sim)return;if(img=='fx_explode'){let n=0;for(const p of g.fx)if(p.img==img)n++;if(n>7)return;o={a:n>2?.5:.8,...o}}else if(img=='fx_beam')o={a:.75,...o};g.fx.push({img,x,y,z,l,m:l,g0:.35,r0:rnd(TAU),vr:.6,...o})}
function puff(g,x,y,n,c,s=1.6){if(g.sim||g.fx.length>(LQ?90:220))return;if(LQ)n=Math.ceil(n/2);for(let i=0;i<n;i++){const a=rnd(TAU),v=rnd(s,.3);g.fx.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:rnd(.7,.3),m:.7,c,r:rnd(.1,.04)})}}
function float(g,x,y,s,c){if(g.sim)return;s=''+s;const L=g.txt,sm=/^\+\d+$/.test(s);if(sm&&(+s<3&&g.foes.length>6||L.length>14))return;let k=0;while(k<5&&L.some(t=>t.l>.45&&Math.abs(t.x-x)<.9&&Math.abs(t.y-y)<.34)){y-=.36;k++}if(k==5)return;L.push({x,y,s,c,l:.9})}
function ring(g,x,y,r,c){if(!g.sim)g.fx.push({ring:r,x,y,l:.35,m:.35,c})}
function stat(g,t){const v=TOWERS[t.k].lv[t.l],P=g.pk;let b=0,q=1+.1*P.spd;
 for(const o of g.tw)if(o.k=='xuanwu'&&o!=t&&Math.hypot(o.x-t.x,o.y-t.y)<=reach(o)){b=Math.max(b,TOWERS.xuanwu.lv[o.l][4]);if(o.l==3)q=Math.max(q,1.25+.1*P.spd)}
 const sp={fox:P.f,drop:P.w,bunny:P.bolt}[t.k]||0;
 return{dmg:v[0]*(t.au?1.3:1)*(1+b)*(1+.04*g.tr.atk+.12*P.atk+ABV.a*g.pa.a)*(1+.35*sp),cd:v[1]/q,r:reach(t),ex:v[4],b}}
function fire(g,t){const s=stat(g,t),T=TOWERS[t.k];
 const c=g.foes.filter(e=>!e.dead&&e.d>.4&&Math.hypot(e.x-t.x,e.y-t.y)<=s.r+(e.t=='boss'?.4:.15));if(!c.length)return false;
 c.sort(t.aim==1?(a,b)=>b.hp-a.hp:t.aim==2?(a,b)=>a.hp-b.hp:(a,b)=>rem(g,a)-rem(g,b));let e=c[0];
 if(t.k=='drop'&&!t.aim)e=c.find(q=>q.slow<=.3&&q.form!='snow')||e;
 if(t.k=='bunny'){const chain=[e];let q=e;while(chain.length<s.ex){const n=g.foes.filter(z=>!z.dead&&!chain.includes(z)&&Math.hypot(z.x-q.x,z.y-q.y)<1.7).sort((a,b)=>Math.hypot(a.x-q.x,a.y-q.y)-Math.hypot(b.x-q.x,b.y-q.y))[0];if(!n)break;chain.push(n);q=n}
  if(!g.sim)g.fx.push({bolt:[[t.x,t.y],...chain.map(z=>[z.x,z.y])],l:.18,m:.18,c:'#d9b3ff'});chain.forEach((z,i)=>{hit(g,z,s.dmg*(t.l==3?1:1-.1*i),'n',{by:t});if(t.l==3&&z.t!='boss'&&Math.random()<.2)z.dizzy=.7});sfx('sfx_bolt',.22,.15)}
 else if(t.k=='flip'){const a=Math.atan2(e.y-t.y,e.x-t.x);for(const d of t.l==3?[-.35,0,.35]:[0])g.boom.push({x0:t.x,y0:t.y,x:t.x,y:t.y,a:a+d,R:s.r+.3,w:s.ex,t:0,T:.95,by:t,dmg:s.dmg,l:t.l,h:new Set(),r0:rnd(TAU)});sfx('sfx_leaf',.2,.15)}
 else if(t.k=='lao'&&(t.th=(t.th||0)+1)%4==0){const k=['chalk','eraser','slipper'][t.l<3?t.l:(t.th/4)%3];toss(g,k,t.x,t.y-.6,{e,tx:e.x,ty:e.y,by:t,dmg:s.dmg,T:.38,z:.8+.12*t.l})}
 else if(t.k=='lao'){const O=Object.keys(OPS).sort(()=>Math.random()-.5).slice(0,t.l==3?2:1);for(const op of O)for(let i=0;i<(op=='times'?2:1);i++)g.shots.push({x:t.x,y:t.y,e:c[i%c.length],by:t,k:'lao',op,l:t.l,dmg:s.dmg,ex:s.ex,v:7+i*2,el:'n'})}
 else for(const e1 of t.k=='sprout'&&t.l==3?[0,1,2].map(i=>c[i%c.length]):[e])g.shots.push({x:t.x,y:t.y,e:e1,by:t,k:t.k,l:t.l,dmg:s.dmg,ex:s.ex,v:t.k=='baihu'?16:8,el:T.el});
 t.kick=.16;if(!g.sim)t.ang=Math.atan2(Y(e.x,e.y)-Y(t.x,t.y),X(e.x,e.y)-X(t.x,t.y));return true}
function land(g,s){const e=s.e;
 if(s.k=='fox'){for(const z of g.foes)if(!z.dead&&Math.hypot(z.x-s.x,z.y-s.y)<=s.ex){hit(g,z,s.dmg,'f',{by:s.by});if(s.l==3){z.burn=3;z.bd=Math.max(z.bd||0,s.dmg*.18);z.bb=s.by}}puff(g,s.x,s.y,9,'#ff9a3c',2.4);ring(g,s.x,s.y,s.ex,'#ff9a3c');fxi(g,'fx_explode',s.x,s.y,s.ex*2.3,.42);if(!g.sim)g.fx.push({scar:s.ex*.5,x:s.x,y:s.y,l:1.6,m:1.6});sfx('sfx_fire',.3,.12)}
 else if(s.k=='drop'){const r=[.45,.45,.9,1.6][s.l];for(const z of g.foes)if(!z.dead&&(z==e||Math.hypot(z.x-s.x,z.y-s.y)<=r)){hit(g,z,s.dmg,'w',{slow:s.ex,by:s.by});if(s.l==3&&z.t!='boss'&&Math.random()<.12)z.dizzy=.9}puff(g,s.x,s.y,6,'#8fdcff',2);ring(g,s.x,s.y,Math.max(.6,r),'#5cc8ff');fxi(g,'fx_water',s.x,s.y,Math.max(.95,r*2),.4,{vr:3});sfx('sfx_water',.22,.15)}
 else if(s.k=='lao'){const bs=e.t=='boss';hit(g,e,s.dmg*(s.op=='plus'?2:1)+(s.op=='div'?e.hp*s.ex*(bs?.08:1):0),'n',{by:s.by,big:s.op=='plus'});if(s.op=='sqrt'&&!e.dead&&e.form!='snow'){const k=(.3+.1*s.l)*(bs?.45:1);if(e.slow<=0||k>=e.sk)e.sk=k;e.slow=1.6}puff(g,s.x,s.y,5,'#ffd24a',2);fxi(g,'fx_spark',s.x,s.y,.9,.26);sfx('sfx_leaf',.18,.14)}
 else{const B=s.k=='baihu';hit(g,e,s.dmg*(B&&s.l==3&&(e.t=='boss'||e.t=='stone')?1.8:1),s.el,{pierce:B,big:B,by:s.by});if(B&&s.l==3){for(const z of g.foes)if(z!=e&&!z.dead&&Math.hypot(z.x-s.x,z.y-s.y)<=1.1)hit(g,z,s.dmg*.6,'n',{pierce:1,by:s.by});ring(g,s.x,s.y,1.1,'#e6ccff')}puff(g,s.x,s.y,s.k=='baihu'?12:3,s.k=='baihu'?'#e6ccff':s.k=='xuanwu'?'#ffd95a':'#b6f27c',s.k=='baihu'?3:1.6);fxi(g,'fx_spark',s.x,s.y,s.k=='baihu'?1.9:.7,.26);sfx(s.k=='baihu'?'sfx_crit':'sfx_leaf',.18,.14)}}
/* 丟東西：從 (x,y) 飛到目標，拋物線，落地才算 */
function toss(g,k,x,y,o){g.toss.push({k,x0:x,y0:y,x,y,t:0,T:o.T||.45,r0:rnd(TAU),z:1,...o})}
const aimAt=(g,k,x,y)=>g.foes.filter(e=>!e.dead&&e.d>.3&&Math.hypot(e.x-x,e.y-y)<=(k=='chalk'?1.3:THROW[k].r+.5)+(e.t=='boss'?.5:0)).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
function throwIt(g,k,x,y){if(g.cd[k]>0||!g.go)return false;const e=aimAt(g,k,x,y);if(!e)return false;const[a,b]=g.paths[0].at(1e9);g.cd[k]=THROW[k].cd*cdK(g)*(g.S.rule&&g.S.rule.ck||1);toss(g,k,a,b-1.2,{e:k=='chalk'?e:null,tx:k=='chalk'?e.x:x,ty:k=='chalk'?e.y:y,z:k=='slipper'?1.5:1.15,pow:1});sfx('sfx_leaf',.5);return true}
/* 落地效果；by＝莊老夥伴丟的（用牠的攻擊力），沒有 by＝玩家親手丟的 */
function smack(g,s){const T=THROW[s.k],B=hpOf(g,Math.max(0,g.wave-1)),x=s.x,y=s.y,k=s.k,hitOne=(e,m)=>hit(g,e,s.by?s.dmg*m:e.t=='boss'?e.mx*T.bs:B*T.dm,'n',{by:s.by,pierce:1,big:k=='chalk'||e.t=='boss'}),near=(R)=>g.foes.filter(e=>!e.dead&&Math.hypot(e.x-x,e.y-y)<=R+(e.t=='boss'?.4:0));
 const R=s.by?T.r*.75:T.r;let bz=null;
 if(k=='chalk'){const e=s.e&&!s.e.dead?s.e:near(.8)[0];if(e){hitOne(e,1.6);e.dizzy=Math.max(e.dizzy||0,e.t=='boss'?.4:s.by?.6:1.5);bz=e}puff(g,x,y,12,'#ffd3e2',2.4);fxi(g,'fx_spark',x,y,1.2,.28);sfx('sfx_hit',s.by?.2:.55,.1)}
 if(k=='eraser'){for(const e of near(R)){hitOne(e,.9);if(e.t=='boss')bz=e}g.dust.push({x,y,r:R,l:s.by?1.6:3.5,m:s.by?1.6:3.5});puff(g,x,y,26,'#fffdf2',2.6);ring(g,x,y,R,'#fffdf2');sfx('sfx_boom',s.by?.12:.35,.2)}
 if(k=='slipper'){for(const e of near(R)){const b=e.t=='boss',own=b&&e.b.z==3&&!s.by;if(b&&e.b.z==1&&!s.by&&!g.sim)found(g);hitOne(e,2);if(own&&!e.dead)hitOne(e,2);/* 以拖制拖：對藍白拖莊老雙倍傷害、暈 2 秒 */if(e.dead)continue;if(b)bz=e;if(own)e.dizzy=2;{const m=Math.min(b?.35:s.by?.8:1.7,Math.max(0,5-(e.kb||0)));e.kb=(e.kb||0)+m;e.d=Math.max(Math.min(e.d,.5),e.d-m)}/* 一隻最多被打退 5 格 */e.dizzy=Math.max(e.dizzy||0,b?.4:s.by?.3:.8);pos(g,e)}fxi(g,'fx_explode',x,y,R*2.2,.35);ring(g,x,y,R,'#8fc4ff');puff(g,x,y,16,'#cfe4ff',3);if(!s.by){float(g,x,y-.7,'啪！','#fff06a');if(!g.sim)g.shake=.35}sfx('sfx_crit',s.by?.2:.6,.1)}
 if(bz&&!s.by&&bz.b&&bz.b.z&&!g.sim&&!(g.ou>g.t)){g.ou=g.t+4;say(g,`莊老：「${bz.b.z==3&&k=='slipper'?'哎喲！居然用我的招式打我！':OUCH[k]}」`,2)}}
/* 用藍白拖丟中大魔王莊老 HN 次，隱藏關就會出現 */
function found(g){if(sv.hs)return;sv.sh=(sv.sh||0)+1;if(sv.sh<HN){save();g.ou=g.t+4;return say(g,`莊老：「哎喲！再丟${HN-sv.sh>1?'我':'一次'}試試看……」（${sv.sh}/${HN}）`,3)}sv.hs=1;save();g.ou=g.t+4;g.newH=1;g.flash=.25;sfx('sfx_ult',.8);const i=$('intro');i.className='sl';i.innerHTML='<div class="band"><div><b>發現隱藏關！</b>「藍白拖之夜」<br>打完這場，到選關畫面最下面看看</div><img src="assets/zhuang_slip.webp" alt=""></div>';i.hidden=false;g.freeze=2.4}
/* 正賦血量剩四成時，上一關的魔王會來救場一次 */
function rescue(g){g.helped=1;const b=g.ally;g.life=Math.min(g.max,g.life+10);for(const e of g.foes.slice()){if(e.dead)continue;if(e.t!='boss')e.d=Math.max(0,e.d-1);fxi(g,'fx_explode',e.x,e.y,1.6,.5);hit(g,e,e.mx*(e.t=='boss'?.05:.35),'n',{big:1})}
 if(g.sim)return;g.shake=.4;g.flash=.25;sfx('sfx_ult',.8);const i=$('intro');i.className='al';i.innerHTML=`<div class="band"><div><b>${b.n}</b>${(STORY[PREV(g.si)]||{}).r?`「${STORY[PREV(g.si)].r}」<br>`:''}老朋友來救場，正賦血量 +10</div><img src="assets/${b.k}.webp" alt=""></div>`;i.hidden=false;g.freeze=2}
function skill(g,e){const list=e.b.sk,k=list[e.skI++%list.length];
 if(e.b.z&&k!='quiz')say(g,Z[e.skI%Z.length],2);
 if(k=='summon'){const n=e.b.z?4:3;for(let i=0;i<n;i++)spawn(g,i%2?'imp':'wisp',e.p,Math.max(.5,e.d-.6-i*.4));puff(g,e.x,e.y,20,'#c77dff')}
 if(k=='haste'){g.foes.forEach(f=>f.haste=3);ring(g,e.x,e.y,3,'#ff5d5d')}
 if(k=='shield'){e.shield=4;ring(g,e.x,e.y,1.6,'#ffe08a')}
 if(k=='seal'){const n=e.b.z?Math.min(4,2+e.ph):1,c=g.tw.filter(t=>!t.seal).sort((a,b)=>Math.hypot(a.x-e.x,a.y-e.y)-Math.hypot(b.x-e.x,b.y-e.y)).slice(0,n);const nap=t=>{t.seal=6;t.ice=e.form=='snow'||e.form=='mix';puff(g,t.x,t.y,10,t.ice?'#d6f3ff':'#ffd95a')};c.forEach((t,i)=>{if(e.b.z)toss(g,['chalk','eraser','slipper'][i%3],e.x,e.y-1,{tx:t.x,ty:t.y,T:.55+i*.12,z:1.1,done(){if(g.tw.includes(t)){nap(t);sfx('sfx_hit',.5)}}});else nap(t)});if(c.length&&!g.sim&&!g.tip){g.tip=1;say(g,e.b.z?'莊老丟粉筆點名！點一下夥伴就能叫醒':'夥伴被點名了！點一下牠就能叫醒',3)}}
 if(k=='volley'){const c=g.tw.filter(t=>!t.seal).sort(()=>Math.random()-.5).slice(0,3+e.ph);c.forEach((t,i)=>toss(g,'slipper',e.x,e.y-1,{tx:t.x,ty:t.y,T:.6+i*.16,z:1.25,done(){puff(g,t.x,t.y,12,'#cfe4ff',2.4);ring(g,t.x,t.y,.8,'#8fc4ff');if(g.tw.includes(t))t.seal=5;sfx('sfx_hit',.5)}}));if(c.length&&!g.sim&&!g.tip){g.tip=1;say(g,'藍白拖連發！點一下夥伴叫醒牠，再用藍白拖丟回去！',3.5)}}
 if(k=='quiz'){if(sv.lv=='off'||g.sim){g.tw.filter(t=>!t.seal).slice(0,3).forEach(t=>t.seal=4)}else bossQuiz(g,e)}
 sfx('sfx_roar',.4)}
/* ===== 弱點題：怪物頭上有題目，答對就劈閃電；連對越多越痛，集滿放大招 ===== */
const mathOn=()=>sv.lv!='off',WCAT={geo:'geo',alg:'alg',dice:'prob',func:'func',stat:'stat'};
function weak(g,dt){if(!g.busy){g.wk=null;return}g.lock=Math.max(0,g.lock-dt);if(g.lock>0)return;g.oops=null;
 if(g.wk&&!g.wk.dead)return;const c=g.foes.filter(e=>!e.dead&&e.d>.9&&rem(g,e)>.5);if(!c.length){g.wk=null;return}
 const m=c.filter(e=>WCAT[e.t]),b=g.boss&&c.includes(g.boss)&&Math.random()<.35;g.wk=b?g.boss:m.length&&Math.random()<.6?m[Math.random()*m.length|0]:c.sort((a,b)=>rem(g,a)-rem(g,b))[0];
 if(!g.qk&&!g.sim&&g.redo&&g.redo.length&&g.redo[0].at<=g.tot){const r=g.redo.shift();g.qT=performance.now();g.qk=QUICK.build(r.lv,r.cat,r.i);g.qk.re=r.q}
 if(!g.qk){const C=['calc','geo','alg','prob','func','stat'];g.qT=performance.now();g.qk=QUICK.make(sv.lv=='off'?'jh':sv.lv,WCAT[g.wk.t]||(g.wk.t=='boss'?C[Math.random()*6|0]:'calc'));if(!g.sim&&!sv.tq){sv.tq=1;save();say(g,'怪物頭上有題目！按對答案，閃電就會劈牠',5)}}}
function answer(g,v){const e=g.wk,q=g.qk;if(!e||!q||g.lock>0||g.over||g.pause||g.freeze>0)return null;const ok=v==q.a;g.tot++;if(!g.sim&&q.cat){rec(q,ok);const u=(g.un=g.un||{})[q.cat]=(g.un||{})[q.cat]||[0,0];u[1]++;u[2]=q.lv;if(ok)u[0]++;else(g.redo=g.redo||[]).push({lv:q.lv,cat:q.cat,i:q.i,q:q.q,at:g.tot+2})}
 if(!ok){g.lock=3.5;g.oops=q;g.qk=null;g.wk=null;e.haste=2.5;wrong(g,q.q+(q.q.includes('？')||q.q.includes('□')?'　答案 ':'＝')+q.a+(q.t?`<br><em>${q.t}</em>`:''),q);sfx('sfx_no',.6);buzz(60);return false}
 const quick=!g.sim&&performance.now()-g.qT<QT;g.lock=.55;g.qk=null;g.wk=null;good(g,1);if(quick){g.fast=(g.fast||0)+1;g.gold+=3}if(q.re&&!g.sim){g.gold+=10;g.gauge=Math.min(GM,g.gauge+1);sv.ms=(sv.ms||[]).filter(m=>m.q!=q.re);fxOff(q.re);g.miss=g.miss.filter(m=>m.q!=q.re);save();float(g,e.x,e.y-1.4,'學會了！+10','#8dff9a');g.fix=(g.fix||0)+1}const n=g.streak,B=hpOf(g,Math.max(0,g.wave-1)),z=(quick?1.25:1)*(.85+.13*Math.min(n,10))*(g.S.rule&&g.S.rule.zk||1),x=e.x,y=e.y;if(e.sh>0){e.sh=0;float(g,x,y-.5,'破殼！','#ffd95a')}
 if(!g.sim){g.fx.push({zap:e,x,y,l:.42,m:.42,n});fxi(g,'fx_explode',x,y,1.6+Math.min(n,10)*.12,.4);fxi(g,'fx_ring',x,y,2.4,.45);puff(g,x,y,14,'#ffe45c',3);g.fx.push({tick:1,x,y,l:.8,m:.8});g.shake=Math.max(g.shake,.12+.012*Math.min(n,12));sfx('sfx_bolt',.6);sfx('sfx_ok',.45,.07,1+.06*Math.min(n-1,14));buzz(18);if(quick)float(g,x,y-.9,'快答！','#7dffea');cheer(n)}
 for(const o of g.foes)if(o!=e&&!o.dead&&Math.hypot(o.x-x,o.y-y)<1.25)hit(g,o,o.t=='boss'?o.mx*.004:B*z*.4,'n',{pierce:1});
 if(!e.dead)hit(g,e,e.t=='boss'?e.mx*(.007+.0012*Math.min(n,10))*(g.S.rule&&g.S.rule.zk||1):B*z*1.15,e.form=='snow'?'f':e.form=='hot'?'w':'n',{pierce:1,big:1});g.gold+=2+(g.wave>>1);return true}
/* 連對喊話 */
const QT=3000,CHEER={5:'手感來了！',10:'神算手！',15:'擋不住了！',20:'閃電心算王！',30:'全班起立鼓掌！',40:'數學之神！'};
function cheer(n){const t=CHEER[n],b=$('st');if(!t)return;b.innerHTML=`<b>${t}</b><span>連對 ${n} 題</span>`;b.hidden=false;b.className='';void b.offsetWidth;b.className='go';clearTimeout(cheer.t);cheer.t=setTimeout(()=>b.hidden=true,1300)}
/* 單元戰力：每個單元記最近 20 題的對錯 */
function rec(q,ok){const a=(sv.un=sv.un||{})[q.lv]=(sv.un||{})[q.lv]||{};a[q.cat]=((a[q.cat]||'')+(ok?1:0)).slice(-20)}
/* 答錯：連對歸零、記進訂正本 */
/* 待訂正：訂正完才能開新的一場。同一種題型只留最近錯的那一題，最多 FXM 題，其餘在訂正本；每題送 FXG 金幣給下一場 */
const FXM=3,FXG=20;
const fxK=m=>m.cat?`${m.lv}.${m.cat}.${m.i}`:m.q,fxOff=q=>{sv.fx=(sv.fx||[]).filter(m=>m.q!=q)};
function wrong(g,why,q){g.streak=0;g.gauge=Math.max(0,g.gauge-1);if(g.sim)return;const m={q:q.q,a:q.a||q.ans,o:q.o,w:why,lv:q.lv,cat:q.cat,i:q.i,t:q.t};g.miss.push(m);sv.fx=[...(sv.fx||[]).filter(z=>fxK(z)!=fxK(m)),m].slice(-FXM);sv.ms=[m,...(sv.ms||[]).filter(z=>z.q!=m.q)].slice(0,40);save()}
const buzz=n=>{try{if(!sv.mute&&navigator.vibrate)navigator.vibrate(n)}catch(e){}};
/* 大招「全部訂正」：畫面定格，主角登場，紅勾打在每一隻怪物身上 */
function ult(g){if(g.gauge<GM||g.over||g.pause||g.ul||!g.foes.length)return false;g.gauge=0;if(g.sim){ultHit(g);return true}g.ul={t:0};$('game').classList.add('ul');$('intro').hidden=true;g.freeze=0;sfx('sfx_ult',.9);buzz([40,40,120]);return true}
function ultHit(g){const B=hpOf(g,Math.max(0,g.wave-1));g.shake=.7;g.flash=.4;for(const e of g.foes.slice()){if(e.dead)continue;if(!g.sim){g.fx.push({tick:1.7,x:e.x,y:e.y,l:1.3,m:1.3});fxi(g,'fx_explode',e.x,e.y,2,.5)}e.sh=0;e.dizzy=Math.max(e.dizzy||0,e.t=='boss'?1.2:1.8);hit(g,e,e.t=='boss'?e.mx*.055:B*2.6,e.form=='snow'?'f':e.form=='hot'?'w':'n',{pierce:1,big:1})}sfx('sfx_boom',.8);sfx('sfx_crit',.7)}
function step(g,dt){if(g.over)return;g.t+=dt;if(g.mq)weak(g,dt);
 for(const k in g.cd)if(g.go)g.cd[k]=Math.max(0,g.cd[k]-dt);g.boost=Math.max(0,g.boost-dt);g.stun=Math.max(0,g.stun-dt);g.shake=Math.max(0,g.shake-dt);g.cheer=Math.max(0,(g.cheer||0)-dt);
 // 波次
 if(!g.busy){if(g.wave<g.S.waves&&(g.wave>0||g.go)){g.cool-=dt;if(g.cool<=0)callWave(g,false)}}
 else{g.wt+=dt;g.late=g.q.length?0:(g.late||0)+dt;/* 一波拖太久（3 分鐘）：怪物不再回血、越走越快，避免永遠打不完 */while(g.q.length&&g.q[0].at<=g.wt){const s=g.q.shift();spawn(g,s.t,s.p,0,1,s.el)}
  if(!g.q.length&&!g.foes.length){g.busy=false;g.cheer=2.2;if(g.wave>=g.S.waves)return finish(g,true);const b=30+g.wave*6+45*g.tw.filter(t=>t.k=='xuanwu'&&t.l==3).length;g.gold+=b;g.cool=12;if(!g.sim)say(g,`守住第 ${g.wave} 波！獎金 +${b}`,1.6);const po=g.wave%3==2?1:0;snap(g,po);if(po)offer(g)}if(g.pause)return}
 // 敵人
 for(const e of g.foes){if(e.dead)continue;e.hit=Math.max(0,e.hit-dt);e.slow=Math.max(0,e.slow-dt);e.haste=Math.max(0,e.haste-dt);e.shield=Math.max(0,e.shield-dt);
  if(e.burn>0){e.burn-=dt;e.bt=(e.bt||0)+dt;if(e.bt>=.5){e.bt=0;hit(g,e,e.bd,'f',{by:e.bb});if(e.dead)continue}if(e.burn<=0)e.bd=0}
  const tired=g.late>180;if(e.el=='regen'&&!tired)e.hp=Math.min(e.mx,e.hp+e.mx*.03*dt);if(e.el=='guard'&&g.t%6<2)e.shield=.1;
  if(e.t=='alg'||e.t=='stat'){e.ab-=dt;if(e.ab<=0&&e.d>.8&&!(g.stun>0||e.dizzy>0)){e.ab=e.t=='alg'?4.5:3;
   if(e.t=='stat'){const c=g.foes.filter(z=>!z.dead&&z.t!='boss'&&Math.hypot(z.x-e.x,z.y-e.y)<1.8),q=c.map(z=>z.hp/z.mx),av=q.reduce((a,b)=>a+b,0)/q.length;if(c.length>1&&Math.max(...q)-Math.min(...q)>.1){for(const z of c)z.hp=z.mx*av;float(g,e.x,e.y-.4,'取平均','#8fe8a8');ring(g,e.x,e.y,1.8,'#8fe8a8')}}
   else if(e.slow<=0){puff(g,e.x,e.y,8,'#c98bff');e.d=Math.max(e.d,Math.min(e.d+1.1,g.paths[e.p].L-1.5));pos(g,e);puff(g,e.x,e.y,8,'#c98bff');float(g,e.x,e.y-.4,'移項！','#e0b8ff')}}}
  if(e.t=='drowned'&&!tired)e.hp=Math.min(e.mx,e.hp+e.mx*.02*dt);
  let v=e.sp*(g.S.vk||1)*(e.slow>0?1-e.sk:1)*(e.haste>0?1.5:1);if(e.t=='func')v*=1+.7*Math.sin(g.t*2.2+e.o);if(g.stun>0)v*=e.t=='boss'?.4:0;if(e.dizzy>0){e.dizzy-=dt;e.ct=(e.ct||0)+dt;if(e.ct<8&&!tired)v=0;else e.dizzy=0}/* 一隻最多暈 8 秒，之後免疫 */if(tired)v*=1+(g.late-180)/20;
  if(e.t=='boss'&&!(e.dizzy>0)){e.skT-=dt;if(e.skT<=0&&e.d>1.5){e.skT=e.b.z?8:9;skill(g,e);if(g.pause)return}
   const r=e.hp/e.mx,ph=r<.33?2:r<.66?1:0;
   if(ph>e.ph){e.ph=ph;g.shake=.5;puff(g,e.x,e.y,40,'#ff5d5d');sfx('sfx_boom',.6);const q=STORY[g.si];if(q&&q.h&&e.b.z!=2)say(g,`${e.b.z?'莊老':e.b.n}：「${q.h[ph-1]}」`,3)}
   if(e.b.z==2){e.ft+=dt;if(e.ph==2){if(e.form!='mix'){e.form='mix';say(g,'熱雪合體！現在什麼招式都有效！',3);sfx('sfx_ult',.7)}}
    else if(e.ft>11){e.ft=0;e.form=e.form=='hot'?'snow':'hot';say(g,e.form=='hot'?'熱形態：怕水，用未知滴！':'雪形態：怕火，用零火狐！',2.6);puff(g,e.x,e.y,40,e.form=='hot'?'#ff7a3c':'#bfeaff');sfx(e.form=='hot'?'sfx_fire':'sfx_water',.7)}
    if(e.form=='hot'||e.form=='mix')v*=1.25}}
  e.d+=v*dt;pos(g,e);
  if(e.d>=g.paths[e.p].L-.45){e.dead=true;const l=e.t=='boss'?(e.b.z?100:50):e.mini?3:e.el||FOES[e.t].w>=2?8:5;g.life-=l;(g.leak=g.leak||{})[e.t]=(g.leak[e.t]||0)+l;g.hurtT=.5;float(g,e.x-1.6,e.y-1.2,'-'+l,'#ff6b6b');g.shake=.35;sfx('sfx_hit',.7);puff(g,e.x,e.y,14,'#ff5d5d',2.6);fxi(g,'fx_explode',e.x,e.y,2,.45);if(e==g.boss)g.boss=null;if(g.life<=0){g.life=0;g.foes=g.foes.filter(z=>!z.dead);return finish(g,false)}}}
 if(g.ally&&!g.helped&&g.life<=g.max*.4)rescue(g);
 for(const s of g.toss){if(s.e&&!s.e.dead){s.tx=s.e.x;s.ty=s.e.y}s.t+=dt;const f=Math.min(1,s.t/s.T);s.x=s.x0+(s.tx-s.x0)*f;s.y=s.y0+(s.ty-s.y0)*f;if(f>=1){s.dead=1;s.done?s.done():smack(g,s)}}if(g.toss.length)g.toss=g.toss.filter(s=>!s.dead);
 /* 藍白拖夥伴：飛出去再飛回來，去一次、回一次各打一下 */
 for(const b of g.boom){const f0=b.t/b.T;b.t+=dt;const f=Math.min(1,b.t/b.T),q=Math.sin(f*Math.PI)*b.R;if(f0<.5&&f>=.5)b.h.clear();b.x=b.x0+Math.cos(b.a)*q;b.y=b.y0+Math.sin(b.a)*q;
  for(const e of g.foes)if(!e.dead&&e.d>.3&&!b.h.has(e)&&Math.hypot(e.x-b.x,e.y-b.y)<=b.w+(e.t=='boss'?.35:0)){b.h.add(e);hit(g,e,b.dmg,'n',{by:b.by});fxi(g,'fx_spark',e.x,e.y,.9,.22);sfx('sfx_hit',.16,.12);if(b.l==3&&!e.dead&&e.t!='boss'){const m=Math.min(.3,Math.max(0,5-(e.kb||0)));e.kb=(e.kb||0)+m;e.d=Math.max(Math.min(e.d,.5),e.d-m);pos(g,e)}}}if(g.boom.length)g.boom=g.boom.filter(b=>b.t<b.T);
 for(const p of g.dust){p.l-=dt;for(const e of g.foes)if(!e.dead&&Math.hypot(e.x-p.x,e.y-p.y)<=p.r){const k=e.t=='boss'?.2:.55;if(e.slow<=0||k>=e.sk)e.sk=k;e.slow=Math.max(e.slow,.25)}}if(g.dust.length)g.dust=g.dust.filter(p=>p.l>0);
 // 夥伴
 for(const t of g.tw){t.up=Math.max(0,(t.up||0)-dt*1.6);t.kick=Math.max(0,(t.kick||0)-dt);if(t.seal>0){t.seal=Math.max(0,t.seal-dt);continue}t.cd-=dt*(g.boost>0?2:1);if(t.cd<=0)t.cd=fire(g,t)?stat(g,t).cd:.08}
 for(const s of g.shots){const tx=s.e.x,ty=s.e.y,d=Math.hypot(tx-s.x,ty-s.y),m=s.v*dt;s.a=Math.atan2(ty-s.y,tx-s.x);if(d<=m){s.x=tx;s.y=ty;s.dead=1;land(g,s)}else{s.x+=(tx-s.x)/d*m;s.y+=(ty-s.y)/d*m}}
 g.shots=g.shots.filter(s=>!s.dead);g.foes=g.foes.filter(e=>!e.dead);
 for(const p of g.fx){p.l-=dt;if(p.vx!=null){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.96;p.vy*=.96}}g.fx=g.fx.filter(p=>p.l>0);
 for(const p of g.txt)p.l-=dt;g.txt=g.txt.filter(p=>p.l>0);
 if(g.sayT>0){g.sayT-=dt;if(g.sayT<=0&&!g.sim)$('say').hidden=true}}
function callWave(g,early){if(g.fg&&!g.sim){g.fg=0;sv.fg=0;save()}if(g.busy||g.wave>=g.S.waves)return;if(early&&g.wave>0){const b=Math.round(g.cool*2);if(b>0){g.gold+=b;float(g,4,6,'提早迎戰 +'+b,'#ffd95a')}}
 if(abAuto(g)&&!g.sim&&!g.tut)float(g,3.5,5,'能力點自動加好了','#7dffea');
 g.go=1;g.q=waveList(g,g.wave);g.wave++;g.busy=true;g.wt=0;sfx('sfx_ok',.4);
 if(!g.sim&&!g.tut){const n=g.q.find(o=>MATH.includes(o.t)&&!(sv.seen||{})[o.t]);if(n){(sv.seen=sv.seen||{})[n.t]=1;save();const f=FOES[n.t];say(g,`新怪物「${f.n}」：${f.m}。${f.c}`,6)}}}
const canPut=(g,x,y)=>!(y>H-3&&Math.abs(x-g.S.path[0].at(-1)[0])<2)&&x>=0&&y>=0&&x<W&&y<H&&!g.road.has(x+','+y)&&!g.props.some(p=>p.x==x&&p.y==y)&&!g.tw.some(t=>t.x==x&&t.y==y);
function put(g,k,x,y){const c=TOWERS[k].lv[0][3];if(g.gold<c||!canPut(g,x,y))return false;g.gold-=c;const t={k,x,y,l:0,cd:0,paid:c,aim:k=='baihu'?1:0,G:g};g.tw.push(t);puff(g,x,y,12,'#ffe9b0',2);ring(g,x,y,.8,EL[k]);t.up=.8;sfx('sfx_tap',.6);seeLao(g,t);return t}
const seeLao=(g,t)=>{if(!g.sim&&t.k=='lao'&&(sv.la||0)<=t.l){sv.la=t.l+1;save()}};
/* 合成：兩隻一樣（同種、同階）→ 高一階；a 併進 b。第四階是莊老 */
const same=(a,b)=>!!a&&!!b&&a!=b&&a.k==b.k&&a.l==b.l&&a.l<3,mate=(g,t)=>g.tw.filter(o=>same(o,t)).sort((a,b)=>Math.hypot(a.x-t.x,a.y-t.y)-Math.hypot(b.x-t.x,b.y-t.y))[0];
function merge(g,a,b){if(!same(a,b))return false;g.tw=g.tw.filter(q=>q!=a);b.l++;b.paid+=a.paid;b.dealt=(b.dealt||0)+(a.dealt||0);b.seal=0;b.cd=0;b.up=1;buzz(25);seeLao(g,b);g.merged=(g.merged||0)+1;if(g.pick==a)g.pick=b;
 if(g.sim)return b;const c=EL[b.k],top=b.l==3;puff(g,b.x,b.y,top?60:30,'#ffd95a',top?3.4:2.6);ring(g,b.x,b.y,1.2+b.l*.4,c);ring(g,b.x,b.y,.8,'#fff');fxi(g,'fx_beam',b.x,b.y,top?5:3.4,.6,{g0:.9,r0:0,vr:0,lift:4.5});fxi(g,'fx_ring',b.x,b.y,2.2+b.l*.6,.6);if(top)fxi(g,'fx_explode',b.x,b.y,3,.5);float(g,b.x,b.y-.7,nameOf(b.k,b.l)+'！','#ffd95a');sfx(top?'sfx_ult':'sfx_lv',.6);
 if(top){const f=b.k;sv.zl=sv.zl||{};const nw=!sv.zl[f];sv.zl[f]=1;save();g.zs=g.zs||{};if(!g.zs[f]){g.zs[f]=1;g.flash=.2;g.shake=.3;const i=$('intro');i.className='al zl';i.style.setProperty('--z',EL[f]);i.innerHTML=`<div class="band"><div><b>${ZF[f][0]}</b>「${ZF[f][2]}」<br>${nw?'收進圖鑑！':'前來助陣！'}</div><img src="assets/${f}4.webp" alt=""></div>`;i.hidden=false;g.freeze=1.6}
  if(g.mq&&!g.pause&&!g.over)ask(g,{h:nameOf(f,3)+' 覺醒題',sub:'答對：變成金牌莊老，攻擊再加三成。答錯：照樣上場。',face:f+'4',done(r){if(r){good(g);b.au=1;puff(g,b.x,b.y,50,'#ffd95a',3.4);fxi(g,'fx_beam',b.x,b.y,5,.7,{g0:.9,r0:0,vr:0,lift:4.5});float(g,b.x,b.y-1,'金牌覺醒！','#ffe45c');sfx('sfx_lv',.8)}bar()}})}
 return b}
const cover=(g,t)=>g.paths.reduce((n,p)=>{for(let d=1;d<p.L;d+=.25){const[a,b]=p.at(d);if(Math.hypot(a-t.x,b-t.y)<=TOWERS[t.k].lv[t.l][2])n++}return n},0);
const pairs=g=>{const m={};let n=0;for(const t of g.tw)if(t.l<3){const k=t.k+t.l;m[k]=(m[k]||0)+1;if(m[k]%2==0)n++}return n};
function quickMerge(g){const a=g.tw.filter(t=>mate(g,t)).sort((a,b)=>a.l-b.l||cover(g,b)-cover(g,a))[0];return a?merge(g,g.tw.filter(o=>same(o,a)).sort((x,y)=>cover(g,x)-cover(g,y))[0],a):false}
/* 買一隻直接疊在一樣的一階夥伴上，也算合成 */
function place(g,k,x,y){const t=g.tw.find(t=>t.x==x&&t.y==y),c=TOWERS[k].lv[0][3];if(t&&t.k==k&&t.l==0&&g.gold>=c){g.gold-=c;g.last=null;return merge(g,{k,l:0,paid:c},t)}const n=put(g,k,x,y);if(n)g.last={t:n,at:performance.now()};return n}
/* 放錯格子：6 秒內可以全額復原 */
const undoOk=g=>!!(g.last&&!g.tut&&!g.over&&performance.now()-g.last.at<6000&&g.last.t.l==0&&g.tw.includes(g.last.t));
function undo(g){if(!undoOk(g))return;const t=g.last.t;g.last=null;g.gold+=t.paid;g.tw=g.tw.filter(q=>q!=t);if(g.pick==t)g.pick=null;puff(g,t.x,t.y,12,'#fff');sfx('sfx_coin');bar()}
function move(g,t,x,y){if(!canPut(g,x,y))return false;t.x=x;t.y=y;if(g.go)t.cd=Math.max(t.cd,1);puff(g,x,y,8,'#ffe9b0',1.6);sfx('sfx_tap',.5);return true}
const cdK=g=>Math.max(.4,1-.08*g.tr.cd-.15*g.pk.cd),bag=g=>120+g.wave*15;
function perk(g,k){g.pk[k]++;if(k=='gold')g.gold+=bag(g);if(k=='life')g.life=Math.min(g.max,g.life+25)}
function draw3(g){const has=k=>g.tw.some(t=>t.k==k),pool=Object.keys(PERK).filter(k=>k=='life'?g.life<g.max:k=='f'?has('fox'):k=='w'?has('drop'):k=='bolt'?has('bunny'):k=='cd'?g.pk.cd<3:true);return pool.map(k=>[Math.random(),k]).sort((a,b)=>a[0]-b[0]).slice(0,3).map(q=>q[1])}
function offer(g,list=draw3(g),again=true){if(g.sim)return perk(g,list[0]);g.pause=true;
 modal(`<h3>選一個強化</h3><p>這一局都有效</p><div class="perks">${list.map(k=>`<button data-k="${k}"><img src="assets/${PERK[k][2]}.webp" alt=""><span><b>${PERK[k][0]}${g.pk[k]?`　已有 ${g.pk[k]}`:''}</b>${k=='gold'?`馬上拿 ${bag(g)} 金幣`:PERK[k][1]}</span></button>`).join('')}</div>${again&&sv.lv!='off'?'<button class="sub" id="mA">答對一題，重抽一次</button>':''}<div class="row"><button class="sub lv0" id="mQ">離開遊戲</button></div>`);btn('mQ',quit);
 $('modal').querySelectorAll('.perks button').forEach(b=>b.onclick=()=>{perk(g,b.dataset.k);snap(g,0);close();g.pause=false;sfx('sfx_lv',.6);say(g,PERK[b.dataset.k][0]+'！',1.5);bar()});
 if($('mA'))btn('mA',()=>ask(g,{h:'重抽挑戰',sub:'答對就換一組新的強化',done(r){if(r)good(g);offer(g,r?undefined:list,false)}}))}

/* ---------- 畫面 ---------- */
const cv=$('c'),cx=cv.getContext('2d');let V={},bgC=document.createElement('canvas');
const CALM=matchMedia('(prefers-reduced-motion:reduce)').matches;
const EL={lao:'#ffd24a',flip:'#5a9bff',sprout:'#9bea5a',drop:'#5cc8ff',fox:'#ff8a3c',bunny:'#c58bff',xuanwu:'#3fe0b0',baihu:'#d9ccff'};
// dk 崖壁、rim 地緣亮邊、gl 光色、amb 天氣、dec 小裝飾、big 場邊大景物、glow 發光景物、lift 路面提亮
const TH2=()=>{const T=THEME,m=(k,b,o)=>T[k]={...T[b],im:b,...o};
 m('lake','forest',{g:'#3f9a78',r:'#e9d3a0',cb:'#fdf0cf',dk:'#1d3b34',gl:'#d6ffe9',big:['prop_bamboo','prop_banyan']});m('field','forest',{g:'#86b83c',r:'#d9a870',cb:'#fff0b8',dk:'#5a3c18',big:['prop_ny_flower','prop_bamboo']});
 m('river','sky',{g:'#4aa9a0',r:'#f0e3c0',cb:'#ffffff',dk:'#1f4f5c',gl:'#dffcff',amb:'sea',big:['prop_ny_flower','prop_rocks']});m('craft','sky',{g:'#a9b04a',r:'#e2a888',cb:'#ffe3b0',dk:'#6b2f20',gl:'#ffe0a0',big:['prop_shrine','prop_lantern']});
 m('city','class',{g:'#5b8f5e',r:'#d98f72',cb:'#ffe2cc',dk:'#4a2430',amb:'petal',gl:'#ffe6c0',big:['prop_sh_gate','prop_ny_flower']});m('sand','sky',{g:'#d9b76a',r:'#fff0cf',cb:'#fffaf0',dk:'#8a5f2c',gl:'#fff0b8',tuft:'#a9b85a',amb:'leaf',big:['prop_ny_palm','prop_rocks']});
 m('harbor','sea',{g:'#1f6f9c',r:'#d8dfe6',cb:'#ffffff',dk:'#0b2b48',big:['prop_ny_palm','prop_rocks']});m('spring','volcano',{g:'#8a6f63',r:'#ead9c8',cb:'#ffd9b0',dk:'#4a2c26',lava:0,lift:.05,gl:'#fff0e0',amb:'steam',big:['prop_rocks','prop_shrine']});
 m('isle','storm',{g:'#35586e',r:'#b9c6d2',cb:'#e2f2ff',dk:'#14283a',gl:'#a8d8ff',tuft:'#5f9a9a',rim:'#c8ecff',big:['prop_rocks','prop_bj_tree']});m('jungle','forest',{g:'#2c6b3a',r:'#c49a6a',cb:'#e8d09a',dk:'#1c2a12',big:['prop_banyan','prop_rocks']});
 m('alpine','snow',{g:'#b4cbe2',r:'#7787ad',cb:'#ffffff',amb:'snow',big:['prop_bj_tree','prop_rocks']});m('market','night',{g:'#43306e',r:'#e0a070',cb:'#ffd98a',dk:'#24103e',gl:'#ffb85c',amb:'math',big:['prop_lantern','prop_sh_gate']});m('slip','night',{g:'#2f5596',r:'#dbe6f7',cb:'#ffffff',dk:'#101c44',gl:'#9cc4ff',rim:'#cfe0ff',amb:'slip',big:['prop_lantern','prop_xa_pagoda']})};
const THEME={
 forest:{g:'#4f9c40',r:'#e6c088',cb:'#f6e0ae',dk:'#3a2413',rim:'#d6f58a',gl:'#ffe9a0',amb:'leaf',dec:['#ffd95a','#ff8fb0','#ffffff'],tuft:'#5fc24a',big:['prop_banyan','prop_bamboo'],lift:.05},
 sea:{g:'#23808f',r:'#ecd9a6',cb:'#c4f0e6',dk:'#0d3b4c',rim:'#a8fff2',gl:'#8ff0ff',amb:'sea',dec:['#ff9ec4','#ffd9a0','#b6fff4'],tuft:'#3ad0c0',big:['prop_rocks','prop_ny_palm'],lift:.02},
 storm:{g:'#4b3888',r:'#b3a4de',cb:'#ddd0ff',dk:'#1e1238',rim:'#d6b8ff',gl:'#a98bff',amb:'rain',dec:['#b58cff','#7fe0ff'],tuft:'#8a5ae0',big:['prop_xa_wall','prop_bj_tree'],lift:.02},
 volcano:{g:'#6b2c1f',r:'#cf9272',cb:'#f0b387',dk:'#2a0d06',rim:'#ff9a4a',gl:'#ff6a2a',amb:'ember',dec:['#ff7a2a','#ffb347'],tuft:'',lava:1,big:['prop_rocks','prop_xa_wall'],lift:.2},
 sky:{g:'#7fb552',r:'#f5e2b8',cb:'#fff5d2',dk:'#7a5a34',rim:'#fff6c4',gl:'#fff3c0',amb:'petal',dec:['#ffb0cf','#ffffff','#ffe07a'],tuft:'#8fd05a',big:['prop_shrine','prop_ny_flower'],lift:.04},
 class:{g:'#285f4f',r:'#dfbb86',cb:'#f7dfa9',dk:'#0c2a24',rim:'#9fe8c4',gl:'#ffd27a',amb:'math',dec:['#ffd95a','#ffffff'],tuft:'',big:['prop_sh_gate','prop_ny_pillar'],lift:.05},
 snow:{g:'#a9c0de',r:'#8088b8',cb:'#f2f8ff',dk:'#33406a',rim:'#ffffff',gl:'#cfe8ff',amb:'hot',dec:['#ffffff','#bfe4ff'],tuft:'',big:['prop_bj_gate','prop_bj_tree'],lift:.03},
 night:{g:'#323a86',r:'#a79fe0',cb:'#d2d5ff',dk:'#120f3a',rim:'#a9b8ff',gl:'#8fa0ff',amb:'math',dec:['#7fe0ff','#ffd95a','#c79bff'],tuft:'#5a6ae8',big:['prop_lantern','prop_xa_pagoda'],lift:.02}};
TH2();for(const[k,a]of Object.entries({class:'board exam',snow:'fire ice',night:'book hour',lake:'lotus pavi',field:'leek crow',river:'dragon tea',craft:'house top',city:'case train',sand:'drift melon',harbor:'boat fish',spring:'tub tomato',isle:'turtle surf',jungle:'fern bridge',alpine:'cedar tram',market:'stall bowl',slip:'slip rack'}))THEME[k].big=[...a.split(' ').map(q=>'prop_s_'+q),THEME[k].big[0]];
for(const[k,g,ga]of[['sky','#e3c48f',.8],['lake','#3f9f92',.7],['river','#3f9fcf',.8],['craft','#a8553a',.85],['city','#2f7580',.8],['sand','#e2b566',.88],['harbor','#1f69a8',.75],['isle','#3a5f73',.8],['jungle','#1f5433',.8]])Object.assign(THEME[k],{g,ga});
const LAMP={prop_s_stall:.5,prop_s_fire:.4,prop_s_hour:.5,prop_mo_lamp:.9,prop_lantern:.62,prop_ny_pillar:.6,prop_rocks:.3,prop_shrine:.35,prop_bj_gate:.55,prop_bj_wall:.55};
/* 每一關自己的地面花紋：p 畫布、s 格子大小、w h 畫面、R 亂數 */
const PAT=(()=>{const ln=(p,c,q,f)=>{p.strokeStyle=c;p.lineWidth=q;p.beginPath();f(p);p.stroke()},
 wave=(c,q=.05,gap=1)=>(p,s,w,h)=>{for(let y=s*.4,i=0;y<h;y+=s*gap,i++)ln(p,c,s*q,p=>{for(let x=-s;x<w+s;x+=s*.8){const a=x+i%2*s*.4;p.moveTo(a,y);p.quadraticCurveTo(a+s*.2,y-s*.16,a+s*.4,y);p.quadraticCurveTo(a+s*.5,y+s*.06,a+s*.6,y)}})},
 pool=(n,a,b,c)=>(p,s,w,h,R)=>{for(let i=0;i<n;i++){const x=R(w),y=R(h),q=s*R(1.5,.8);for(const[k,f]of[[1.12,c],[1,a],[.72,b]]){p.fillStyle=f;p.beginPath();p.ellipse(x,y,q*k,q*k*.62,0,0,TAU);p.fill()}ln(p,'rgba(255,255,255,.28)',s*.03,p=>p.ellipse(x-q*.1,y-q*.1,q*.45,q*.22,0,Math.PI,5))}},
 brick=(c,d,W,H)=>(p,s,w,h)=>{for(let y=0,j=0;y<h;y+=s*H,j++)for(let x=-(j%2)*s*W/2,i=0;x<w;x+=s*W,i++){p.fillStyle=(i*7+j*3)%5<2?d:c;p.fillRect(x+s*.03,y+s*.03,s*W-s*.06,s*H-s*.06)}},
 word=(t,c,n)=>(p,s,w,h,R)=>{p.fillStyle=c;p.textAlign='center';for(let i=0;i<n;i++){p.save();p.translate(R(w),R(h));p.rotate(R(.4,-.4));p.font=`700 ${s*R(.6,.36)}px "Noto Sans TC","Microsoft JhengHei"`;p.fillText(t[i%t.length],0,0);p.restore()}},
 mix=(...f)=>(...a)=>f.forEach(q=>q(...a));
 return{
  class:word(['a²+b²=c²','y=ax+b','√2','π','x=?','2x+3','△ABC','(x,y)','∠A=90°'],'rgba(235,255,240,.5)',34),
  night:(p,s,w,h,R)=>{for(let i=0;i<9;i++){const x=R(w),y=R(h);let a=x,b=y;for(let j=0;j<4;j++){const m=a+s*R(1.3,-1.3),n=b+s*R(1.1,-1.1);ln(p,'rgba(170,200,255,.4)',s*.025,p=>{p.moveTo(a,b);p.lineTo(m,n)});p.fillStyle='#fff6c8';p.beginPath();p.arc(m,n,s*.06,0,TAU);p.fill();a=m;b=n}}},
  lake:mix(pool(7,'rgba(70,190,200,.4)','rgba(150,235,235,.28)','rgba(20,90,70,.25)'),wave('rgba(230,255,250,.16)',.03,1.3)),
  field:(p,s,w,h)=>{for(let y=0,i=0;y<h;y+=s*.5,i++){p.fillStyle=i%2?'rgba(90,60,20,.34)':'rgba(120,190,40,.2)';p.fillRect(0,y,w,s*.22);for(let x=i%2*s*.15;x<w;x+=s*.3)ln(p,i%2?'#7ed03c':'#b6ec5e',s*.035,p=>{for(const d of[-.07,0,.07]){p.moveTo(x,y+s*.14);p.lineTo(x+d*s,y-s*(.16-Math.abs(d)))}})}},
  river:mix(wave('rgba(255,255,255,.42)',.045,.8),(p,s,w,h)=>{for(let x=s*.2;x<w;x+=s*3)for(let y=0;y<h;y+=s*.42){p.fillStyle=(y/s/.42|0)%2?'#ff7a5a':'#fff';p.beginPath();p.arc(x,y,s*.07,0,TAU);p.fill()}}),
  craft:brick('rgba(196,92,60,.5)','rgba(226,128,88,.5)',.8,.4),
  city:mix(brick('rgba(255,240,220,.13)','rgba(20,50,60,.16)',1,1),(p,s,w,h)=>{for(const x of[w*.07,w*.86]){for(let y=0;y<h;y+=s*.4){p.fillStyle='rgba(80,50,34,.7)';p.fillRect(x-s*.42,y,s*.84,s*.15)}for(const d of[-.26,.26])ln(p,'rgba(225,232,240,.8)',s*.06,p=>{p.moveTo(x+d*s,0);p.lineTo(x+d*s,h)})}}),
  sand:(p,s,w,h)=>{for(let y=-s,i=0;y<h+s;y+=s*.34,i++)ln(p,i%2?'rgba(140,90,30,.26)':'rgba(255,248,215,.4)',s*.05,p=>{p.moveTo(0,y);for(let x=0;x<=w;x+=s*.5)p.lineTo(x,y+Math.sin(x/s*.8+i*.22)*s*.3+Math.sin(x/s*.3)*s*.4)})},
  harbor:mix(wave('rgba(190,235,255,.4)',.05,.7),(p,s,w,h)=>{for(const x of[0,w-s*.8])for(let y=0;y<h;y+=s*.36){p.fillStyle=(y/s/.36|0)%2?'#8a5c34':'#a57042';p.fillRect(x,y,s*.8,s*.33)}}),
  spring:pool(9,'rgba(110,215,205,.34)','rgba(205,255,245,.26)','rgba(70,48,40,.24)'),
  isle:wave('rgba(220,245,255,.5)',.08,1.05),
  jungle:(p,s,w,h,R)=>{for(let i=0;i<34;i++){const x=R(w),y=R(h),a=R(6.3),q=s*R(1,.55);p.save();p.translate(x,y);p.rotate(a);p.fillStyle=i%2?'rgba(20,70,34,.55)':'rgba(90,180,70,.4)';for(let j=0;j<7;j++)for(const d of[-1,1]){p.beginPath();p.ellipse(j*q*.15,d*q*.16*(1-j/9),q*.05,q*.19*(1-j/9),d*-.5,0,TAU);p.fill()}p.restore()}},
  alpine:(p,s,w,h,R)=>{for(let i=0;i<16;i++){const x=R(w),y=R(h),q=s*R(1.6,.8);p.fillStyle='rgba(255,255,255,.55)';p.beginPath();p.ellipse(x,y,q,q*.4,0,0,TAU);p.fill();p.fillStyle='rgba(110,140,190,.22)';p.beginPath();p.ellipse(x+q*.1,y+q*.16,q*.8,q*.24,0,0,TAU);p.fill()}for(let i=0;i<20;i++){const x=R(w),y=R(h);ln(p,'rgba(255,255,255,.9)',s*.025,p=>{for(let j=0;j<3;j++){const a=j*Math.PI/3,c=Math.cos(a)*s*.13,d=Math.sin(a)*s*.13;p.moveTo(x-c,y-d);p.lineTo(x+c,y+d)}})}},
  market:brick('rgba(255,170,90,.16)','rgba(150,60,140,.3)',.5,.5),
  slip:(p,s,w,h,R)=>{for(let i=0;i<26;i++){p.save();p.translate(R(w),R(h));p.rotate(R(.9,-.9));const q=s*R(.5,.34);for(const d of[-.55,.55]){p.fillStyle='rgba(240,247,255,.62)';p.beginPath();p.ellipse(d*q,0,q*.36,q*.82,0,0,TAU);p.fill();ln(p,'rgba(40,110,235,.85)',q*.15,p=>{p.moveTo(d*q-q*.28,q*.05);p.lineTo(d*q,-q*.42);p.lineTo(d*q+q*.28,q*.05)})}p.restore()}}}})();
const PH=matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<600;let LQ=PH?1:false,slowN=0;// 手機跑不動時自動降解析度
function layout(){const b=$('board'),w=b.clientWidth,h=b.clientHeight,dpr=Math.min(LQ>1?1.2:LQ?1.5:2,devicePixelRatio||1);if(!w||!h)return;
 if(cv.width!=Math.round(w*dpr)||cv.height!=Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}
 const land=Math.min(w/H,h/(W+.7))>Math.min(w/W,h/(H+.7)),c=land?H:W,r=land?W:H,s=Math.min(w/c,h/(r+.7));V={w,h,dpr,land,s,ox:(w-c*s)/2,oy:(h-(r+.7)*s)/2+s*.5};bgKey=''}
const X=(x,y)=>V.ox+((V.land?y:x)+.5)*V.s,Y=(x,y)=>V.oy+((V.land?x:y)+.5)*V.s;
function cellAt(px,py){const a=Math.floor((px-V.ox)/V.s),b=Math.floor((py-V.oy)/V.s);return V.land?[b,a]:[a,b]}
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};

// 快取：描邊角色、白色閃光、柔光點
const CA={};
function outl(k){const im=IM[k];if(!ok(im))return null;if(CA[k])return CA[k];/* 手機把圖縮到夠用的大小，省記憶體；大招要放大的人物除外 */const f=LQ&&!/^(zhuang|p_)/.test(k)?Math.min(1,300/im.naturalHeight):1,w=Math.round(im.naturalWidth*f),h=Math.round(im.naturalHeight*f),p=Math.ceil(h*.03),r=h*.016,a=mk(w+2*p,h+2*p),b=mk(a.width,a.height),x=b.getContext('2d'),y=a.getContext('2d');
 x.drawImage(im,p,p,w,h);x.globalCompositeOperation='source-in';x.fillStyle='#1b0f2b';x.fillRect(0,0,b.width,b.height);
 y.globalAlpha=.3;for(let i=0;i<12;i++)y.drawImage(b,Math.cos(i*TAU/12)*r,Math.sin(i*TAU/12)*r);y.globalAlpha=1;y.drawImage(im,p,p,w,h);
 /* 受擊閃白不用太細，一半大小就好 */const w2=mk(a.width/2,a.height/2),z=w2.getContext('2d');z.scale(.5,.5);z.drawImage(im,p,p,w,h);z.globalCompositeOperation='source-in';z.fillStyle='#fff';z.fillRect(0,0,a.width,a.height);b.width=b.height=0;
 return CA[k]={c:a,w:w2,p,h}}
function spO(c,k,x,y,h,o={}){const q=outl(k);if(!q)return;const f=h/q.h,w=q.c.width*f,H2=q.c.height*f;c.save();c.translate(x,y);if(o.rot)c.rotate(o.rot);if(o.sx)c.scale(o.sx,o.sy);if(o.a!=null)c.globalAlpha=o.a;
 c.drawImage(q.c,-w/2,-H2+q.p*f,w,H2);if(o.fl>0){c.globalAlpha=(o.a==null?1:o.a)*o.fl;c.drawImage(q.w,-w/2,-H2+q.p*f,w,H2)}c.restore()}
function spr(c,im,x,y,h,o={}){if(!ok(im))return;const w=h*im.naturalWidth/im.naturalHeight;c.save();c.translate(x,y);if(o.rot)c.rotate(o.rot);if(o.sx)c.scale(o.sx,o.sy);if(o.a!=null)c.globalAlpha=o.a;c.drawImage(im,-w/2,-h,w,h);c.restore()}
const GL={};function glow(c,col,x,y,r,a=1,ry=r){if(!(a>0&&r>0))return;if(col.length==4)col='#'+col[1]+col[1]+col[2]+col[2]+col[3]+col[3];let g=GL[col];if(!g){g=GL[col]=mk(64,64);const q=g.getContext('2d'),d=q.createRadialGradient(32,32,0,32,32,32);d.addColorStop(0,col);d.addColorStop(.35,col+'88');d.addColorStop(1,col+'00');q.fillStyle=d;q.fillRect(0,0,64,64)}
 c.globalCompositeOperation='lighter';c.globalAlpha=Math.min(1,a);c.drawImage(g,x-r,y-ry,r*2,ry*2);c.globalAlpha=1;c.globalCompositeOperation='source-over'}
function pic(c,k,x,y,z,rot=0,a=1,add=true,flat=1){const im=IM[k];if(!ok(im)||a<=0)return;c.save();c.translate(x,y);if(flat!=1)c.scale(1,flat);c.rotate(rot);c.globalAlpha=Math.min(1,a);if(add)c.globalCompositeOperation='lighter';const w=z*im.naturalWidth/im.naturalHeight;c.drawImage(im,-w/2,-z/2,w,z);c.restore()}

/* 地圖：石板路是凹下去的，草地有厚度與崖壁，全部預先畫好一次 */
const TN={};function tint(k,col,a){const im=IM[k];if(!ok(im))return im;const q=k+col+a;if(TN[q])return TN[q];const m=mk(im.naturalWidth,im.naturalHeight),z=m.getContext('2d');z.drawImage(im,0,0);z.globalCompositeOperation='source-atop';z.globalAlpha=a;z.fillStyle=col;z.fillRect(0,0,m.width,m.height);m.complete=true;m.naturalWidth=m.width;m.naturalHeight=m.height;return TN[q]=m}
function drawBg(g){const k=[g.si,V.w,V.h,V.dpr].join();if(k==bgKey)return;const S=g.S,T=THEME[S.bg],gi=IM['g_'+(T.im||S.bg)],ri=IM['r_'+(T.im||S.bg)];bgKey=k;
 bgC.width=cv.width;bgC.height=cv.height;const c=bgC.getContext('2d'),s=V.s,D=V.dpr,w=V.w,h=V.h;let r=g.si*131+7;const rr=(a=1,b=0)=>{r=(r*16807)%2147483647;return b+(a-b)*r/2147483647};
 const lay=()=>{const m=mk(cv.width,cv.height),x=m.getContext('2d');x.setTransform(D,0,0,D,0,0);return[m,x]};
 const tile=(x,im,q)=>{if(ok(im))for(let a=0;a<w;a+=q)for(let b=0;b<h;b+=q)x.drawImage(im,a,b,q+1,q+1);else{x.fillStyle='#445';x.fillRect(0,0,w,h)}};
 const trace=(x,q)=>{x.lineCap=x.lineJoin='round';x.lineWidth=q;for(const p of S.path){x.beginPath();const e=p[0];x.moveTo(X(e[0],e[1]-12),Y(e[0],e[1]-12));for(const z of p)x.lineTo(X(z[0],z[1]),Y(z[0],z[1]));x.stroke()}};
 c.setTransform(D,0,0,D,0,0);
 // 路的形狀（邊緣不規則）
 const[M,m]=lay();m.strokeStyle=m.fillStyle='#000';trace(m,s*.9);
 // 路面
 tile(c,ri,s*3.4);c.fillStyle=T.r;c.globalAlpha=.5;c.fillRect(0,0,w,h);c.globalAlpha=1;if(T.lift){c.fillStyle=`rgba(255,240,215,${T.lift})`;c.fillRect(0,0,w,h)}
 c.strokeStyle='rgba(255,246,220,.07)';for(const q of[.6,.45,.3])trace(c,s*q);
 if(T.lava){c.globalCompositeOperation='lighter';c.strokeStyle='rgba(255,80,10,.09)';for(const q of[1.05,1,.94,.88])trace(c,s*q);c.globalCompositeOperation='source-over'}
 for(let i=0;i<24;i++){const p=g.paths[i%g.paths.length],[x,y,dx,dy]=p.at(rr(p.L)),o=rr(.4,-.4),a=X(x-dy*o,y+dx*o),b=Y(x-dy*o,y+dx*o),R=s*rr(.055,.015);c.fillStyle='rgba(0,0,0,.35)';c.beginPath();c.ellipse(a+1,b+R*.6,R*1.15,R*.7,0,0,TAU);c.fill();c.fillStyle=['#cbbfae','#a99a8a','#8b8078'][i%3];c.beginPath();c.ellipse(a,b,R,R*.75,rr(3),0,TAU);c.fill()}
 // 草地層（挖掉路）
 const[P,p]=lay();tile(p,gi,s*4.6);p.fillStyle=T.g;p.globalAlpha=T.ga||.6;p.fillRect(0,0,w,h);p.globalAlpha=1;
 // 棋盤草皮：一格一格看得清楚，也讓整張圖有設計感
 for(let a=Math.floor(-V.ox/s)-1;V.ox+a*s<w;a++)for(let b=Math.floor(-V.oy/s)-1;V.oy+b*s<h;b++){p.fillStyle=(a+b)&1?'rgba(255,255,235,.085)':'rgba(0,0,30,.085)';p.fillRect(V.ox+a*s,V.oy+b*s,s+.5,s+.5)}
 {const f=PAT[S.bg];if(f){let q=g.si*77+13;p.save();f(p,s,w,h,(a=1,b=0)=>{q=(q*16807)%2147483647;return b+(a-b)*q/2147483647});p.restore()}}
 for(let i=0;i<10;i++){const x=rr(w),y=rr(h),R=s*rr(3.4,1.8),q=p.createRadialGradient(x,y,0,x,y,R),li=i%2;q.addColorStop(0,li?T.gl+'2e':'rgba(0,0,10,.24)');q.addColorStop(1,li?T.gl+'00':'rgba(0,0,10,0)');p.fillStyle=q;p.fillRect(x-R,y-R,R*2,R*2)}
 for(let i=0;i<46;i++){const x=rr(w),y=rr(h);p.fillStyle='rgba(0,0,0,.3)';p.beginPath();p.ellipse(x,y+1.5,s*.05,s*.025,0,0,TAU);p.fill();const col=T.dec[i%T.dec.length],R=s*rr(.045,.022);if(i%3&&T.tuft){p.fillStyle=col;for(let j=0;j<5;j++){p.beginPath();p.arc(x+Math.cos(j*TAU/5)*R,y-R+Math.sin(j*TAU/5)*R*.8,R*.7,0,TAU);p.fill()}p.fillStyle='#fff3a8';p.beginPath();p.arc(x,y-R,R*.55,0,TAU);p.fill()}else{p.fillStyle=col+'aa';p.beginPath();p.moveTo(x-R,y);p.lineTo(x-R*.3,y-R*2.6);p.lineTo(x+R*.6,y-R*1.4);p.lineTo(x+R,y);p.fill()}}
 // 路緣石：一塊一塊排整齊
 {p.save();const tr=(q,col,d)=>{p.strokeStyle=col;p.setLineDash(d||[]);trace(p,q);p.setLineDash([])};tr(s*1.2,'rgba(0,0,20,.28)');tr(s*1.12,T.dk);p.lineCap='butt';tr2(p,s*1.09);p.restore();function tr2(x,q){x.lineWidth=q;x.lineJoin='round';x.strokeStyle=T.cb;x.setLineDash([s*.3,s*.045]);for(const z of S.path){x.beginPath();x.moveTo(X(z[0][0],z[0][1]-12),Y(z[0][0],z[0][1]-12));for(const v of z)x.lineTo(X(v[0],v[1]),Y(v[0],v[1]));x.stroke()}x.setLineDash([])}}
 p.globalCompositeOperation='destination-out';p.setTransform(1,0,0,1,0,0);p.drawImage(M,0,0);
 const sil=(col,a)=>{const n=mk(cv.width,cv.height),x=n.getContext('2d');x.drawImage(P,0,0);x.globalCompositeOperation='source-atop';x.globalAlpha=a;x.fillStyle=col;x.fillRect(0,0,n.width,n.height);return n};
 const blk=sil('#000008',1),wall=sil(T.dk,.8),wal2=sil(T.dk,.5),rim=sil(T.rim,1),dp=s*.23*D;
 c.setTransform(1,0,0,1,0,0);c.globalAlpha=.075;for(let i=1;i<=9;i++)c.drawImage(blk,i*s*.018*D,dp+i*s*.035*D);c.globalAlpha=1;
 for(let y=Math.round(dp);y>0;y--)c.drawImage(y>dp*.5?wall:wal2,0,y);
 c.drawImage(P,0,0);
 {const n=mk(cv.width,cv.height),x=n.getContext('2d');x.drawImage(rim,0,0);x.globalCompositeOperation='destination-out';x.drawImage(blk,0,-s*.045*D);c.globalAlpha=T.lava?.95:.7;c.drawImage(n,0,0);c.globalAlpha=1}
 c.setTransform(D,0,0,D,0,0);
 // 邊緣草叢與石頭
 const lo=mk(w/3,h/3),lx=lo.getContext('2d');lx.drawImage(M,0,0,lo.width,lo.height);const A=lx.getImageData(0,0,lo.width,lo.height).data,road=(x,y)=>{x=Math.round(x/3);y=Math.round(y/3);return x>=0&&y>=0&&x<lo.width&&y<lo.height&&A[(y*lo.width+x)*4+3]>100};
 const pts=[];for(let i=0;i<5000&&pts.length<46;i++){const x=rr(w),y=rr(h);if(road(x,y))continue;const dn=road(x,y+s*.13),sd=road(x+s*.13,y)||road(x-s*.13,y)||road(x,y-s*.13);if(dn||sd)pts.push([x,y,dn])}
 pts.sort((a,b)=>a[1]-b[1]).forEach(([x,y,dn],i)=>{if(i%9==0){const R=s*rr(.13,.07);c.fillStyle='rgba(0,0,0,.35)';c.beginPath();c.ellipse(x+2,y+R*.55,R*1.2,R*.6,0,0,TAU);c.fill();const q=c.createLinearGradient(0,y-R,0,y+R);q.addColorStop(0,T.lava?'#7a5a52':'#d8d3cc');q.addColorStop(1,T.lava?'#2c1a18':'#6d6a74');c.fillStyle=q;c.beginPath();c.ellipse(x,y,R,R*.78,0,0,TAU);c.fill();c.fillStyle='rgba(255,255,255,.25)';c.beginPath();c.ellipse(x-R*.25,y-R*.35,R*.4,R*.2,0,0,TAU);c.fill()}
  else if(T.tuft){for(let j=0;j<6;j++){const a=(j-2.5)*.3+rr(.15,-.15),l=s*rr(.2,.1);c.strokeStyle=j%2?T.tuft:T.rim;c.globalAlpha=.9;c.lineWidth=Math.max(1,s*.026);c.beginPath();c.moveTo(x+(j-2.5)*s*.022,y+s*.05);c.quadraticCurveTo(x+(j-2.5)*s*.03,y-l*.5,x+Math.sin(a)*l,y+s*.05-Math.cos(a)*l);c.stroke()}c.globalAlpha=1}});
 // 場邊大景物（格子外才放，不擋路、不佔格子）
 const out=[];for(let i=0;i<600&&out.length<44;i++){const x=rr(w+s*.4,-s*.4),y=rr(h+s*.9,s*.2),ins=x>V.ox-s*.5&&x<w-V.ox+s*.5&&y>V.oy-s*.1;if(ins||[-.6,0,.6].some(a=>[-.5,0,.3].some(b=>road(x+a*s,y+b*s)))||out.some(o=>Math.hypot(o[0]-x,(o[1]-y)*1.4)<s*1.3))continue;out.push([x,y,T.big[out.length%T.big.length],s*rr(2.3,1.5)])}
 out.sort((a,b)=>a[1]-b[1]).forEach(([x,y,n,z])=>{shadow(x+s*.12,y,z*.3,c);spr(c,tint(n,T.g,n.startsWith('prop_s_')?.1:.34),x,y+s*.08,z)});
 // 光與暗角
 c.globalCompositeOperation='soft-light';const q=c.createRadialGradient(w*.3,h*.1,0,w*.3,h*.1,Math.hypot(w,h)*.8);q.addColorStop(0,T.gl);q.addColorStop(.45,T.gl+'40');q.addColorStop(1,'rgba(0,0,30,.75)');c.fillStyle=q;c.fillRect(0,0,w,h);c.globalCompositeOperation='source-over';
 if(S.hid==1){const l=c.createLinearGradient(0,0,w,0);l.addColorStop(0,'rgba(255,60,10,.6)');l.addColorStop(.42,'rgba(255,110,40,.18)');l.addColorStop(.56,'rgba(160,220,255,.05)');l.addColorStop(1,'rgba(70,160,255,.32)');c.fillStyle=l;c.fillRect(0,0,w,h)}
 const v=c.createRadialGradient(w/2,h/2,Math.min(w,h)*.42,w/2,h/2,Math.hypot(w,h)*.56);v.addColorStop(0,'rgba(8,0,26,0)');v.addColorStop(1,'rgba(8,0,26,.62)');c.fillStyle=v;c.fillRect(0,0,w,h)}

/* 正賦文理主堡：3D 算圖（build_castle.py）＋金色護罩；學生站在門口，受傷會冒煙、著火 */
function castle(g,x,y,s,hurt,now){const c=cx,z=s*3.05,w=z*.86,r=g.life/g.max,j=hurt?Math.sin(now*70)*s*.06:0;x=Math.max(w*.5,Math.min(x,V.w-w*.5-2));y=Math.min(y+s*.62,V.h-s*.12);
 shadow(x+s*.1,y-s*.35,s*1.35);glow(c,'#ffd27a',x,y-s*.5,s*2.1,.34+.06*Math.sin(now*2),s*1.1);pic(c,'fx_ring',x,y-s*.42,s*3.5,now*.35,.55+.15*Math.sin(now*2),true,.42);
 spO(c,'castle',x+j,y,z,{fl:hurt?.45:0});
 // 窗光與帽頂光芒
 glow(c,'#ffc850',x-z*.29,y-z*.33,s*.34,.45+.15*Math.sin(now*3));glow(c,'#ffc850',x+z*.27,y-z*.4,s*.34,.45+.15*Math.sin(now*3+1));glow(c,'#ffe9a0',x,y-z*.9,s*.5,.4+.25*Math.sin(now*2.2));
 if(!LQ)for(let i=0;i<5;i++){const f=(now*.22+i/5)%1;glow(c,'#ffe07a',x+Math.sin(i*2.4+now*.5)*w*.5,y-s*.3-f*z*.95,s*.1,Math.sin(f*Math.PI)*.9)}
 // 門口的學生：打贏會跳，受攻擊會抖
 const up=g.cheer>0?Math.abs(Math.sin(now*9))*s*.24:Math.abs(Math.sin(now*2.2))*s*.03;for(const[k,q]of[['tr_girl_go',-1],['tr_boy_go',1]]){const X0=x+q*w*.42+j,Y0=y+s*.02;shadow(X0,Y0,s*.24);spO(c,k,X0,Y0-up,s*.98)}
 if(r<.65)for(let i=0;i<(r<.35?6:3);i++){const f=(now*.35+i/6)%1;pic(c,'fx_swirl',x+(i%2?.24:-.2)*w+Math.sin(now+i)*s*.1,y-z*(.62+f*.4),s*(.4+f*.8),now+i,(1-f)*.5)}
 if(r<.35)for(let i=0;i<4;i++){const f=(now*1.5+i/4)%1;pic(c,'fx_fire',x+[-.27,.25,.05,-.1][i]*w,y-z*([.5,.55,.68,.3][i]+f*.06),s*.5*(1-f*.4),Math.sin(now*6+i)*.2,.95,false)}
 if(hurt)glow(c,'#ff3030',x,y-s*1.2,s*2.2,.6);
 {const L=s*2.3,h=s*.26,bx=x-L/2,by=y-z-s*.06;c.fillStyle='#1b0f2b';c.beginPath();c.roundRect(bx-3,by-3,L+6,h+6,h);c.fill();c.fillStyle=r>.5?'#7be04a':r>.25?'#ffc93c':'#ff4d4d';c.beginPath();c.roundRect(bx,by,Math.max(h,L*r),h,h/2);c.fill();label('正賦 '+g.life+'/'+g.max,x,by+h/2+1,s*.27,'#fff')}}
function shadow(x,y,r,c=cx){c.fillStyle=LQ?'rgba(6,0,20,.36)':'rgba(6,0,20,.2)';for(const k of LQ?[1]:[1.15,.95,.72]){c.beginPath();c.ellipse(x,y,r*k,r*.36*k,0,0,TAU);c.fill()}}
function drawZ(e,x,y,h,o,now){const f=e.form,k=e.b.z==3?'zhuang_slip':e.b.z==1?'zhuang':f=='hot'?'zhuang_hot':f=='snow'?'zhuang_snow':'zhuang_mix',c=cx,w=h*.53,b=Math.sin(now*3)*h*.02;
 const col=f=='hot'?['#ff5a1f','#7d1200']:f=='snow'?['#8fdcff','#1c5f9c']:f=='mix'?['#ff8a4a','#2b6fae']:e.b.z==3?['#3f86ff','#0b2a78']:['#ff3355','#4a0620'];
 glow(c,col[0],x,y-h*.5,h*.95,.75+.15*Math.sin(now*4));if(f=='mix')glow(c,'#5cc8ff',x+h*.2,y-h*.4,h*.7,.6);
 for(let i=0;i<7;i++){const a=now*1.3+i*TAU/7,q=(now*.6+i/7)%1;pic(c,f=='snow'||f=='mix'&&i%2?'fx_water':f=='hot'||f=='mix'?'fx_fire':'sym_'+['pi','plus','times','div','sqrt'][i%5],x+Math.cos(a)*h*.55,y-h*.5+Math.sin(a)*h*.18-q*h*.1,h*.17,f?a*2:Math.sin(a)*.3,.9,!!f)}
 const cg=c.createLinearGradient(x-w*.8,0,x+w*.8,0);cg.addColorStop(0,col[1]);cg.addColorStop(.5,col[0]);cg.addColorStop(1,col[1]);c.fillStyle=cg;c.strokeStyle='#ffd95a';c.lineWidth=Math.max(1.5,h*.016);c.beginPath();c.moveTo(x-w*.12,y-h*.66);c.quadraticCurveTo(x-w*.8,y-h*.35+b,x-w*.75+b*2,y-h*.02);for(let i=0;i<5;i++)c.quadraticCurveTo(x-w*.6+i*w*.3,y-h*.1,x-w*.45+i*w*.3+b*2,y-h*.02);c.quadraticCurveTo(x+w*.8,y-h*.4+b,x+w*.3,y-h*.66);c.closePath();c.fill();c.stroke();
 spO(c,k,x,y,h,o);const im=IM.hat_crown;if(ok(im)&&e.b.z!=3)spO(c,'hat_crown',x+w*.03,y-h*.96,h*.17,{rot:Math.sin(now*3)*.03})}

/* 夥伴腳下的石台：等級越高越華麗 */
let PED={},PEDk='';
function ped(c,x,y,s,l,col,now,i){const w=s*[.44,.49,.55][l],t=s*[.09,.12,.15][l],D=V.dpr;if(PEDk!=s+'/'+D){PEDk=s+'/'+D;PED={}}
 let q=PED[l];if(!q){const m=mk(s*1.7*D,s*1.1*D),z=m.getContext('2d');z.setTransform(D,0,0,D,s*.85*D,s*.5*D);shadow(s*.05,t*.8,w*1.15,z);
  const g=z.createLinearGradient(-w,0,w,0),A=[['#c3bccb','#5a5468'],['#cfe6ff','#3d6ea8'],['#ffe9a0','#a8690c']][l];g.addColorStop(0,A[0]);g.addColorStop(1,A[1]);
  z.fillStyle='#1b0f2b';z.beginPath();z.ellipse(0,t+1.5,w+2,w*.4+2,0,0,TAU);z.fill();z.fillStyle=g;z.beginPath();z.ellipse(0,0,w,w*.4,0,Math.PI,0,true);z.lineTo(w,t);z.ellipse(0,t,w,w*.4,0,0,Math.PI);z.closePath();z.fill();
  z.fillStyle=A[0];z.beginPath();z.ellipse(0,0,w,w*.4,0,0,TAU);z.fill();z.fillStyle='#2a1c40';z.beginPath();z.ellipse(0,0,w*.84,w*.33,0,0,TAU);z.fill();q=PED[l]=m}
 c.drawImage(q,x-s*.85,y-s*.5,s*1.7,s*1.1);
 glow(c,col,x,y,w*.95,.55+.2*Math.sin(now*2.4+i),w*.4);if(l==2&&!LQ)pic(c,'fx_ring',x,y-s*.02,w*2.7,now*.8+i,.85,true,.4)}

function weather(c,g,now){const w=V.w,h=V.h,T=THEME[g.S.bg],a=T.amb,s=V.s,F=(i,v,p)=>((i*v+p)%1+1)%1;
 if(!LQ&&(a=='leaf'||a=='sky'||a=='petal'||a=='sea')){c.save();c.globalCompositeOperation='lighter';for(let i=0;i<4;i++){const x=w*(.05+i*.26),k=.05+.035*Math.sin(now*.5+i*2),q=c.createLinearGradient(x,0,x+w*.12,h);q.addColorStop(0,T.gl);q.addColorStop(.85,T.gl+'00');c.globalAlpha=k;c.fillStyle=q;c.beginPath();c.moveTo(x,-5);c.lineTo(x+w*.07,-5);c.lineTo(x+w*.27,h);c.lineTo(x+w*.1,h);c.fill()}c.restore()}
 if(a=='leaf')for(let i=0;i<(LQ?8:20);i++){const x=F(i,.137,Math.sin(now*.3+i)*.03+now*.004)*w,y=F(i,.291,Math.cos(now*.4+i*2)*.03)*h;glow(c,i%3?'#d8ff7a':'#ffe07a',x,y,s*.16,.35+.55*Math.sin(now*1.7+i*1.9))}
 if(a=='sea')for(let i=0;i<(LQ?12:26);i++){const y=(1-F(i,.391,now*(.03+i%5*.008)))*h,x=F(i,.173,0)*w+Math.sin(now+i)*s*.2,R=s*(.04+i%4*.022);c.strokeStyle='rgba(215,255,255,.6)';c.lineWidth=1.2;c.beginPath();c.arc(x,y,R,0,TAU);c.stroke();c.fillStyle='rgba(255,255,255,.7)';c.beginPath();c.arc(x-R*.35,y-R*.35,R*.22,0,TAU);c.fill()}
 if(a=='rain'){c.strokeStyle='rgba(200,210,255,.32)';c.lineWidth=1.3;c.beginPath();for(let i=0;i<(LQ?36:70);i++){const x=F(i,.193,now*.05)*w*1.1,y=F(i,.377,now*(1.1+i%4*.15))*h;c.moveTo(x,y);c.lineTo(x-s*.07,y+s*.36)}c.stroke();const t=now%9;if(!CALM&&t<.22){c.fillStyle=`rgba(200,190,255,${.22*(1-t/.22)})`;c.fillRect(0,0,w,h)}}
 if(a=='ember'){glow(c,'#ff4a10',w/2,h*1.05,w*.75,.24+.06*Math.sin(now*1.3),h*.5);for(let i=0;i<(LQ?14:34);i++){const f=F(i,.391,now*(.05+i%5*.014)),x=F(i,.173,0)*w+Math.sin(now*1.4+i)*s*.35;glow(c,i%3?'#ff8a2a':'#ffd06a',x,(1-f)*h,s*(.07+i%3*.035),.95*(1-f))}}
 if(a=='petal')for(let i=0;i<(LQ?12:26);i++){const f=F(i,.391,now*(.03+i%5*.006)),x=F(i,.173,now*.012)*w*1.1-w*.05+Math.sin(now+i)*s*.35;c.save();c.translate(x,f*h);c.rotate(now*(i%2?1:-1)+i);c.scale(1,.45+.4*Math.sin(now*2+i));c.fillStyle=i%3?'#ffc2da':'#fff1f6';c.beginPath();c.ellipse(0,0,s*.085,s*.05,0,0,TAU);c.fill();c.restore()}
 if(a=='math')for(let i=0;i<(LQ?6:12);i++){const f=F(i,.391,now*(.014+i%4*.004)),x=F(i,.273,0)*w+Math.sin(now*.6+i)*s*.4,y=(1-f)*h;pic(c,'sym_'+['pi','plus','times','div','sqrt'][i%5],x,y,s*(.32+i%3*.08),Math.sin(now*.7+i)*.4,.42*Math.sin(f*Math.PI),false);glow(c,T.gl,x,y,s*.3,.3*Math.sin(f*Math.PI))}
 if(a=='slip')for(let i=0;i<(LQ?5:9);i++){const f=F(i,.391,now*(.02+i%4*.006)),x=F(i,.273,0)*w+Math.sin(now*.6+i)*s*.5;pic(c,'th_slipper',x,f*h,s*(.36+i%3*.08),now*(i%2?.8:-.8)+i,.4*Math.sin(f*Math.PI),false)}
 if(a=='snow')for(let i=0;i<(LQ?24:60);i++){const f=F(i,.391,now*(.03+i%7*.011));c.fillStyle='rgba(255,255,255,.92)';c.beginPath();c.arc(F(i,.173,0)*w+Math.sin(now+i)*s*.35,f*h,s*(.018+i%3*.013),0,TAU);c.fill()}
 if(a=='steam')for(let i=0;i<(LQ?6:14);i++){const f=F(i,.391,now*(.03+i%4*.008));glow(c,'#ffffff',F(i,.273,0)*w+Math.sin(now*.5+i)*s*.6,(1-f)*h,s*(.7+f*1.3),.2*Math.sin(f*Math.PI))}
 if(a=='hot')for(let i=0;i<(LQ?24:60);i++){const hot=i%2,sp=.03+i%7*.011,f=F(i,.391,now*sp),x=hot?F(i,.173,0)*w*.52+Math.sin(now+i)*s*.3:w*.44+F(i,.173,0)*w*.58+Math.sin(now+i)*s*.35;if(hot)glow(c,'#ff8a2a',x,(1-f)*h,s*(.07+i%3*.035),1-f);else{c.fillStyle='rgba(255,255,255,.92)';c.beginPath();c.arc(x,f*h,s*(.018+i%3*.013),0,TAU);c.fill()}}}

let VL={},VLk='';function veil(c,k,r,a,b){if(VLk!=V.w+'/'+V.h){VLk=V.w+'/'+V.h;VL={}}let m=VL[k];if(!m){m=VL[k]=mk(V.w/4,V.h/4);const z=m.getContext('2d');z.scale(.25,.25);const v=z.createRadialGradient(V.w/2,V.h/2,Math.min(V.w,V.h)*r,V.w/2,V.h/2,Math.hypot(V.w,V.h)*.55);v.addColorStop(0,a);v.addColorStop(1,b);z.fillStyle=v;z.fillRect(0,0,V.w,V.h)}c.drawImage(m,0,0,V.w,V.h)}
let SMK=null;const smoke=()=>{if(SMK)return SMK;SMK=mk(128,128);const z=SMK.getContext('2d'),q=z.createRadialGradient(64,58,8,64,64,63);q.addColorStop(0,'rgba(255,255,255,1)');q.addColorStop(.6,'rgba(240,236,226,.85)');q.addColorStop(.85,'rgba(214,208,200,.4)');q.addColorStop(1,'rgba(214,208,200,0)');z.fillStyle=q;z.fillRect(0,0,128,128);return SMK};
const POP=q=>q<.18?2.2-q/.18*1.35:.85+Math.min(.15,(q-.18)*1.2);
/* 紅筆打勾 */
function tickAt(c,x,y,z,a){c.save();c.translate(x,y);c.rotate(-.08);c.globalAlpha=a;c.lineCap=c.lineJoin='round';for(const[w,k]of[[z*.42,'#fff'],[z*.27,'#e5142c']]){c.lineWidth=w;c.strokeStyle=k;c.beginPath();c.moveTo(-z*.62,-z*.02);c.lineTo(-z*.15,z*.5);c.lineTo(z*.78,-z*.7);c.stroke()}c.restore()}
/* 從天而降的閃電：連對越多越粗 */
function zaps(c,g,s,now){for(const p of g.fx)if(p.zap){const a=p.l/p.m,x=X(p.x,p.y),y=Y(p.x,p.y),pw=1+Math.min(p.n,12)*.1,N=9;c.globalCompositeOperation='lighter';const top=c.createLinearGradient(0,0,0,y);top.addColorStop(0,'rgba(255,230,110,0)');top.addColorStop(1,`rgba(255,236,150,${.4*a})`);c.fillStyle=top;c.beginPath();c.moveTo(x-s*.35*pw,-10);c.lineTo(x+s*.35*pw,-10);c.lineTo(x+s*.7*pw,y);c.lineTo(x-s*.7*pw,y);c.fill();
  for(let b=0;b<(p.n>4?3:2);b++){const P=[[x+rnd(s,-s)*b,-10]];for(let i=1;i<N;i++){const f=i/N;P.push([x+rnd(s*.55,-s*.55)*(1-f*.5),y*f])}P.push([x,y]);for(const[w,k,al]of[[s*.34*pw,'#ffb01f',.35],[s*.15*pw,'#ffe45c',.9],[s*.06*pw,'#fff',1]]){c.globalAlpha=al*a*(b?.55:1);c.strokeStyle=k;c.lineWidth=w;c.lineJoin='round';c.beginPath();P.forEach((q,i)=>i?c.lineTo(...q):c.moveTo(...q));c.stroke()}}
  c.globalAlpha=1;c.globalCompositeOperation='source-over';glow(c,'#fff2a0',x,y,s*1.8*pw,a);pic(c,'fx_spark',x,y,s*2.2*pw,now*6,a)}
 for(const p of g.fx)if(p.tick){const q=1-p.l/p.m;tickAt(c,X(p.x,p.y),Y(p.x,p.y)-s*(.45+q*.35),s*.44*p.tick*POP(q),Math.min(1,p.l/p.m*2.5))}}
/* 怪物頭上的小黑板 */
function bubble(c,g,s,now){const e=g.wk,q=g.qk.q,h=e.h*s*(e.t=='boss'?1.14:1.36),x0=X(e.x,e.y),y0=Y(e.x,e.y)+s*.3,z=Math.max(12.5,s*.37),R=h*.52,p=1+.05*Math.sin(now*6);
 c.strokeStyle='#ffe45c';c.lineWidth=Math.max(2,s*.07);for(let i=0;i<4;i++){const a=now*2+i*TAU/4;c.beginPath();c.ellipse(x0,y0,R*p,R*.42*p,0,a,a+1);c.stroke()}
 c.font=`900 ${z}px "Noto Sans TC","Microsoft JhengHei"`;const w=c.measureText(q).width+z*1.1,H=z*1.75,x=Math.max(w/2+5,Math.min(V.w-w/2-5,x0));let y=y0-h-H*.62;const up=y-H/2>4;if(!up)y=Math.max(H/2+4,y);
 c.fillStyle='rgba(6,0,20,.4)';c.beginPath();c.roundRect(x-w/2+2,y-H/2+4,w,H,z*.35);c.fill();if(up){c.fillStyle='#a8733f';c.beginPath();c.moveTo(x0-z*.4,y+H/2-1);c.lineTo(x0+z*.4,y+H/2-1);c.lineTo(x0,y+H/2+z*.5);c.fill()}
 c.fillStyle='#1b5140';c.strokeStyle='#c58a4c';c.lineWidth=Math.max(2.5,z*.2);c.beginPath();c.roundRect(x-w/2,y-H/2,w,H,z*.3);c.fill();c.stroke();c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.fillText(q,x,y+z*.06)}
const FML={el:['3×7=21','25×4=100','1/2+1/3','S=ab','3.14×r²','60%','12÷4','0.5'],jh:['a²+b²=c²','(a+b)²','y=ax+b','√2','x²−1=0','πr²','2³=8','|−5|'],sh:['log₂8=3','sin²θ+cos²θ=1','C(n,k)','a·b=0','eˣ','Σk','f(x)','i²=−1']};
/* 大招畫面 */
function ultDraw(c,g,s,now){const t=g.ul.t,w=V.w,h=V.h,fa=t<.2?t/.2:t>1.45?Math.max(0,1-(t-1.45)/.3):1,e=1-Math.pow(1-Math.min(1,t/.42),3),z=g.S.boss&&g.S.boss.z,S=Math.min(w,h*1.1);c.save();c.globalAlpha=fa*.8;c.fillStyle='#120722';c.fillRect(-20,-20,w+40,h+40);
 c.translate(w/2,h*.52);c.rotate(now*.35);c.globalCompositeOperation='lighter';for(let i=0;i<14;i++){const a=i*TAU/14;c.globalAlpha=fa*(i%2?.2:.34);c.fillStyle=i%2?'#ff7a2a':'#ffc93c';c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(a)*w*1.6,Math.sin(a)*w*1.6);c.lineTo(Math.cos(a+.2)*w*1.6,Math.sin(a+.2)*w*1.6);c.fill()}c.restore();c.save();
 glow(c,'#ffd95a',w/2,h*.5,S*.75,fa*.8);
 (FML[UNITS.has(sv.lv)?UNITS.G[sv.lv.split('-')[0]].t:sv.lv]||FML.jh).forEach((f,i)=>{const q=Math.max(0,Math.min(1,(t-.12-i*.03)/1.2)),a=i*TAU/8+.4,d=S*(.18+q*.62);if(q<=0)return;c.globalAlpha=fa*Math.sin(Math.min(1,q*1.15)*Math.PI);c.font=`900 ${S*.058}px "Noto Sans TC","Microsoft JhengHei"`;c.textAlign='center';c.fillStyle='#fffbe0';c.shadowColor='#ff9a2a';c.shadowBlur=12;c.fillText(f,w/2+Math.cos(a)*d,h*.45+Math.sin(a)*d*.95);c.shadowBlur=0});
 const H=Math.min(h*.74,w*1.25),by=h*.93;if(z){spO(c,'p_girl_go',w*.5-H*.24-(1-e)*w,by,H*.86,{a:fa});spO(c,'p_boy_go',w*.5+H*.22+(1-e)*w,by,H*.9,{a:fa})}else spO(c,'zhuang',w/2-(1-e)*w*1.1,by+H*.05,H*1.05,{a:fa,rot:(1-e)*-.25});
 const q=Math.max(0,(t-.4)/.5);if(q>0){const b=q<.3?3-q/.3*2:1+.03*Math.sin(now*20),Z=S*.185*b;c.translate(w/2,h*.8);c.rotate(-.07);c.globalAlpha=fa*Math.min(1,q*4);c.font=`900 ${Z}px "Noto Sans TC","Microsoft JhengHei"`;c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.strokeStyle='#5a0b18';c.lineWidth=Z*.3;c.strokeText('全部訂正！',0,0);c.strokeStyle='#fff';c.lineWidth=Z*.14;c.strokeText('全部訂正！',0,0);const k=c.createLinearGradient(0,-Z*.5,0,Z*.5);k.addColorStop(0,'#ffe45c');k.addColorStop(.5,'#ff8a2a');k.addColorStop(1,'#e5142c');c.fillStyle=k;c.fillText('全部訂正！',0,0)}
 c.restore();c.globalAlpha=1}
const freeCells=(g,c,s)=>{c.beginPath();for(let x=0;x<W;x++)for(let y=0;y<H;y++)if(canPut(g,x,y))c.roundRect(X(x,y)-s*.42,Y(x,y)-s*.42,s*.84,s*.84,s*.16)};
function draw(g){const c=cx,s=V.s,now=performance.now()/1000;if(!s)return;drawBg(g);c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';c.drawImage(bgC,0,0);c.setTransform(V.dpr,0,0,V.dpr,0,0);const T=THEME[g.S.bg];
 if(g.shake>0&&!CALM)c.translate(rnd(g.shake,-g.shake)*8,rnd(g.shake,-g.shake)*8);
 // 敵人入口：旋轉的黑洞
 for(const p of g.paths){const[x,y]=p.at(.75),px=X(x,y),py=Y(x,y),z=s*(1.75+.1*Math.sin(now*3));c.fillStyle='rgba(10,0,24,.75)';c.beginPath();c.ellipse(px,py,s*.55,s*.42,0,0,TAU);c.fill();pic(c,'fx_swirl',px,py,z,-now*1.6,.95,true,.78);pic(c,'fx_orb',px,py,z*.95,now*2.2,.8,true,.78)}
 const sel=g.sel;if(sel){const pu=.55+.25*Math.sin(now*5);c.fillStyle='rgba(255,240,170,.13)';c.strokeStyle=`rgba(255,236,150,${pu})`;c.lineWidth=2;freeCells(g,c,s);c.fill();c.stroke();
  if(g.hover){const[x,y]=g.hover,on=g.tw.find(t=>t.x==x&&t.y==y),good=canPut(g,x,y)||same(on,{k:sel,l:0});range(X(x,y),Y(x,y),TOWERS[sel].lv[0][2]*(1+far(g))*s,good?EL[sel]:'#ff5d5d',now);spO(c,sel+1,X(x,y)+(on&&good?s*.12:0),Y(x,y)+s*(on&&good?-.28:.36),s*1.12,{a:good?.85:.35})}}
 const D=g.dt&&g.dt.moved?g.dt:null,rf=D?D.t:sel?{k:sel,l:0}:g.pick;
 if(g.rsh&&performance.now()-g.rsh<1500)for(const t of g.tw)range(X(t.x,t.y),Y(t.x,t.y),reach(t)*s*Math.min(1,.8+(performance.now()-g.rsh)/1200),EL[t.k],now);
 if(D){c.fillStyle='rgba(255,240,170,.12)';freeCells(g,c,s);c.fill();c.setLineDash([5,5]);c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.roundRect(X(D.t.x,D.t.y)-s*.42,Y(D.t.x,D.t.y)-s*.42,s*.84,s*.84,s*.16);c.stroke();c.setLineDash([]);if(g.hover&&!D.m){if(canPut(g,...g.hover)){c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.roundRect(X(...g.hover)-s*.45,Y(...g.hover)-s*.45,s*.9,s*.9,s*.18);c.stroke()}range(X(...g.hover),Y(...g.hover),reach(D.t)*s,EL[D.t.k],now)}}
 else if(!g.pick&&undoOk(g)&&performance.now()-g.last.at<1600){const t=g.last.t;range(X(t.x,t.y),Y(t.x,t.y),reach(t)*s,EL[t.k],now)}
 else if(g.pick){const t=g.pick;range(X(t.x,t.y),Y(t.x,t.y),reach(t)*s,EL[t.k],now)}
 if(rf)for(const t of g.tw)if(same(rf,t)){const x=X(t.x,t.y),y=Y(t.x,t.y),z=s*(.5+.05*Math.sin(now*7));glow(c,'#7dff6a',x,y,s,.7);c.strokeStyle='#8dff6a';c.lineWidth=Math.max(3,s*.08);c.beginPath();c.roundRect(x-z,y-z,z*2,z*2,s*.2);c.stroke()}
 // 地面焦痕、光圈先畫
 for(const p of g.fx)if(p.scar){c.fillStyle=`rgba(20,6,0,${.4*Math.min(1,p.l)})`;const x=X(p.x,p.y),y=Y(p.x,p.y);c.beginPath();c.ellipse(x,y+s*.1,p.scar*s,p.scar*s*.5,0,0,TAU);c.fill()}
 if(!g.busy&&!g.over)for(const p of g.paths)for(let i=0;i<p.L;i+=1.15){const d=i+(now*.9)%1.15;if(d<.9||d>p.L-1)continue;const[x,y,dx,dy]=p.at(d),a=Math.atan2(V.land?dx:dy,V.land?dy:dx),q=s*.15;c.save();c.translate(X(x,y),Y(x,y));c.rotate(a);c.globalAlpha=.3+.25*Math.sin(d*1.4-now*4);c.lineCap=c.lineJoin='round';for(const[w,k]of[[s*.13,'rgba(70,30,0,.55)'],[s*.07,'#fff3c4']]){c.strokeStyle=k;c.lineWidth=w;c.beginPath();c.moveTo(-q*.6,-q);c.lineTo(q*.5,0);c.lineTo(-q*.6,q);c.stroke()}c.restore()}
 const L=[];const base=g.S.path[0].at(-1);L.push([Y(...base)+s*.6,()=>castle(g,X(...base),Y(...base),s,g.shake>.1&&g.life<g.max,now)]);
 for(const p of g.props)L.push([Y(p.x,p.y),()=>{const x=X(p.x,p.y),y=Y(p.x,p.y)+s*.4,z=s*(p.k=='prop_rocks'?1.05:1.32),bh=g.tw.some(t=>V.land?t.y==p.y&&t.x==p.x-1:t.x==p.x&&t.y==p.y-1);shadow(x+s*.08,y-s*.04,s*.42);spr(c,tint(p.k,T.g,p.k[5]=='s'&&p.k[6]=='_'?.04:.16),x,y,z,{a:bh?.5:1,rot:p.k=='prop_rocks'||p.k.includes('pillar')||p.k.includes('lamp')?0:Math.sin(now*1.1+p.x)*.012});const q=LAMP[p.k];if(q)glow(c,p.k=='prop_rocks'?'#4fd8ff':'#ffb648',x,y-z*q,s*(p.k=='prop_rocks'?.6:1),.5+.08*Math.sin(now*6+p.x))}]);
 const mt=new Set(),m1=new Set();for(const t of g.tw){const q=t.k+t.l;if(t.l<3){if(m1.has(q))mt.add(q);m1.add(q)}}
 for(const t of g.tw)L.push([D&&D.t==t?1e9:Y(t.x,t.y),()=>{const dg=D&&D.t==t,x=dg?D.m?X(D.m.x,D.m.y)+s*.12:D.px:X(t.x,t.y),y=dg?D.m?Y(D.m.x,D.m.y)-s*.28:(D.ly??D.py)+s*.25:Y(t.x,t.y)+s*.3,i=t.x*3+t.y,col=EL[t.k],hz=t.k=='lao'?[1.2,1.42,1.62,1.95][t.l]:t.k=='flip'?[1.1,1.08,1.45,1.95][t.l]:[1.12,1.3,1.55,1.9][t.l];if(!dg)ped(c,x,y,s,Math.min(2,t.l),col,now,i);if(t.l==3){pic(c,'fx_ring',x,y,s*1.7,now*1.2,.85,true,.42);for(let q=0;q<3;q++){const f=(now*.5+q/3)%1;glow(c,col,x+Math.sin(q*2.1+now)*s*.45,y-f*s*1.6,s*.13,Math.sin(f*Math.PI))}}
  const b=t.seal>0?0:Math.sin(now*2.6+i)*.028,k=t.kick>0?t.kick/.16:0,a=t.ang||0;if(t.l>1)glow(c,col,x,y-s*.5,s*.95,.32+.08*Math.sin(now*3+i));
  spO(c,t.k+(t.l+1),x+Math.cos(a)*k*s*.12,y+s*.03+Math.sin(a)*k*s*.07,s*hz,{sx:1-b+k*.1,sy:1+b-k*.09,rot:Math.cos(a)*k*.1,fl:t.up>0?t.up:0});
  if(t.au&&!(t.seal>0)){const u=y-s*hz-s*.02+Math.sin(now*2.5+i)*s*.04;glow(c,'#ffd95a',x,u,s*.5,.7);pic(c,'hat_crown',x,u,s*.46,Math.sin(now*1.6+i)*.08,1,false);for(let q=0;q<4;q++){const f=(now*.7+q/4)%1;glow(c,'#fff2a0',x+Math.cos(q*1.57+now*1.4)*s*.5,y-f*s*1.7,s*.1,Math.sin(f*Math.PI))}}
  if(k>.5)glow(c,col,x+Math.cos(a)*s*.4,y-s*.4+Math.sin(a)*s*.3,s*.5,k*.8);
  if(!dg&&!(t.seal>0)&&mt.has(t.k+t.l)){const u=s*.17,ax=x+s*.4,ay=y-s*.02+Math.sin(now*4+i)*s*.035;c.beginPath();c.moveTo(ax,ay-u);c.lineTo(ax+u,ay+u*.1);c.lineTo(ax+u*.42,ay+u*.1);c.lineTo(ax+u*.42,ay+u);c.lineTo(ax-u*.42,ay+u);c.lineTo(ax-u*.42,ay+u*.1);c.lineTo(ax-u,ay+u*.1);c.closePath();c.lineJoin='round';c.strokeStyle='#0c3212';c.lineWidth=Math.max(2,s*.06);c.stroke();c.fillStyle='#6ff05a';c.fill()}
  if(g.boost>0){pic(c,'fx_ring',x,y,s*1.35,now*5,.9,true,.42);glow(c,'#ffd95a',x,y-s*.4,s*.8,.4+.2*Math.sin(now*12))}
  if(t.seal>0){c.fillStyle=t.ice?'rgba(190,235,255,.66)':'rgba(40,20,60,.58)';c.strokeStyle=t.ice?'#fff':'#b58cff';c.lineWidth=2;c.beginPath();c.roundRect(x-s*.46,y-s*1.05,s*.92,s*1.2,s*.2);c.fill();c.stroke();label('點我',x,y-s*.45,s*.34,'#fff')}}]);
 for(const e of g.foes)L.push([Y(e.x,e.y)+(e.t=='boss'?s*.3:0),()=>{const boss=e.t=='boss',z=boss&&e.b.z,x=X(e.x,e.y),y=Y(e.x,e.y)+s*.3,bn=Math.min(1,e.d/.9),h=e.h*s*(boss?1.14:1.36)*(.3+.7*bn),fz=e.dizzy>0||g.stun>0,wk=fz?0:Math.sin(g.t*(boss?5:9)*e.sp+e.o),fly=e.t=='wisp'?Math.abs(wk)*s*.12+s*.12:Math.abs(wk)*s*.09;shadow(x,y,h*.3);
  if(e.el){const q=ELITE[e.el][1];glow(c,q,x,y-h*.4,h*.8,.6+.2*Math.sin(now*5));pic(c,'fx_ring',x,y,h*1.35,now*2,1,true,.42)}
  if(boss&&!z){glow(c,'#ff3a5a',x,y-h*.45,h*.85,.45+.15*Math.sin(now*3));pic(c,'fx_ring',x,y,h*1.5,now,.95,true,.4)}
  const kk=boss?e.b.k:'enemy_'+e.t,o={rot:wk*.06,sx:1+Math.abs(wk)*.03,sy:1-Math.abs(wk)*.03+.02,fl:e.hit>0?e.hit/.12*.75:0};if(z)drawZ(e,x,y-fly,h,o,now);else spO(c,kk,x,y-fly,h,o);
  if(e.t=='wisp')glow(c,'#5cd8ff',x,y-fly-h*.4,h*.7,.4);
  if(e.slow>0){pic(c,'fx_water',x,y,h*.8,now*3,.75,true,.4);glow(c,'#5cc8ff',x,y-h*.35,h*.5,.35)}
  if(e.burn>0)for(let i=0;i<3;i++){const f=(now*1.8+i/3)%1;pic(c,'fx_fire',x+Math.sin(now*4+i*2)*h*.18,y-h*(.15+f*.65),h*.34*(1-f*.6),f*4+i,1-f)}
  if(e.shield>0){glow(c,'#ffe08a',x,y-h*.45,h*.75,.55);c.strokeStyle='#fff0b0';c.lineWidth=3;c.beginPath();c.arc(x,y-h*.45,h*.58,0,TAU);c.stroke()}
  if(g.stun>0){c.fillStyle='rgba(150,220,255,.4)';c.strokeStyle='rgba(255,255,255,.8)';c.lineWidth=1.5;c.beginPath();for(let i=0;i<6;i++){const a=i*TAU/6+.5;c.lineTo(x+Math.cos(a)*h*.42,y-h*.42+Math.sin(a)*h*.55)}c.closePath();c.fill();c.stroke()}
  if(e.sh>0){c.strokeStyle='#ffe0a0';c.lineWidth=Math.max(1.5,s*.035);c.globalAlpha=.35+.12*e.sh;c.beginPath();for(let i=0;i<6;i++){const a=i*TAU/6+Math.PI/6;c.lineTo(x+Math.cos(a)*h*.6,y-fly-h*.47+Math.sin(a)*h*.6)}c.closePath();c.stroke();c.globalAlpha=1}
  if(e.dizzy>0)label('？',x+h*.2,y-h-s*.05,s*.42,'#ffe45c');
  if(!boss&&(e.hp<e.mx||e.el)){const w=s*(e.el?.85:.66),q=Math.max(0,e.hp/e.mx),b=y-h-fly-s*.12;c.fillStyle='#1b0f2b';c.beginPath();c.roundRect(x-w/2-2,b-2,w+4,s*.11+4,s*.06);c.fill();c.fillStyle=q>.5?'#7be04a':q>.25?'#ffc93c':'#ff4d4d';c.beginPath();c.roundRect(x-w/2,b,Math.max(1,w*q),s*.11,s*.04);c.fill();c.fillStyle='rgba(255,255,255,.4)';c.fillRect(x-w/2+1,b+1,Math.max(0,w*q-2),s*.035)}}]);
 L.sort((a,b)=>a[0]-b[0]).forEach(q=>q[1]());
 // 子彈與拖尾
 const up=s*.32;for(const p of g.shots){const x=X(p.x,p.y),y=Y(p.x,p.y)-up,col=EL[p.k],z=s*(.42+.13*p.l),e=p.e,sa=Math.atan2(Y(e.x,e.y)-Y(p.x,p.y),X(e.x,e.y)-X(p.x,p.y));
  const tl=s*(p.k=='baihu'?1.7:.75);for(let i=1;i<7;i+=LQ?2:1)glow(c,col,x-Math.cos(sa)*tl*i/6,y-Math.sin(sa)*tl*i/6,z*(.75-i*.08),.6-i*.08);
  if(p.k=='baihu'){c.save();c.translate(x,y);c.rotate(sa);c.globalCompositeOperation='lighter';const q=c.createLinearGradient(-tl,0,z*.4,0);q.addColorStop(0,'#b48cff00');q.addColorStop(1,'#ffffff');c.fillStyle=q;c.beginPath();c.moveTo(-tl,0);c.lineTo(0,-z*.2);c.lineTo(z*.6,0);c.lineTo(0,z*.2);c.fill();c.restore();pic(c,'fx_spark',x,y,z*1.2,now*9,1)}
  else if(p.k=='xuanwu'||p.k=='lao'){glow(c,'#ffd95a',x,y,z,.6);pic(c,'sym_'+(p.op||['pi','plus','times','div','sqrt'][Math.floor(p.by?p.by.x+p.by.y:0)%5]),x,y,z*1.05,now*6,1,false)}
  else pic(c,{sprout:'fx_leaf',drop:'fx_water',fox:'fx_fire'}[p.k],x,y,z*(p.k=='fox'?1.15:.95),now*13,1,false)}
 for(const b of g.boom){const x=X(b.x,b.y),y=Y(b.x,b.y)-up,z=s*(.55+.13*b.l);for(let i=1;i<6;i++){const f=Math.max(0,b.t/b.T-i*.03),q=Math.sin(f*Math.PI)*b.R,u=b.x0+Math.cos(b.a)*q,v=b.y0+Math.sin(b.a)*q;glow(c,'#7fb2ff',X(u,v),Y(u,v)-up,z*(.7-i*.09),.6-i*.1)}pic(c,'th_slipper',x,y,z,b.r0+b.t*20,1,false)}
 for(const p of g.dust){const x=X(p.x,p.y),y=Y(p.x,p.y),a=Math.min(1,p.l*1.5,(p.m-p.l)*5+.2),R=p.r*s;glow(c,'#fffdf2',x,y,R*1.15,a*.5);for(let i=0;i<9;i++){const q=i*2.4+now*.35,d=R*(.2+.62*((i*37%9)/9));const z=R*(.95+.12*Math.sin(now*2+i));c.globalAlpha=a*.55;c.drawImage(smoke(),x+Math.cos(q)*d-z/2,y+Math.sin(q)*d*.8-s*.15-z/2,z,z)}c.globalAlpha=1}
 if(g.aim){const k=g.aim,T=THROW[k],pu=.6+.4*Math.sin(now*7),h=g.aimP,tg=h&&aimAt(g,k,...h);if(h&&k!='chalk')range(X(...h),Y(...h),T.r*s,tg?T.ic:'#ff5d5d',now);
  for(const e of g.foes){if(e.d<.3||(h&&k=='chalk'&&tg&&e!=tg)||(h&&k!='chalk'&&Math.hypot(e.x-h[0],e.y-h[1])>T.r))continue;const x=X(e.x,e.y),y=Y(e.x,e.y)-e.h*s*.3,z=e.h*s*.62;c.strokeStyle='#fff';c.globalAlpha=pu;c.lineWidth=Math.max(2,s*.06);c.beginPath();for(let i=0;i<4;i++){const b=i*TAU/4+now*1.5;c.moveTo(x+Math.cos(b)*z,y+Math.sin(b)*z);c.arc(x,y,z,b,b+.9)}c.stroke();c.globalAlpha=1}
  if(h)pic(c,'th_'+k,X(...h),Y(...h)-s*1.1,s*1.1,Math.sin(now*6)*.2,1,false)}
 for(const p of g.toss){const f=p.t/p.T,hh=Math.sin(f*Math.PI),x=X(p.x,p.y),y0=Y(p.x,p.y),y=y0-s*(.3+hh*(p.by?.7:1.9)),z=s*p.z*(1+.45*hh);c.fillStyle='rgba(6,0,20,.28)';c.beginPath();c.ellipse(x,y0+s*.2,z*.28,z*.12,0,0,TAU);c.fill();for(let i=1;i<6;i++){const q=Math.max(0,f-i*.045),h2=Math.sin(q*Math.PI),u=p.x0+(p.tx-p.x0)*q,v=p.y0+(p.ty-p.y0)*q;glow(c,THROW[p.k].ic,X(u,v),Y(u,v)-s*(.3+h2*(p.by?.7:1.9)),z*(.55-i*.07),.6-i*.09)}pic(c,'th_'+p.k,x,y,z,p.r0+p.t*17,1,false)}
 for(const p of g.fx){if(p.scar||p.tick||p.zap)continue;const a=p.l/p.m,q=1-a;
  if(p.bolt){c.globalCompositeOperation='lighter';for(const[w,col,al]of[[s*.26,p.c,.3],[s*.11,p.c,.8],[s*.045,'#fff',1]]){c.globalAlpha=al*a;c.strokeStyle=col;c.lineWidth=w;c.lineJoin='round';c.beginPath();p.bolt.forEach(([x,y],i)=>{const u=X(x,y),v=Y(x,y)-up;if(!i)c.moveTo(u,v);else{const[a1,b]=p.bolt[i-1],m=X(a1,b),n=Y(a1,b)-up;for(const t of[.25,.5,.75])c.lineTo(m+(u-m)*t+rnd(s*.16,-s*.16),n+(v-n)*t+rnd(s*.16,-s*.16));c.lineTo(u,v)}});c.stroke()}c.globalAlpha=1;c.globalCompositeOperation='source-over';p.bolt.slice(1).forEach(([x,y])=>pic(c,'fx_spark',X(x,y),Y(x,y)-up,s*.95,now*5,a))}
  else if(p.ring){const R=p.ring*s*(.35+.7*Math.sqrt(q));glow(c,p.c,X(p.x,p.y),Y(p.x,p.y),R*1.1,a*.35);c.globalCompositeOperation='lighter';c.strokeStyle=p.c;c.lineWidth=s*.1*a+1;c.globalAlpha=a;c.beginPath();c.arc(X(p.x,p.y),Y(p.x,p.y),R,0,TAU);c.stroke();c.globalAlpha=1;c.globalCompositeOperation='source-over'}
  else if(p.img)pic(c,p.img,X(p.x,p.y),Y(p.x,p.y)-up*(p.lift==null?1:p.lift)-(p.up||0)*q*s,p.z*s*(p.g0+(1-p.g0)*Math.sqrt(q)),(p.r0||0)+(p.vr||0)*q,(p.a||1)*Math.min(1,a*1.8),!p.solid,p.flat||1);
  else if(p.die){spO(c,p.die,X(p.x,p.y)+p.dx*q*s,Y(p.x,p.y)+s*.3-Math.sin(q*Math.PI*.8)*s*.75,p.h*s*(1-q*.45),{rot:p.dx*q*2.6,a:Math.min(1,a*1.7),fl:.55*a})}
  else if(p.coin){const f=Math.min(1,q*1.15);pic(c,'coin',X(p.x,p.y)+p.dx*f*s,Y(p.x,p.y)-Math.sin(f*Math.PI)*s*.85-up*f,s*.3,0,Math.min(1,a*3),false)}
  else glow(c,p.c,X(p.x,p.y),Y(p.x,p.y)-up,p.r*s*2.3*(.4+a*.6),Math.min(1,a*1.4))}
 weather(c,g,now);zaps(c,g,s,now);{const m=D?D.m:drag&&drag.moved?drag.m:null;if(m){const x=X(m.x,m.y),y=Y(m.x,m.y),z=s*(.62+.06*Math.sin(now*12));glow(c,'#7dff6a',x,y-s*.4,s*1.5,.6);c.strokeStyle='#fff';c.lineWidth=s*.1;c.beginPath();c.arc(x,y,z,0,TAU);c.stroke();c.strokeStyle='#5fe84c';c.lineWidth=s*.06;c.stroke();const w=s*1.9,ty=y-s*([1.12,1.3,1.55][m.l]+.75);label('放開就合成',Math.max(w,Math.min(V.w-w,x)),ty<s*.5?y+s*.95:ty,s*.44,'#8dff6a')}}if(g.wk&&!g.wk.dead&&g.qk&&!g.ul&&!g.over)bubble(c,g,s,now);
 if(g.tut==5){const a=g.tw.filter(t=>t.k=='sprout'&&t.l==0);if(a.length>1&&!(g.dt&&g.dt.moved)){const q=Math.min(1,now%1.7/1.1),e=q*q*(3-2*q),x=X(a[1].x,a[1].y)*(1-e)+X(a[0].x,a[0].y)*e,y=Y(a[1].x,a[1].y)*(1-e)+Y(a[0].x,a[0].y)*e;spO(c,'sprout1',x,y+s*.2,s*1.1,{a:.6});c.fillStyle='rgba(255,255,255,.75)';c.strokeStyle='#26123c';c.lineWidth=2;c.beginPath();c.arc(x+s*.1,y+s*.15,s*.2,0,TAU);c.fill();c.stroke()}}
 if(g.tutC){const x=X(...g.tutC),y=Y(...g.tutC),b=Math.abs(Math.sin(now*4))*s*.25,u=s*.34,ty=y-s*(g.tut==5?1.25:.55)-b;c.strokeStyle='#fff';c.lineWidth=4;c.beginPath();c.roundRect(x-s*.46,y-s*.46,s*.92,s*.92,s*.18);c.stroke();c.fillStyle='#ffd21f';c.strokeStyle='#4a1d00';c.lineWidth=Math.max(3,s*.08);c.lineJoin='round';c.beginPath();c.moveTo(x,ty);c.lineTo(x-u,ty-u);c.lineTo(x-u*.42,ty-u);c.lineTo(x-u*.42,ty-u*2);c.lineTo(x+u*.42,ty-u*2);c.lineTo(x+u*.42,ty-u);c.lineTo(x+u,ty-u);c.closePath();c.stroke();c.fill()}
 for(const p of g.txt){c.globalAlpha=Math.min(1,p.l*2);const q=.9-p.l,b=q<.12?.6+q/.12*.6:1.2-Math.min(.2,(q-.12)*2);label(p.s,X(p.x,p.y),Y(p.x,p.y)-s*(.55+q*.9),(s*.32+4)*b,p.c)}c.globalAlpha=1;
 if(g.boost>0)veil(c,'b',.4,'rgba(255,200,60,0)','rgba(255,190,50,.34)');
 if(g.stun>0)veil(c,'s',.3,'rgba(140,210,255,.08)','rgba(150,220,255,.5)');
 if(g.ul)ultDraw(c,g,s,now);
 if(g.flash>0){c.fillStyle=`rgba(255,250,230,${Math.min(.7,g.flash*1.6)})`;c.fillRect(0,0,V.w,V.h)}}
function range(x,y,r,col,now=0){const q=cx.createRadialGradient(x,y,r*.3,x,y,r);q.addColorStop(0,col+'08');q.addColorStop(1,col+'44');cx.fillStyle=q;cx.beginPath();cx.arc(x,y,r,0,TAU);cx.fill();cx.strokeStyle=col;cx.lineWidth=2.5;cx.stroke();cx.strokeStyle='#ffffffcc';cx.lineWidth=3;for(let i=0;i<4;i++){cx.beginPath();cx.arc(x,y,r,now*.5+i*TAU/4,now*.5+i*TAU/4+.28);cx.stroke()}}
if(document.fonts&&document.fonts.addEventListener)document.fonts.addEventListener('loadingdone',()=>LB.clear());
/* 描邊的字先畫成小圖再貼，同一句話不用每一格重描 */
let LB=new Map();function label(s,x,y,z,col){const Z=Math.min(64,Math.max(12,Math.ceil(z/8)*8)),D=V.dpr,k=s+'|'+Z+col+D;let q=LB.get(k);if(!q){const F=`900 ${Z}px "Noto Sans TC","Microsoft JhengHei"`;cx.font=F;const w=cx.measureText(s).width+Z*.5,h=Z*1.5,m=mk(w*D,h*D),c=m.getContext('2d');c.setTransform(D,0,0,D,w/2*D,h/2*D);c.font=F;c.textAlign='center';c.textBaseline='middle';c.lineWidth=Z*.22;c.lineJoin='round';c.strokeStyle='#26123c';c.strokeText(s,0,0);if(col.length==7){const g=c.createLinearGradient(0,-Z*.5,0,Z*.45);g.addColorStop(0,'#fff');g.addColorStop(.75,col);c.fillStyle=g}else c.fillStyle=col;c.fillText(s,0,0);if(LB.size>70)LB.delete(LB.keys().next().value);LB.set(k,q={m,w,h})}const f=z/Z;cx.drawImage(q.m,x-q.w*f/2,y-q.h*f/2,q.w*f,q.h*f)}
/* 怪物、夥伴的描邊圖在開戰前就一張一張做好，第一次出場不會頓一下 */
function warm(g){if(!g.wq)g.wq=[...Object.keys(TOWERS).flatMap(k=>[k+1,k+2,k+3,k+4]),...(g.S.boss?[g.S.boss.k,...(g.S.boss.z?['zhuang','zhuang_hot','zhuang_snow','zhuang_mix','p_girl_go','p_boy_go']:[])]:[]),...Object.keys(FOES).map(k=>'enemy_'+k)];while(g.wq.length){const k=g.wq.pop();if(IM[k]&&!CA[k]){if(ok(IM[k]))outl(k);return}}}

/* ---------- 介面 ---------- */
const show=id=>{['home','map','game'].forEach(v=>$(v).hidden=v!=id);trap(id!='home')};
/* 手機的返回鍵：在遊戲裡先回上一層，不會整個網頁關掉 */
let popMe=false;function trap(on){try{const h=history.state&&history.state.td;if(on&&!h)history.pushState({td:1},'');else if(!on&&h&&!popMe){popMe=true;history.back()}}catch(e){}}
addEventListener('popstate',()=>{if(popMe){popMe=false;if($('home').hidden)trap(true);return}
 const g=G,T=$('tale'),M=!$('modal').hidden,hit=id=>{const b=$(id);if(b)b.click();return!!b};
 if(!T.hidden)hit('tX')||hit('tK');else if(g&&!g.over){if(!g.pause)pauseMenu();else if(M)$('mPz')?hit('mC'):hit('mQ')}else if(g)hit('mM');else if(M)close();else home();
 if($('home').hidden||!T.hidden)trap(true)});
/* 離開這一關：打過的波數先存好 */
function quit(){if(G)snap(G);close();home()}
function modal(h){$('modal').innerHTML=`<div class="box">${h}</div>`;$('modal').hidden=false;return $('modal')}
const close=()=>{$('modal').hidden=true;$('modal').innerHTML=''};
const btn=(id,f)=>$(id).onclick=()=>{sfx('sfx_tap',.5);f()};
function say(g,s,t){if(g.sim)return;$('say').textContent=s;$('say').hidden=false;g.sayT=t}
function home(){G=null;show('home');music('bgm_home');{const d=saved(),i=STAGES.findIndex((s,i)=>!s.end&&!s.daily&&!s.hid&&open(i)&&!sv.stars[i]);$('bStart').innerHTML='開始守城'+(fxN()&&!d?`<small>訂正 ${fxN()} 題領金幣</small>`:d?`<small>接著打：${STAGES[d.si].n}</small>`:sv.stars.length&&i>=0?`<small>下一關：${STAGES[i].n}</small>`:'')}const n=(sv.ms||[]).length,q=dayKey(),d=sv.dy&&sv.dy.k==q;$('bMs').innerHTML=`訂正本${n?`<i>${n}</i>`:''}`;$('bDy').innerHTML=`今日挑戰<small>${setDaily().rule.n}${d?'・最高 '+sv.dy.b.toLocaleString():'・還沒打'}</small>`;$('pw').innerHTML=`數學力 <b>Lv.${power()}</b><span>答對 ${sv.qr||0} 題</span><u>單元戰力 ›</u>`}
/* 選關的風景圖：快滑到才下載 */
const io=window.IntersectionObserver&&new IntersectionObserver(L=>L.forEach(e=>{if(e.isIntersecting){io.unobserve(e.target);putBg(e.target)}}),{rootMargin:'350px'}),putBg=b=>{if(b.dataset.b){b.style.backgroundImage=`url(${b.dataset.b})`;b.removeAttribute('data-b')}},lazyBg=()=>{if(io)io.disconnect();document.querySelectorAll('.st[data-b]').forEach(b=>io?io.observe(b):putBg(b))};
let lastSi=-1;function map(){G=null;show('map');music('bgm_home');$('tot').innerHTML=`<b style="color:var(--gold);font-size:20px">★ ${stars()}</b>`;$('bTr').textContent=stars()>spent()?`強化 ${stars()-spent()}★`:'強化';
 $('lv').innerHTML=`<button><span>題目</span><b>${sv.lv=='off'?'不出題':lvN(sv.lv)+(/-|^(el|jh|sh)$/.test(sv.lv)?'':'・全部混合')}</b><em>換單元</em></button>`;
 const nw=STAGES.findIndex((s,i)=>!s.end&&!s.daily&&!s.hid&&open(i)&&!sv.stars[i]);
 const card=(s,i)=>{const o=open(i),st=sv.stars[i]||0,hid=s.hid&&!o;return`<button class="st ${o?'':'lock'} ${s.fin?'fin':''} ${i==nw?'nx':''}" data-i="${i}" data-b="assets/bg_${s.img||s.bg}.webp"><div><b>${hid?'？？？':s.town?`<small>${s.town}</small>${s.n.split('・')[1]}`:s.n}</b><span>${hid?s.hid==2?`大魔王莊老最怕什麼？<br>用它丟中他 ${HN} 次看看（${sv.sh||0}/${HN}）`:`打敗莊老，並在前六關拿到 ${NEED} 顆星`:o?s.s:s.end?'通過第三關就會打開':i==Y0?'打敗莊老，就會出發':s.town?'先打通前一個鄉鎮':'先通過前一關'}</span>${o&&!s.end?`<em>${(sv.sc||{})[i]?`最高 ${sv.sc[i].toLocaleString()} 分`:`${s.waves} 波・怪物 ${count(s)} 隻`}</em>`:''}</div><i>${!o?'未解鎖':s.end?(sv.best?`最高 ${sv.best} 波`:'還沒挑戰'):isHard(i)?`<img class="cw ${(sv.cr||{})[i]?'':'no'}" src="assets/hat_crown.webp" alt="">${(sv.cr||{})[i]?'★'.repeat(sv.cr[i]):'挑戰皇冠'}`:'★'.repeat(st)+'☆'.repeat(3-st)}</i><img src="assets/${s.boss.k}.webp" loading="lazy" alt=""></button>`};
 const Y=STAGES.slice(Y0,Y0+YN),pass=Y.filter((_,i)=>sv.stars[Y0+i]>0).length;
 $('stages').classList.toggle('hd',!!sv.hm&&sv.lv!='off');queueMicrotask(lazyBg);$('stages').innerHTML=(sum()>0?`<div class="ch hm"><button data-h="0" aria-pressed="${!sv.hm||sv.lv=='off'}">一般</button><button data-h="1" aria-pressed="${!!sv.hm&&sv.lv!='off'}"><img src="assets/hat_crown.webp" alt="">學霸模式　${crN()}/${CRS}</button>${sv.lv=='off'?'<p>學霸模式要先選題目</p>':sv.hm?'<p>過關的關卡會變硬，答對題目才守得住，過關拿皇冠</p>':''}</div>`:'')+`<h3 class="ch" id="j0">第一章　找回六頁　${[0,1,2,3,4,5].filter(i=>sv.stars[i]>0).length}/6</h3>${STAGES.slice(0,Y0).map(card).join('')}<div class="ch" id="j1"><h3>第二章　宜蘭打通關　${pass}/${YN} 鄉鎮</h3><p>${pass==YN?'全宜蘭都打通了！十二樣特產全部到手！':'把十二張空白頁寫滿，每過一關拿一樣特產'}</p><ol>${Y.map((s,i)=>`<li class="${sv.stars[Y0+i]>0?'ok':open(Y0+i)?'now':''}"><b>${s.town}</b>${sv.stars[Y0+i]>0?s.gift:open(Y0+i)?'挑戰中':'？'}</li>`).join('')}</ol></div>${Y.map((s,i)=>card(s,Y0+i)).join('')}<h3 class="ch" id="j2">？？？　還藏著一個房間</h3>${card(STAGES[HS],HS)}`;
 const at=lastSi>=0?lastSi:STAGES.findIndex((s,i)=>i<7&&open(i)&&!sv.stars[i]),nx=at>=0&&at!=7&&sv.stars[at]&&STAGES[at+1]&&open(at+1)?(sv.stars[at+1]&&nw>=0?nw:at+1):at;want(nx<0?0:nx);$('map').scrollTop=0;if(nx>1)$('stages').querySelector(`[data-i="${nx}"]`).scrollIntoView({block:'center'})}
$('jump').onclick=e=>{const b=e.target.closest('button');if(b){sfx('sfx_tap',.5);$(b.dataset.j).scrollIntoView({block:'start',behavior:CALM?'auto':'smooth'})}};
$('lv').onclick=e=>{if(e.target.closest('button')){sfx('sfx_tap');lvPage(map,close)}};
$('stages').onclick=e=>{const h=e.target.closest('[data-h]');if(h){if(sv.lv=='off')return sfx('sfx_no',.4);sv.hm=+h.dataset.h;save();sfx('sfx_tap');const y=$('map').scrollTop;map();$('map').scrollTop=y;return}const b=e.target.closest('.st');if(b&&open(+b.dataset.i)){sfx('sfx_tap');play(+b.dataset.i)}else if(b){sfx('sfx_no',.4);b.classList.remove('shk');void b.offsetWidth;b.classList.add('shk')}};
function training(){const left=stars()-spent();modal(`<h3>星星強化</h3><p>可用 <b style="color:var(--gold)">${left}★</b>　每一關都有效，可以隨時重配</p><div class="trs">${Object.entries(TR).map(([k,[n,d]])=>{const l=sv.tr[k]||0;return`<div><span><b>${n} ${'●'.repeat(l)+'○'.repeat(3-l)}</b>${d}（每級）</span><button class="big" data-k="${k}" ${l>2||left<l+1?'disabled':''}>${l>2?'滿級':l+1+'★'}</button></div>`}).join('')}</div><div class="row"><button class="big" id="mC">完成</button><button class="sub" id="mZ">全部重配</button></div>`);
 $('modal').querySelectorAll('.trs button').forEach(b=>b.onclick=()=>{sv.tr[b.dataset.k]=(sv.tr[b.dataset.k]||0)+1;save();sfx('sfx_lv',.5);training()});btn('mC',()=>{close();map()});btn('mZ',()=>{sv.tr={};save();training()})}
/* 新手引導：一步一步指給他看，做到了就換下一步 */
function tut(g){const tp=!sv.th&&!g.thT&&!g.tut&&(g.wave>1||sv.stars.length)&&g.busy&&g.foes.some(e=>e.d>2.5);if(tp){g.thT=1;say(g,'點「粉筆」再點怪物，親手丟過去！',5)}const n=g.tut;if(!n||g.over)return;const go=(k,s)=>{g.tut=k;if(!k){sv.tu=1;save()}if(s)say(g,s,60)},c0=g.tw.filter(t=>t.k=='sprout'&&t.l==0),mg=g.tw.some(t=>t.l>0),second=()=>go(2,'再點一次「角角芽」，要兩隻一樣的'),fuse=()=>{g.tutC=[c0[0].x,c0[0].y];go(5,'把兩隻一樣的拖在一起，合成！')};
 if(n<6&&mg){g.tutC=null;go(6,'合成成功！按「開戰」')}
 else if(n<6&&g.go){g.tutC=null;go(0)}
 else if(n==1)go(2,'點一下「角角芽」');
 else if(n==2){if(c0.length>1)fuse();else if(g.sel){let b=null,v=-1;for(let x=1;x<W-1;x++)for(let y=2;y<H-2;y++)if(canPut(g,x,y)){let q=0;for(let d=1;d<g.paths[0].L;d+=.25){const[a,c]=g.paths[0].at(d);if(Math.hypot(a-x,c-y)<=2.3)q++}if(q>v)v=q,b=[x,y]}g.tutC=b;g.tutN=c0.length;go(3,'放在箭頭指的格子')}}
 else if(n==3){if(c0.length>1)fuse();else if(c0.length>g.tutN){g.tutC=null;second()}else if(!g.sel){g.tutC=null;c0.length?second():go(2,'點一下「角角芽」')}}
 else if(n==5){if(c0.length<2){g.tutC=null;second()}else g.tutC=[c0[0].x,c0[0].y]}
 else if(n==6&&g.go){go(0);say(g,'一直合成下去，莊老會來幫你！',5)}
 document.querySelectorAll('.card').forEach(c=>c.classList.toggle('tut',g.tut==2&&c.dataset.k=='sprout'));$('next').classList.toggle('tut',g.tut==6);$('say').classList.toggle('low',g.tut==2||g.tut==6)}
/* 先訂正，再繼續。答錯就講觀念，排到最後換數字再考一次 */
function fixUp(done,n=0,back=quit){const L=sv.fx||[],m=L[0];if(!m){if(n){sfx('jg_win',.6);modal(`<img class="qf" src="assets/npc_owl.webp" alt=""><h3>訂正完成！</h3><div class="score"><b>+${sv.fg||0}</b><span>金幣</span></div><p>${n} 題都弄懂了！<br>這些金幣，下一場開局就給你</p><div class="row"><button class="big" id="mG">繼續</button></div>`);return btn('mG',()=>{close();done()})}return done()}
 const q=m.re&&m.cat?QUICK.build(m.lv,m.cat,m.i):m;modal(`<h3>訂正領補給</h3><div class="fxb"><u style="width:${n/(n+L.length)*100}%"></u><span>還有 ${L.length} 題　每題 +${FXG} 金幣</span></div><p>${m.re?m.cat?'換個數字，再試一次！':'再試一次！':'這題剛剛答錯了，再想一次'}</p><div class="q">${q.q}</div><div class="opts">${q.o.map(v=>`<button>${v}</button>`).join('')}</div><div id="why"></div><div class="row"><button class="sub" id="mC">先休息，回首頁</button></div>`);btn('mC',back);
 const box=$('modal').firstChild,bs=[...box.querySelectorAll('.opts button')];bs.forEach(b=>b.onclick=()=>{const y=b.textContent==q.a;bs.forEach(z=>{z.disabled=true;if(z.textContent==q.a)z.className='ok'});if(!y)b.className='bad';sfx(y?'sfx_ok':'sfx_no',.6);if(q.cat)rec(q,y);
  if(y){sv.fx=L.slice(1);sv.fg=Math.min(FXM*FXG,(sv.fg||0)+FXG);sv.qr=(sv.qr||0)+1;sv.ms=(sv.ms||[]).filter(z=>z.q!=m.q)}else sv.fx=[...L.slice(1),{...m,re:1}];save();
  $('why').innerHTML=`<p><b>${y?`訂正成功！金幣 +${FXG}`:'記住：'}</b>　${q.t||m.w}</p><button class="big" id="go">${y&&L.length==1?'完成':'下一題'}</button>`;$('go').onclick=()=>fixUp(done,n+y,back);$('go').scrollIntoView({block:'nearest'})})}
const fxN=()=>(sv.fx||[]).length;
function start(i,teach,cont){if(!teach&&!cont&&fxN())return fixUp(()=>start(i));close();$('say').className='';if(i==DY)setDaily();else lastSi=i;G=newGame(i);G.hard=isHard(i);if(sv.fg&&!cont&&!teach&&!G.S.daily&&!(VS&&VS.si==i)){G.fg=sv.fg;G.gold+=sv.fg}G.guest=!open(i);G.mq=mathOn();$('game').classList.toggle('mq',G.mq);$('game').classList.remove('ul');G.mq?$('qz').prepend($('pv')):$('board').insertBefore($('pv'),$('say'));qk0='';$('cb').hidden=true;G.speed=teach?1:sv.sp||1;if(teach||!sv.tu&&!sv.stars.length)G.tut=1;show('game');$('say').hidden=$('intro').hidden=$('bossbar').hidden=true;layout();bar();music('bgm_battle');hud(true);
 if(!G.tut)say(G,G.hard?`學霸模式：怪物越來越硬，答對題目才劈得動！`:`${STAGES[i].n}：${STAGES[i].s}${G.carry||G.fg?`。補給：金幣 +${(G.carry||0)+(G.fg||0)}`:''}`,5)}
/* ---------- 故事 ---------- */
const told=k=>(sv.tl||{})[k];
/* 表情圖 p_boy_sad、大場面 cg_open1：有圖才用，沒有就用原本的 */
const ART=new Set('p_boy_sad p_boy_wow p_boy_go p_boy_joy p_girl_sad p_girl_wow p_girl_go p_girl_joy cg_open1 cg_open2 cg_zhuang cg_gold cg_yilan cg_end'.split(' '));
/* 手機直式：鏡頭從哪裡移到哪裡（左 0～右 100） */
const PAN={cg_open1:[8,66],cg_open2:[5,80],cg_zhuang:[10,54],cg_yilan:[95,34],cg_gold:[15,50],cg_end:[100,52]};
const faceOf=(w,S)=>{if(w=='boss')return[S.boss.n,S.boss.k];const[k,m]=w.split(':'),[nm,im]=WHO[k]||['',''],p=`p_${k}_${m||'go'}`;return[nm,ART.has(p)?p:im]};
function tale(si,lines,done,out){let n=0,ty=0,busy=false,cur='',cg='';const T=$('tale'),S=STAGES[si],bg0=`url(assets/bg_${S.img||S.bg}.webp)`,end=()=>{clearInterval(ty);T.hidden=true;T.innerHTML='';done()};
 for(const[w]of lines){const k=w.startsWith('cg:')?'cg_'+w.slice(3):faceOf(w,S)[1];if(k&&(!k.startsWith('cg_')||ART.has(k)))new Image().src=`assets/${k}.webp`}
 trap(true);T.hidden=false;T.innerHTML=`<div class="tc"></div>${out?'<button class="sub" id="tX">離開</button>':''}<button class="sub" id="tK">跳過</button><div class="tf"></div><div class="tb"><b></b><p></p><small></small><button class="big" id="tN"></button></div>`;
 const C=T.querySelector('.tc'),Fc=T.querySelector('.tf'),B=T.querySelector('.tb'),nm=B.children[0],tx=B.children[1];
 const fin=()=>{clearInterval(ty);busy=false;tx.textContent=lines[n][1]};
 const go=()=>{const[w,t,cut]=lines[n],isC=w.startsWith('cg:'),k=isC?'cg_'+w.slice(3):'';let[name,im]=isC?['','']:faceOf(w,S);
  const c=cut?'':isC&&ART.has(k)?k:cg;/* 大場面會留在背後，直到換場 */if(c!=cg||n==0){cg=c;C.style.backgroundImage=c?`url(assets/${c}.webp)`:bg0;C.className='tc '+(c?'cg':'');if(c){const[p,q]=PAN[c];C.style.setProperty('--p',p+'%');C.style.setProperty('--q',q+'%')}void C.offsetWidth;C.classList.add('in');if(c)sfx('sfx_ult',.4)}
  const solo=c=='cg_zhuang'&&w=='zhuang';if(solo)im='';T.classList.toggle('scene',!!c&&(isC||solo));
  if(im!=cur){cur=im;const l=/^(boy|girl|owl)/.test(w);Fc.innerHTML=im?`<img class="${l?'l':'r'}" src="assets/${im}.webp" alt="">`:''}
  else if(im){const e=Fc.firstChild;e.classList.remove('hop');void e.offsetWidth;e.classList.add('hop')}
  B.children[2].textContent=`${n+1} / ${lines.length}`;B.classList.toggle('nar',!name);nm.hidden=!name;nm.textContent=name;$('tN').textContent=n<lines.length-1?'繼續':si==19&&done.e?'全劇終':done.e||done.v?'好！':'出發';
  let i=0;busy=true;clearInterval(ty);tx.textContent='';ty=setInterval(()=>{i+=1;tx.textContent=t.slice(0,i);if(i>=t.length)fin()},28)};
 T.onclick=()=>{if(busy)return fin();sfx('sfx_tap',.4);if(++n<lines.length)go();else end()};$('tK').onclick=e=>{e.stopPropagation();end()};if(out)$('tX').onclick=e=>{e.stopPropagation();sfx('sfx_tap',.5);done=out;end()};$('tN').focus({preventScroll:true});go()}
function play(i){if(fxN())return fixUp(()=>play(i));const q=STORY[i];if(!q||told('a'+i))return start(i);close();music('bgm_home');tale(i,[...(i==0?STORY.open:[]),...q.a],()=>{(sv.tl=sv.tl||{})['a'+i]=1;save();start(i)},home)}
/* 故事書：看過的劇情可以重看 */
function storyBook(){const row=i=>{const S=STAGES[i],w=sv.stars[i]>0,s=told('a'+i)||w;return`<button data-i="${i}" ${s?'':'disabled'} class="${w?'ok':''}"><img src="assets/${S.boss.k}.webp" alt=""><span><b>${s?S.n:'還沒翻到這一頁'}</b>${w?(i==5?`第六頁：「${STORY[5].n}」`:i==6?`「${STORY[6].n}」`:S.town||i==HS?`「${STORY[i].n}」`:`第${'一二三四五'[i]}頁：「${STORY[i].n}」`):s?'還在尋找中':'？？？'}</span></button>`};
 modal(`<h3>解題之書</h3><p>點一頁，重看那一關的故事</p><h4>第一章　找回六頁</h4><div class="bk">${[0,1,2,3,4,5,6].filter(i=>i<6||open(6)).map(row).join('')}</div><h4>第二章　宜蘭十二頁</h4><div class="bk">${STAGES.map((_,i)=>i).slice(Y0,Y0+YN).map(row).join('')}</div>${open(HS)?`<h4>夾在書裡的一頁</h4><div class="bk">${row(HS)}</div>`:''}<div class="row"><button class="big" id="mC">闔上</button></div>`);$('modal').firstChild.classList.add('wide');btn('mC',close);$('modal').scrollTop=0;
 $('modal').querySelectorAll('.bk button').forEach(b=>b.onclick=()=>{const i=+b.dataset.i;tale(i,[...(i==0?STORY.open:[]),...STORY[i].a,...(sv.stars[i]>0?STORY[i].b:[])],Object.assign(()=>{},{v:1}))})}
/* 斷線接著玩：每守住一波就記一次（只記兩波之間），關掉網頁、接電話都不怕 */
const RUN='jf_td_run';
function snap(g,po){if(g.sim||g.over||g.tut||!g.wave||g.busy)return;try{localStorage.setItem(RUN,JSON.stringify({v:1,hd:g.hard?1:0,si:g.si,wave:g.wave,gold:g.gold,life:g.life,tr:g.tr,pk:g.pk,pa:g.pa,pt:g.pt,cd:g.cd,kills:g.kills,right:g.right,helped:g.helped,leak:g.leak,po:po==null?g.po||0:po,tw:g.tw.map(t=>[t.k,t.x,t.y,t.l,t.paid,t.aim,Math.round(t.dealt||0),t.au?1:0]),dk:g.S.dk,m:[g.tot,g.streak,g.top,g.gauge,g.sup],ms:g.miss}))}catch(e){}if(po!=null)g.po=po}
function saved(){try{const d=JSON.parse(localStorage.getItem(RUN)||'null');return d&&d.v==1&&STAGES[d.si]&&(d.si!=DY||d.dk==dayKey())&&open(d.si)&&d.wave>0&&d.life>0&&d.wave<STAGES[d.si].waves&&d.tw.every(t=>TOWERS[t[0]]&&t[3]>=0&&t[3]<4)?d:null}catch(e){return null}}
const unsave=()=>{try{localStorage.removeItem(RUN)}catch(e){}};
function resume(d){start(d.si,0,1);const g=newGame(d.si,d.tr);g.hard=!!d.hd;Object.assign(g,{wave:d.wave,gold:d.gold,life:Math.min(g.max,d.life),kills:d.kills||0,right:d.right||0,helped:d.helped,leak:d.leak,go:1,cool:20,speed:G.speed,po:d.po||0,tut:0});Object.assign(g.pk,d.pk);if(d.pa){Object.assign(g.pa,d.pa);g.pt=d.pt||0}Object.assign(g.cd,d.cd);
 [g.tot,g.streak,g.top,g.gauge,g.sup]=d.m||[0,0,0,0,0];g.miss=d.ms||[];g.mq=mathOn();
 for(const[k,x,y,l,paid,aim,dealt,au]of d.tw)if(!g.tw.some(t=>t.x==x&&t.y==y))g.tw.push({k,x,y,l,paid,aim,dealt,au,cd:0,G:g});G=g;bgKey='';bar();say(g,`接著玩：${g.S.n}，準備第 ${g.wave+1} 波`,3);if(g.po)offer(g)}
function askRun(d,no){modal(`<h3>上次還沒打完</h3><p>${STAGES[d.si].n}　守住 ${d.wave} 波了<br>正賦血量 ${d.life}，夥伴 ${d.tw.length} 隻</p><div class="row"><button class="big" id="mC">接著玩</button><button class="sub" id="mN2">選別關</button><button class="sub" id="mQ">回首頁</button></div>`);btn('mQ',quit);btn('mC',()=>resume(d));btn('mN2',()=>{close();no()})}
addEventListener('pagehide',()=>{if(G)snap(G)});
const back=(g,t)=>Math.round(t.paid*(g.go?.7:1));// 開戰前收回不扣錢
function bar(){const g=G;if(!g)return;const t=g.pick;
 if(t){const T=TOWERS[t.k],s=stat(g,t),m=mate(g,t),top=t.l==3;
  $('bar').innerHTML=`<div id="tp"><div class="hd"><img src="assets/${t.k+(t.l+1)}.webp" alt=""><p><b>${nameOf(t.k,t.l)}</b><small>${top?ZF[t.k][1]:T.d}${s.b?`（軍師加成 ${Math.round(s.b*100)}%）`:''}</small></p><button class="sell aim" id="bA">先打<br>${AIM[t.aim]}</button><button class="sell" id="bS">收回 +${back(g,t)}</button><button class="x" id="bX" aria-label="關閉">✕</button></div><div class="ups"><div class="inf"><span>攻擊 <b>${Math.round(s.dmg)}</b></span><span>範圍 <b>${s.r.toFixed(1)}</b></span><span>每秒 <b>${(1/s.cd).toFixed(1)}</b> 次</span></div>${top?'<button class="up" disabled><b>最高階！</b></button>':`<button class="up go" id="bU" ${m||t.l==0?'':'disabled'}><img src="assets/${t.k+(t.l+2)}.webp" alt=""><span><b>${m?'合成':t.l==0?`再買一隻 -${T.lv[0][3]}`:'還差一隻一樣的'}</b>${m||t.l?'變成 ':'合成 '}${nameOf(t.k,t.l+1).split('・').pop()}</span></button>`}</div></div>`;
  $('bA').onclick=()=>{t.aim=(t.aim+1)%3;sfx('sfx_tap');bar()};
  if($('bU'))$('bU').onclick=()=>{const o=mate(g,t);if(o?merge(g,o,t):t.l==0&&place(g,t.k,t.x,t.y))bar();else{sfx('sfx_no',.4);if(!o&&t.l==0)say(g,`金幣還差 ${T.lv[0][3]-g.gold}`,2)}};$('bS').onclick=()=>{g.gold+=back(g,t);g.tw=g.tw.filter(q=>q!=t);puff(g,t.x,t.y,12,'#fff');sfx('sfx_coin');g.pick=null;bar()};$('bX').onclick=()=>{g.pick=null;bar()}}
 else $('bar').innerHTML=TK().map(k=>[k,TOWERS[k]]).map(([k,T])=>`<button class="card" style="--e:${EL[k]}" data-k="${k}" title="${T.d}"><img src="assets/${k}1.webp" alt="" draggable="false"><b>${T.n}</b><span>${T.lv[0][3]}</span></button>`).join('');
 hud(true)}
let hk='';function hud(force){const g=G;if(!g)return;const boss=g.boss,k=[g.q.length+g.foes.length,g.life,g.gold,g.wave,g.busy,Math.ceil(g.cool),g.sel,Math.ceil(g.cd.a*4),Math.ceil(g.cd.b*4),Math.ceil(g.cd.q*4),Math.ceil(g.cd.chalk*4),Math.ceil(g.cd.eraser*4),Math.ceil(g.cd.slipper*4),g.aim,g.go,boss&&Math.ceil(boss.hp/boss.mx*200),boss&&boss.form,g.speed,g.pt,g.pa.a,g.pa.r,g.tut].join();if(k==hk&&!force)return;hk=k;
 $('hL').textContent=g.life;$('hL').parentElement.style.setProperty('--h',g.life/g.max*100+'%');$('hG').textContent=g.gold;$('hW').textContent=`第 ${Math.max(1,g.wave)}${g.S.end?'':'/'+g.S.waves} 波`;$('bSp').textContent='▶'.repeat(g.speed);
 document.querySelectorAll('.card').forEach(c=>{c.classList.toggle('no',g.gold<TOWERS[c.dataset.k].lv[0][3]);c.classList.toggle('sel',g.sel==c.dataset.k)});
 const n=$('next');n.disabled=g.busy||g.wave>=g.S.waves;if(n.disabled)n.innerHTML='戰鬥中<small>剩 '+(g.q.length+g.foes.length)+' 隻</small>';else n.innerHTML=g.wave==0&&!g.go?'開戰！<small>準備好再按</small>':`${g.wave==g.S.waves-1||g.S.end&&g.wave%5==4?'魔王來了':'下一波'} ${Math.ceil(g.cool)} 秒<small>提早按 +${Math.round(g.cool*2)}</small>`;
 const pv=$('pv'),pk=g.busy||g.wave>=g.S.waves?'':g.si+'-'+g.wave;if(pv.dataset.k!=pk){pv.dataset.k=pk;pv.hidden=!pk;if(pk){const m={},el={};waveList(g,g.wave).forEach(o=>{m[o.t]=(m[o.t]||0)+1;if(o.el)el[o.el]=1});pv.innerHTML='<b>下一波</b>'+Object.entries(m).map(([t,n])=>`<span><img src="${t=='boss'?IM[bossDef(g,g.wave).k].u:IM['enemy_'+t].u}" alt="">${t=='boss'?'魔王':'×'+n}</span>`).join('')+Object.keys(el).map(k=>`<em style="background:${ELITE[k][1]}">★${ELITE[k][0]}</em>`).join('')}}
 const ab=!g.busy&&!g.tut&&abOn(g)&&(g.pt>0||!g.go);$('game').classList.toggle('ab',ab);if(ab){const u=!g.go&&g.pa.a+g.pa.r>0;$('pts').innerHTML=[['a','攻擊','6%'],['r','範圍','8%']].map(([k,n,v])=>`<button data-k="${k}" ${g.pt>0&&g.pa[k]<ABM?'':'disabled'}><b>${n} +${v}</b><i>${'●'.repeat(g.pa[k])}<s>${'●'.repeat(ABM-g.pa[k])}</s></i></button>`).join('')+`<button data-k="x" class="pt" ${u?'':'disabled'}><b>${g.pt} 點</b><small>${u?'重選':g.pt?'選一個':'選好了'}</small></button>`}
 $('bossbar').hidden=!boss;if(boss){$('bossbar').firstChild.textContent=boss.b.n+(boss.form=='hot'?'【熱】怕水':boss.form=='snow'?'【雪】怕火':boss.form=='mix'?'【熱雪合體】':'');const u=$('bossbar').querySelector('u');u.style.width=Math.max(0,boss.hp/boss.mx*100)+'%';u.style.background=boss.form=='snow'?'#49b6f0':boss.form=='mix'?'linear-gradient(90deg,#ff5a1f,#49b6f0)':'#e5383b'}
 const S=[['a','tr_girl_go','加油',45],['b','tr_boy_go','定住',50]];
 if($('skills').childElementCount!=S.length)$('skills').innerHTML=S.map(q=>`<button data-k="${q[0]}" aria-label="${q[2]}"><img src="assets/${q[1]}.webp" alt=""><u></u><em>${q[2]}</em></button>`).join('');
 S.forEach((q,i)=>{const b=$('skills').children[i];b.children[1].style.height=g.cd[q[0]]/q[3]*100+'%';b.classList.toggle('on',g.cd[q[0]]<=0)});
 for(const b of $('thr').children){const k=b.dataset.k,v=g.cd[k];b.children[1].style.width=v/THROW[k].cd*100+'%';b.children[2].textContent=v>0?Math.ceil(v)+' 秒':THROW[k].n;const on=v<=0&&!!g.go;if(on&&b.dataset.w=='1'){b.classList.remove('rdy');void b.offsetWidth;b.classList.add('rdy');sfx('sfx_ok',.18,.4)}b.dataset.w=v>0&&g.go?'1':'';b.classList.toggle('on',on);b.classList.toggle('aim',g.aim==k)}}
$('pts').onclick=e=>{const b=e.target.closest('button'),g=G;if(!b||b.disabled||!g||g.pause||g.busy)return;const k=b.dataset.k;if(k=='x'){if(g.go)return;g.pt+=g.pa.a+g.pa.r;g.pa={a:0,r:0};sfx('sfx_tap')}else{if(!abAdd(g,k))return;sfx('sfx_lv',.6);buzz(15);
  if(k=='r')g.rsh=performance.now();g.tw.forEach(t=>{t.up=.8;fxi(g,'fx_ring',t.x,t.y,k=='r'?2.4:1.6,.45)});say(g,g.tw.length?k=='r'?'全隊打得更遠了！':'全隊攻擊變強了！':'加好了！放下夥伴就會生效',2)}g.pick?bar():hud(true)};
$('skills').onclick=e=>{const b=e.target.closest('button'),g=G;if(!b||!g||g.pause)return;const k=b.dataset.k;if(g.cd[k]>0)return sfx('sfx_no',.3);
 if(k=='a'){g.cd.a=45*cdK(g);g.boost=7;g.tw.forEach(t=>{t.up=1;fxi(g,'fx_beam',t.x,t.y,2.8,.5,{g0:.9,r0:0,vr:0,lift:3.4})});say(g,'同學加油！全隊攻速兩倍',2);sfx('sfx_lv',.7)}
 if(k=='b'){g.cd.b=50*cdK(g);g.stun=3.5;g.flash=.25;g.foes.forEach(e=>{ring(g,e.x,e.y,.8,'#8fdcff');fxi(g,'fx_spark',e.x,e.y,1.4,.5)});say(g,'觀念釐清！敵人全部定住',2);sfx('sfx_crit',.7)}};
/* 弱點題那一條：打怪時出短題，兩波之間換成鴞博士的補給題 */
let qk0='';function qzUI(g){const f=g.busy,q=g.qk,can=!f&&g.wave>0&&g.wave<g.S.waves&&g.sup!=g.wave,k=[f,q&&q.q,g.wk?1:0,g.lock>0?(g.oops?2:1):0,g.gauge,g.streak,can,g.foes.length>0,pairs(g)].join('|');if(k==qk0)return;qk0=k;
 $('qz').className=(f?'fight':'rest')+(g.lock>0&&g.oops?' oops':'');const ul=$('ult');ul.style.setProperty('--g',g.gauge/GM*100+'%');ul.classList.toggle('on',g.gauge>=GM);ul.lastChild.textContent=g.gauge>=GM?'大招！':`${g.gauge}/${GM}`;
 $('qS').hidden=!can;$('qS').lastChild.innerHTML=`補給題<br>+${50+g.wave*6}`;
 const Q=$('qQ'),A=$('qA'),bad=g.lock>0&&g.oops;Q.className=bad?'bad':g.lock>0&&g.streak?'good':'';if(bad){const o=g.oops;const lg=o.q.length>11||/[？□]/.test(o.q);Q.innerHTML=`<small>訂正</small>${lg?'答案　':o.q+'＝'}${o.a}<em>${o.t||''}</em>`}else if(g.lock>0)Q.textContent='答對了！';else if(q&&g.wk){Q.textContent=q.q;if(q.re)Q.className='again'}else Q.textContent=f?'準備答題':'';Q.classList.toggle('sm',Q.textContent.length>9);Q.style.fontSize='';for(let z=parseFloat(getComputedStyle(Q).fontSize);z>10&&(Q.scrollHeight>Q.clientHeight+1||Q.scrollWidth>Q.clientWidth+1);)Q.style.fontSize=(z-=1)+'px';
 [...A.children].forEach((b,i)=>{const on=q&&g.wk&&!(g.lock>0);b.disabled=!on;b.textContent=on?q.o[i]:'';b.classList.toggle('lg',b.textContent.length>3);b.style.fontSize='';if(b.textContent.length>3)for(let z=parseFloat(getComputedStyle(b).fontSize);z>10&&b.scrollWidth>b.clientWidth;)b.style.fontSize=(z-=.5)+'px'});
 const cb=$('cb');cb.hidden=g.streak<2;if(g.streak>=2&&cb.dataset.n!=g.streak){cb.dataset.n=g.streak;cb.innerHTML=`連對<b>${g.streak}</b>`;cb.className=g.streak>=10?'hot':'';void cb.offsetWidth;cb.classList.add('pop')}}
function mgUI(g){const u=undoOk(g);if($('ud').hidden==u)$('ud').hidden=!u;const n=g.tut?0:pairs(g);if($('mg').dataset.n==n)return;$('mg').dataset.n=n;$('mg').hidden=!n;$('mg').innerHTML=`合成<b>×${n}</b>`}
$('qA').addEventListener('pointerdown',e=>{const b=e.target.closest('button'),g=G;if(!b||b.disabled||!g)return;const r=answer(g,b.textContent);if(r===null)return;b.classList.remove('hitY','hitN');void b.offsetWidth;b.classList.add(r?'hitY':'hitN');qzUI(g)});
$('ult').onclick=()=>{const g=G;if(!g||g.pause)return;if(!ult(g)){sfx('sfx_no',.3);say(g,g.gauge<GM?`答對題目會集氣，滿 ${GM} 格就能放大招`:'等怪物出來再放！',2)}};
$('ud').onclick=()=>{const g=G;if(g&&!g.pause)undo(g)};
$('mg').onclick=()=>{const g=G;if(!g||g.pause||g.over)return;if(quickMerge(g)){g.sel=null;bar()}};
$('qS').onclick=()=>{const g=G;if(!g||g.pause||g.busy||g.sup==g.wave)return;const v=50+g.wave*6;g.sup=g.wave;ask(g,{h:'鴞博士的補給題',sub:`答對拿 ${v} 金幣，正賦血量 +5，大招多 2 格`,face:'npc_owl',done(r){if(r){good(g);g.gold+=v;g.life=Math.min(g.max,g.life+5);float(g,4,6,'+'+v,'#ffd95a');sfx('sfx_coin')}snap(g)}})};
function ask(g,o){g.pause=true;const q=QUIZ.make(sv.lv),m=modal(`${o.face?`<img class="qf" src="assets/${o.face}.webp" alt="">`:''}<h3>${o.h}</h3><p>${o.sub}</p>${o.time?'<div id="tm"><u></u></div>':''}<div class="q">${q.q}</div><div class="opts">${q.o.map(v=>`<button>${v}</button>`).join('')}</div><div id="why"></div>`);
 let done=false,t0=performance.now(),iv=o.time&&setInterval(()=>{if(G!=g){clearInterval(iv);return}if(document.hidden){t0+=200;return}const r=1-(performance.now()-t0)/1000/o.time;$('tm').firstChild.style.width=Math.max(0,r*100)+'%';if(r<=0)end(null)},200);
 const bs=[...m.querySelectorAll('.opts button')];
 const end=b=>{if(done)return;done=true;clearInterval(iv);const r=!!b&&b.textContent==q.ans;bs.forEach(z=>{z.disabled=true;if(z.textContent==q.ans)z.className='ok'});if(b&&!r)b.className='bad';sfx(r?'sfx_ok':'sfx_no',.6);if(!r){g.tot++;wrong(g,q.why,q)}m.firstChild.classList.add(r?'yes':'nah');
  $('why').innerHTML=`<p><b>${r?'答對了！':b?'差一點！':'時間到！'}</b>　${q.why}</p><button class="big" id="go">繼續守城</button>`;$('go').onclick=()=>{close();g.pause=false;o.done(r);hud(true)};$('go').focus()};
 bs.forEach(b=>b.onclick=()=>end(b))}
/* 答對題目：場上的考卷怪一起扣血 */
function good(g,quick){g.right++;abGain(g);if(!quick)g.tot++;g.streak++;g.top=Math.max(g.top,g.streak);g.gauge=Math.min(GM,g.gauge+(quick?1:2));if(!g.sim){sv.qr=(sv.qr||0)+1;if(g.streak%5==0){g.gold+=g.streak*3;if(!CHEER[g.streak])float(g,3.5,5,`連對 ${g.streak}！金幣 +${g.streak*3}`,'#ffe45c');sfx('sfx_lv',.6)}}
 const c=g.foes.filter(e=>e.t=='exam'&&!e.dead);for(const e of c){fxi(g,'fx_ring',e.x,e.y,1.8,.5);puff(g,e.x,e.y,12,'#7dff9a',2);hit(g,e,e.mx*(quick?.3:.6),'n',{big:1})}if(c.length&&!quick)say(g,`答對了！${c.length} 張考卷怪被訂正`,2.5)}
function bossQuiz(g,e){sfx('sfx_roar',.5);ask(g,{h:'莊老：隨堂考！',face:e.b.k,sub:'答對：莊老暈 4 秒又扣血。答錯：3 隻夥伴被點名。',time:45,done(r){if(r){good(g);e.dizzy=4;hit(g,e,e.mx*.05,e.form=='snow'?'f':'w',{big:1});say(g,'莊老：答得好！老師服了',2.5);puff(g,e.x,e.y,30,'#ffe45c')}else{g.tw.slice().sort(()=>Math.random()-.5).slice(0,3).forEach(t=>t.seal=5);say(g,'莊老：沒關係，再想一次！',2.5)}}})}
function bossIn(g,b){if(g.sim)return;sfx('sfx_roar',.8);music(b.z==2?'bgm_hot':'bgm_boss');const i=$('intro');i.className=b.z==2?'hs':b.z==3?'sl':'';i.innerHTML=`<div class="band"><div><b>${b.n}</b>${b.q||'魔王登場！'}</div><img src="assets/${b.k}.webp" alt=""></div>`;i.hidden=false;g.freeze=b.z?2.6:1.5;if(b.z&&g.tw.some(t=>t.k=='lao'||t.l==3))say(g,'莊老：「咦？另一個我，站在你們那邊！」',4.5)}
/* 輸了：扣血最多的是誰、怎麼對付 */
const TIP={imp:'數量多：零火狐、骰骰兔一次打一群',wisp:'跑得快：路口放未知滴減速',paper:'會分裂：靠近正賦的地方也要留夥伴',drowned:'會回血：集中火力，一口氣打倒',stone:'很硬：請白虎打穿它',boss:'魔王要走很久：把最高階的夥伴放在轉彎處，再用粉筆拖住他'};
function why(g){const a=Object.entries(g.leak||{}).sort((a,b)=>b[1]-a[1])[0];if(!a)return'';const t=a[0],b=bossDef(g,Math.max(0,g.wave-1));return`<div class="tip"><img src="assets/${t=='boss'?b.k:'enemy_'+t}.webp" alt=""><span><b>扣最多血的是「${t=='boss'?b.n:FOES[t].n}」（-${a[1]}）</b>${t=='boss'&&g.S.hid==2?'一出現就用藍白拖丟他，會暈 2 秒':t=='boss'&&g.S.hid?'熱形態用未知滴，雪形態用零火狐':t=='exam'&&sv.lv=='off'?'很硬：集中火力先打牠':TIP[t]||FOES[t].c}</span></div>`}
/* ===== 成績、成績圖、今日挑戰、訂正本 ===== */
const LVN={el:'國小綜合',jh:'國中綜合',sh:'高中綜合',off:'純守城'},lvN=k=>UNITS.has(k)?UNITS.name(k):Object.hasOwn(LVN,k)?LVN[k]:'';
const scoreOf=(g,st)=>st*1000+(g.win?g.S.waves:Math.max(0,g.wave-1))*100+Math.round(g.life/g.max*1000)+g.right*60+g.top*80+(g.fast||0)*30;
const titleOf=(g,st)=>g.top>=20?'閃電心算王':g.top>=12?'連對高手':g.tot>=10&&g.right>=g.tot?'零失誤學霸':g.tot>=10&&g.right/g.tot>=.9?'穩紮穩打小學霸':g.right>=25?'解題機器':st==3?'銅牆鐵壁守門員':g.win?'教室守護者':'越挫越勇挑戰者';
const power=()=>Math.floor(Math.sqrt((sv.qr||0)/5))+1;
function cardPic(g,st,sc,mv){const w=1080,h=1350,c=mk(w,h),x=c.getContext('2d'),S=g.S,F=(z,b=900)=>`${b} ${z}px "Noto Sans TC","Microsoft JhengHei"`,bg=IM['g_'+(THEME[S.bg].im||S.bg)],
  T=(t,a,b,z,col,o={})=>{x.font=F(z);x.textAlign=o.al||'center';x.textBaseline='middle';x.lineJoin='round';let q=z;while(o.mw&&x.measureText(t).width>o.mw){q-=2;x.font=F(q)}if(o.st){x.strokeStyle=o.st;x.lineWidth=q*.2;x.strokeText(t,a,b)}if(Array.isArray(col)){const k=x.createLinearGradient(0,b-q*.5,0,b+q*.5);col.forEach((v,i)=>k.addColorStop(i/(col.length-1),v));x.fillStyle=k}else x.fillStyle=col;x.fillText(t,a,b)};
 return new Promise(res=>{const I=new Image();const go=()=>{x.fillStyle='#25163d';x.fillRect(0,0,w,h);if(ok(I)){const q=Math.max(w/I.naturalWidth,h/I.naturalHeight);x.drawImage(I,(w-I.naturalWidth*q)/2,(h-I.naturalHeight*q)/2,I.naturalWidth*q,I.naturalHeight*q)}
  let k=x.createLinearGradient(0,0,0,h);k.addColorStop(0,'rgba(20,8,40,.72)');k.addColorStop(.3,'rgba(20,8,40,.1)');k.addColorStop(.52,'rgba(20,8,40,.35)');k.addColorStop(.72,'rgba(20,8,40,.94)');k.addColorStop(1,'rgba(12,4,26,1)');x.fillStyle=k;x.fillRect(0,0,w,h);
  x.save();x.translate(w/2,470);x.globalCompositeOperation='lighter';for(let i=0;i<16;i++){const a=i*TAU/16;x.fillStyle=i%2?'rgba(255,190,60,.10)':'rgba(255,230,140,.17)';x.beginPath();x.moveTo(0,0);x.lineTo(Math.cos(a)*1400,Math.sin(a)*1400);x.lineTo(Math.cos(a+.2)*1400,Math.sin(a+.2)*1400);x.fill()}x.restore();glow(x,'#ffd95a',w/2,480,520,.75);
  const B=S.boss,bk=B.k,hl=mv?mv.k+(mv.l+1):'fox4';spO(x,hl,w*.24,790,430);spO(x,bk,w*.62,800,B.z?600:560);x.save();x.translate(w*.24,800);x.restore();
  T('正賦守城戰',w/2,84,92,['#fffbe0','#ffd95a','#ff9a2a'],{st:'#5a0b18'});T(S.daily?`${S.md} ${S.n}`:S.n+(g.hard?'【學霸模式】':''),w/2,172,50,'#fff',{st:'#26123c',mw:960});
  if(!S.end)for(let i=0;i<3;i++)T('★',w/2+(i-1)*150,i==1?838:850,i==1?170:140,i<st?['#fff6c4','#ffc93c','#e08a00']:'#4a3a66',{st:i<st?'#6b3a00':'#1b0f2b'});else T(`撐到第 ${g.wave} 波`,w/2,845,110,['#fff6c4','#ffc93c'],{st:'#6b3a00'});
  T(sc.toLocaleString(),w/2,985,176,['#ffffff','#ffe45c','#ff9a2a'],{st:'#5a0b18'});T(`「${titleOf(g,st)}」`,w/2,1098,58,'#ffe9a8',{mw:900});
  const A=[['答對',g.right+' 題'],['最高連對',g.top+' 題'],['答對率',g.tot?Math.round(g.right/g.tot*100)+'%':'—'],['題目',lvN(sv.lv)]];A.forEach(([n,v],i)=>{const a=150+i*260;x.fillStyle='rgba(255,255,255,.1)';x.strokeStyle='#d9a63a';x.lineWidth=3;x.beginPath();x.roundRect(a-118,1148,236,104,20);x.fill();x.stroke();T(n,a,1176,27,'#d8c8ff');T(v,a,1220,44,'#fff',{mw:215})});
  T('換你來守，贏得過我嗎？',40,1303,38,'#fff',{al:'left'});T('莊老數學教室｜正賦文理',w-40,1303,32,'#ffd95a',{al:'right'});
  x.strokeStyle='#ffd95a';x.lineWidth=12;x.strokeRect(6,6,w-12,h-12);res(c)};I.onload=I.onerror=go;I.src=`assets/bg_${S.img||S.bg}.webp`})}
async function shareCard(g,st,sc,mv,back){modal('<h3>成績圖製作中…</h3>');const c=await cardPic(g,st,sc,mv),u=c.toDataURL('image/jpeg',.9);if($('modal').hidden)return;
 modal(`<img class="sc" src="${u}" alt="成績圖"><p>手機長按圖片也可以存</p><div class="row">${WEB?'<button class="big" id="mV">下戰帖給同學</button><button class="sub" id="mS">傳成績圖</button><button class="sub" id="mD">存圖</button>':''}<button class="sub" id="mB">返回</button></div>`);
 const name='正賦守城戰_成績.jpg',file=()=>new Promise(r=>c.toBlob(b=>r(new File([b],name,{type:'image/jpeg'})),'image/jpeg',.92)),dl=()=>{const a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove()};const pre=await file();
 if(!$('mB'))return;btn('mB',back);if(!$('mS'))return;btn('mD',dl);btn('mV',()=>vsSend(g,sc));btn('mS',async()=>{const txt=`我在《正賦守城戰》${g.S.n}拿到 ${sc.toLocaleString()} 分，最高連對 ${g.top} 題！換你來守，贏得過我嗎？`;try{if(navigator.canShare&&navigator.canShare({files:[pre]}))await navigator.share({files:[pre],text:txt});else dl()}catch(e){if(e.name!='AbortError')dl()}})}
/* 下戰帖：連結裡只有關卡和分數，沒有任何個人資料 */
const WEB=/^https?:$/.test(location.protocol)&&!/claude/.test(location.host)&&top===self;
let VS=null;function vsLink(g,sc){return location.origin+location.pathname+(g.S.hid?'':`?vs=${g.si}.${sc}.${g.top}.${sv.lv}${g.S.daily?'.'+g.S.dk:''}`)}
function readVs(){const p=(new URLSearchParams(location.search).get('vs')||'').split('.');if(p.length<4)return null;const[si,sc,tp]=p.slice(0,3).map(Number),S=STAGES[si];if(!S||S.hid||!(sc>0&&sc<1e6)||!(tp>=0&&tp<9999)||!lvN(p[3]))return null;return{si,sc:Math.round(sc),tp:Math.round(tp),lv:p[3],old:si==DY&&p[4]!=dayKey()}}
function vsGo(){const v=VS,S=v.si==DY?setDaily():STAGES[v.si];modal(`<img class="face" src="assets/${S.boss.k}.webp" alt=""><h3>同學向你下戰帖！</h3><p>${S.daily?'今日挑戰':S.n}</p><div class="score"><b>${v.sc.toLocaleString()}</b><span>分</span></div><p style="color:var(--ice);font-weight:900">最高連對 ${v.tp} 題<br>題目：${lvN(v.lv)}</p><p>${v.old?'他打的是前幾天的挑戰，今天換了新規則。<br>':''}守住正賦、多答對、連對越長，分數越高。</p><div class="row"><button class="big" id="mG">我接受！</button><button class="sub" id="mC">先逛逛</button></div>`);btn('mG',()=>pickLv(()=>start(v.si)));btn('mC',()=>{VS=null;close();home()})}
const vsRes=(g,sc)=>!VS||VS.si!=g.si?'':sc>VS.sc?`<p class="vs win">戰帖成功！贏同學 ${(sc-VS.sc).toLocaleString()} 分<br>按「成績圖」回敬他一張</p>`:sc==VS.sc?'<p class="vs">跟同學平手！再來一場？</p>':`<p class="vs">離同學還差 ${(VS.sc-sc).toLocaleString()} 分，再拚一場！</p>`;
async function vsSend(g,sc){const url=vsLink(g,sc),text=`我在《正賦守城戰》${g.S.n}拿到 ${sc.toLocaleString()} 分，最高連對 ${g.top} 題。敢不敢來挑戰？`;try{if(navigator.share)return await navigator.share({text,url})}catch(e){if(e.name=='AbortError')return}
 const o=text+'\n'+url;let y=false;try{await navigator.clipboard.writeText(o);y=true}catch(e){const a=document.createElement('textarea');a.value=o;document.body.append(a);a.select();try{y=document.execCommand('copy')}catch(e){}a.remove()}const b=$('mV');if(b)b.textContent=y?'已複製，貼給同學':'複製失敗'}
/* 今日挑戰 */
function dailyGo(){setDaily();const S=STAGES[DY],d=sv.dy&&sv.dy.k==S.dk?sv.dy:null;modal(`<img class="face" src="assets/${S.boss.k}.webp" alt=""><h3>${S.md} 今日挑戰</h3><p><b style="color:var(--gold);font-size:22px">${S.rule.n}</b><br>${S.rule.d}<br>地圖：${S.base}　共 6 波</p><p>每天換一張圖、一條規則，全部同學都打同一關。<br>星星強化不算，只比誰的分數高。</p>${d?`<p style="color:var(--ice);font-weight:900">今天最高 ${d.b.toLocaleString()} 分</p>`:''}${sv.dd>1?`<p>已經連續挑戰 ${sv.dd} 天</p>`:''}<div class="row"><button class="big" id="mG">開始挑戰</button><button class="sub" id="mC">先不要</button></div>`);btn('mG',()=>start(DY));btn('mC',()=>{close();if(!G)home()})}
/* 單元戰力與單元特訓 */
const UN={calc:['imp','計算','計算','指數對數'],geo:['geo','圖形','幾何','三角與向量'],alg:['alg','找出□','方程式','方程式與多項式'],prob:['dice','百分率與比','機率','排列組合與機率'],func:['func','找規律','函數','函數'],stat:['stat','平均','統計','數據分析']},ULV={el:['國小',1],jh:['國中',2],sh:['高中',3]},unN=(lv,c)=>UNITS.has(lv)?UNITS.G[lv].u[c].n:UN[c][ULV[lv][1]];
/* 選年級和單元：學段 → 年級 → 單元，點單元就選好。每個單元旁邊是最近 20 題的答對數 */
const GR=t=>Object.keys(UNITS.G).filter(g=>UNITS.G[g].t==t),grT=k=>UNITS.has(k)?UNITS.G[k.split('-')[0]].t:k,CIC={calc:'imp',geo:'geo',alg:'alg',prob:'dice',func:'func',stat:'stat'};
const grBar=(g,all)=>`<div class="lt">${Object.keys(ULV).map(k=>`<button data-l="${k}" class="${k==grT(g)?'on':''}">${ULV[k][0]}</button>`).join('')}${all?`<button data-l="off" class="${g=='off'?'on':''}">不出題</button>`:''}</div>${g=='off'?'':`<div class="gr">${GR(grT(g)).map(k=>`<button data-l="${k}" class="${k==g?'on':''}">${UNITS.G[k].n}</button>`).join('')}<button data-l="${grT(g)}" class="${g==grT(g)?'on':''}">綜合</button></div>`}`;
function lvPage(done,back,k=sv.lv){const g=k.split('-')[0],D=(sv.un||{})[g]||{},cur=x=>x==sv.lv?'on':'',U=UNITS.has(g)?UNITS.G[g].u:null;
 modal(`<h3>要練哪一種題目？</h3>${grBar(g,1)}${g=='off'?'<p>怪物頭上不會出題，純粹守城。<br>學霸模式要有題目才能玩。</p><div class="ul"><button data-k="off" class="all '+cur('off')+'"><b>就選這個</b></button></div>':U?`<div class="ul"><button data-k="${g}" class="all ${cur(g)}"><b>全部混合</b><small>${UNITS.G[g].n} ${Object.keys(U).length} 個單元輪流出</small></button>${Object.keys(U).map(u=>{const h=D[u]||'',r=[...h].filter(x=>x=='1').length;return`<button data-k="${g}-${u}" class="${cur(g+'-'+u)}"><img src="assets/enemy_${CIC[U[u].c]}.webp" alt=""><b>${U[u].n}</b>${h.length>4?`<small>${r}/${h.length}</small>`:''}</button>`}).join('')}</div>`:`<div class="ul"><button data-k="${g}" class="all ${cur(g)}"><b>${ULV[g][0]}全部混合</b><small>不分年級，什麼都出</small></button></div>`}<div class="row"><button class="sub" id="mC">${back==quit?'先不玩，回首頁':'不換了'}</button></div>`);
 btn('mC',back);const M=$('modal');M.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{const l=b.dataset.l;sfx('sfx_tap',.5);lvPage(done,back,b.parentNode.className=='lt'&&l!='off'&&l!=grT(g)?GR(l)[0]:b.parentNode.className=='lt'&&l==grT(g)?k:l)});
 M.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{sv.lv=b.dataset.k;sv.lvp=1;if(sv.lv=='off')sv.hm=0;save();sfx('sfx_ok',.5);close();done()})}
function unitPage(lv=sv.lv=='off'?'jh':sv.lv.split('-')[0]){const D=(sv.un||{})[lv]||{},UL=UNITS.has(lv)?UNITS.G[lv].u:UN,uc=c=>UL==UN?UN[c][0]:CIC[UL[c].c];let low='',lo=2;for(const c in UL){const h=D[c]||'';if(h.length>4){const v=[...h].filter(x=>x=='1').length/h.length;if(v<lo){lo=v;low=c}}}
 modal(`<h3>單元戰力</h3><p>看最近 20 題，哪個單元最該練</p>${grBar(lv)}<div class="un">${Object.keys(UL).map(c=>{const h=D[c]||'',n=h.length,r=[...h].filter(x=>x=='1').length,p=n?r/n:0,t=n<5?'再打幾題':p>=.9?'超強':p>=.75?'很穩':p>=.5?'快會了':'先練這個';return`<div class="${n<5?'z':p>=.75?'g':p>=.5?'m':'b'}"><img src="assets/enemy_${uc(c)}.webp" alt=""><span><b>${unN(lv,c)}</b><i><u style="width:${n?Math.max(4,p*100):0}%"></u></i><small>${n?`${r}/${n}　`:''}${t}</small></span><button class="${c==low&&lo<.9?'big':'sub'}" data-c="${c}">練 5 題</button></div>`}).join('')}</div><div class="row"><button class="sub" id="mC">關閉</button></div>`);
 btn('mC',()=>{close();home()});$('modal').querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{const l=b.dataset.l;sfx('sfx_tap',.5);unitPage(b.parentNode.className=='lt'?GR(l)[0]:l)});$('modal').querySelectorAll('.un button').forEach(b=>b.onclick=()=>{sfx('sfx_tap',.5);train(lv,b.dataset.c)})}
function train(lv,cat,n=0,ok=0){if(n>=5){sfx(ok>3?'jg_win':'sfx_ok',.6);modal(`<h3>${ok==5?'全對！':ok>3?'很穩！':'有練就有進步！'}</h3><img class="qf" src="assets/npc_owl.webp" alt=""><p>${unN(lv,cat)}　答對 <b style="color:var(--gold);font-size:24px">${ok}</b> / 5</p><div class="row"><button class="big" id="mG">${ok==5?'再來 5 題':'再練 5 題'}</button><button class="sub" id="mC">看單元戰力</button></div>`);btn('mG',()=>train(lv,cat));return btn('mC',()=>unitPage(lv))}
 const q=QUICK.build(lv,cat);modal(`<h3>${unN(lv,cat)}特訓　${n+1}/5</h3><div class="q">${q.q}</div><div class="opts">${q.o.map(v=>`<button>${v}</button>`).join('')}</div><div id="why"></div><div class="row"><button class="sub" id="mC">先休息</button></div>`);btn('mC',()=>unitPage(lv));const box=$('modal').firstChild,bs=[...box.querySelectorAll('.opts button')];
 bs.forEach(b=>b.onclick=()=>{const y=b.textContent==q.a,go=()=>{if($('modal').firstChild==box)train(lv,cat,n+1,ok+y)};bs.forEach(z=>{z.disabled=true;if(z.textContent==q.a)z.className='ok'});if(!y)b.className='bad';sfx(y?'sfx_ok':'sfx_no',.6);rec(q,y);if(y)sv.qr=(sv.qr||0)+1;else sv.ms=[{q:q.q,a:q.a,o:q.o,w:`${q.q}　答案 ${q.a}<br><em>${q.t}</em>`},...(sv.ms||[]).filter(z=>z.q!=q.q)].slice(0,40);save();if(y)return setTimeout(go,650);$('why').innerHTML=`<p><b>記住：</b>${q.t}</p><button class="big" id="go">下一題</button>`;$('go').onclick=go})}
/* 這一場的單元小結 */
function unSum(g){const L=Object.entries(g.un||{}).filter(([,[,t]])=>t>2).map(([c,[r,t,l]])=>({c,r,t,l,p:r/t})).sort((a,b)=>b.p-a.p||b.t-a.t),a=L[0],z=L[L.length-1],lv=x=>x.l||'jh';if(!a)return'';const w=z.p<.8;return`<div class="us">${a.p>=.8?`<p>最拿手：<b>${unN(lv(a),a.c)}</b> ${a.r}/${a.t}</p>`:''}${w?`<p>可以再練：<b>${unN(lv(z),z.c)}</b> ${z.r}/${z.t}<button class="sub" id="mU" data-c="${z.c}" data-v="${lv(z)}">練 5 題</button></p>`:''}${g.fix?`<p>答錯又學會的題型：<b>${g.fix}</b> 種</p>`:''}</div>`}
/* 訂正本：答錯的題目留在這裡，答對一次就劃掉 */
function drill(msg=''){const L=sv.ms||[],m=L[0];if(!m){modal(`<h3>訂正本</h3><p>${msg||'目前沒有要訂正的題目。'}<br>打怪時答錯的題目會自動記在這裡。</p><div class="row"><button class="big" id="mC">關閉</button></div>`);return btn('mC',()=>{close();home()})}
 modal(`<h3>訂正本　剩 ${L.length} 題</h3><p>${msg||'再答對一次，就把它劃掉！'}</p><div class="q">${m.q}</div><div class="opts">${m.o.map(v=>`<button>${v}</button>`).join('')}</div><div id="why"></div><div class="row"><button class="sub" id="mC">先休息</button></div>`);btn('mC',()=>{close();home()});const bs=[...$('modal').querySelectorAll('.opts button')];
 bs.forEach(b=>b.onclick=()=>{const y=b.textContent==m.a;bs.forEach(z=>{z.disabled=true;if(z.textContent==m.a)z.className='ok'});if(!y)b.className='bad';sfx(y?'sfx_ok':'sfx_no',.6);sv.ms=L.slice(1);if(y){sv.qr=(sv.qr||0)+1;fxOff(m.q)}else sv.ms.push(m);save();$('why').innerHTML=`<p><b>${y?'訂正完成！':'再看一次：'}</b>　${m.w}</p><button class="big" id="go">下一題</button>`;$('go').onclick=()=>drill(y&&!sv.ms.length?'全部訂正完了，太強了！':'')})}
function finish(g,win){g.over=true;g.win=win;if(g.sim)return;save();unsave();bgm&&bgm.pause();bgmN='';$('bossbar').hidden=true;
 const DL=g.S.daily,lost=g.max-g.life,st=win?(lost<=g.max*.1?3:lost<=g.max*.5?2:1):0,sc=scoreOf(g,st);let nb=false;if(DL){const y=new Date();y.setDate(y.getDate()-1);if(!sv.dy||sv.dy.k!=g.S.dk){sv.dd=sv.dy&&sv.dy.k==dayKey(y)?(sv.dd||1)+1:1;sv.dy={k:g.S.dk,b:0}}if(sc>sv.dy.b){nb=sv.dy.b>0;sv.dy.b=sc}}else{const o=(sv.sc||(sv.sc={}))[g.si]||0;if(sc>o){nb=o>0;sv.sc[g.si]=sc}}save();const was=open(6),E=g.S.end,rec=E&&g.wave>sv.best;if(rec){sv.best=g.wave;save()}const mvp=g.tw.slice().sort((a,b)=>(b.dealt||0)-(a.dealt||0))[0];if(win&&!DL&&!g.guest){sv.stars[g.si]=Math.max(sv.stars[g.si]||0,st);if(g.hard){g.newC=!(sv.cr||{})[g.si];(sv.cr=sv.cr||{})[g.si]=Math.max(sv.cr[g.si]||0,st)}save()}const now=open(6)&&!was,nf=win&&g.si==HS&&!sv.fl;if(nf){sv.fl=1;save()}
 setTimeout(()=>{if(G!=g)return;sfx(win?'jg_win':'jg_lose',.7);const z=g.S.boss.z,q=STORY[g.si],res=()=>{if(G!=g)return;
  modal(`${z&&win?`<img class="face" src="assets/${g.S.boss.k}.webp" alt="">`:''}<h3>${win?(z==2?'你征服了熱雪！':z==3?'藍白拖之夜，守住了！':z?'你打敗莊老了！':g.hard?'學霸過關！':'守城成功！'):E?`撐到第 ${g.wave} 波！`:'正賦血量歸零了'}</h3>
  ${win?`<div class="stars pop">${[0,1,2].map(i=>i<st?`<i style="--i:${i}">★</i>`:'<s>★</s>').join('')}</div>`:''}
  <div class="score"><b>${sc.toLocaleString()}</b><span>分${nb?'　新紀錄！':DL?`　今天最高 ${sv.dy.b.toLocaleString()}`:''}</span></div>
  ${vsRes(g,sc)}
  ${g.tot?`<div class="rs"><span>答對<b>${g.right}</b></span><span>答對率<b>${Math.round(g.right/g.tot*100)}%</b></span><span>最高連對<b>${g.top}</b></span><span>快答<b>${g.fast||0}</b></span></div>`:''}
  <p>${win&&z?'莊老：「被學生超越，是老師最開心的事。」':win?`正賦血量剩 ${g.life}/${g.max}，擊退 ${g.kills} 隻`:E?(rec?'新紀錄！':`你的最高紀錄是 ${sv.best} 波`)+'<br>第 10、20、25 波各送一顆星':`撐到第 ${g.wave} 波`}${mvp&&mvp.dealt?`<br>本場 MVP：${nameOf(mvp.k,mvp.l)}，打出 ${Math.round(mvp.dealt).toLocaleString()} 傷害`:''}</p>
  ${g.hard&&win?`<p class="crw"><img src="assets/hat_crown.webp" alt=""><span><b>${g.newC?'拿到學霸皇冠！':'皇冠守住了！'}</b>目前 ${crN()} / ${CRS} 頂${crN()==CRS?'，你是真正的學霸！':''}</span></p>`:''}${!fxN()&&!g.hard&&win&&st==3&&canHard(g.si)&&sv.lv!='off'&&!(sv.cr||{})[g.si]?'<p class="crw"><img src="assets/hat_crown.webp" alt=""><span><b>三顆星！敢不敢打學霸模式？</b>怪物更硬，過關拿皇冠</span><button class="sub" id="mK">挑戰</button></p>':''}${g.hard&&!win?'<p style="color:var(--ice)">學霸模式的祕訣：一直答題。連對越多，閃電越痛</p>':''}
  ${win||E?'':why(g)}
  ${fxN()?'':unSum(g)}
  ${g.miss.length?`<details class="ms"><summary>這一場答錯的 ${g.miss.length} 題</summary>${g.miss.slice(-8).map(m=>`<div>${m.w.includes(m.q)?'':`<b>${m.q}</b><br>`}${m.w}</div>`).join('')}</details>`:''}
  ${win&&g.S.town?`<p style="color:var(--gold);font-weight:900;font-size:19px">打通${g.S.town}！拿到特產：${g.S.gift}${STAGES.slice(Y0,Y0+YN).every((_,i)=>sv.stars[Y0+i]>0)?'<br>全宜蘭 12 鄉鎮打通關！':''}</p>`:''}
  ${win&&q&&q.n?`<p class="mot">這一頁寫著：「${q.n}」</p>`:''}
  ${nf?'<p style="color:var(--ice);font-weight:900;font-size:19px"><img src="assets/flip1.webp" alt="" style="height:84px"><br>隱藏夥伴「藍白拖」加入！<br>每一關都可以用了</p>':''}
  ${g.newH?'<p style="color:var(--ice);font-weight:900;font-size:19px">隱藏關出現了：藍白拖之夜</p>':''}
  ${now?'<p style="color:var(--ice);font-weight:900;font-size:19px">隱藏關出現了：莊老・熱雪</p>':g.si==5&&win&&!open(6)?`<p>再集 ${NEED-sum()} 顆星，會有神祕魔王出現…</p>`:''}
  ${fxN()?`<p class="fxt">訂正 ${fxN()} 題，下一場多 ${fxN()*FXG} 金幣</p><div class="row"><button class="big" id="mF">訂正領金幣</button><button class="sub pic" id="mP">成績圖</button><button class="sub" id="mQ">回首頁</button></div>`:`<div class="row">${win&&(g.si<6||g.si>=Y0&&g.si<Y0+YN-1)&&open(g.si+1)?`<button class="big" id="mN">${g.si==5?'挑戰熱雪':g.S.town?'前進'+STAGES[g.si+1].town:'下一關'}</button>`:''}${win&&(g.si==5||g.si==6)?`<button class="big" id="mY">第二章：前進宜蘭</button>`:''}<button class="${win&&!DL?'sub':'big'}" id="mR">再玩一次</button><button class="sub pic" id="mP">成績圖</button>${g.newH&&win?'<button class="sub" id="mH">去藍白拖之夜</button>':''}<button class="sub" id="mM">${DL?'回首頁':'選關'}</button></div>`}`);if($('mF')){btn('mF',()=>fixUp(res,0,home));btn('mQ',()=>{close();home()})}btn('mP',()=>shareCard(g,st,sc,mvp,res));if($('mU'))btn('mU',()=>{const{c,v}=$('mU').dataset;home();train(v,c)});
  if($('mK'))btn('mK',()=>{sv.hm=1;save();start(g.si)});if($('mH'))btn('mH',()=>play(HS));if($('mN'))btn('mN',()=>play(g.si+1));if($('mY'))btn('mY',()=>play(Y0));if($('mR'))btn('mR',()=>start(g.si));if($('mM'))btn('mM',()=>{close();DL?home():map()})};
  if(win&&q&&!g.guest&&!told('b'+g.si)){const f=()=>{(sv.tl=sv.tl||{})['b'+g.si]=1;save();res()};f.e=1;tale(g.si,q.b,f)}else res()},win?1300:500)}
function pauseMenu(){const g=G;if(!g||g.over||g.pause)return;g.pause=true;snap(g);const d=saved(),k=d&&d.si==g.si;
 modal(`<h3 id="mPz">暫停</h3><p>${g.S.n}${g.hard?'（學霸）':''}　第 ${Math.max(1,g.wave)}${g.S.end?'':'/'+g.S.waves} 波</p><button class="big" id="mC">繼續守城</button><div class="pz"><button class="sub" id="mR">重玩這關</button><button class="sub" id="mS">聲音：${sndT()}</button>${$('bRo').hidden?'':`<button class="sub" id="mRo">${RT?'直著玩':'橫著玩'}</button>`}${g.S.daily?'':'<button class="sub" id="mM">選別關</button>'}<button class="sub out" id="mQ">離開遊戲</button></div><p class="kp">${k?`已經守住的 ${d.wave} 波存好了，下次可以接著玩`:'還沒守住一波，離開後這關要從頭開始'}</p>`);
 btn('mC',()=>{close();g.pause=false});if($('mRo'))btn('mRo',turn);btn('mS',()=>{mute();$('mS').textContent='聲音：'+sndT()});btn('mR',()=>{const b=$('mR');if(g.wave>0&&!b.dataset.y){b.dataset.y=1;b.textContent='確定重玩？再按一次';return}fixUp(()=>{unsave();start(g.si)})});btn('mQ',quit);if($('mM'))btn('mM',()=>{snap(g);close();map()})}
/* 聲音：開 → 只音效 → 關 */
function mute(){if(sv.mute){sv.mute=false;sv.nomu=false}else if(sv.nomu)sv.mute=true;else sv.nomu=true;save();if(bgm)hush()?bgm.pause():bgm.play().catch(()=>{});$('bSnd').textContent=(sv.mute||!sv.nomu?'聲音':'')+sndT()}
/* 第一次玩：先選題目程度，之後在選關畫面可以改 */
function pickLv(go){if(sv.lvp||sv.stars.length)return go();lvPage(go,quit,'j1a')}
btn('bStart',()=>pickLv(()=>{const d=saved();d?askRun(d,map):sv.stars.length||sv.tu?map():play(0)}));btn('bTr',training);btn('bBack',home);btn('bSnd',mute);btn('bPa',pauseMenu);btn('bSp',()=>{if(G){sv.sp=G.speed=G.speed==1?2:G.speed==2?3:1;save();hud(true)}});
$('next').onclick=()=>{if(G&&!G.pause)callWave(G,true)};
btn('pw',()=>unitPage());btn('bHow',()=>{modal(`<h3>四步就會玩</h3><ol class="st4"><li><img src="assets/sprout1.webp" alt=""><b>放夥伴</b>點下面的卡片，再點路旁的格子</li><li><img src="assets/sprout2.webp" alt=""><b>合成</b>兩隻一樣的拖在一起；或點一隻、再點另一隻</li><li><img src="assets/enemy_alg.webp" alt=""><b>答題</b>按對怪物頭上的題目，閃電就劈牠</li><li><img src="assets/zhuang.webp" alt=""><b>放大招</b>集滿 8 格，按右邊的莊老頭像</li></ol><div class="row"><button class="big" id="mT">帶我玩一次</button><button class="sub" id="mC">知道了</button></div>
<details class="hw"><summary>夥伴有什麼本領</summary><ul class="how">${TK().map(k=>[k,TOWERS[k]]).map(([k,T])=>`<li><img src="assets/${k}1.webp" alt=""><span><b>${T.n}</b>：${T.d}</span></li>`).join('')}</ul></details>
<details class="hw"><summary>粉筆、板擦、藍白拖怎麼用</summary><ul class="how"><li><img src="assets/th_chalk.webp" alt=""><span><b>粉筆</b>：打暈一隻</span></li><li><img src="assets/th_eraser.webp" alt=""><span><b>板擦</b>：讓一群變慢</span></li><li><img src="assets/th_slipper.webp" alt=""><span><b>藍白拖</b>：整群打退</span></li></ul><p>點道具再點怪物，或直接拖過去。</p></details>
<details class="hw"><summary>更多小技巧</summary><ul class="how"><li><img src="assets/enemy_imp.webp" alt=""><span><b>點一下怪物</b>，會告訴你怎麼對付牠</span></li><li><img src="assets/baihu1.webp" alt=""><span>放錯格子，6 秒內按<b>「復原」</b>，金幣全部退回。夥伴也可以拖到別的空格</span></li><li><img src="assets/fox3.webp" alt=""><span>開戰前有 3 點<b>能力點</b>，可以加攻擊或範圍；每答對 10 題再送 1 點</span></li><li><img src="assets/npc_owl.webp" alt=""><span>過關的星星，到選關畫面換<b>永久強化</b></span></li><li><img src="assets/hat_crown.webp" alt=""><span>有些關卡和夥伴<b>藏起來了</b>，選關畫面的「？？？」有提示</span></li></ul><p>用電腦玩：Q、W、E 作答，R 放大招。</p></details>`);btn('mC',close);btn('mT',()=>start(0,true))});btn('bBk',storyBook);btn('bDy',()=>pickLv(dailyGo));btn('bMs',()=>drill());
const DC={imp:'#8a4dd8',wisp:'#2f9fe8',paper:'#b98a4a',drowned:'#1f8f8a',stone:'#7a7f92',exam:'#e8483f',geo:'#f08a24',alg:'#8b46f0',dice:'#e0304a',func:'#1fa9d8',stat:'#2fae62'};
/* 怪物檔案：t 綽號、q 口頭禪、h 還沒遇到時的謎題、k 打敗牠的數學觀念、f 剋星、a 招牌動作 */
const MONX={
 exam:{t:'專收零分的考卷',q:'把你的分數交出來！',h:'每次段考，老師都會把我發給你',k:'先做會的題，最後留時間檢查',f:'npc_owl',fn:'答對題目',a:'shake'},
 geo:{t:'最怕你動手畫圖的金字塔',q:'不畫圖？那你打不破我！',h:'我有尖尖的角，也有平平的面',k:'先畫圖，再把已知的數字標上去',f:'bunny1',fn:'骰骰兔連打',a:'spin'},
 alg:{t:'躲在等號旁邊的神祕數',q:'猜猜看，我到底是多少？',h:'大家都在找我，我卻只肯說我叫 x',k:'移到等號另一邊，加變減、乘變除',f:'drop1',fn:'未知滴減速',a:'jump'},
 dice:{t:'老是說「看運氣」的骰子',q:'你打得到我嗎？看運氣囉！',h:'我有六個面，每次出現的都不一樣',k:'機率＝想要的有幾種 ÷ 全部有幾種',f:'sprout1',fn:'角角芽多打幾次',a:'roll'},
 func:{t:'停不下來的波浪',q:'我上去～我又下來～',h:'給我一個數，我就還你一個數',k:'把 x 代進去，算出來的就是 y',f:'fox1',fn:'轉彎處集火',a:'wave'},
 stat:{t:'什麼都要平均的數據控',q:'你高他低？通通給我平均！',h:'我身上有高有低，還有一條折線',k:'平均＝全部加起來 ÷ 有幾個',f:'baihu1',fn:'白虎優先打牠',a:'grow'},
 imp:{t:'專門偷走負號的搗蛋鬼',q:'負號？我沒看到耶，嘻嘻！',h:'明明會算，卻老是被我害到扣分',k:'算完先看正負號，再看數字',f:'fox1',fn:'零火狐炸一群',a:'jump'},
 wisp:{t:'上課飄走的那一點火',q:'咦？老師剛剛說到哪裡……',h:'上課上到一半，你的心就跟我飄走了',k:'聽不懂先做記號，下課馬上問',f:'drop1',fn:'未知滴減速',a:'float'},
 paper:{t:'抄題目必錯一個字',q:'把 6 抄成 9，有差嗎？',h:'答案算對了，題目卻是錯的',k:'抄完題目，用手指再對一次',f:'fox1',fn:'零火狐一次燒完',a:'sway'},
 drowned:{t:'「等一下再寫」的代言人',q:'明天再寫就好啦～',h:'功課放越久，我就長得越大',k:'每天先寫 10 分鐘，就不會堆成山',f:'fox3',fn:'集中火力一次打倒',a:'float'},
 stone:{t:'段考前才掉下來的大石頭',q:'後天就要段考了喔……',h:'平常看不到我，考前一週最重',k:'範圍切成小塊，一天搬走一塊',f:'baihu1',fn:'白虎穿透',a:'thud'}};
const MNO=k=>'No.'+String([...MATH,...Object.keys(DEX)].indexOf(k)+1).padStart(2,'0'),tier=m=>m>=100?3:m>=30?2:m?1:0;
/* 每隻怪物自己的場景（200×150 的線條圖） */
const MSC=k=>{const L=(d,c,w=2,x='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${x}/>`,T=(x,y,z,t,c,o=.8,a=0)=>`<text x="${x}" y="${y}" font-size="${z}" font-weight="900" fill="${c}" opacity="${o}" transform="rotate(${a} ${x} ${y})">${t}</text>`,R=(x,y,w,h,c,q=0,o=1)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${c}" opacity="${o}"/>`,n=(c,f)=>Array.from({length:c},(_,i)=>f(i)).join('');
 const S={exam:()=>R(0,0,200,150,'#fbf3df')+n(8,i=>L(`M0 ${20+i*18}H200`,'#a9c4e6',1.5))+L('M26 0V150','#ef8f8f',2)+T(4,40,24,'✕','#e5383b',.75,-12)+T(166,38,30,'0','#e5383b',.85,10)+T(158,134,22,'✕','#e5383b',.6,14)+T(6,136,20,'-5','#e5383b',.7,-10)+L('M158 45q14 6 30-2','#e5383b',3),
 geo:()=>R(0,0,200,150,'#123f7a')+n(14,i=>L(`M${i*15} 0V150M0 ${i*15}H200`,'#ffffff22',1))+L('M20 128L58 40L96 128Z','#bfe3ff',2,'stroke-dasharray="6 4"')+`<circle cx="158" cy="44" r="28" fill="none" stroke="#bfe3ff" stroke-width="2" stroke-dasharray="6 4"/>`+L('M158 44L186 44','#ffd95a',2)+T(166,40,13,'r','#ffd95a')+T(12,142,13,'60°','#ffd95a')+L('M142 96h44v36h-44zM142 96l12-12h44v36l-12 12M186 96l12-12','#bfe3ff',2),
 alg:()=>R(0,0,200,150,'#1e4a38')+R(0,140,200,10,'#8a5a2b')+T(8,30,19,'2x+3=11','#fff',.75,-4)+T(136,30,17,'x=?','#ffe45c',.95,6)+T(8,128,17,'3x=15','#fff',.6,5)+T(142,128,17,'x-7=2','#fff',.6,-6)+L('M126 36q22 8 48-1','#ffe45c',2),
 dice:()=>R(0,0,200,150,'#14603d')+n(3,i=>`<circle cx="100" cy="78" r="${42+i*24}" fill="none" stroke="#ffffff1f" stroke-width="3"/>`)+[[12,14,-14,1],[154,10,12,3],[10,100,10,2],[156,102,-10,5]].map(([x,y,a,p])=>`<g transform="translate(${x} ${y}) rotate(${a} 17 17)">${R(0,0,34,34,'#fff',7,.9)}${({1:[[17,17]],2:[[9,9],[25,25]],3:[[8,8],[17,17],[26,26]],5:[[8,8],[26,8],[17,17],[8,26],[26,26]]})[p].map(([a,b])=>`<circle cx="${a}" cy="${b}" r="4" fill="#e0304a"/>`).join('')}</g>`).join(''),
 func:()=>R(0,0,200,150,'#0c2f52')+n(14,i=>L(`M${i*15+5} 0V150M0 ${i*15}H200`,'#5fc4ff2b',1))+L('M0 75H200M100 0V150','#ffffff66',1.5)+L('M0 75'+n(9,i=>`q12.5 ${i%2?64:-64} 25 0`),'#ffe45c',4,'class="wv"')+T(186,70,14,'x','#fff')+T(106,14,14,'y','#fff'),
 stat:()=>R(0,0,200,150,'#fff4e0')+n(6,i=>L(`M0 ${20+i*22}H200`,'#d9c7a8',1.2))+[[6,52,'#5aa7f0'],[28,86,'#f0709a'],[148,70,'#5fcf8a'],[172,104,'#f0a83c']].map(([x,h,c])=>R(x,150-h,20,h,c,3,.85)).join('')+L('M0 74H200','#e5383b',3,'stroke-dasharray="8 5"')+T(82,20,14,'平均','#e5383b',1),
 imp:()=>R(0,0,200,150,'#3a1d5c')+[[14,44,34,-14],[150,40,38,12],[12,128,30,8],[158,130,34,-10]].map(([x,y,z,a])=>T(x,y,z,'−5','#d8b4ff',.55,a)).join('')+[[34,32],[172,28],[30,118],[180,118]].map(([x,y])=>L(`M${x-22} ${y-8}l34 18`,'#ff5d6e',4)).join(''),
 wisp:()=>R(0,0,200,150,'#0f3b66')+[[34,38,1],[160,30,1.2],[30,118,.8],[168,112,.9]].map(([x,y,z])=>`<g transform="translate(${x} ${y}) scale(${z})" fill="#ffffffb8"><circle cx="-13" r="11"/><circle r="15" cy="-4"/><circle cx="15" r="11"/><rect x="-22" y="0" width="45" height="11" rx="6"/></g>`).join('')+T(150,74,20,'z','#ffffff',.7)+T(164,62,14,'z','#ffffff',.6)+T(14,78,18,'?','#ffe45c',.9),
 paper:()=>R(0,0,200,150,'#f3e2c0')+n(6,i=>L(`M${8+i*37} 0V150`,'#c9604a55',1.5))+T(12,48,34,'6','#5a3a20',.7)+T(158,48,34,'9','#e5383b',.8)+T(10,124,26,'3x','#5a3a20',.6)+T(148,124,26,'8x','#e5383b',.75)+L('M44 36h14m-5-5l5 5l-5 5M140 36h12','#5a3a20',2.5),
 drowned:()=>R(0,0,200,150,'#0d3f44')+L('M0 118'+n(8,i=>`q12.500 ${i%2?12:-12} 25 0`)+'V150H0Z','#39c2b0',3,'style="fill:#1c7f7a"')+[[32,46],[166,44]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="23" fill="#eafff8" stroke="#2f8f80" stroke-width="4"/>`+L(`M${x} ${y}V${y-14}M${x} ${y}L${x+10} ${y+6}`,'#0d3f44',3)).join('')+T(8,98,13,'明天…','#c8fff0',.85,-6)+T(150,98,13,'等一下','#c8fff0',.85,6),
 stone:()=>R(0,0,200,150,'#4a3b32')+L('M0 134L30 104L52 128L84 112L120 130L152 100L200 132V150H0Z','#2e231d',2,'style="fill:#6d5a4c"')+R(8,12,50,52,'#fff6e0',6)+R(8,12,50,15,'#e5383b',6)+T(17,24,11,'段考','#fff',1)+T(19,56,26,'2','#3b2100',1)+T(38,55,12,'天','#3b2100',1)+L('M150 20l12 14l-8 6l14 18','#ffb05a',3)+L('M176 14l-6 16l10 8','#ffb05a',2)};
 return`<svg viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${S[k]()}</svg>`};
/* 魔王與莊老：每一位自己的場景。SCN[代號]＝[背景漸層, 線條圖] */
const SCN=(()=>{const L=(d,c,w=2,x='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${x}/>`,P=(d,c,o=1)=>`<path d="${d}" fill="${c}" opacity="${o}"/>`,C=(x,y,r,c,o=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="${o}"/>`,T=(x,y,z,t,c,o=.85,a=0)=>`<text x="${x=x<0?x:Math.max(5,Math.min(x,193-z*[...String(t)].reduce((s,h)=>s+(h>'\u2e7f'||h=='…'?1:.62),0)))}" y="${y}" font-size="${z}" font-weight="900" fill="${c}" opacity="${o}" transform="rotate(${a} ${x} ${y})">${t}</text>`,R=(x,y,w,h,c,q=0,o=1)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${c}" opacity="${o}"/>`,n=(c,f)=>Array.from({length:c},(_,i)=>f(i)).join(''),g=(x,y,z,a,t)=>`<g transform="translate(${x} ${y}) rotate(${a}) scale(${z})">${t}</g>`;
 const bolt=c=>P('M4 0h14l-8 18h10L-2 48l7-22h-10z',c),flame=(a,b)=>P('M0 0c-18-12-6-28 2-42c4 14 20 20 11 38c-3 6-9 7-13 4z',a)+P('M3-2c-7-6-2-13 1-19c3 6 9 9 5 17c-1 3-4 3-6 2z',b),leaf=c=>P('M0 0q14-16 28 0q-14 16-28 0z',c)+L('M2 0H26','#ffffff55',1),snow=c=>L('M-10 0H10M-5-9L5 9M-5 9L5-9',c,2.5),slip=`<ellipse rx="9" ry="19" fill="#fff" stroke="#9cc4ee" stroke-width="2"/>`+L('M-8-1Q0-15 8-1','#1f7fe0',5),fish=c=>P('M0 0q10-9 20 0l8-7v14l-8-7q-10 9-20 0z',c),lamp=L('M0-22V-12','#ffd95a',2)+'<ellipse rx="12" ry="11" fill="#e5383b"/><path d="M-5-10h10M-5 10h10M0 11v9" stroke="#ffd95a" stroke-width="3"/>',clock=(h)=>C(0,0,20,'#fff6e0')+`<circle r="20" fill="none" stroke="#5a3a20" stroke-width="4"/>`+L('M0 0V-13'+h,'#3b2100',3),cloud=(c,o=.8)=>`<g fill="${c}" opacity="${o}"><circle cx="-13" r="11"/><circle r="15" cy="-4"/><circle cx="15" r="11"/><rect x="-23" y="0" width="47" height="11" rx="6"/></g>`,hill=(d,c,o)=>P(d+'V150H0Z',c,o),star=(x,y,z=2)=>C(x,y,z,'#fff',.9),leek=L('M0 0V-22','#f4fff0',5)+L('M0-20L-8-42M0-20V-46M0-20L8-42','#4fc25a',4),paper=(t,c='#e5383b')=>R(-14,-18,28,36,'#fffdf4',3)+L('M-9-8H9M-9 0H9','#b9c9e0',1.5)+T(-8,14,14,t,c,1);
 return{
 b0:['#3f8a52,#123a24',n(5,i=>R(4+i*42,0,13,150,'#0d2a1a',4,.55))+hill('M0 128q50-14 100 0t100-4','#1d5a30')+T(140,44,30,'Z','#fff',.8,8)+T(164,28,20,'z','#fff',.7,8)+T(180,16,13,'z','#fff',.6,8)+g(16,60,1,20,leaf('#8fe07a'))+g(26,104,.9,-24,leaf('#6cc95a'))],
 b1:['#1b6fa8,#08233f',n(9,i=>`<circle cx="${12+i*23}" cy="${(i*53)%130+10}" r="${3+i%4*2}" fill="none" stroke="#bfeaff" stroke-width="2" opacity=".7"/>`)+g(10,44,1,0,fish('#ffb54a'))+g(188,60,1,180,fish('#ff7a8a'))+g(12,112,.8,0,fish('#7ff0c0'))+T(160,34,26,'♪','#ffe45c',.9,10)+T(166,124,28,'？','#fff',.8,8)+T(10,26,15,'做什麼呢','#fff',.7)],
 b2:['#4b2f8f,#150c33',g(14,10,1.5,0,bolt('#ffe45c'))+g(166,4,1.7,0,bolt('#ffe45c'))+n(9,i=>L(`M${i%2?0:130} ${20+i*14}h${46+i%3*12}`,'#ffffff40',3))+T(6,132,22,'快！','#ff9a5c',.95,-8)+T(152,132,26,'快！','#ff9a5c',.95,8)],
 b3:['#2a0f24,#a8321a',C(166,34,20,'#ffe9a8')+C(157,28,18,'#2f1026')+hill('M0 126L34 92L58 118L96 100L140 124L172 88L200 116','#3a120c')+L('M34 94l4 24M172 90l-6 26','#ff8a2a',5)+g(30,38,1,0,clock('L8 6'))+T(8,76,12,'半夜三點','#ffd0a8',.9)+star(80,18)+star(110,30,1.5)],
 b4:['#8fd0f5,#fbe6b4',g(40,30,1,0,cloud('#fff'))+g(158,44,1.2,0,cloud('#fff'))+n(2,i=>R(6+i*168,20,20,130,'#e8b84a',3)+R(0+i*168,14,32,12,'#c98512',3)+n(3,j=>L(`M${11+i*168+j*5} 30V146`,'#b9801f',1.5)))+R(62,4,76,20,'#c0202c',5)+T(75,19,14,'考場重地','#fff',1)+hill('M0 140H200','#e8cf94')],
 b5:['#23604a,#0d3325',R(0,0,200,6,'#8a5a2b')+R(0,140,200,10,'#8a5a2b')+T(8,34,17,'a²+b²=c²','#fff',.6,-3)+T(136,30,15,'y=ax+b','#fff',.6,4)+T(8,122,15,'Σk=?','#fff',.55,4)+T(150,124,19,'√2','#fff',.6,-5)+L('M12 68l9 12l20-26','#ff4a5a',6)+L('M156 70l9 12l20-26','#ff4a5a',6)],
 b6:['105deg,#8fd8ff 49.500%,#d8341c 50.500%',n(6,i=>g(14+i%2*34,20+i*23,.9,i*15,snow('#fff')))+g(150,146,1.7,0,flame('#ffb02a','#fff0a0'))+g(184,150,1.2,0,flame('#ffb02a','#fff0a0'))+g(182,56,1,10,flame('#ffb02a','#fff0a0'))+T(8,146,22,'雪','#1f6fb0',.9)+T(172,26,22,'熱','#fff0a0',.95)],
 b8:['#a9e4f5,#2f8f9a',hill('M0 76L36 34L70 72L112 40L150 74L180 50L200 72','#3f8a5a')+R(0,78,200,72,'#5fc4d0')+P('M0 80L36 116L70 82L112 112L150 80L180 102L200 82Z','#3f8a5a',.35)+n(5,i=>L(`M${8+i*38} ${98+i%3*16}h24`,'#ffffffa0',2.5))+T(8,26,20,'發呆…','#fff',.95)+T(158,30,20,'…','#fff',.9)],
 b9:['#9fc6d8,#5a7a3a',n(12,i=>L(`M${8+i*17} ${8+i%3*14}l-6 18`,'#ffffff90',2))+R(0,112,200,38,'#6b4a2a')+n(9,i=>g(14+i*22,130,.95,0,leek))+T(142,34,15,'雨天請假','#fff',.95,5)],
 b10:['#7fd0e8,#1a5a8a',hill('M0 96q25-12 50 0t50 0t50 0t50 0','#2f86b8')+hill('M0 120q25-12 50 0t50 0t50 0t50 0','#1f6a9a')+g(28,44,1.25,-10,paper('明'))+g(172,40,1.25,10,paper('後'))+g(24,112,1,12,paper('大'))+T(148,122,13,'明天再說','#fff',.95,-5)],
 b11:['#c0202c,#5a0c1a',g(24,34,1.3,0,lamp)+g(176,34,1.3,0,lamp)+n(8,i=>L(`M100 80L${100+150*Math.cos(i*.785)} ${80+150*Math.sin(i*.785)}`,'#ffd95a2c',12))+T(4,104,24,'咚','#ffe45c',.95,-12)+T(168,106,24,'鏘','#ffe45c',.95,12)+T(8,142,16,'第一名！','#fff',.9)],
 b12:['#5a6a9a,#2a1a3a',n(6,i=>R(i*35,92-i%3*20,29,80,'#1d1838',2)+n(4,j=>R(5+i*35+j%2*12,102-i%3*20+(j>>1)*16,6,8,'#ffe08a',1,.8)))+T(6,40,24,'−3','#fff',.9)+`<circle cx="22" cy="31" r="17" fill="none" stroke="#ff4a5a" stroke-width="4"/>`+T(156,40,26,'3','#fff',.9)+T(172,40,24,'？','#ff8a8a',.95)+T(134,80,13,'負號呢？','#ffd0d0',.9,6)],
 b13:['#ffc46a,#e8853a',C(166,32,19,'#fff3c4')+hill('M0 104q46-34 96-6t104-14','#e0a04a')+hill('M0 128q60-28 110-4t90-6','#c47f30')+n(4,i=>L(`M${4+i*14} ${30+i*16}q22-12 44 0q14 8 26-2`,'#fff5dcb0',3))+T(6,124,22,'氣！','#c0202c',.95,-10)+T(158,96,26,'氣！','#c0202c',.95,10)],
 b14:['#8fcbe8,#1f5a86',R(0,104,200,46,'#1a4a72')+P('M4 98h52l-10 18H14z','#e5383b')+R(20,82,20,16,'#fff',2)+L('M30 82V60','#fff',3)+P('M146 98h50l-9 18h-32z','#ffb02a')+R(164,82,18,16,'#fff',2)+T(8,42,30,'3','#fff',.95)+T(28,42,22,'？','#ffe45c',1)+T(146,30,14,'公尺？','#fff',.95,6)+T(152,54,14,'公里？','#fff',.95,-4)+T(6,142,13,'公斤？','#fff',.8)],
 b15:['#ffd0a0,#b8452a',n(4,i=>L(`M${14+i*56} 150q-14-20 0-40t0-40`,'#ffffff80',7))+g(32,42,1.15,0,clock('M0 0L12 5'))+R(27,12,10,8,'#5a3a20',2)+T(150,34,21,'3分','#fff',.95,6)+T(8,90,14,'第一天','#7a1f10',.9)+T(152,128,14,'第一天','#fff',.9)],
 b16:['#bfe6f5,#3f7fa8',R(0,116,200,34,'#2f7aa8')+P('M120 116q10-26 34-24q12-14 24 4q12 4 16 20z','#2f5a48')+[1,2].map((k,i)=>R(4+i*24,104-i*20,24,46+i*20,'#e8d8b0',2)+T(11+i*24,120-i*20,14,k,'#5a3a20',1)).join('')+R(170,24,28,22,'#e8d8b0',3)+T(180,41,14,'9','#5a3a20',1)+L('M50 78Q90 8 164 30','#e5383b',3,'stroke-dasharray="7 6"')+T(74,24,14,'咻～','#e5383b',.95)],
 b17:['#2f6a4a,#0b2a1c',n(7,i=>g(-6+i*32,8+i%2*8,1.5,60+i%3*20,leaf('#4fa86a')))+n(6,i=>g(4+i*36,142,1.6,-50-i%3*18,leaf('#1f6a40')))+T(12,74,28,'？','#ffe45c',.55)+T(162,66,34,'？','#ffe45c',.7)+T(152,110,14,'我、我會…','#fff',.9,4)+T(6,112,13,'不敢問','#fff',.8,-4)],
 b18:['#cfe8ff,#7a9cc8',hill('M0 118L44 46L84 108L128 38L170 102L200 70','#5f82b0')+P('M44 46L30 70L42 64L52 74L60 70ZM128 38L110 66L124 60L136 72L146 64Z','#fff')+n(14,i=>C((i*47)%200,(i*31)%140,2.4,'#fff',.9))+R(6,108,50,30,'#8a5a2b',4)+T(11,128,14,'不用看','#fff',1)+T(150,134,16,'驗算？','#c0202c',.95,-5)],
 b19:['#3a1a4a,#c0452a',n(6,i=>g(14+i*35,22+i%2*10,.95,0,lamp))+R(0,112,200,38,'#2a1220')+n(4,i=>P(`M${i*50} 112h50l-7-16H${i*50+7}z`,i%2?'#ffd95a':'#e5383b'))+R(6,52,34,32,'#fff6e0',4)+T(11,74,14,'羅東','#c0202c',1)+R(160,52,34,32,'#fff6e0',4)+T(165,74,14,'夜市','#c0202c',1)],
 b20:['#1d3a7a,#0a1230',n(9,i=>star((i*61)%200,(i*37)%90+6,1.6))+g(24,38,1.2,-30,slip)+g(176,34,1.3,28,slip)+g(20,112,1,40,slip)+g(182,112,1.05,-36,slip)+L('M44 30q14-10 26-4M156 28q-14-10-26-4M38 104q12-6 22 0','#8fc4ff',3)],
 sprout:['#c8f0a0,#3f9a4a',R(0,124,200,26,'#7a5230')+n(6,i=>L(`M${12+i*35} 126v${-10-i*12}`,'#2f7a34',4)+g(12+i*35,118-i*12,.7,-30,leaf('#5fc25a'))+g(12+i*35,118-i*12,.7,210,leaf('#5fc25a')))+C(28,28,16,'#fff3a0')],
 drop:['#d8f4ff,#4f9ad8',[[20,22,1.2],[52,50,.8],[18,76,.9],[178,24,1.3],[150,52,.8],[184,74,1],[58,14,.6],[142,16,.7]].map(([x,y,z],i)=>g(x,y,z,i*20,snow('#fff'))).join('')+P('M0 150L14 96L28 150ZM24 150L34 116L46 150ZM154 150L168 90L182 150ZM178 150L190 112L200 150Z','#ffffffc0')],
 fox:['#ffb04a,#8f1a12',n(7,i=>g(8+i*31,152,1+i%3*.45,0,flame('#ff6a1a','#ffe45c')))+g(28,44,1.1,-14,paper('？'))+g(174,40,1.1,12,paper('？'))+g(28,66,.55,0,flame('#ff6a1a','#ffe45c'))+g(176,62,.55,0,flame('#ff6a1a','#ffe45c'))],
 bunny:['#7a4ad8,#1d0f4a',g(12,48,1.7,0,bolt('#ffe45c'))+g(170,56,1.7,0,bolt('#ffe45c'))+C(168,28,15,'#fff3a0')+R(162,42,12,9,'#cfcfe0',2)+L('M168 4V8M146 14l5 4M190 14l-5 4','#fff3a0',3)+T(10,36,22,'叮！','#fff',.95,-8)],
 xuanwu:['#e8d8a8,#7a8a5a',R(4,14,192,122,'#f6ecc8',4)+R(0,8,200,9,'#8a5a2b',4)+R(0,134,200,9,'#8a5a2b',4)+T(12,46,18,'已知','#5a3a20',.85)+T(150,46,18,'要求','#c0202c',.9)+L('M14 118Q40 70 62 96M186 118Q160 70 138 96','#c0202c',4,'stroke-dasharray="8 6"')+T(8,130,18,'✕','#5a3a20',.7)+T(174,130,18,'○','#5a3a20',.8)],
 baihu:['#eef3fa,#7f93b0',n(3,i=>`<circle cx="100" cy="72" r="${36+i*24}" fill="none" stroke="${i%2?'#fff':'#e5383b'}" stroke-width="7" opacity=".55"/>`)+L('M100 0V20M100 128V150M0 72H22M178 72H200','#e5383b',5)+L('M10 14L34 54M22 10L46 50M34 6L58 46','#3a4660',5)],
 flip:['#7fd4ff,#1f6fd0',g(26,40,1.4,-24,slip)+g(176,104,1.4,30,slip)+L('M14 84Q50 128 100 134T190 54','#fff',4,'stroke-dasharray="10 8"')+T(8,136,18,'咻！','#fff',.95,-6)+T(156,36,18,'啪！','#ffe45c',1,8)],
 lao1:['#fff6c8,#ffd98a',C(28,28,14,'#ff9a3c')+n(8,i=>L(`M${28+19*Math.cos(i*.785)} ${28+19*Math.sin(i*.785)}L${28+27*Math.cos(i*.785)} ${28+27*Math.sin(i*.785)}`,'#ff9a3c',3))+L('M150 60h36v28h-36zM146 62l22-20l22 20','#e5383b',4)+T(140,26,19,'1+1=2','#3f8ae0',.95,-4)+L('M0 132q25-12 50 0t50 0t50 0t50 0','#4fb85a',5)+T(8,116,24,'☆','#c77dff',.95)+T(158,122,24,'♡','#ff6a9a',.95)],
 lao2:['#fffdf4,#cfe0f5',n(8,i=>L(`M0 ${16+i*18}H200`,'#a9c4e6',1.5))+T(6,40,17,'2x=10','#3b4a6a',.8)+T(6,66,17,'x=4','#e5383b',.9)+L('M6 60l34-2','#e5383b',3)+T(6,94,17,'x=5 ✓','#2f9a4a',1)+T(148,44,26,'100','#e5383b',.95,-8)+L('M146 50q26 6 48-4','#e5383b',3)+R(150,104,44,12,'#5a7fd0',2)+R(146,116,50,12,'#e8853a',2)+R(152,128,40,12,'#4fa86a',2)],
 lao3:['#2f6a50,#123a2a',R(0,136,200,14,'#8a5a2b')+R(0,0,200,6,'#8a5a2b')+P('M8 108V48L52 108Z','#ffffff18')+L('M8 108V48L52 108Z','#fff',2.5)+T(12,96,13,'a','#ffe45c',1)+T(24,122,13,'b','#ffe45c',1)+T(32,72,13,'c','#ffe45c',1)+T(134,36,16,'c²=a²+b²','#fff',.85,3)+T(150,68,15,'懂了嗎？','#ffe45c',.95,-3)+R(158,128,18,6,'#fff',2)+R(180,128,12,6,'#ff9ab0',2)],
 lao4:['#1a1f5a,#4a2a7a',n(16,i=>star((i*47)%200,(i*29)%110+4,1+i%3*.7))+n(3,i=>`<circle cx="100" cy="74" r="${46+i*18}" fill="none" stroke="#ffd95a" stroke-width="2" opacity="${.65-i*.17}" stroke-dasharray="${i?'4 7':''}"/>`)+T(10,44,28,'π','#ffd95a',.95)+T(166,48,28,'∞','#ffd95a',.95)+T(12,118,24,'√','#ffd95a',.8)+T(168,118,24,'Σ','#ffd95a',.8)]}})();
const scn=k=>`<svg viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style="background:linear-gradient(${SCN[k][0]})">${SCN[k][1]}</svg>`;
/* 魔王：[綽號, 招牌動作, 主色] */
const BOSX={0:['連打呵欠都嫌累','sway','#2f8a4a'],1:['八隻手，做八件不一樣的事','wave','#2a6fc0'],2:['題目沒看完就搶著交卷','shake','#7a4ae0'],3:['三天沒睡，硬撐的大眼袋','float','#d8451c'],4:['守著考場大門的神獸','thud','#d09a2a'],5:['拿著紅筆等你的最終魔王','grow','#1f7a5a'],6:['一半結霜，一半冒火','dizzy2','#c0405a'],
 8:['看湖看到忘記回家','float','#2fa89a'],9:['下雨休一天，就天天休','sway','#6a8a3a'],10:['口頭禪是「明天再說」','wave','#3a8fd0'],11:['什麼都要搶第一','jump','#d02a3a'],12:['負號都被牠踩不見','shake','#5a5a9a'],13:['算不出來就發脾氣','grow','#e08a2a'],14:['寫完數字就忘了單位','wave','#2a7fb0'],15:['每天都是「第一天」','float','#e0603a'],16:['從第 2 步直接飛到第 9 步','jump','#2a9a8a'],17:['不會，可是不敢說','shake','#4a8a5a'],18:['太有把握，從不回頭看','thud','#6a8ac0'],19:['回到羅東，火力全開','grow','#c0452a'],20:['左腳打完，換右腳','roll2','#2a6fd8']};
const SKN={summon:'叫出一群小怪',seal:'讓夥伴睡著',haste:'全部怪物加速',shield:'打開護盾',quiz:'當場出考題',volley:'藍白拖連發'};
/* 莊老：[綽號, 第二句話, 招牌動作, 主色] */
const ZLX={sprout:['每天都長高一點點','昨天不會，今天會一點，就是進步！','sway','#4fa84a'],drop:['題目再難也不慌張','深呼吸，再讀一次題目。','float','#4f9ad8'],fox:['專門燒掉不會的題目','今天燒掉一題就好！','grow','#d8451c'],bunny:['靈感來得比閃電快','啊！我想到了！','jump','#7a4ae0'],xuanwu:['先想好，再出手','已知什麼？要求什麼？','sway','#6a7a3a'],baihu:['一眼就看到重點','題目裡畫線的那句，就是關鍵。','thud','#6a7f9c'],flip:['拖鞋也能拿來上課','這招不行，就換另一招！','roll2','#2a7fe0'],
 lao1:['立志當老師的小朋友','一加一等於二，對不對？','jump','#f0a02a'],lao2:['錯了就再算一次的學生','原來是這裡抄錯了！','sway','#4a7fd0'],lao3:['站上講台的數學老師','聽懂了嗎？換你講給我聽。','grow','#1f7a5a'],lao4:['教了一輩子的數學爺爺','題目會變，方法一直都在。','float','#5a3aa8']};
const talk=(L)=>{let i=0;const b=$('modal').querySelector('.say'),m=$('modal').querySelector('.mns');m.onclick=()=>{i=(i+1)%L.length;b.textContent=L[i];b.classList.remove('pp');void b.offsetWidth;b.classList.add('pp');sfx('sfx_tap',.5)}};
/* 魔王檔案：打敗後才能看；點牠會換一句台詞 */
function bossOne(i){const S=STAGES[i],b=S.boss,x=BOSX[i],q=STORY[i],W=Object.keys(BOSX).map(Number).filter(k=>sv.stars[k]>0),p=W.indexOf(i),cr=(sv.cr||{})[i],sk=[...new Set(b.sk)].map(k=>SKN[k]).filter(Boolean);
 modal(`<div class="mnp see" style="--k:${x[2]}"><div class="mns tp">${scn('b'+i)}<div class="say">${q.h[0]}</div><img class="m-${x[1]}" src="assets/${b.k}.webp" alt=""></div><i class="mno">${S.town?'宜蘭・'+S.town:b.z?'大魔王':'第 '+(i+1)+' 關'}</i><h3>${b.n}</h3><p class="nk">${x[0]}</p><p class="kn">${'★'.repeat(sv.stars[i])}${'☆'.repeat(3-sv.stars[i])}${cr?'　學霸皇冠到手':''}　點圖聽一句話</p>
 <div class="ln"><b>出沒</b><span>${S.n}</span></div><div class="ln"><b>招式</b><span>${sk.join('、')}</span></div>${q.r?`<div class="ln"><b>和好後</b><span>「${q.r}」</span></div>`:''}<div class="ln mt"><b>教會我們</b><span>${q.n}</span></div></div>
 <div class="row"><button class="big" id="mS">再打一次</button></div><div class="row">${W.length>1?'<button class="sub" id="mP">上一位</button><button class="sub" id="mN">下一位</button>':''}<button class="sub" id="mC">回圖鑑</button></div>`);
 $('modal').scrollTop=0;talk([...q.h,q.r].filter(Boolean));btn('mC',()=>dex('boss'));btn('mS',()=>{close();play(i)});if(W.length>1){btn('mP',()=>bossOne(W[(p+W.length-1)%W.length]));btn('mN',()=>bossOne(W[(p+1)%W.length]))}}
/* 莊老檔案：Z＝已收集的清單 [代號, 圖, 名字, 本領, 台詞, 取得方式] */
function zlOne(Z,p){const[k,im,n,d,q,f]=Z[p],x=ZLX[k],lao=k.startsWith('lao'),b=lao?'lao':k,me=+im.slice(-1);
 modal(`<div class="mnp see" style="--k:${x[3]}"><div class="mns tp">${scn(k)}<div class="say">${q}</div><img class="m-${x[2]}" src="assets/${im}.webp" alt=""></div><i class="mno">${f}</i><h3>${n}</h3><p class="nk">${x[0]}</p><p class="kn">點莊老，聽一句話</p>
 <div class="ln"><b>本領</b><span>${d}</span></div><div class="ln ev"><b>變身</b>${[1,2,3,4].map(l=>`<img class="${l==me?'on':''}" src="assets/${b+l}.webp" alt="">`).join('<s>›</s>')}</div><div class="ln mt"><b>怎麼來</b><span>${im=='lao1'?'把「莊老」放上場就是了':'拖在一起，或點一隻再點另一隻一樣的，就會變成下一階'}</span></div></div>
 <div class="row">${Z.length>1?'<button class="sub" id="mP">上一位</button><button class="sub" id="mN">下一位</button>':''}<button class="big" id="mC">回圖鑑</button></div>`);
 $('modal').scrollTop=0;talk([q,x[1]]);btn('mC',()=>dex('zl'));if(Z.length>1){btn('mP',()=>zlOne(Z,(p+Z.length-1)%Z.length));btn('mN',()=>zlOne(Z,(p+1)%Z.length))}}
/* 怪物檔案（點卡片打開） */
function dexOne(k,tab){const f=FOES[k],x=MONX[k],m=(sv.km||{})[k]||0,L=(tab=='math'?MATH:Object.keys(DEX)).filter(z=>(sv.km||{})[z]),i=L.indexOf(k),see=(sv.sx||{})[k],b5=(n,v)=>`<div class="br"><s>${n}</s>${[1,2,3,4,5].map(i=>`<u class="${i<=v?'on':''}"></u>`).join('')}</div>`,t=tier(m),nx=[0,30,100][t];
 modal(`<div class="mnp t${t} ${see?'see':''}" style="--k:${DC[k]}"><div class="mns">${MSC(k)}${see?'<u>已看穿</u>':''}<div class="say">${x.q}</div><img class="m-${x.a}" src="assets/enemy_${k}.webp" alt=""></div>
 <i class="mno">${MNO(k)}</i><h3>${f.n}</h3><p class="nk">${x.t}</p><div class="mst">${b5('血量',Math.min(5,Math.round(f.hp*1.4+.3)))}${b5('速度',Math.min(5,Math.round(f.sp*3)))}</div>
 <div class="ln"><b>本領</b><span>${f.m||DEX[k].split('，')[0]}</span></div><div class="ln"><b>怎麼打</b><span>${f.c||x.fn}</span><img src="assets/${x.f}.webp" alt=""></div><div class="ln mt"><b>數學觀念</b><span>${x.k}</span></div>
 <p class="kn">打倒 ${m} 隻　${t<3?`再 ${nx-m} 隻升${['','銀','金'][t]}框`:'金框達成！'}</p></div>
 <div class="row"><button class="big" id="mS">${see?'再考一次':'看穿牠（3 題）'}</button></div><div class="row">${L.length>1?'<button class="sub" id="mP">上一隻</button><button class="sub" id="mN">下一隻</button>':''}<button class="sub" id="mC">回圖鑑</button></div>`);
 $('modal').scrollTop=0;btn('mC',()=>dex(tab));btn('mS',()=>seeQ(k,tab));if(L.length>1){btn('mP',()=>dexOne(L[(i+L.length-1)%L.length],tab));btn('mN',()=>dexOne(L[(i+1)%L.length],tab))}}
/* 看穿牠：答對 3 題牠的題目；第一次成功送 20 金幣給下一場 */
function seeQ(k,tab,n=0){const x=MONX[k];if(n>=3){const nw=!(sv.sx||{})[k];(sv.sx=sv.sx||{})[k]=1;if(nw)sv.fg=Math.min(FXM*FXG,(sv.fg||0)+FXG);save();sfx('jg_win',.6);modal(`<div class="mnp see" style="--k:${DC[k]}"><div class="mns">${MSC(k)}<u class="big">已看穿</u><div class="say">可惡，被你看穿了！</div><img class="m-dizzy" src="assets/enemy_${k}.webp" alt=""></div><h3>看穿${FOES[k].n}！</h3><p>${x.k}</p>${nw?`<p class="fxt">下一場開局金幣 +${sv.fg}</p>`:''}</div><div class="row"><button class="big" id="mC">太好了</button></div>`);return btn('mC',()=>dexOne(k,tab))}
 const lv=sv.lv=='off'?'jh':sv.lv,q=QUICK.make(lv,WCAT[k]||'calc');modal(`<div class="mqh" style="--k:${DC[k]}"><img src="assets/enemy_${k}.webp" alt=""><div>${n?['','哼，算你答對一題！','不會吧……只剩一題！'][n]:x.q}</div></div><div class="fxb"><u style="width:${n/3*100}%"></u><span>${n} / 3</span></div><div class="q">${q.q}</div><div class="opts">${q.o.map(v=>`<button>${v}</button>`).join('')}</div><div id="why"></div><div class="row"><button class="sub" id="mC">先不考</button></div>`);btn('mC',()=>dexOne(k,tab));
 const bs=[...$('modal').querySelectorAll('.opts button')];bs.forEach(b=>b.onclick=()=>{const y=b.textContent==q.a;bs.forEach(z=>{z.disabled=true;if(z.textContent==q.a)z.className='ok'});if(!y)b.className='bad';sfx(y?'sfx_ok':'sfx_no',.6);rec(q,y);if(y)sv.qr=(sv.qr||0)+1;save();$('why').innerHTML=`<p><b>${y?'答對了！':'記住：'}</b>　${q.t||'正確答案是 '+q.a}</p><button class="big" id="go">${y?n==2?'看穿牠！':'下一題':'換一題再試'}</button>`;$('go').onclick=()=>seeQ(k,tab,n+y);$('go').scrollIntoView({block:'nearest'})})}
function dex(tab='math'){const ZL=[...Object.keys(ZF).filter(k=>k!='lao').map(k=>[k+4,ZF[k][0],ZF[k][1],ZF[k][2],(sv.zl||{})[k],EL[k],k=='flip'&&!sv.fl?'？':`四階${TOWERS[k].n}`]),...LAO.map((n,l)=>['lao'+(l+1),n,l==3?ZF.lao[1]:['隨手丟出一個數學符號','符號威力更大','老師出手，越打越準'][l],['我長大要當數學老師！','這題我再算一次！','觀念要對，數學不難！',ZF.lao[2]][l],(sv.la||0)>l,EL.lao,`莊老第 ${l+1} 階`])];const zk=im=>im.startsWith('lao')?im:im.slice(0,-1),ZH=ZL.filter(z=>z[4]).map(([im,n,d,q,,,f])=>[zk(im),im,n,d,q,f]),zc=([im,n,d,q,h,c,f])=>h?`<button class="mn t3" data-z="${im}" style="--k:${ZLX[zk(im)][3]}"><div class="mns">${scn(zk(im))}<img class="m-${ZLX[zk(im)][2]}" src="assets/${im}.webp" alt=""></div><i class="mno">${f.replace('莊老 ','')}</i><b>${n}</b><span>${ZLX[zk(im)][0]}</span><em>「${q}」</em></button>`:`<div class="mn no"><div class="mns"><img src="assets/${im}.webp" alt=""></div><i class="mno">？？？</i><b>${f=='？'?'隱藏的莊老':'還沒現身'}</b><em>${f=='？'?'腳上穿的，好像也能當武器……':'合成到'+f.replace('莊老 ','')+'就會出現'}</em></div>`;const all=[...MATH,...Object.keys(DEX)],met=k=>(sv.km||{})[k]||0,B=STAGES.map((S,i)=>[S,i]).filter(([S,i])=>!S.end&&!S.daily&&(i!=6||open(6))&&(i!=HS||open(HS))),bw=B.filter(([,i])=>sv.stars[i]>0).length;
 const mon=k=>{const m=met(k),x=MONX[k];return m?`<button class="mn t${tier(m)} ${(sv.sx||{})[k]?'see':''}" data-m="${k}" style="--k:${DC[k]}"><div class="mns">${MSC(k)}${(sv.sx||{})[k]?'<u>已看穿</u>':''}<img class="m-${x.a}" src="assets/enemy_${k}.webp" alt=""></div><i class="mno">${MNO(k)}</i><b>${FOES[k].n}</b><span>${x.t}</span><em>「${x.q}」</em></button>`:`<div class="mn no"><div class="mns"><img src="assets/enemy_${k}.webp" alt=""></div><i class="mno">${MNO(k)}</i><b>猜猜我是誰</b><em>「${x.h}」</em></div>`};
 const bos=([S,i])=>{const w=sv.stars[i]>0,x=BOSX[i],at=S.town?'宜蘭・'+S.town:S.boss.z?'大魔王':'第 '+(i+1)+' 關';return w?`<button class="mn t3" data-b="${i}" style="--k:${x[2]}"><div class="mns">${scn('b'+i)}${(sv.cr||{})[i]?'<img class="cr" src="assets/hat_crown.webp" alt="學霸皇冠">':''}<img class="m-${x[1]}" src="assets/${S.boss.k}.webp" alt=""></div><i class="mno">${at}</i><b>${S.boss.n}</b><span>${x[0]}</span><em>「${STORY[i].h[0]}」</em></button>`:`<div class="mn no"><div class="mns"><img src="assets/${S.boss.k}.webp" alt=""></div><i class="mno">${at}</i><b>還沒打敗</b><em>聽說${S.boss.z?'這一位是最強的老師':'牠'+'「'+x[0].replace(/[「」]/g,'')+'」'}</em></div>`};
 modal(`<h3>圖鑑</h3><div class="tabs">${[['math',`數學怪物 ${MATH.filter(met).length}/${MATH.length}`],['base',`一般怪物 ${Object.keys(DEX).filter(met).length}/5`],['boss',`魔王 ${bw}/${B.length}`],['zl',`莊老 ${ZL.filter(z=>z[4]).length}/${ZL.length}`]].map(([k,n])=>`<button data-k="${k}" class="${k==tab?'on':''}">${n}</button>`).join('')}</div>${tab=='math'||tab=='base'?`<p class="dxn">點怪物看檔案，答對 3 題就能<b>看穿牠</b>（${all.filter(k=>(sv.sx||{})[k]).length}/${all.length}）</p>`:tab=='boss'?'<p class="dxn">打敗魔王，就能看<b>祕密檔案</b></p>':'<p class="dxn">合成出來的莊老，點一下會<b>跟你說話</b></p>'}<div class="dg">${tab=='zl'?ZL.map(zc).join(''):tab=='boss'?B.map(bos).join(''):(tab=='math'?MATH:Object.keys(DEX)).map(mon).join('')}</div><div class="row"><button class="big" id="mC">關閉</button></div>`);
 $('modal').firstChild.classList.add('wide');btn('mC',close);$('modal').scrollTop=0;$('modal').querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{sfx('sfx_tap',.5);dex(b.dataset.k)});$('modal').querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{sfx('sfx_tap',.5);dexOne(b.dataset.m,tab)});$('modal').querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>{sfx('sfx_tap',.5);bossOne(+b.dataset.b)});$('modal').querySelectorAll('[data-z]').forEach(b=>b.onclick=()=>{sfx('sfx_tap',.5);zlOne(ZH,ZH.findIndex(z=>z[1]==b.dataset.z))})}
btn('bDex',()=>dex());

// 放置：點選或拖曳
/* 丟道具：點按鈕再點怪物，或直接從按鈕拖到怪物身上放開 */
$('thr').innerHTML=Object.entries(THROW).map(([k,T])=>`<button data-k="${k}" aria-label="丟${T.n}：${T.d}"><img src="assets/th_${k}.webp" alt="" draggable="false"><u></u><b>${T.n}</b></button>`).join('');
let td=null;const fine=e=>{const r=cv.getBoundingClientRect(),a=(e.clientX-r.left-V.ox)/V.s-.5,b=(e.clientY-r.top-V.oy)/V.s-.5;return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom?null:V.land?[b,a]:[a,b]};
function pitch(g,p){const k=g.aim;if(throwIt(g,k,...p)){g.aim=g.aimP=null;sv.th=1}else{sfx('sfx_no',.4);say(g,'那裡沒有怪物，瞄準一點！',1.5)}hud(true)}
$('thr').addEventListener('pointerdown',e=>{const b=e.target.closest('button'),g=G;if(!b||!g||g.pause||g.over)return;const k=b.dataset.k,T=THROW[k];if(!g.go){sfx('sfx_no',.3);return say(g,`${T.n}：${T.d}（開戰後才能丟）`,2)}if(g.cd[k]>0)return sfx('sfx_no',.3);td={was:g.aim==k,id:e.pointerId,moved:false};g.aim=k;g.aimP=null;g.sel=g.hover=null;say(g,`${T.n}：${T.d}`,2);sfx('sfx_tap',.5);hud(true)});
addEventListener('pointermove',e=>{const g=G;if(!g||!g.aim||(td?td.id!=e.pointerId:e.pointerType!='mouse'))return;const p=fine(e);if(td&&p)td.moved=true;g.aimP=p});
addEventListener('pointerup',e=>{const g=G,d=td;if(!d||d.id!=e.pointerId)return;td=null;if(!g||!g.aim)return;if(d.moved){const p=fine(e);if(p&&!g.pause&&!g.over)pitch(g,p);g.aim=g.aimP=null}else if(d.was)g.aim=null;hud(true)});
addEventListener('pointercancel',()=>{td=null;if(G)G.aim=G.aimP=null});
let drag=null;
$('bar').addEventListener('pointerdown',e=>{const c=e.target.closest('.card'),g=G;if(!c||!g)return;const k=c.dataset.k;if(g.gold<TOWERS[k].lv[0][3]){sfx('sfx_no',.4);say(g,`${TOWERS[k].n}：${TOWERS[k].d}（還差 ${TOWERS[k].lv[0][3]-g.gold}）`,2);return}
 if(drag)return;drag={k,id:e.pointerId,was:g.sel==k,moved:false};g.sel=k;g.hover=g.aim=null;say(g,`${TOWERS[k].n}：${TOWERS[k].d}`,2);hud(true)});
/* 觸控拖卡片時，落點往手指上方移一格，才不會被手指擋住 */
const loc=(e,lift)=>{const r=cv.getBoundingClientRect(),y=e.clientY-(lift&&e.pointerType=='touch'?V.s*1.05:0);return e.clientX>=r.left&&e.clientX<r.right&&y>=r.top&&y<r.bottom?cellAt(e.clientX-r.left,y-r.top):null};
/* 點到夥伴的頭或身體（圖比格子高）也算點到牠 */
const bodyAt=(g,e)=>{const r=cv.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top,s=V.s;return g.tw.filter(t=>{const x=X(t.x,t.y),y=Y(t.x,t.y)+s*.35;return Math.abs(px-x)<s*.42&&py<y&&py>y-s*[1.1,1.3,1.55,1.9][t.l]}).sort((a,b)=>Y(b.x,b.y)-Y(a.x,a.y))[0]};
/* 手指比較粗：差一點點沒按到也算（旁邊正好有怪物就不算） */
const nearAt=(g,e)=>{if(e.pointerType!='touch')return;const r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,D=(a,b)=>Math.hypot(X(a,b)-x,Y(a,b)-y)/V.s;return g.foes.some(f=>!f.dead&&D(f.x,f.y-.2)<.5)?null:g.tw.filter(t=>D(t.x,t.y)<.72).sort((a,b)=>D(a.x,a.y)-D(b.x,b.y))[0]};
addEventListener('pointermove',e=>{const g=G;if(!g||!g.sel)return;if(drag?drag.id==e.pointerId:e.pointerType=='mouse'){const p=drag?cardTo(g,e):loc(e);if(drag&&p)drag.moved=true;g.hover=p}});
function cardTo(g,e){const r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,m=y<V.h+V.s*.6?snapM(g,{k:drag.k,l:0},x,y,y-(e.pointerType=='touch'?V.s*1.05:0),drag.m):null;if(m!=drag.m){drag.m=m;if(m)buzz(12)}return m?[m.x,m.y]:loc(e,1)}
addEventListener('pointerup',e=>{const g=G;if(!g){drag=null;return}if(!drag||drag.id!=e.pointerId)return;const d=drag,p=d.moved?cardTo(g,e):null;drag=null;if(d.moved){if(p&&place(g,d.k,...p)){g.sel=null}else{if(p)sfx('sfx_no',.4);g.sel=null}g.hover=null}else if(d.was)g.sel=null;hud(true)});
addEventListener('pointercancel',()=>{drag=null;if(G)G.hover=null});
cv.addEventListener('pointerdown',e=>{const g=G;if(!g||g.pause||g.over||drag)return;if(g.aim){const p=fine(e);return p&&pitch(g,p)}const p=loc(e);if(!p)return;const[x,y]=p;
 if(g.sel){if(place(g,g.sel,x,y)){if(g.tut||g.gold<TOWERS[g.sel].lv[0][3])g.sel=null;g.hover=null;return hud(true)}if(!g.tw.some(t=>t.x==x&&t.y==y)){sfx('sfx_no',.4);return hud(true)}g.sel=g.hover=null;hud(true)}
 const t=g.tw.find(t=>t.x==x&&t.y==y)||bodyAt(g,e)||nearAt(g,e);if(t&&t.seal>0){t.seal=0;puff(g,t.x,t.y,16,'#fff');sfx('sfx_ok',.5);return}
 if(t){const r=cv.getBoundingClientRect();g.dt={t,r,id:e.pointerId,x0:e.clientX,y0:e.clientY,px:e.clientX-r.left,py:e.clientY-r.top};try{cv.setPointerCapture(e.pointerId)}catch(_){}return}
 g.pick=null;bar();const q=fine(e),f=q&&g.foes.filter(z=>!z.dead).map(z=>[Math.hypot(z.x-q[0],z.y-.35-q[1]),z]).sort((a,b)=>a[0]-b[0])[0];if(f&&f[0]<.8&&!g.tut){const z=f[1];say(g,z.t=='boss'?`${z.b.n}：${TIP.boss}`:`${FOES[z.t].n}　${TIP[z.t]||FOES[z.t].c||''}`,3)}});
/* 拖場上的夥伴：疊到一樣的＝合成，拖到空格＝搬家，沒有拖動＝選取 */
/* 手指拖的時候，夥伴浮到手指上方（拖得夠遠才浮起來，拖回原位就是取消）；靠近一樣的就自動吸過去 */
const LIFT=.9;function snapM(g,ref,x,y,ly,old){let b=null,v=1;for(const t of g.tw)if(same(ref,t)){const a=X(t.x,t.y),c=Y(t.x,t.y),q=Math.min(Math.hypot(x-a,ly-c)/.85,Math.hypot(x-a,y-c)/1)/V.s*(old==t?.8:1);if(q<v)v=q,b=t}return b}
function dragTo(g,d,e){d.px=e.clientX-d.r.left;d.py=e.clientY-d.r.top;d.ly=d.py-(e.pointerType=='touch'?LIFT*V.s*Math.min(1,Math.hypot(e.clientX-d.x0,e.clientY-d.y0)/V.s):0);const m=snapM(g,d.t,d.px,d.py,d.ly,d.m);if(m!=d.m){d.m=m;if(m){buzz(12);sfx('sfx_tap',.35)}}
 g.hover=m?[m.x,m.y]:d.px>=0&&d.px<V.w&&d.ly>=0&&d.ly<V.h?cellAt(d.px,d.ly):null}
addEventListener('pointermove',e=>{const g=G,d=g&&g.dt;if(!d||d.id!=e.pointerId)return;if(!d.moved&&Math.hypot(e.clientX-d.x0,e.clientY-d.y0)>9){d.moved=true;if(g.pick){g.pick=null;bar()}}if(d.moved)dragTo(g,d,e)});
addEventListener('pointerup',e=>{const g=G,d=g&&g.dt;if(!d||d.id!=e.pointerId)return;if(d.moved)dragTo(g,d,e);g.dt=null;const p=g.hover;g.hover=null;if(g.over||g.pause||!g.tw.includes(d.t))return;
 /* 沒有拖動：點一隻，再點一隻一樣的＝合成；其他＝選取 */
 if(!d.moved){const a=g.pick;if(a&&same(a,d.t)&&g.tw.includes(a)){merge(g,a,d.t);g.pick=null}else{g.pick=d.t!=a?d.t:null;if(g.pick&&!g.tut&&mate(g,d.t)&&(sv.t2||0)<4){sv.t2=(sv.t2||0)+1;say(g,'再點一隻發綠光的，就會合成',2.5)}}return bar()}
 if(!p)return;const o=d.m&&g.tw.includes(d.m)?d.m:g.tw.find(q=>q.x==p[0]&&q.y==p[1]);if(o==d.t)return;if(o?!merge(g,d.t,o):!move(g,d.t,...p)){sfx('sfx_no',.4);if(o)say(g,o.l==3||d.t.l==3?'莊老已經是最高階了':'要同一種、同一階才能合成',2)}bar()});
addEventListener('pointercancel',()=>{if(G)G.dt=G.hover=null});
addEventListener('keydown',e=>{if(!G||G.over||G.pause)return;const i=+e.key;if(i>=1&&i<=8){const k=TK()[i-1];if(k&&G.gold>=TOWERS[k].lv[0][3])G.sel=k}else if(e.key=='Escape'){if(G.sel||G.pick||G.aim){G.sel=G.pick=G.aim=null;bar()}else pauseMenu()}else if(e.key=='n')callWave(G,true);else if(G.mq){const j='qwe'.indexOf(e.key.toLowerCase());if(j>=0&&!$('qA').children[j].disabled){answer(G,$('qA').children[j].textContent);qzUI(G)}else if(e.key=='r'||e.key==' '){e.preventDefault();ult(G)}else if(e.key=='m')$('mg').click()}});

// 首頁角色；連點莊老 10 下是老師專用的隱藏關鑰匙
$('cast').innerHTML='<img class="z" src="assets/zhuang.webp" alt="莊老">'+[['fox3','left:2%'],['sprout3','left:21%'],['bunny3','right:21%'],['baihu3','right:2%']].map(([k,x])=>`<img class="t" src="assets/${k}.webp" alt="" style="${x}">`).join('');
let taps=0;$('cast').firstChild.onclick=()=>{sfx('sfx_tap');if(++taps==10){sv.hid=true;sv.hs=1;save();sfx('sfx_ult');modal('<img class="face" src="assets/zhuang_mix.webp" alt=""><h3>莊老・熱雪</h3><p>兩個隱藏關都打開了。</p><div class="row"><button class="big" id="mC">去挑戰</button></div>');btn('mC',()=>{close();map()});}};
$('bSnd').textContent=(sv.mute||!sv.nomu?'聲音':'')+sndT();home();VS=readVs();if(VS)vsGo();
addEventListener('pointerdown',()=>{if(bgm&&bgm.paused&&!hush()&&!(G&&G.over))bgm.play().catch(()=>{})});
/* 手機網址列伸縮會一直改變高度：等它停下來再重畫一次地圖，不要每動一下就重畫 */
let rzT=0;new ResizeObserver(()=>{const b=$('board'),w=b.clientWidth,h=b.clientHeight;clearTimeout(rzT);if(!w||!h||w==V.w&&h==V.h)return;const f=()=>{layout();if(G)draw(G)};if(PH&&V.w==w&&G)rzT=setTimeout(f,160);else f()}).observe($('board'));
/* 手指滑動時整個畫面不可以跟著跑（iPhone 橡皮筋、下拉重新整理、LINE 下拉關閉、兩指放大）；真的能捲的清單才讓它捲 */
{let pan=false;const can=n=>{for(;n&&n!=document.body;n=n.parentElement)if(n.scrollHeight>n.clientHeight+1&&/auto|scroll/.test(getComputedStyle(n).overflowY)||n.scrollWidth>n.clientWidth+1&&/auto|scroll/.test(getComputedStyle(n).overflowX))return true;return false},no=e=>{if(e.cancelable)e.preventDefault()},o={passive:false};
 document.addEventListener('touchstart',e=>{const t=e.target;pan=can(t);if(e.touches.length>1&&!t.closest('button')||t==cv||t.closest('.card'))no(e)},o);document.addEventListener('touchmove',e=>{if(e.touches.length>1||!pan)no(e)},o);
 for(const k of['gesturestart','gesturechange'])document.addEventListener(k,no,o);document.addEventListener('contextmenu',e=>{if(!e.target.closest('.sc'))no(e)})}

let dgOn=false,pt=0,acc=0,idle=0;function loop(t){requestAnimationFrame(loop);const raw=(t-pt)/1000;if(PH&&raw<.0095)return;/* 120Hz 手機畫 60 格就好，不發燙才不會越玩越慢 */const d=Math.min(.1,raw);pt=t;const g=G;if(!g)return;
 if(!ready(g)){cx.setTransform(1,0,0,1,0,0);cx.fillStyle='#1c1130';cx.fillRect(0,0,cv.width,cv.height);cx.setTransform(V.dpr,0,0,V.dpr,0,0);const L=stageIm(g.si),n=L.filter(k=>IM[k]&&IM[k].complete&&IM[k].naturalWidth).length;label('地圖準備中…',V.w/2,V.h/2-16,24,'#fff');cx.fillStyle='#3b2560';cx.fillRect(V.w/2-90,V.h/2+12,180,12);cx.fillStyle='#ffd95a';cx.fillRect(V.w/2-90,V.h/2+12,180*n/L.length,12);return}
 if(LQ<2&&!document.hidden&&!g.pause&&g.t>1.5){if(raw<1)slowN=raw>.028?slowN+raw:Math.max(0,slowN-raw*2);if(slowN>2){LQ=+LQ+1;slowN=0;layout()}}
 if(g.ul){g.ul.t+=d;if(g.ul.t>.95&&!g.ul.h){g.ul.h=1;ultHit(g)}if(g.ul.t>1.75){g.ul=null;$('game').classList.remove('ul')}}
 else if(g.freeze>0){if(!g.pause)g.freeze-=d;if(g.freeze<=0)$('intro').hidden=true}
 else if(!g.pause&&!g.over){g.slow=Math.max(0,(g.slow||0)-d);g.flash=Math.max(0,(g.flash||0)-d);acc+=d*(g.dt&&g.dt.moved||drag&&drag.moved?.6:g.speed)*(g.slow>0?.35:1);/* 拖夥伴時放慢，比較好瞄準 */while(acc>=1/60){step(g,1/60);acc-=1/60;if(g.pause||g.over||g.freeze>0){acc=0;break}}}
 if(g.over&&g.win){for(const t of g.tw)t.up=Math.max(0,(t.up||0)-d*1.6);for(const p of g.fx){p.l-=d;if(p.vx!=null){p.x+=p.vx*d;p.y+=p.vy*d}}for(const p of g.txt)p.l-=d;g.txt=g.txt.filter(p=>p.l>0);g.flash=Math.max(0,(g.flash||0)-d);g.fx=g.fx.filter(p=>p.l>0);if(Math.random()<.3)puff(g,rnd(W),rnd(H),16,['#ffd95a','#ff7a9a','#8fdcff'][rnd(3)|0])}
 if(g.pause&&++idle%8)return;// 暫停時少畫一點，省電
 const dg=!!(g.dt&&g.dt.moved||drag&&drag.moved);if(dg!=dgOn)$('game').classList.toggle('isDrag',dgOn=dg);
 warm(g);draw(g);hud();if(g.mq)qzUI(g);mgUI(g);tut(g)}
music('bgm_home');requestAnimationFrame(loop);

/* 戰鬥中的按鈕：手指放開就算，不等瀏覽器判斷「點擊」（字在變、畫面在捲時常會漏掉）；滑開 14px 以上不算 */
for(const id of['next','ult','skills','mg','ud','bSp']){const el=$(id),f=el.onclick;let p=null,at=-1e9;
 el.addEventListener('pointerdown',e=>{p=e.button?null:[e.clientX,e.clientY,e.pointerId]});el.addEventListener('pointercancel',()=>{p=null});
 el.addEventListener('pointerup',e=>{const q=p;p=null;if(!q||q[2]!=e.pointerId||el.disabled||Math.hypot(e.clientX-q[0],e.clientY-q[1])>14)return;at=performance.now();f(e)});
 el.onclick=e=>{if(performance.now()-at>600)f(e)}}

/* ---------- 橫著玩：手機鎖直向、或從 LINE 打開時，把整個遊戲轉 90 度（放進一個轉過來的框，裡面就是橫的） ---------- */
const RT=/^tdrot/.test(window.name)&&window.parent!=window;
function turn(){save();if(RT){try{parent.postMessage('td-up','*')}catch(e){}return}
 const g=G,si=g?g.si:-1;if(g)snap(g);G=null;close();if(bgm)bgm.pause();bgm=null;bgmN='-';if(AC)AC.close().catch(()=>{});AC=null;removeEventListener('pointerdown',wake,true);removeEventListener('pointerup',wake,true);
 const f=document.createElement('iframe');f.name='tdrot:'+si;f.id='rot';f.allow='autoplay; clipboard-write; web-share';if(window.SRC)f.srcdoc=window.SRC;else f.src=location.pathname+'?r=1';
 const fit=()=>{const w=innerWidth,h=innerHeight,p=h>w;f.style.cssText=`position:fixed;z-index:999;border:0;background:#1c1130;top:0;left:${p?w:0}px;width:${p?h:w}px;height:${p?w:h}px;transform-origin:0 0;transform:${p?'rotate(90deg)':'none'}`};fit();addEventListener('resize',fit);
 addEventListener('message',e=>{if(e.source==f.contentWindow&&e.data=='td-up')location.reload()});
 document.querySelectorAll('.view').forEach(v=>v.hidden=true);document.body.append(f);for(const k in IM){IM[k].onload=IM[k].onerror=null;IM[k].src='data:,'}WQ.length=0}
{const q=matchMedia('(orientation:portrait)'),f=()=>$('bRo').hidden=!(RT||PH&&q.matches);f();q.addEventListener&&q.addEventListener('change',f);$('bRo').textContent=RT?'直著玩':'橫著玩';btn('bRo',turn)}
if(RT){const i=+window.name.split(':')[1];window.name='tdrot:-1';if(i>=0){const d=saved();if(d&&d.si==i)resume(d);else start(i)}}

/* ---------- 測試用：機器人試玩（瀏覽器主控台 TD.bot(關卡, 技術0~1)） ---------- */
window.TD={LIFT,lvPage,lvN,pickLv,turn,putBg,outl,CA,RT,PH,label,warm,get AC(){return AC},AB,sfx,bossOne,BOSX,ZLX,SCN,dexOne,seeQ,MONX,get ABK(){return ABK},set ABK(v){ABK=v},abAuto,abAdd,fixUp,fxN,HK,isHard,crN,undo,undoOk,unitPage,train,unSum,rec,cheer,vsLink,readVs,vsGo,get VS(){return VS},set VS(v){VS=v},get V(){return V},qzUI,ultHit,cardPic,shareCard,dailyGo,drill,home,scoreOf,dayKey,answer,ult,quickMerge,pairs,setDaily,DY,RULES,bubble,ask,GM,get MK(){return MK},snap,saved,resume,why,RUN,HS,found,TK,throwIt,toss,THROW,play,tale,storyBook,dex,rescue,finish,map,count,waveList,good,FOES,get G(){return G},get LQ(){return LQ},set LQ(v){LQ=v;layout()},tut,ready,start,step,newGame,put,place,merge,move,mate,same,nameOf,ZF,perk,offer,reach,stat,callWave,STAGES,TOWERS,spawn,layout,draw,hud,open,sv,
 bot(si,skill=1,plan=['sprout','drop','fox','lao','bunny','fox','xuanwu','baihu','sprout','bunny','fox','lao','drop','baihu'],tr=true,meta={}){const g=newGame(si,meta);g.sim=1;g.hard=!!TD.hd;const mb=TD.mb;g.mq=!!mb;let pi=0,th=0,at=3;
  const cover=(x,y,r)=>g.paths.reduce((s,p)=>{for(let d=1;d<p.L;d+=.25){const[a,b]=p.at(d);if(Math.hypot(a-x,b-y)<=r)s++}return s},0);
  while(!g.over&&g.t<6000){step(g,1/30);if(mb){at-=1/30;if(at<=0&&g.wk&&!(g.lock>0)){answer(g,Math.random()<mb.acc?g.qk.a:null);at=mb.gap*rnd(1.4,.6)}if(g.gauge>=GM&&g.foes.length>5)ult(g)}th-=1/30;if(th>0)continue;th=.5/skill;
   if(!g.busy&&(g.wave==0?g.gold<50:false))callWave(g,true);if(!g.busy&&g.wave==0&&g.t>8)callWave(g,true);
   if(g.go&&g.foes.length&&!TD.noT){const w=g.foes.slice().sort((a,b)=>rem(g,a)-rem(g,b))[0],n=g.foes.filter(e=>Math.hypot(e.x-w.x,e.y-w.y)<1.3).length;if(w.d>1.5){if(g.cd.chalk<=0)throwIt(g,'chalk',w.x,w.y);else if(n>2||w.t=='boss'){if(!throwIt(g,'slipper',w.x,w.y))throwIt(g,'eraser',w.x,w.y)}}}
   if(skill>=1){if(g.cd.a<=0&&g.foes.length>5)g.cd.a=45,g.boost=7;if(g.cd.b<=0&&g.foes.some(e=>rem(g,e)<4))g.cd.b=50,g.stun=3.5;g.tw.forEach(t=>{if(t.seal>0&&t.seal<4.5)t.seal=0});if(g.cd.q<=0){g.cd.q=30;if(Math.random()<.7)g.gold+=50+g.wave*6}}
   const a=g.tw.find(t=>mate(g,t));if(a&&(g.tw.length>3||g.wave>1)){merge(g,mate(g,a),a);continue}
   const one=g.tw.filter(t=>t.l==0)[0],k=one?one.k:plan[pi%plan.length];
   if(g.gold>=TOWERS[k].lv[0][3]){let best=null,bv=-1;for(let x=0;x<W;x++)for(let y=0;y<H;y++)if(canPut(g,x,y)){const v=k=='xuanwu'?g.tw.filter(t=>Math.hypot(t.x-x,t.y-y)<1.7).length*10:cover(x,y,TOWERS[k].lv[0][2])*(skill>=1?1:rnd(1.3,.5));if(v>bv)bv=v,best=[x,y]}if(best){put(g,k,...best);if(!one)pi++}}}
  return{si:si+1,win:!!g.win,life:g.life,wave:g.wave,right:g.right,tot:g.tot,top:g.top,t:Math.round(g.t),tw:g.tw.length,lv:g.tw.map(t=>t.l+1).sort().join(''),boss:g.boss?Math.round(g.boss.hp/g.boss.mx*100)+'%':''}}};
