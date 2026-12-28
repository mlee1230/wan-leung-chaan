// 搵兩餐 — main game: save, screens, cooking shift, 走鬼 pack-up.
(() => {
'use strict';
const C = window.CONFIG;
const app = document.getElementById('app');
const SAVE_KEY = 'wan-leung-chaan-save-v2';
const FOODS = Object.keys(C.foods);
const DPL = C.daysPerLevel;
const TOTAL_DAYS = C.levels.length * DPL;
const levelOf = day => Math.min(C.levels.length - 1, Math.floor((day - 1) / DPL));
const dayInLevel = day => ((day - 1) % DPL) + 1;
const L = () => C.levels[levelOf(S.day)];
const BILL = C.levels.reduce((s, l) => s + l.target, 0); // the whole hospital bill
let debug = /debug/.test(location.search + location.hash);

// ---------- small helpers ----------
const rnd = (a, b) => a + Math.random() * (b - a);
const pickWeighted = obj => {
  const entries = Object.entries(obj).filter(([, w]) => w > 0);
  const sum = entries.reduce((s, [, w]) => s + w, 0);
  if (!sum) return null;
  let r = Math.random() * sum;
  for (const [k, w] of entries) { if ((r -= w) <= 0) return k; }
  return entries[entries.length - 1][0];
};
const money = n => (n < 0 ? '-' : '') + 'HK$' + Math.abs(Math.round(n)).toLocaleString('en-US');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- sound (starts after the first tap) ----------
let actx = null;
function beep(freq, dur = 0.08, type = 'square', vol = 0.05) {
  try {
    if (!actx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; actx = new A(); }
    if (actx.state === 'suspended') actx.resume();
    const t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch (e) { /* no sound is fine */ }
}
const sfx = {
  tap: () => beep(520, 0.04), step: () => beep(700, 0.05), ready: () => beep(880, 0.1, 'triangle'),
  coin: () => { beep(988, 0.06); setTimeout(() => beep(1318, 0.12), 60); },
  burn: () => beep(140, 0.25, 'sawtooth'), leave: () => beep(260, 0.15, 'triangle'),
  alarm: () => { for (let i = 0; i < 6; i++) setTimeout(() => beep(i % 2 ? 740 : 980, 0.14, 'sawtooth', 0.06), i * 150); },
  bump: () => beep(110, 0.18, 'sawtooth', 0.08), heat: () => beep(330, 0.05, 'triangle'),
};
window.HK_SFX = sfx;

// ---------- save ----------
let S = null; // the saved run state
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* private mode etc. */ } }
function loadSave() {
  try { const raw = localStorage.getItem(SAVE_KEY); if (!raw) return null; const s = JSON.parse(raw); return s && s.v === 2 ? s : null; }
  catch (e) { return null; }
}
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }

function newRun() {
  const gear = {}, known = {};
  for (const f of FOODS) {
    gear[f] = { owned: !!C.foods[f].startOwned, second: false, taken: false };
    known[f] = false;
  }
  const rep = {};
  for (const d in C.districts) rep[d] = C.repStart;
  S = { v: 2, day: 1, shift: 'afternoon', cash: C.startCash, hasCart: true, known, gear, rep,
    stocked: {}, lost: {}, loadout: ['fishball'], district: 'ssp', forecast: null, weather: null,
    totals: { earned: 0, served: 0, escaped: 0, caught: 0, fines: 0 }, todayEarned: 0,
    newsSeen: false, ended: false, allDistricts: false, levelEnd: null, levelStart: null };
  startDay();
}

function startDay() {
  const fc = pickWeighted(Object.fromEntries(Object.entries(C.weather).map(([k, w]) => [k, w.weight])));
  let actual = fc;
  if (Math.random() > C.forecastAccuracy) {
    const others = Object.fromEntries(Object.entries(C.weather).filter(([k]) => k !== fc).map(([k, w]) => [k, w.weight]));
    actual = pickWeighted(others);
  }
  S.forecast = fc; S.weather = actual;
  S.stocked = {}; S.lost = {}; S.todayEarned = 0; S.newsSeen = false;
  for (const f of FOODS) if (C.foods[f].learnDay <= S.day) S.known[f] = true;
  S.loadout = S.loadout.filter(f => S.gear[f].owned);
  if (!S.loadout.length && S.gear.fishball.owned) S.loadout = ['fishball'];
  if (dayInLevel(S.day) === 1) S.district = L().district; // a new level starts in its own district
  if (!districtOpen(S.district)) S.district = 'ssp';
  if (dayInLevel(S.day) === 1) { const snap = JSON.parse(JSON.stringify(S)); snap.levelStart = null; S.levelStart = snap; }
}
const districtLevel = d => C.levels.findIndex(l => l.district === d);
const districtOpen = d => S.allDistricts || districtLevel(d) <= levelOf(S.day);

// ---------- story ----------
const STORY = [
  `阿爸入咗院，醫生話要休息兩個禮拜。醫藥費要 ${money(BILL)}，醫院俾你分 ${C.levels.length} 期交，每關最後一日收工交一期。佢叫你推佢架車仔出去賣魚蛋：「魚蛋浸喺湯度，串好、落醬就得。記住，見到制服就走。」`,
  '阿爸喺病床教你整雞蛋仔：「反轉要快，遲一秒就燶。」(學識雞蛋仔，買咗裝備先賣得)',
  '有熟客問：「你阿爸呢？」你話佢就快返嚟。今日要夠數先可以去旺角。',
  '第 2 關：旺角。學生仔好多，個個都要揀醬：辣醬定甜醬？阿爸仲教埋你臭豆腐：「阿伯同 MK仔最鍾意，不過好臭，人哋會投訴。」',
  '旺角夜晚 MK仔多，臭豆腐好好賣。',
  '醫院打嚟催單。',
  '第 3 關：尖沙咀。遊客影相影唔停，食環巡得好密。阿爸教你碗仔翅：「個煲要夠熱，凍天賣最好。」',
  '有個阿伯晚晚都嚟幫襯，話你好似你阿爸後生嗰陣。',
  '你瞓唔夠，但係車仔照推。',
  '第 4 關：銅鑼灣。夜晚人山人海，不過制服都多。',
  '阿爸可以落床行幾步喇。',
  '最後一日。湊夠錢，阿爸就可以安心養病。',
];

// ---------- input ----------
// Every control has data-act. While cooking, controls fire on pointerdown so
// fast taps never wait for a click; in menus they fire on click so a finger
// that starts a scroll on a button doesn't press it.
const actions = {};
const fast = () => app.classList.contains('is-shift');
function fire(e) {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
  const fn = actions[el.dataset.act];
  if (!fn) return;
  e.preventDefault();
  fn(el.dataset.arg, el, e);
}
app.addEventListener('pointerdown', e => { if (fast() && e.button === 0) fire(e); });
app.addEventListener('click', e => { if (!fast()) fire(e); });
// Keyboard: Enter/Space on a focused control (needed for the customer slots).
app.addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  if (!fast() && e.target.tagName === 'BUTTON') return; // native click handles it
  fire(e);
});

let stopLoop = null; // cancels the running shift / chase loop
function show(html, cls = '') {
  if (stopLoop) { stopLoop(); stopLoop = null; }
  app.className = cls;
  app.innerHTML = html;
  window.scrollTo(0, 0);
}

// ---------- title ----------
function title() {
  const saved = loadSave();
  show(`
  <section class="title screen">
    <div class="neon-stack" aria-hidden="true"><span>魚蛋</span><span>雞蛋仔</span><span>臭豆腐</span><span>碗仔翅</span></div>
    <h1 data-act="secret">搵兩餐</h1>
    <p class="sub">香港做小販 · 14 日</p>
    <div class="cart-hero" aria-hidden="true">🧒🛒🍢</div>
    <p class="intro">阿爸病咗。你要推佢架車仔，${C.levels.length} 關、每關 ${DPL} 日，每關尾交一期醫藥費，總共 <b>${money(BILL)}</b>。煮得快、落啱醬、一見食環就走鬼。</p>
    <div class="btns">
      ${saved && !saved.ended ? `<button class="big" data-act="continue">繼續 · 第 ${levelOf(saved.day) + 1} 關 第 ${dayInLevel(saved.day)} 日 ${saved.shift === 'night' ? '夜晚' : '下晝'}</button>` : ''}
      <button class="${saved && !saved.ended ? 'ghost' : 'big'}" data-act="newgame">${saved && !saved.ended ? '重新開始' : '開始'}</button>
      <button class="ghost" data-act="howto">點玩？</button>
    </div>
    ${debug ? debugPanel() : ''}
  </section>`, 'is-title');
}
let secretTaps = 0;
actions.secret = () => { if (++secretTaps >= 5) { debug = true; secretTaps = 0; title(); } };
actions.continue = () => { S = loadSave(); prep(); };
actions.newgame = (_, el) => {
  const saved = loadSave();
  if (saved && !saved.ended && el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = '確定？舊進度會冇咗'; return; }
  clearSave(); newRun(); save(); prep();
};
actions.howto = () => show(`
  <section class="screen howto">
    <h2>點玩</h2>
    <ol>
      <li><b>朝早：</b>睇天文台預測，揀今日帶咩上車、去邊區賣。</li>
      <li><b>關卡：</b>每關 ${DPL} 日，一個地區。最後一日收工要有夠目標嘅現金先過關，唔夠就重玩嗰關。</li>
      <li><b>煮：</b>撳車仔上面嘅食物格，一步一步整。有啲步驟會自己行，行完要即刻撳下一步，唔係就燶。</li>
      <li><b>落醬：</b>第 2 關起，客人會要辣醬、甜醬或者兩樣都要。落醬嗰步先撳「辣」「甜」揀好，再撳完成。整錯醬嘅冇人要，撳托盤上嗰份可以倒咗佢。</li>
      <li><b>賣：</b>客人頭上個氣泡係佢想食嘅嘢。整好咗就撳個客人交貨。等太耐佢會走。</li>
      <li><b>碗仔翅：</b>個煲會凍，撳 🔥 加熱，唔夠熱賣唔到。</li>
      <li><b>走鬼：</b>有人嗌「走鬼呀！」，你得 ${C.packSeconds} 秒撳食物格收埋上車，冇收嘅今日冇得再賣。</li>
      <li><b>走：</b>用 ◀ ▶ (或者鍵盤左右) 轉線，避開途人。撞得人多，被捉機會越大。一個都冇撞就一定走得甩。車上有臭豆腐或者碗仔翅會推得慢啲。</li>
      <li><b>被捉：</b>車仔同裝備充公，再要罰款 (第 1 關 ${money(C.levels[0].fine)}，越後越貴)。要買二手貨重新嚟過。</li>
    </ol>
    <p>帶越多款食物，賺得越多，但走鬼時收得慢、車又重。</p>
    <button class="big" data-act="back">返回</button>
  </section>`, 'is-menu');
actions.back = () => title();

// ---------- prep (morning / evening) ----------
function prep() {
  if (S.ended) return ending();
  if (S.levelEnd) return levelEnd();
  const morning = S.shift === 'afternoon';
  const wf = C.weather[S.forecast], wa = C.weather[S.weather];
  const lv = L(), prog = Math.max(0, Math.min(1, S.cash / lv.target));
  const weight = C.cartBaseWeight + S.loadout.reduce((s, f) => s + C.foods[f].weight, 0);
  const stockDue = S.loadout.reduce((s, f) => s + (S.stocked[f] ? 0 : C.foods[f].stock), 0);

  const foodRows = FOODS.map(f => {
    const F = C.foods[f], g = S.gear[f];
    if (!S.known[f]) return `<li class="food locked"><span class="em">❔</span><div><b>未學識</b><small>第 ${F.learnDay} 日阿爸會教</small></div></li>`;
    if (!g.owned) {
      const price = Math.round(g.taken ? F.gear * C.secondHandGearFactor : F.gear);
      const credit = F.startOwned; // Dad's own food: you can always get its gear, even on credit
      return `<li class="food"><span class="em">${F.emoji}</span><div><b>${F.name}</b><small>${g.taken ? '二手裝備 (計時步驟慢啲)' : '要買裝備'} · 每份 ${money(F.price)}${credit && S.cash < price ? ' · 可以賒' : ''}</small></div>
        <button class="buy" data-act="buygear" data-arg="${f}" ${S.cash < price && !credit ? 'aria-disabled="true"' : ''}>買 ${money(price)}</button></li>`;
    }
    if (S.lost[f]) return `<li class="food lost"><span class="em">${F.emoji}</span><div><b>${F.name}</b><small>走鬼時留低咗，今日冇得賣</small></div></li>`;
    const on = S.loadout.includes(f);
    return `<li class="food ${on ? 'on' : ''}"><span class="em">${F.emoji}</span><div><b>${F.name}${g.second ? ' <i class="tag">二手</i>' : ''}</b>
      <small>每份 ${money(F.price)} · ${F.steps.length} 步 · 重 ${F.weight}${S.stocked[f] ? ' · 今日已入貨' : ' · 入貨 ' + money(F.stock)}</small></div>
      <button class="toggle" role="switch" aria-checked="${on}" data-act="toggle" data-arg="${f}">${on ? '上車 ✓' : '唔帶'}</button></li>`;
  }).join('');

  const distRows = Object.entries(C.districts).map(([k, d]) => {
    const open = districtOpen(k);
    const sel = S.district === k;
    const risk = d.risk * (morning ? 1 : C.nightRisk);
    return `<button class="dist ${sel ? 'sel' : ''}" ${open ? `data-act="district" data-arg="${k}"` : 'aria-disabled="true"'} aria-pressed="${sel}">
      <b>${d.name}</b><small>${open ? esc(d.blurb) : '第 ' + (districtLevel(k) + 1) + ' 關開放'}</small>
      ${open ? `<span class="risk">食環 ${risk < 0.3 ? '少' : risk < 0.5 ? '中' : '多'}</span>` : ''}</button>`;
  }).join('');

  const canStart = S.loadout.length > 0;
  const story = morning ? STORY[Math.min(S.day, STORY.length) - 1] || '' : (S.lastShiftNote || '收工食飯，休息一陣，夜晚再開檔。');

  show(`
  <section class="screen prep">
    <header class="prep-head">
      <div><small>第 ${levelOf(S.day) + 1} 關 · ${esc(lv.name)} · ${morning ? '朝早' : '黃昏'}</small><h2>第 ${dayInLevel(S.day)} / ${DPL} 日</h2></div>
      <div class="cash ${S.cash < 0 ? 'neg' : ''}"><small>${S.cash < 0 ? '欠債' : '現金'}</small><b>${money(S.cash)}</b></div>
    </header>
    <div class="goal"><div class="goal-bar"><i style="width:${(prog * 100).toFixed(1)}%"></i></div><small>今期要交 ${money(lv.target)} · 第 ${DPL} 日收工時${lv.sauces ? ' · 客人會揀醬' : ''}</small></div>
    <p class="story">${esc(story)}</p>
    <div class="weather">
      <span class="wicon">${morning ? wf.icon : wa.icon}</span>
      <div><small>${morning ? '天文台預測' : '今日天氣'}</small><b>${morning ? wf.name : wa.name}</b>
      <small>${weatherHint(morning ? S.forecast : S.weather)}</small></div>
    </div>
    ${!S.hasCart ? `<div class="alert"><b>架車俾食環充公咗。</b> 買架二手車仔先可以開檔 (唔夠錢會變欠債)。
      <button class="buy" data-act="buycart">買二手車 ${money(L().cart)}</button></div>` : ''}
    <h3>帶咩上車</h3>
    <ul class="foods">${foodRows}</ul>
    <h3>${morning ? '下晝' : '夜晚'}去邊度擺</h3>
    <div class="dists">${distRows}</div>
    <div class="go">
      <small>車重 ${weight} · 走鬼要收 ${S.loadout.length} 樣${stockDue ? ' · 入貨 ' + money(stockDue) : ''}</small>
      <button class="big" data-act="startshift" ${canStart && S.hasCart ? '' : 'aria-disabled="true"'}>${!S.hasCart ? '冇車仔' : !canStart ? '揀樣食物先' : '開檔！'}</button>
    </div>
    ${debug ? debugPanel() : ''}
  </section>`, 'is-menu ' + (morning ? 'day' : 'night'));
}
function weatherHint(k) {
  return { fine: '一般人流', hot: '碗仔翅難賣，魚蛋雞蛋仔好賣', cold: '碗仔翅最好賣，個煲凍得快', rain: '人少啲、冇咁有耐性，食環都少啲出' }[k] || '';
}
actions.toggle = f => {
  const i = S.loadout.indexOf(f);
  if (i >= 0) S.loadout.splice(i, 1); else S.loadout.push(f);
  S.loadout.sort((a, b) => FOODS.indexOf(a) - FOODS.indexOf(b));
  sfx.tap(); save(); prep();
};
actions.district = d => { S.district = d; sfx.tap(); save(); prep(); };
actions.buygear = f => {
  const F = C.foods[f], g = S.gear[f];
  const price = Math.round(g.taken ? F.gear * C.secondHandGearFactor : F.gear);
  if (S.cash < price && !F.startOwned) return;
  S.cash -= price; g.owned = true; g.second = g.taken;
  if (!S.loadout.includes(f)) S.loadout.push(f);
  S.loadout.sort((a, b) => FOODS.indexOf(a) - FOODS.indexOf(b));
  sfx.coin(); save(); prep();
};
actions.buycart = () => { S.cash -= L().cart; S.hasCart = true; sfx.coin(); save(); prep(); };
actions.startshift = () => {
  if (!S.hasCart || !S.loadout.length) return;
  for (const f of S.loadout) if (!S.stocked[f]) { S.cash -= C.foods[f].stock; S.stocked[f] = true; }
  save();
  runShift();
};

// ---------- the selling shift ----------
let Z = null; // live shift state (not saved)
function runShift() {
  const night = S.shift === 'night';
  const D = C.districts[S.district], W = C.weather[S.weather];
  const foods = S.loadout.filter(f => S.gear[f].owned && !S.lost[f]);
  let zgChance = D.risk * W.risk * (night ? C.nightRisk : 1);
  for (const f of foods) if (C.foods[f].riskMult) zgChance *= C.foods[f].riskMult;
  zgChance = Math.min(0.95, zgChance);
  Z = {
    t: 0, len: C.shiftSeconds, night, D, W, foods, phase: 'sell', level: L(),
    stations: {}, slots: Array(C.queueSlots).fill(null), spawnT: 1.2, nextId: 1,
    earned: 0, tips: 0, served: 0, walkouts: 0, wasted: 0, passed: 0,
    zgAt: Math.random() < zgChance ? rnd(C.zgWindow[0], C.zgWindow[1]) * C.shiftSeconds : null,
    zgChance, packed: {}, packT: 0, surprise: S.weather !== S.forecast && S.shift === 'afternoon',
  };
  for (const f of foods) {
    Z.stations[f] = { step: 0, phase: 'idle', timer: 0, wait: 0, tray: [], sauce: { hot: false, sweet: false }, heat: C.foods[f].pot ? C.foods[f].pot.start : null };
  }
  // shop fronts: a blinking neon sign, a lit window and an awning each
  const signs = D.signs.map((s, i) => `<div class="shop sh${i}">
      <span class="sign s${i}">${esc(s)}</span>
      <div class="bulbs"></div>
      <div class="awn"></div>
      <div class="win"><span>${(D.shopIcons || [])[i] || ''}</span></div>
    </div>`).join('');
  show(`
  <section class="shift">
    <header class="hud">
      <div class="hud-l"><b>${D.name}</b><small>第 ${levelOf(S.day) + 1} 關 第 ${dayInLevel(S.day)} 日 · ${night ? '夜晚' : '下晝'} · ${W.icon} ${W.name}</small></div>
      <div class="hud-r"><b id="earned">${money(0)}</b><small>今更收入</small></div>
      <div class="clock"><i id="clock"></i></div>
      ${debug ? '<button class="dbg" data-act="forcezg">走鬼</button>' : ''}
    </header>
    <div class="street ${night ? 'night' : 'day'}">
      <div class="shops" aria-hidden="true">${signs}</div>
      <div class="lamp l1" aria-hidden="true"></div><div class="lamp l2" aria-hidden="true"></div>
      <div class="queue" id="queue">${Z.slots.map((_, i) => `<div class="slot" id="slot${i}"></div>`).join('')}</div>
      <div class="banner" id="banner" hidden></div>
    </div>
    <div class="cart">
      <div class="stations n${foods.length}" id="stations">${foods.map(f => `<div class="stn" id="stn-${f}"></div>`).join('')}</div>
    </div>
  </section>`, 'is-shift ' + (night ? 'night' : 'day'));
  for (const f of foods) drawStation(f);
  if (Z.surprise) flash(`天文台估錯咗！今日其實係 ${W.icon} ${W.name}`, 2600);

  let last = performance.now(), raf = 0, alive = true;
  const frame = now => {
    if (!alive) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    tick(dt);
    if (alive) raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  stopLoop = () => { alive = false; cancelAnimationFrame(raf); };
}

function flash(text, ms = 1500, cls = '') {
  const b = document.getElementById('banner'); if (!b) return;
  b.textContent = text; b.className = 'banner ' + cls; b.hidden = false;
  clearTimeout(flash.t); flash.t = setTimeout(() => { if (b.isConnected) b.hidden = true; }, ms);
}
function floater(el, text, cls = '') {
  if (!el) return;
  const r = el.getBoundingClientRect(), f = document.createElement('div');
  f.className = 'floater ' + cls; f.textContent = text;
  f.style.left = (r.left + r.width / 2) + 'px'; f.style.top = (r.top + 8) + 'px';
  document.body.appendChild(f); setTimeout(() => f.remove(), 900);
}

function tick(dt) {
  if (Z.phase === 'sell') {
    Z.t += dt;
    if (Z.zgAt !== null && Z.t >= Z.zgAt) return startPack();
    if (Z.t >= Z.len) return endShift(null);
    // customers arrive
    Z.spawnT -= dt;
    if (Z.spawnT <= 0) {
      const rep = S.rep[S.district] / 100;
      const rate = Z.D.busy * Z.W.spawn * (0.8 + 0.4 * rep);
      Z.spawnT = (C.spawnEvery / rate) * rnd(0.6, 1.4);
      if (Z.t < Z.len - 6) spawnCustomer();
    }
    // customers lose patience
    Z.slots.forEach((c, i) => {
      if (!c) return;
      c.left -= dt;
      const bar = document.querySelector(`#slot${i} .pat i`);
      if (bar) { const p = Math.max(0, c.left / c.max); bar.style.width = (p * 100) + '%'; bar.parentElement.classList.toggle('low', p < 0.3); }
      if (c.left <= 0) {
        Z.slots[i] = null; Z.walkouts++;
        S.rep[S.district] = Math.max(0, S.rep[S.district] + C.repWalkout);
        sfx.leave(); floater(document.getElementById('slot' + i), '走咗 😤', 'bad'); drawSlot(i);
      }
    });
    // stations cook
    for (const f of Z.foods) cookTick(f, dt);
    const ck = document.getElementById('clock'); if (ck) ck.style.width = (100 - Z.t / Z.len * 100) + '%';
  } else if (Z.phase === 'pack') {
    Z.packT -= dt;
    const ck = document.getElementById('clock'); if (ck) ck.style.width = Math.max(0, Z.packT / C.packSeconds * 100) + '%';
    if (Z.packT <= 0) finishPack();
  }
}

function spawnCustomer() {
  const free = Z.slots.findIndex(s => !s);
  const crowd = Z.D.crowd[Z.night ? 'night' : 'afternoon'];
  const type = pickWeighted(crowd); const T = C.customers[type];
  const wf = Z.W.food || {};
  const weightFor = f => T.prefs[f] * (wf[f] || 1) * (f === 'shark' ? Z.D.shark : 1);
  const all = FOODS.reduce((s, f) => s + weightFor(f), 0);
  const avail = {}; let availSum = 0;
  for (const f of Z.foods) { const w = weightFor(f); if (w > 0) { avail[f] = w; availSum += w; } }
  Z.passed++;
  if (free < 0 || !availSum) return;
  if (Math.random() > C.stopBase + C.stopFromMenu * (availSum / all)) return;
  const food = pickWeighted(avail);
  const max = T.patience * Z.W.patience;
  const sauce = Z.level.sauces && hasSauce(food) ? pickWeighted(Z.level.sauces) : 'any';
  Z.slots[free] = { id: Z.nextId++, type, food, sauce, max, left: max };
  drawSlot(free);
}

function drawSlot(i) {
  const el = document.getElementById('slot' + i); if (!el) return;
  const c = Z.slots[i];
  if (!c) { el.innerHTML = ''; el.removeAttribute('data-act'); el.className = 'slot'; el.removeAttribute('role'); el.removeAttribute('aria-label'); el.tabIndex = -1; return; }
  const T = C.customers[c.type], F = C.foods[c.food];
  el.className = 'slot full arrive';
  el.dataset.act = 'serve'; el.dataset.arg = String(i);
  el.setAttribute('role', 'button'); el.tabIndex = 0;
  const sn = C.sauceNames[c.sauce] || '';
  el.setAttribute('aria-label', `${T.name}想要${F.name}${sn ? '，' + sn : ''}`);
  el.innerHTML = `<div class="bubble">${F.emoji}<small>${F.name}</small>${sn ? `<em class="sauce s-${c.sauce}">${sn}</em>` : ''}</div><div class="person">${T.emoji}</div><small class="who">${T.name}</small><div class="pat"><i></i></div>`;
}

actions.serve = i => {
  if (!Z || Z.phase !== 'sell') return;
  i = +i; const c = Z.slots[i]; if (!c) return;
  const st = Z.stations[c.food];
  const el = document.getElementById('slot' + i);
  const nope = msg => { el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope'); if (msg) flash(msg, 900); };
  if (!st || !st.tray.length) return nope();
  const k = st.tray.findIndex(x => x === c.sauce || c.sauce === 'any' || x === 'any');
  if (k < 0) return nope(`佢要${C.sauceNames[c.sauce]}！`);
  st.tray.splice(k, 1); drawStation(c.food);
  const T = C.customers[c.type], F = C.foods[c.food];
  let tip = 0;
  if (c.left / c.max > 0.5) tip += C.tipFast;
  if (T.fav === c.food) tip += C.tipFavourite;
  tip = Math.round(tip * T.tipMult);
  const got = F.price + tip;
  Z.earned += got; Z.tips += tip; Z.served++;
  S.rep[S.district] = Math.min(100, S.rep[S.district] + C.repServe);
  Z.slots[i] = null; drawSlot(i);
  sfx.coin(); floater(el, '+' + got + (tip ? ' 🎁' : ''), 'good');
  document.getElementById('earned').textContent = money(Z.earned);
};

// Station model: steps[] each with time (auto-run seconds) and burn (seconds
// you have after it finishes to tap the next step).
function stepTime(f, i) {
  const base = C.foods[f].steps[i].time;
  return S.gear[f].second ? base * C.secondHandSlow : base;
}
function cookTick(f, dt) {
  const st = Z.stations[f], F = C.foods[f];
  let dirty = false;
  if (F.pot) {
    const drain = F.pot.drain * (Z.W.potDrain || 1);
    st.heat = Math.max(0, st.heat - drain * dt);
    const g = document.querySelector(`#stn-${f} .heat i`);
    if (g) { g.style.height = st.heat + '%'; g.parentElement.classList.toggle('cold', st.heat < F.pot.min); }
    const wasCold = st.cold; st.cold = st.heat < F.pot.min;
    if (wasCold !== st.cold) dirty = true;
  }
  if (st.phase === 'cooking') {
    st.timer -= dt;
    if (st.timer <= 0) { completeStep(f); dirty = true; }
    else setBar(f, 1 - st.timer / stepTime(f, st.step), 'cook');
  } else if (st.phase === 'waiting') {
    const prev = F.steps[st.step - 1];
    if (prev && prev.burn) {
      st.wait += dt;
      const p = st.wait / prev.burn;
      setBar(f, p, p > 0.6 ? 'hot danger' : 'hot');
      if (st.wait >= prev.burn) { st.phase = 'burnt'; Z.wasted++; sfx.burn(); dirty = true; }
    }
  }
  if (dirty) drawStation(f);
}
function setBar(f, p, cls) {
  const b = document.querySelector(`#stn-${f} .sbar`); if (!b) return;
  b.className = 'sbar ' + cls; b.firstElementChild.style.width = Math.min(100, p * 100) + '%';
}
const hasSauce = f => C.foods[f].steps.some(x => x.sauce);
const saucesOn = () => !!(Z && Z.level.sauces);
function sauceKey(f) {
  const F = C.foods[f], st = Z.stations[f];
  if (!F.steps[F.steps.length - 1].sauce || !saucesOn()) return 'any';
  const { hot, sweet } = st.sauce;
  return hot && sweet ? 'both' : hot ? 'hot' : sweet ? 'sweet' : 'plain';
}
actions.sauce = arg => {
  if (!Z || Z.phase !== 'sell') return;
  const [f, which] = arg.split(':'); const st = Z.stations[f];
  if (!st || st.phase !== 'waiting' || !C.foods[f].steps[st.step].sauce) return;
  st.sauce[which] = !st.sauce[which]; sfx.tap(); drawStation(f);
};
actions.dump = arg => {
  if (!Z || Z.phase !== 'sell') return;
  const [f, i] = arg.split(':'); const st = Z.stations[f];
  if (!st || !st.tray[+i]) return;
  st.tray.splice(+i, 1); Z.wasted++; sfx.leave(); drawStation(f);
};
function beginStep(f) {
  const st = Z.stations[f], t = stepTime(f, st.step);
  if (t > 0) { st.phase = 'cooking'; st.timer = t; sfx.step(); }
  else { completeStep(f); }
}
function completeStep(f) {
  const st = Z.stations[f], F = C.foods[f];
  if (st.step >= F.steps.length - 1) {
    st.tray.push(sauceKey(f)); st.step = 0; st.phase = 'idle'; st.sauce = { hot: false, sweet: false }; sfx.ready();
  } else {
    st.step++; st.phase = 'waiting'; st.wait = 0;
    if (F.steps[st.step - 1].time > 0) sfx.ready(); else sfx.step();
  }
}
actions.cook = f => {
  if (!Z) return;
  const st = Z.stations[f]; if (!st) return;
  if (Z.phase === 'pack') { if (!Z.packed[f]) { Z.packed[f] = true; sfx.step(); drawStation(f); if (Object.keys(Z.packed).length === Z.foods.length) finishPack(); } return; }
  if (Z.phase !== 'sell') return;
  const F = C.foods[f];
  if (st.phase === 'burnt') { st.phase = 'idle'; st.step = 0; sfx.tap(); return drawStation(f); }
  if (st.phase === 'cooking') return;
  if (F.pot && st.cold) { flash('個煲唔夠熱！撳 🔥', 900); return; }
  if (st.phase === 'idle') { if (st.tray.length >= C.trayMax) { flash('擺滿咗，交貨先', 800); return; } beginStep(f); }
  else if (st.phase === 'waiting') beginStep(f);
  drawStation(f);
};
actions.heat = f => {
  if (!Z || Z.phase !== 'sell') return;
  const st = Z.stations[f], P = C.foods[f].pot;
  st.heat = Math.min(100, st.heat + P.tap); sfx.heat();
  const g = document.querySelector(`#stn-${f} .heat i`); if (g) g.style.height = st.heat + '%';
};

function drawStation(f) {
  const el = document.getElementById('stn-' + f); if (!el) return;
  const st = Z.stations[f], F = C.foods[f];
  if (Z.phase === 'pack') {
    const p = !!Z.packed[f];
    el.className = 'stn packing ' + (p ? 'done' : '');
    el.innerHTML = `<button class="stn-main" data-act="cook" data-arg="${f}"><span class="em">${F.emoji}</span><b>${p ? '收好 ✓' : '收！'}</b><small>${F.name} · 重 ${F.weight}</small></button>`;
    return;
  }
  const pips = F.steps.map((s, i) => {
    const done = st.phase !== 'idle' && st.phase !== 'burnt' && (i < st.step || (i === st.step && st.phase === 'cooking'));
    const cur = (st.phase === 'idle' && i === 0) || (st.phase === 'waiting' && i === st.step);
    return `<span class="pip ${done ? 'done' : ''} ${cur ? 'cur' : ''}">${esc(s.label)}</span>`;
  }).join('');
  let act;
  const sauceStep = st.phase === 'waiting' && F.steps[st.step].sauce;
  if (st.phase === 'burnt') act = '燶咗！清走';
  else if (st.phase === 'cooking') act = F.steps[st.step].label + '緊…';
  else if (st.phase === 'idle' && st.tray.length >= C.trayMax) act = '擺滿咗';
  else if (sauceStep && saucesOn()) act = '完成：' + C.sauceNames[sauceKey(f)];
  else act = '撳：' + F.steps[st.step].label;
  const tray = Array.from({ length: C.trayMax }, (_, i) => {
    const it = st.tray[i];
    if (!it) return '<span></span>';
    const sn = C.sauceNames[it] || '';
    return saucesOn() ? `<button class="full" data-act="dump" data-arg="${f}:${i}" aria-label="${F.name}${sn}，撳一下倒咗佢">${F.emoji}<small>${sn}</small></button>` : `<span class="full">${F.emoji}</span>`;
  }).join('');
  const sauceBtns = sauceStep && saucesOn() ? `<div class="sauces">${['hot', 'sweet'].map(w => `<button class="sb ${w} ${st.sauce[w] ? 'on' : ''}" data-act="sauce" data-arg="${f}:${w}" aria-pressed="${st.sauce[w]}">${w === 'hot' ? '🌶️ 辣' : '🟤 甜'}</button>`).join('')}</div>` : '';
  el.className = `stn ${st.phase} ${F.pot && st.cold ? 'cold' : ''}`;
  el.innerHTML = `
    <button class="stn-main" ${sauceBtns ? 'tabindex="-1"' : `data-act="cook" data-arg="${f}"`} aria-label="${F.name}：${act}">
      <div class="stn-top"><span class="em">${F.emoji}</span><b>${F.name}</b>${S.gear[f].second ? '<i class="tag">二手</i>' : ''}</div>
      <div class="pips">${pips}</div>
      <div class="sbar"><i></i></div>
      ${sauceBtns ? '' : `<div class="act">${act}</div>`}
    </button>
    ${sauceBtns ? `<div class="sauce-row">${sauceBtns}<button class="act done" data-act="cook" data-arg="${f}">${act}</button></div>` : ''}
    <div class="tray" aria-label="整好 ${st.tray.length} 份">${tray}</div>
    ${F.pot ? `<button class="burner" data-act="heat" data-arg="${f}" aria-label="加熱"><span class="heat ${st.cold ? 'cold' : ''}"><i style="height:${st.heat}%"></i></span>🔥</button>` : ''}`;
}

// ---------- 走鬼: pack-up ----------
actions.forcezg = () => { if (Z && Z.phase === 'sell') { Z.zgAt = Z.t; } };
function startPack() {
  Z.phase = 'pack'; Z.packT = C.packSeconds; Z.packed = {};
  Z.slots.forEach((c, i) => { Z.slots[i] = null; drawSlot(i); });
  sfx.alarm();
  document.querySelector('.shift').classList.add('alarm');
  flash('「走鬼呀！」 快啲收嘢上車！', C.packSeconds * 1000, 'zg');
  const q = document.getElementById('queue');
  if (q) q.insertAdjacentHTML('beforeend', '<div class="officers" aria-hidden="true">👮👮</div>');
  for (const f of Z.foods) drawStation(f);
}
function finishPack() {
  if (Z.phase !== 'pack') return;
  Z.phase = 'chase';
  const packed = Z.foods.filter(f => Z.packed[f]);
  for (const f of Z.foods) {
    const st = Z.stations[f];
    Z.wasted += st.tray.length + (st.phase === 'cooking' || st.phase === 'waiting' ? 1 : 0);
    if (!Z.packed[f]) S.lost[f] = true;
  }
  const weight = C.cartBaseWeight + packed.reduce((s, f) => s + C.foods[f].weight, 0);
  const slow = packed.reduce((s, f) => s * (C.foods[f].chaseSlow || 1), 1);
  const result = { packed, left: Z.foods.filter(f => !Z.packed[f]), weight };
  const zz = Z;
  show('<section class="chase-wrap" id="chase"></section>', 'is-chase ' + (zz.night ? 'night' : 'day'));
  stopLoop = window.HK_CHASE.start(document.getElementById('chase'), {
    weight, slow, level: zz.level.chase, packed: packed.map(f => C.foods[f].emoji), district: zz.D, night: zz.night,
    onDone: r => { stopLoop = null; Z = zz; endShift(Object.assign(result, r)); },
  });
}

// ---------- shift end, summary, ending ----------
function endShift(chase) {
  if (stopLoop) { stopLoop(); stopLoop = null; }
  const z = Z; Z = null;
  if (!chase) for (const f of z.foods) { const st = z.stations[f]; z.wasted += st.tray.length + (st.phase === 'cooking' || st.phase === 'waiting' ? 1 : 0); }
  S.cash += z.earned; S.todayEarned += z.earned;
  S.totals.earned += z.earned; S.totals.served += z.served;
  let caught = false, fine = 0;
  if (chase) {
    if (chase.caught) {
      caught = true; fine = L().fine; S.cash -= fine; S.totals.caught++; S.totals.fines += fine;
      S.hasCart = false;
      for (const f of FOODS) if (S.gear[f].owned) { S.gear[f].owned = false; S.gear[f].taken = true; S.gear[f].second = false; }
      S.loadout = [];
    } else S.totals.escaped++;
  }
  const wasNight = S.shift === 'night';
  const sum = { day: S.day, target: L().target, night: wasNight, district: z.D.name, earned: z.earned, tips: z.tips, served: z.served,
    walkouts: z.walkouts, wasted: z.wasted, chase, caught, fine, cash: S.cash, today: S.todayEarned };
  S.lastShiftNote = chase ? (caught ? '下晝俾食環捉咗。架車冇咗，要諗計。' : '下晝走鬼走得甩，驚都驚死。') : null;
  // advance the pointer and save, so a reload resumes at the next prep screen
  if (wasNight) {
    if (dayInLevel(S.day) === DPL || S.day >= TOTAL_DAYS) {
      const li = levelOf(S.day);
      const passed = S.cash >= C.levels[li].target;
      if (passed) { S.cash -= C.levels[li].target; S.paid = (S.paid || 0) + C.levels[li].target; } // pay this installment
      S.levelEnd = { level: li, passed, final: li === C.levels.length - 1 };
    } else { S.day++; S.shift = 'afternoon'; startDay(); }
  } else S.shift = 'night';
  save();
  summary(sum);
}

function summary(r) {
  const head = r.chase ? (r.caught ? '被捉咗！' : '走甩咗！') : '收工';
  const rows = [
    ['賣出', r.served + ' 份'], ['收入 (連貼士)', money(r.earned)], ['貼士', money(r.tips)],
    ['等到走咗嘅客', r.walkouts], ['浪費', r.wasted + ' 份'],
  ];
  if (r.chase) {
    rows.push(['撞到途人', r.chase.bumps + ' 個'], ['被捉機會', Math.round(r.chase.chance * 100) + '%']);
    if (r.chase.left.length) rows.push(['留低咗', r.chase.left.map(f => C.foods[f].name).join('、') + ' (今日冇得再賣)']);
  }
  if (r.caught) rows.push(['罰款', money(-r.fine)], ['充公', '車仔同所有裝備']);
  if (r.night) rows.push(['今日總收入', money(r.today)]);
  const next = S.levelEnd ? '睇吓過唔過關' : r.night ? `第 ${dayInLevel(S.day)} 日朝早` : '準備夜晚';
  show(`
  <section class="screen summary ${r.caught ? 'bad' : r.chase ? 'good' : ''}">
    <small>第 ${levelOf(r.day) + 1} 關 第 ${dayInLevel(r.day)} 日 · ${r.night ? '夜晚' : '下晝'} · ${esc(r.district)}</small>
    <h2>${head}</h2>
    ${r.caught ? '<p class="big-emoji" aria-hidden="true">👮🛒💸</p>' : r.chase ? '<p class="big-emoji" aria-hidden="true">💨🛒</p>' : ''}
    <dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${typeof v === 'number' ? v : esc(v)}</dd></div>`).join('')}</dl>
    <div class="goal"><div class="goal-bar"><i style="width:${Math.max(0, Math.min(100, r.cash / r.target * 100)).toFixed(1)}%"></i></div>
      <small>${r.cash < 0 ? '欠債' : '現金'} ${money(r.cash)} / 今期要交 ${money(r.target)}</small></div>
    <button class="big" data-act="next">${next}</button>
  </section>`, 'is-menu ' + (r.night ? 'night' : 'day'));
}
actions.next = () => (S.ended ? ending() : prep());

function levelEnd() {
  const e = S.levelEnd, lv = C.levels[e.level];
  if (e.final) { S.ended = true; S.won = e.passed; S.levelEnd = null; save(); return ending(); }
  const nextLv = C.levels[e.level + 1];
  show(`
  <section class="screen summary ${e.passed ? 'good' : 'bad'}">
    <small>第 ${e.level + 1} 關 · ${esc(lv.name)}</small>
    <h2>${e.passed ? '過關！' : '未夠數…'}</h2>
    <p class="big-emoji" aria-hidden="true">${e.passed ? '🎉🛒' : '😮‍💨🛒'}</p>
    <dl>
      <div><dt>今期醫藥費</dt><dd>${money(lv.target)}${e.passed ? ' ✓ 交咗' : ''}</dd></div>
      <div><dt>${e.passed ? '交完仲有' : '手上現金'}</dt><dd>${money(S.cash)}</dd></div>
      <div><dt>已交</dt><dd>${money(S.paid || 0)} / ${money(BILL)}</dd></div>
    </dl>
    <p class="story">${e.passed
      ? `下一關：${esc(nextLv.name)}。下一期要交 ${money(nextLv.target)}。${nextLv.sauces ? '呢區啲客人會揀醬，小心落啱。' : ''}`
      : '呢期唔夠錢交。重新嚟過呢一關，今次揀啱食物、地方，走鬼唔好撞人。'}</p>
    <button class="big" data-act="${e.passed ? 'nextlevel' : 'retrylevel'}">${e.passed ? '去第 ' + (e.level + 2) + ' 關' : '重玩第 ' + (e.level + 1) + ' 關'}</button>
  </section>`, 'is-menu night');
}
actions.nextlevel = () => { S.levelEnd = null; S.day++; S.shift = 'afternoon'; startDay(); save(); prep(); };
actions.retrylevel = () => {
  const snap = S.levelStart;
  if (!snap) return;
  S = JSON.parse(JSON.stringify(snap)); S.levelStart = snap; S.levelEnd = null; S.ended = false;
  S.retries = (S.retries || 0) + 1; save(); prep();
};

function ending() {
  const win = !!S.won;
  show(`
  <section class="screen ending ${win ? 'good' : ''}">
    <h2>${win ? '湊夠錢喇！' : '差少少…'}</h2>
    <p class="big-emoji" aria-hidden="true">${win ? '👨‍🍳🧒🏥🎉' : '👨‍🦯🧒🌙'}</p>
    <p class="story">${win
      ? '你交得起醫藥費。阿爸出院嗰日，第一句就問：「架車呢？」你笑住推佢出嚟。'
      : '最後一期唔夠錢，醫院肯俾你哋遲啲先還。阿爸攬住你話：「你已經做得好好。」'}</p>
    <dl>
      <div><dt>已交醫藥費</dt><dd>${money(S.paid || 0)} / ${money(BILL)}</dd></div>
      <div><dt>手上仲有</dt><dd>${money(S.cash)}</dd></div>
      <div><dt>總共賣出</dt><dd>${S.totals.served} 份</dd></div>
      <div><dt>走鬼走得甩</dt><dd>${S.totals.escaped} 次</dd></div>
      <div><dt>被捉</dt><dd>${S.totals.caught} 次</dd></div>
    </dl>
    ${win ? '' : `<button class="big" data-act="retrylevel">重玩第 ${C.levels.length} 關</button>`}
    <button class="${win ? 'big' : 'ghost'}" data-act="restart">由第 1 關再嚟</button>
  </section>`, 'is-menu night');
}
actions.restart = () => { clearSave(); newRun(); save(); prep(); };

// ---------- debug (?debug, or tap the title 5 times) ----------
function debugPanel() {
  return `<details class="debug"><summary>🐞 Debug</summary>
    <div class="dbg-row"><button data-act="dbgcash" data-arg="1000">+$1000</button><button data-act="dbgcash" data-arg="-1000">-$1000</button>
    <button data-act="dbgday" data-arg="1">下一日</button><button data-act="dbgall">全部解鎖</button></div>
    <small>開檔後右上角有「走鬼」掣，即刻觸發走鬼。</small></details>`;
}
actions.dbgcash = n => { if (!S) return; S.cash += +n; save(); prep(); };
actions.dbgday = () => { if (!S) return; if (S.day < TOTAL_DAYS) { S.levelEnd = null; S.day++; S.shift = 'afternoon'; startDay(); } save(); prep(); };
actions.dbgall = () => { if (!S) return; S.allDistricts = true; for (const f of FOODS) { S.known[f] = true; S.gear[f].owned = true; } S.hasCart = true; save(); prep(); };

window.addEventListener('keydown', e => { if (e.key === 'Escape' && document.querySelector('.howto')) title(); });
title();
})();
