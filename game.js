// 搵兩餐 — main game: save, screens, cooking shift, 走鬼 pack-up.
(() => {
'use strict';
const C = window.CONFIG;
const app = document.getElementById('app');
const SAVE_KEY = 'wan-leung-chaan-save-v3';
const FOODS = Object.keys(C.foods);
const DPL = C.daysPerLevel;
const TOTAL_DAYS = C.levels.length * DPL;
const levelOf = day => Math.min(C.levels.length - 1, Math.floor((day - 1) / DPL));
const dayInLevel = day => ((day - 1) % DPL) + 1;
const L = () => C.levels[levelOf(S.day)];
const SHIFTS = C.shifts;
const SH = k => SHIFTS.find(x => x.key === k) || SHIFTS[0];
const FIRST_SHIFT = SHIFTS[0].key;
const isLastShift = k => SHIFTS[SHIFTS.length - 1].key === k;
const BILL = C.levels.reduce((s, l) => s + l.target, 0); // the whole hospital bill

// ---------- language (中文 / English), remembered on this device ----------
const LANG_KEY = 'wan-leung-chaan-lang';
let LANG = (() => { try { return localStorage.getItem(LANG_KEY) || 'zh'; } catch (e) { return 'zh'; } })();
const EN = () => LANG === 'en';
const tx = (zh, en) => (EN() ? en : zh);
const nm = o => (EN() && o.en ? o.en : o.name);                              // short name
const nmFull = o => (EN() && o.en ? `${o.en} (${o.name})` : o.name);        // keeps the Chinese name
const sauceName = k => ((EN() ? C.sauceNamesEn : C.sauceNames)[k] || '');
const stepName = s => (EN() && s.en ? s.en : s.label);
window.HK_TX = tx;
function setLang(l) {
  LANG = l; try { localStorage.setItem(LANG_KEY, l); } catch (e) {}
  document.documentElement.lang = l === 'en' ? 'en' : 'zh-Hant-HK';
}
document.documentElement.lang = EN() ? 'en' : 'zh-Hant-HK';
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
  order: () => beep(1046, 0.05, 'triangle', 0.04),
  // cash register: a short mechanical "ka" (noise) then a bright bell "ching"
  kaching: () => {
    try {
      if (!actx) beep(0, 0.001, 'sine', 0.0001);
      if (!actx) return;
      const t = actx.currentTime;
      const len = Math.floor(actx.sampleRate * 0.05), buf = actx.createBuffer(1, len, actx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const n = actx.createBufferSource(), nf = actx.createBiquadFilter(), ng = actx.createGain();
      n.buffer = buf; nf.type = 'bandpass'; nf.frequency.value = 1800; ng.gain.value = 0.25;
      n.connect(nf); nf.connect(ng); ng.connect(actx.destination); n.start(t);
      [2093, 2637, 4186].forEach((f, i) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(f, t + 0.06);
        g.gain.setValueAtTime(0.0001, t); g.gain.setValueAtTime([0.09, 0.06, 0.03][i], t + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
        o.connect(g); g.connect(actx.destination); o.start(t + 0.06); o.stop(t + 0.75);
      });
    } catch (e) {}
  },
};
window.HK_SFX = sfx;

// ---------- save ----------
let S = null; // the saved run state
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* private mode etc. */ } }
function loadSave() {
  try { const raw = localStorage.getItem(SAVE_KEY); if (!raw) return null; const s = JSON.parse(raw); return s && s.v === 3 ? s : null; }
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
  S = { v: 3, day: 1, shift: FIRST_SHIFT, cash: C.startCash, hasCart: true, known, gear, rep,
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
  if (dayInLevel(S.day) === 1) S.levelEarned = 0;
  if (dayInLevel(S.day) === 1) { const snap = JSON.parse(JSON.stringify(S)); snap.levelStart = null; S.levelStart = snap; }
}
const districtLevel = d => C.levels.findIndex(l => l.district === d);
const districtOpen = d => S.allDistricts || districtLevel(d) <= levelOf(S.day);

// ---------- story ----------
const STORY = [
  `阿爸入咗院。醫藥費要 ${money(BILL)}，醫院俾你分 ${C.levels.length} 期交，每關賣夠數就交一期。佢叫你推佢架車仔出去賣魚蛋：「魚蛋浸喺湯度，串好、落醬就得。記住，見到制服就走。」`,
  '阿爸喺病床教你整雞蛋仔：「反轉要快，遲一秒就燶。」(學識雞蛋仔，買咗裝備先賣得)',
  '有熟客問：「你阿爸呢？」你話佢就快返嚟。',
  '第 2 關：旺角。學生仔好多，個個都要揀醬：辣醬定甜醬？阿爸仲教埋你臭豆腐：「阿伯同 MK仔最鍾意，不過好臭，人哋會投訴。」',
  '旺角夜晚 MK仔多，臭豆腐好好賣。',
  '醫院打嚟催單。',
  '第 3 關：尖沙咀。遊客影相影唔停，食環巡得好密。阿爸教你碗仔翅：「個煲要夠熱，凍天賣最好。」',
  '有個阿伯晚晚都嚟幫襯，話你好似你阿爸後生嗰陣。',
  '你瞓唔夠，但係車仔照推。',
  '第 4 關：銅鑼灣。夜晚人山人海，不過制服都多。',
  '阿爸可以落床行幾步喇。',
  '最後一日。交埋最後一期，阿爸就出得院。',
];
const STORY_EN = [
  `Dad is in hospital. The bill is ${money(BILL)}, paid in ${C.levels.length} parts: sell enough in each level to pay one. He asks you to take his cart out and sell fish balls: "They sit in the soup. Skewer them, add sauce, done. And if you see a uniform, run."`,
  'From his hospital bed, Dad teaches you egg waffles (雞蛋仔): "Flip it fast. One second late and it burns." (You know the recipe now; buy the gear to sell it.)',
  'A regular asks, "Where\'s your dad?" You tell them he\'ll be back soon.',
  'Level 2: Mong Kok. Lots of students, and every one of them picks a sauce: hot or hoisin? Dad also teaches you stinky tofu (臭豆腐): "Old folks and MK kids love it. But it stinks, and people complain."',
  'Mong Kok at night is full of MK kids. Stinky tofu sells well.',
  'The hospital calls about the bill.',
  'Level 3: Tsim Sha Tsui. Tourists snap photos non-stop, and inspectors patrol constantly. Dad teaches you faux shark fin soup (碗仔翅): "Keep the pot hot. It sells best on cold days."',
  'An old man comes every night. He says you look just like your dad when he was young.',
  'You haven\'t slept enough, but the cart still goes out.',
  'Level 4: Causeway Bay. Packed at night, and so many uniforms.',
  'Dad can get out of bed and walk a few steps now.',
  'Last day. Pay the last part and Dad can leave hospital.',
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
    <div class="lang" role="group" aria-label="Language 語言">
      <button data-act="lang" data-arg="zh" aria-pressed="${!EN()}">中文</button><button data-act="lang" data-arg="en" aria-pressed="${EN()}">English</button>
    </div>
    <h1 data-act="secret">搵兩餐</h1>
    <p class="sub">${tx('香港做小販', 'Hong Kong street hawker')} · ${C.levels.length} ${tx('關', 'levels')}</p>
    <div class="cart-hero" aria-hidden="true">${ART.kid()}${ART.cart(['fishball', 'eggette'])}</div>
    <p class="intro">${tx(`阿爸病咗。你要推佢架車仔，${C.levels.length} 關，每關賣夠數就交一期醫藥費，總共 <b>${money(BILL)}</b>。煮得快、落啱醬、一見食環就走鬼。`,
      `Dad is sick. Take his street-food cart out across ${C.levels.length} levels, and sell enough in each to pay part of his hospital bill: <b>${money(BILL)}</b> in all. Cook fast, get the sauce right, and run when the inspectors (食環) come.`)}</p>
    <div class="btns">
      ${saved && !saved.ended ? `<button class="big" data-act="continue">${tx('繼續', 'Continue')} · ${levelDayLabel(saved.day)} ${nm(SH(saved.shift))}</button>` : ''}
      <button class="${saved && !saved.ended ? 'ghost' : 'big'}" data-act="newgame">${saved && !saved.ended ? tx('重新開始', 'New game') : tx('開始', 'Start')}</button>
      <button class="ghost" data-act="howto">${tx('點玩？', 'How to play')}</button>
    </div>
    ${debug ? debugPanel() : ''}
  </section>`, 'is-title');
}
let secretTaps = 0;
actions.secret = () => { if (++secretTaps >= 5) { debug = true; secretTaps = 0; title(); } };
actions.lang = l => { setLang(l === 'en' ? 'en' : 'zh'); title(); };
const levelDayLabel = day => DPL > 1
  ? tx(`第 ${levelOf(day) + 1} 關 第 ${dayInLevel(day)} 日`, `Level ${levelOf(day) + 1}, day ${dayInLevel(day)}`)
  : tx(`第 ${levelOf(day) + 1} 關`, `Level ${levelOf(day) + 1}`);
actions.continue = () => { S = loadSave(); prep(); };
actions.newgame = (_, el) => {
  const saved = loadSave();
  if (saved && !saved.ended && el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = tx('確定？舊進度會冇咗', 'Sure? Your saved game will be lost'); return; }
  clearSave(); newRun(); save(); prep();
};
actions.howto = () => show(EN() ? `
  <section class="screen howto">
    <h2>How to play</h2>
    <ol>
      <li><b>Before each shift:</b> check the Observatory (天文台) forecast, pick which foods to load and which district to sell in.</li>
      <li><b>Levels:</b> each level is one district, ${DPL} days with ${SHIFTS.length} shifts a day (${SHIFTS.map(x => x.en).join(', ')}). Sell enough during the level to pay that part of the hospital bill, or replay the level.</li>
      <li><b>Cook:</b> tap a food station on your cart to do its next step. Some steps run on their own; when they finish, tap the next step quickly or the food burns.</li>
      <li><b>Sauce:</b> from level 2, customers want hot sauce, hoisin or both. At the sauce step, tap Hot and/or Hoisin, then tap Done. A wrong sauce still sells, but with no tip, and the next customers come slower. Tap a portion on the tray to throw it away.</li>
      <li><b>Serve:</b> the bubble shows what each customer wants. When it's ready, tap the customer. Wait too long and they leave.</li>
      <li><b>Faux shark fin soup:</b> the pot cools down. Tap the flame to heat it; below the line you can't serve.</li>
      <li><b>走鬼 (run!):</b> when someone shouts it, you have ${C.packSeconds} seconds to tap each station and pack it onto the cart. Anything left behind can't be sold for the rest of the day.</li>
      <li><b>The chase:</b> use ◀ ▶ (or the arrow keys) to switch lanes and dodge people. Every bump raises the chance of being caught; no bumps means a sure escape. Stinky tofu or soup on the cart makes it slower.</li>
      <li><b>Caught:</b> the cart and gear are taken and you pay a fine (${money(C.levels[0].fine)} in level 1, more later). Buy second-hand and start again.</li>
    </ol>
    <p>More foods earn more, but take longer to pack and make the cart heavier.</p>
    <button class="big" data-act="back">Back</button>
  </section>` : `  <section class="screen howto">
    <h2>點玩</h2>
    <ol>
      <li><b>每更之前：</b>睇天文台預測，揀帶咩上車、去邊區賣。</li>
      <li><b>關卡：</b>每關一個地區，${DPL > 1 ? DPL + ' 日、' : ''}${SHIFTS.length} 更 (${SHIFTS.map(x => x.name).join('、')})。今關賣到夠數就交一期醫藥費過關，唔夠就重玩嗰關。</li>
      <li><b>煮：</b>撳車仔上面嘅食物格，一步一步整。有啲步驟會自己行，行完要即刻撳下一步，唔係就燶。</li>
      <li><b>落醬：</b>第 2 關起，客人會要辣醬、甜醬或者兩樣都要。落醬嗰步先撳「辣」「甜」揀好，再撳完成。落錯醬客人都照收，不過冇貼士。撳托盤上嗰份可以倒咗佢。</li>
      <li><b>賣：</b>客人頭上個氣泡係佢想食嘅嘢。整好咗就撳個客人交貨。等太耐佢會走。</li>
      <li><b>碗仔翅：</b>個煲會凍，撳火掣加熱，唔夠熱賣唔到。</li>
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
  const morning = S.shift === FIRST_SHIFT, shiftNow = SH(S.shift);
  const wf = C.weather[S.forecast], wa = C.weather[S.weather];
  const lv = L(), prog = Math.max(0, Math.min(1, (S.levelEarned || 0) / lv.target));
  const weight = C.cartBaseWeight + S.loadout.reduce((s, f) => s + C.foods[f].weight, 0);
  const stockDue = S.loadout.reduce((s, f) => s + (S.stocked[f] ? 0 : C.foods[f].stock), 0);

  const foodRows = FOODS.map(f => {
    const F = C.foods[f], g = S.gear[f];
    if (!S.known[f]) return `<li class="food locked"><span class="em">❔</span><div><b>${tx('未學識', 'Not learned yet')}</b><small>${tx(`${levelDayLabel(F.learnDay)}阿爸會教`, `Dad teaches it on ${levelDayLabel(F.learnDay).toLowerCase()}`)}</small></div></li>`;
    if (!g.owned) {
      const price = Math.round(g.taken ? F.gear * C.secondHandGearFactor : F.gear);
      const credit = F.startOwned; // Dad's own food: you can always get its gear, even on credit
      return `<li class="food"><span class="em">${ART.food(f)}</span><div><b>${nmFull(F)}</b><small>${g.taken ? tx('二手裝備 (計時步驟慢啲)', 'Second-hand gear (timed steps slower)') : tx('要買裝備', 'Needs gear')} · ${tx('每份', 'each')} ${money(F.price)}${credit && S.cash < price ? tx(' · 可以賒', ' · on credit') : ''}</small></div>
        <button class="buy" data-act="buygear" data-arg="${f}" ${S.cash < price && !credit ? 'aria-disabled="true"' : ''}>${tx('買', 'Buy')} ${money(price)}</button></li>`;
    }
    if (S.lost[f]) return `<li class="food lost"><span class="em">${ART.food(f)}</span><div><b>${nmFull(F)}</b><small>${tx('走鬼時留低咗，今日冇得賣', 'Left behind in a 走鬼, gone for today')}</small></div></li>`;
    const on = S.loadout.includes(f);
    return `<li class="food ${on ? 'on' : ''}"><span class="em">${ART.food(f)}</span><div><b>${nmFull(F)}${g.second ? ` <i class="tag">${tx('二手', 'used')}</i>` : ''}</b>
      <small>${tx('每份', 'Each')} ${money(F.price)} · ${F.steps.length} ${tx('步', 'steps')} · ${tx('重', 'weight')} ${F.weight}${S.stocked[f] ? tx(' · 今日已入貨', ' · stocked today') : tx(' · 入貨 ', ' · stock ') + money(F.stock)}</small></div>
      <button class="toggle" role="switch" aria-checked="${on}" data-act="toggle" data-arg="${f}">${on ? tx('上車 ✓', 'Loaded ✓') : tx('唔帶', 'Leave')}</button></li>`;
  }).join('');

  const distRows = Object.entries(C.districts).map(([k, d]) => {
    const open = districtOpen(k);
    const sel = S.district === k;
    const risk = d.risk * shiftNow.risk;
    return `<button class="dist ${sel ? 'sel' : ''}" ${open ? `data-act="district" data-arg="${k}"` : 'aria-disabled="true"'} aria-pressed="${sel}">
      <b>${nm(d)}</b><small>${open ? esc(EN() ? d.blurbEn : d.blurb) : tx(`第 ${districtLevel(k) + 1} 關開放`, `Opens in level ${districtLevel(k) + 1}`)}</small>
      ${open ? `<span class="risk">${tx('食環', 'Inspectors')} ${risk < 0.06 ? tx('少', 'low') : risk < 0.11 ? tx('中', 'some') : tx('多', 'high')}</span>` : ''}</button>`;
  }).join('');

  const canStart = S.loadout.length > 0;
  const SL = EN() ? STORY_EN : STORY, note = S.lastShiftNote;
  const story = morning ? SL[Math.min(S.day, SL.length) - 1] || ''
    : note && typeof note === 'object' ? (note.caught
      ? tx(`${SH(note.shift).name}俾食環捉咗。架車冇咗，要諗計。`, `The inspectors caught you this ${SH(note.shift).en.toLowerCase()}. The cart is gone; time to think.`)
      : tx(`${SH(note.shift).name}走鬼走得甩，驚都驚死。`, `You got away from the inspectors this ${SH(note.shift).en.toLowerCase()}. That was close.`))
    : tx(`休息一陣，${shiftNow.name}再開檔。`, `Take a short break, then open again for the ${shiftNow.en.toLowerCase()} shift.`);

  show(`
  <section class="screen prep">
    <header class="prep-head">
      <div><small>${tx(`第 ${levelOf(S.day) + 1} 關`, `Level ${levelOf(S.day) + 1}`)} · ${esc(nm(lv))} · ${morning ? tx('朝早', 'Morning') : tx('中場休息', 'Break')}</small><h2>${DPL > 1 ? tx(`第 ${dayInLevel(S.day)} / ${DPL} 日 · `, `Day ${dayInLevel(S.day)}/${DPL} · `) : ''}${nm(shiftNow)}</h2></div>
      <div class="cash ${S.cash < 0 ? 'neg' : ''}"><small>${S.cash < 0 ? tx('欠債', 'Debt') : tx('現金', 'Cash')}</small><b>${money(S.cash)}</b></div>
    </header>
    <div class="goal"><div class="goal-bar"><i style="width:${(prog * 100).toFixed(1)}%"></i></div><small>${tx(`今關賣到 ${money(S.levelEarned || 0)} / 要賣夠 ${money(lv.target)} 交今期醫藥費`, `Sold this level ${money(S.levelEarned || 0)} / need ${money(lv.target)} for this part of the bill`)}${lv.sauces ? tx(' · 客人會揀醬', ' · customers pick sauces') : ''}</small></div>
    <p class="story">${esc(story)}</p>
    <div class="weather">
      <span class="wicon">${ART.weather(morning ? S.forecast : S.weather)}</span>
      <div><small>${morning ? tx('天文台預測', 'Observatory forecast (天文台)') : tx('今日天氣', "Today's weather")}</small><b>${nm(morning ? wf : wa)}</b>
      <small>${weatherHint(morning ? S.forecast : S.weather)}</small></div>
    </div>
    ${!S.hasCart ? `<div class="alert">${tx('<b>架車俾食環充公咗。</b> 買架二手車仔先可以開檔 (唔夠錢會變欠債)。', '<b>The inspectors took your cart.</b> Buy a second-hand one to open again (if you can\'t afford it, it goes on debt).')}
      <button class="buy" data-act="buycart">${tx('買二手車', 'Buy used cart')} ${money(L().cart)}</button></div>` : ''}
    <h3>${tx('帶咩上車', 'What to load')}</h3>
    <ul class="foods">${foodRows}</ul>
    <h3>${tx(`${shiftNow.name}去邊度擺`, `Where to sell this ${shiftNow.en.toLowerCase()}`)}</h3>
    <div class="dists">${distRows}</div>
    <div class="go">
      <small>${tx(`車重 ${weight} · 走鬼要收 ${S.loadout.length} 樣`, `Cart weight ${weight} · ${S.loadout.length} to pack in a 走鬼`)}${stockDue ? tx(' · 入貨 ', ' · stock ') + money(stockDue) : ''}</small>
      <button class="big" data-act="startshift" ${canStart && S.hasCart ? '' : 'aria-disabled="true"'}>${!S.hasCart ? tx('冇車仔', 'No cart') : !canStart ? tx('揀樣食物先', 'Pick a food first') : tx('開檔！', 'Open the stall!')}</button>
    </div>
    ${debug ? debugPanel() : ''}
  </section>`, 'is-menu ' + shiftNow.look);
}
function weatherHint(k) {
  return (EN()
    ? { fine: 'Normal crowds', hot: 'Soup sells badly; fish balls and egg waffles sell well', cold: 'Soup sells best, the pot cools fast, fewer inspectors', rain: 'Fewer, less patient customers; inspectors rarely come' }
    : { fine: '一般人流', hot: '碗仔翅難賣，魚蛋雞蛋仔好賣', cold: '碗仔翅最好賣，個煲凍得快，食環少啲出', rain: '人少啲、冇咁有耐性，食環好少出' })[k] || '';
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
  const shift = SH(S.shift), night = shift.look === 'night';
  const D = C.districts[S.district], W = C.weather[S.weather];
  const foods = S.loadout.filter(f => S.gear[f].owned && !S.lost[f]);
  let zgChance = D.risk * W.risk * shift.risk;
  for (const f of foods) if (C.foods[f].riskMult) zgChance *= C.foods[f].riskMult;
  zgChance = Math.min(0.95, zgChance);
  Z = {
    t: 0, len: L().shiftSeconds || C.shiftSeconds, night, shift, D, W, foods, phase: 'sell', level: L(),
    stations: {}, slots: Array(C.queueSlots).fill(null), spawnT: 1.2, nextId: 1,
    earned: 0, tips: 0, served: 0, walkouts: 0, wasted: 0, passed: 0,
    zgAt: Math.random() < zgChance ? rnd(C.zgWindow[0], C.zgWindow[1]) * (L().shiftSeconds || C.shiftSeconds) : null,
    zgChance, packed: {}, packT: 0, walkers: [], walkerT: 0, byFood: {}, surprise: S.weather !== S.forecast && S.shift === FIRST_SHIFT,
  };
  for (const f of foods) {
    Z.stations[f] = { step: 0, phase: 'idle', timer: 0, wait: 0, tray: [], sauce: { hot: false, sweet: false }, heat: C.foods[f].pot ? C.foods[f].pot.start : null };
  }
  // shop fronts: a blinking neon sign, a lit window and an awning each
  const signs = D.signs.map((s, i) => `<div class="shop sh${i}">
      <span class="sign s${i}">${esc(s)}</span>
      <div class="bulbs"></div>
      <div class="awn"></div>
      <div class="win"><i></i><i></i><i></i><i></i></div>
    </div>`).join('');
  show(`
  <section class="shift">
    <header class="hud">
      <div class="hud-l"><b>${nm(D)}</b><small>${levelDayLabel(S.day)} · ${nm(shift)} · ${nm(W)}</small></div>
      <div class="hud-w">${ART.weather(S.weather)}</div>
      <div class="hud-r"><b id="earned">${money(0)}</b><small>${tx('今更收入', 'This shift')}</small></div>
      <div class="clock"><i id="clock"></i></div>
      ${debug ? `<button class="dbg" data-act="forcezg">${tx('走鬼', 'Raid')}</button>` : ''}
    </header>
    <div class="street ${shift.look}">
      <div class="shops" aria-hidden="true">${signs}</div>
      <div class="lamp l1" aria-hidden="true"></div><div class="lamp l2" aria-hidden="true"></div>
      <div class="walkers" id="walkers" aria-hidden="true"></div>
      <div class="queue" id="queue">${Z.slots.map((_, i) => `<div class="slot" id="slot${i}"></div>`).join('')}</div>
      <div class="banner" id="banner" hidden></div>
    </div>
    <div class="cart">
      <div class="stations n${foods.length}" id="stations">${foods.map(f => `<div class="stn" id="stn-${f}"></div>`).join('')}</div>
    </div>
  </section>`, 'is-shift ' + shift.look);
  for (const f of foods) drawStation(f);
  if (Z.surprise) flash(tx(`天文台估錯咗！今日其實係${W.name}`, `The forecast was wrong! It's actually ${W.en.toLowerCase()} today`), 2600);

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
    streetTick(dt);
    // customers arrive
    Z.spawnT -= dt;
    if (Z.spawnT <= 0) {
      const rep = S.rep[S.district] / 100;
      const rate = Z.D.busy * Z.W.spawn * (0.8 + 0.4 * rep) * (Z.level.spawnMult || 1);
      Z.spawnT = (C.spawnEvery / rate) * rnd(0.6, 1.4) + Math.min(C.wrongSaucePauseMax, (Z.wrongSauce || 0) * C.wrongSaucePause);
      if (Z.t < Z.len - 3) spawnCustomer();
    }
    // customers lose patience
    Z.slots.forEach((c, i) => {
      if (!c) return;
      if (c.arrive > 0) { // still walking up to the cart
        c.arrive -= dt;
        if (c.arrive <= 0) { const el = document.getElementById('slot' + i); if (el) el.className = 'slot full ordered'; sfx.order(); }
        return;
      }
      c.left -= dt;
      const bar = document.querySelector(`#slot${i} .pat i`);
      if (bar) { const p = Math.max(0, c.left / c.max); bar.style.width = (p * 100) + '%'; bar.parentElement.classList.toggle('low', p < 0.3); }
      if (c.left <= 0) {
        Z.slots[i] = null; Z.walkouts++;
        S.rep[S.district] = Math.max(0, S.rep[S.district] + C.repWalkout);
        sfx.leave(); floater(document.getElementById('slot' + i), tx('唔等喇！走咗', 'Gave up waiting!'), 'bad'); walkAway(i, c, false); drawSlot(i);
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
  const crowd = Z.D.crowd[Z.shift.crowd] || Z.D.crowd.afternoon;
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
  Z.slots[free] = { id: Z.nextId++, type, food, sauce, max, left: max, arrive: C.walkInSeconds };
  drawSlot(free);
}

// ---------- street life: people walking past, buying from other carts ----------
const randomPerson = () => ART.person(ART.KINDS[Math.floor(Math.random() * ART.KINDS.length)], Math.floor(Math.random() * 4));
function addWalker(opts) {
  const box = document.getElementById('walkers'); if (!box) return;
  const el = document.createElement('div');
  el.className = 'walker';
  el.innerHTML = `<span class="w-body">${opts.art}</span>${opts.carry ? `<span class="w-carry">${opts.carry}</span>` : ''}`;
  box.appendChild(el);
  const w = Object.assign({ el, y: Math.random() }, opts);
  el.style.setProperty('--y', (w.y * 18).toFixed(1) + 'px');
  el.classList.toggle('flip', w.dir > 0);
  Z.walkers.push(w);
}
function streetTick(dt) {
  if (!Z.walkers) Z.walkers = [];
  Z.walkerT = (Z.walkerT || 0) - dt;
  if (Z.walkerT <= 0 && Z.walkers.length < C.street.maxWalkers) {
    Z.walkerT = rnd(C.street.every[0], C.street.every[1]) / Z.D.busy;
    const dir = Math.random() < 0.5 ? 1 : -1;
    addWalker({ art: randomPerson(), x: dir > 0 ? -8 : 108, dir, speed: rnd(C.street.speed[0], C.street.speed[1]) });
  }
  for (const w of Z.walkers) {
    w.x += w.dir * w.speed * dt;
    w.el.style.left = w.x.toFixed(2) + '%';
    if (w.x < -12 || w.x > 112) w.gone = true;
  }
  Z.walkers = Z.walkers.filter(w => { if (w.gone) w.el.remove(); return !w.gone; });
}
// A customer leaving our cart joins the crowd and walks off.
function walkAway(i, c, served) {
  if (!Z) return;
  const x = (i + 0.5) / Z.slots.length * 100, dir = x < 50 ? -1 : 1;
  addWalker({ art: ART.person(c.type, c.id), x, dir, speed: C.street.speed[1] * 1.3, carry: served ? ART.food(c.food, c.sauce) : '' });
}

function drawSlot(i) {
  const el = document.getElementById('slot' + i); if (!el) return;
  const c = Z.slots[i];
  if (!c) { el.innerHTML = ''; el.removeAttribute('data-act'); el.className = 'slot'; el.removeAttribute('role'); el.removeAttribute('aria-label'); el.tabIndex = -1; return; }
  const T = C.customers[c.type], F = C.foods[c.food];
  el.className = 'slot full ' + (c.arrive > 0 ? 'walking ' + (i < Z.slots.length / 2 ? 'from-l' : 'from-r') : 'ordered');
  el.dataset.act = 'serve'; el.dataset.arg = String(i);
  el.setAttribute('role', 'button'); el.tabIndex = 0;
  const sn = sauceName(c.sauce);
  el.setAttribute('aria-label', tx(`${T.name}想要${F.name}${sn ? '，' + sn : ''}`, `${T.en} wants ${F.en}${sn ? ', ' + sn : ''}`));
  el.innerHTML = `<div class="bubble">${ART.food(c.food, c.sauce)}<small>${nm(F)}</small>${sn ? `<em class="sauce s-${c.sauce}">${sn}</em>` : ''}</div><div class="person">${ART.person(c.type, c.id)}</div><small class="who">${nm(T)}</small><div class="pat"><i></i></div>`;
}

actions.serve = i => {
  if (!Z || Z.phase !== 'sell') return;
  i = +i; const c = Z.slots[i]; if (!c || c.arrive > 0) return;
  const st = Z.stations[c.food];
  const el = document.getElementById('slot' + i);
  const nope = msg => { el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope'); if (msg) flash(msg, 900); };
  if (!st || !st.tray.length) return nope();
  // Right sauce first; otherwise they still take one with the wrong sauce, but give no tip.
  let k = st.tray.findIndex(x => x === c.sauce || c.sauce === 'any' || x === 'any');
  const wrongSauce = k < 0;
  if (wrongSauce) k = 0;
  st.tray.splice(k, 1); drawStation(c.food);
  const T = C.customers[c.type], F = C.foods[c.food];
  let tip = 0;
  if (c.left / c.max > 0.5) tip += C.tipFast;
  if (T.fav === c.food) tip += C.tipFavourite;
  if (c.sauce !== 'any' && C.tipRightSauce) tip += C.tipRightSauce;
  tip = wrongSauce ? 0 : Math.round(tip * T.tipMult);
  if (wrongSauce) { Z.wrongSauce = (Z.wrongSauce || 0) + 1; Z.spawnT += C.wrongSaucePause; flash(tx(`醬唔啱！佢要${C.sauceNames[c.sauce]}，冇貼士`, `Wrong sauce! They wanted ${sauceName(c.sauce).toLowerCase()}. No tip`), 1100); }
  const got = F.price + tip;
  Z.earned += got; Z.tips += tip; Z.served++; Z.byFood[c.food] = (Z.byFood[c.food] || 0) + got;
  S.rep[S.district] = Math.min(100, S.rep[S.district] + C.repServe);
  Z.slots[i] = null; drawSlot(i);
  sfx.kaching(); floater(el, '+$' + got + (tip ? tx(' 連貼士', ' +tip') : wrongSauce ? tx(' 醬錯', ' wrong sauce') : ''), wrongSauce ? 'bad' : 'good');
  walkAway(i, c, true);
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
  if (F.pot && st.cold) { flash(tx('個煲唔夠熱！撳火掣', 'Pot too cold! Tap the flame'), 900); return; }
  if (st.phase === 'idle') { if (st.tray.length >= C.trayMax) { flash(tx('擺滿咗，交貨先', 'Tray full, serve first'), 800); return; } beginStep(f); }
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
    el.innerHTML = `<button class="stn-main" data-act="cook" data-arg="${f}"><span class="em">${ART.food(f)}</span><b>${p ? tx('收好 ✓', 'Packed ✓') : tx('收！', 'Pack!')}</b><small>${nm(F)} · ${tx('重', 'weight')} ${F.weight}</small></button>`;
    return;
  }
  const pips = F.steps.map((s, i) => {
    const done = st.phase !== 'idle' && st.phase !== 'burnt' && (i < st.step || (i === st.step && st.phase === 'cooking'));
    const cur = (st.phase === 'idle' && i === 0) || (st.phase === 'waiting' && i === st.step);
    return `<span class="pip ${done ? 'done' : ''} ${cur ? 'cur' : ''}">${esc(stepName(s))}</span>`;
  }).join('');
  let act;
  const sauceStep = st.phase === 'waiting' && F.steps[st.step].sauce;
  if (st.phase === 'burnt') act = tx('燶咗！清走', 'Burnt! Clear it');
  else if (st.phase === 'cooking') act = tx(F.steps[st.step].label + '緊…', stepName(F.steps[st.step]) + '…');
  else if (st.phase === 'idle' && st.tray.length >= C.trayMax) act = tx('擺滿咗', 'Tray full');
  else if (sauceStep && saucesOn()) act = tx('完成：', 'Done: ') + sauceName(sauceKey(f));
  else act = tx('撳：', 'Tap: ') + stepName(F.steps[st.step]);
  const tray = Array.from({ length: C.trayMax }, (_, i) => {
    const it = st.tray[i];
    if (!it) return '<span></span>';
    const sn = sauceName(it);
    return saucesOn() ? `<button class="full" data-act="dump" data-arg="${f}:${i}" aria-label="${tx(`${F.name}${sn}，撳一下倒咗佢`, `${F.en} ${sn}, tap to throw away`)}">${ART.food(f, it)}<small>${sn}</small></button>` : `<span class="full">${ART.food(f)}</span>`;
  }).join('');
  const sauceBtns = sauceStep && saucesOn() ? `<div class="sauces">${['hot', 'sweet'].map(w => `<button class="sb ${w} ${st.sauce[w] ? 'on' : ''}" data-act="sauce" data-arg="${f}:${w}" aria-pressed="${st.sauce[w]}"><i class="dot ${w}"></i>${w === 'hot' ? tx('辣', 'Hot') : tx('甜', 'Hoisin')}</button>`).join('')}</div>` : '';
  el.className = `stn ${st.phase} ${F.pot && st.cold ? 'cold' : ''}`;
  el.innerHTML = `
    <button class="stn-main" ${sauceBtns ? 'tabindex="-1"' : `data-act="cook" data-arg="${f}"`} aria-label="${nm(F)}: ${act}">
      <div class="stn-top"><span class="em">${ART.food(f)}</span><b>${nm(F)}</b>${S.gear[f].second ? `<i class="tag">${tx('二手', 'used')}</i>` : ''}</div>
      <div class="pips">${pips}</div>
      <div class="sbar"><i></i></div>
      ${sauceBtns ? '' : `<div class="act">${act}</div>`}
    </button>
    ${sauceBtns ? `<div class="sauce-row">${sauceBtns}<button class="act done" data-act="cook" data-arg="${f}">${act}</button></div>` : ''}
    <div class="tray" aria-label="${tx(`整好 ${st.tray.length} 份`, `${st.tray.length} ready`)}">${tray}</div>
    ${F.pot ? `<button class="burner" data-act="heat" data-arg="${f}" aria-label="${tx('加熱', 'Heat the pot')}"><span class="heat ${st.cold ? 'cold' : ''}"><i style="height:${st.heat}%"></i></span>${ART.flame()}</button>` : ''}`;
}

// ---------- 走鬼: pack-up ----------
actions.forcezg = () => { if (Z && Z.phase === 'sell') { Z.zgAt = Z.t; } };
function startPack() {
  Z.phase = 'pack'; Z.packT = C.packSeconds; Z.packed = {};
  Z.slots.forEach((c, i) => { Z.slots[i] = null; drawSlot(i); });
  sfx.alarm();
  document.querySelector('.shift').classList.add('alarm');
  flash(tx('「走鬼呀！」 快啲收嘢上車！', '"走鬼!" Inspectors! Pack up, fast!'), C.packSeconds * 1000, 'zg');
  const q = document.getElementById('queue');
  if (q) q.insertAdjacentHTML('beforeend', `<div class="officers" aria-hidden="true">${ART.officer()}${ART.officer()}</div>`);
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
  show('<section class="chase-wrap" id="chase"></section>', 'is-chase ' + zz.shift.look);
  stopLoop = window.HK_CHASE.start(document.getElementById('chase'), {
    weight, slow, level: zz.level.chase, packed, district: zz.D, night: zz.night, tx,
    onDone: r => { stopLoop = null; Z = zz; endShift(Object.assign(result, r)); },
  });
}

// ---------- shift end, summary, ending ----------
function endShift(chase) {
  if (stopLoop) { stopLoop(); stopLoop = null; }
  const z = Z; Z = null;
  if (!chase) for (const f of z.foods) { const st = z.stations[f]; z.wasted += st.tray.length + (st.phase === 'cooking' || st.phase === 'waiting' ? 1 : 0); }
  S.cash += z.earned; S.todayEarned += z.earned; S.levelEarned = (S.levelEarned || 0) + z.earned;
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
  const wasNight = isLastShift(S.shift), shiftName = nm(SH(S.shift)), shiftLook = SH(S.shift).look;
  const sum = { day: S.day, target: L().target, levelEarned: S.levelEarned || 0, night: wasNight, shiftName, shiftLook, district: nm(z.D), earned: z.earned, tips: z.tips, served: z.served,
    walkouts: z.walkouts, wasted: z.wasted, byFood: z.byFood, wrongSauce: z.wrongSauce || 0, chase, caught, fine, cash: S.cash, today: S.todayEarned };
  S.lastShiftNote = chase ? { caught, shift: S.shift } : null;
  // advance the pointer and save, so a reload resumes at the next prep screen
  if (wasNight) {
    if (dayInLevel(S.day) === DPL || S.day >= TOTAL_DAYS) {
      const li = levelOf(S.day);
      const passed = (S.levelEarned || 0) >= C.levels[li].target;
      if (passed) { S.cash -= C.levels[li].target; S.paid = (S.paid || 0) + C.levels[li].target; } // pay this installment
      S.levelEnd = { level: li, passed, final: li === C.levels.length - 1 };
    } else { S.day++; S.shift = FIRST_SHIFT; startDay(); }
  } else S.shift = SHIFTS[SHIFTS.findIndex(x => x.key === S.shift) + 1].key;
  save();
  summary(sum);
}

function summary(r) {
  const head = r.chase ? (r.caught ? tx('被捉咗！', 'Caught!') : tx('走甩咗！', 'Got away!')) : tx('收工', 'Shift over');
  const n = (k, unit) => EN() ? String(k) : k + ' ' + unit;
  const rows = [
    [tx('賣出', 'Served'), n(r.served, '份')], [tx('收入 (連貼士)', 'Earned (with tips)'), money(r.earned)], [tx('貼士', 'Tips'), money(r.tips)],
    [tx('等到走咗嘅客', 'Customers who gave up'), r.walkouts], [tx('浪費', 'Wasted'), n(r.wasted, '份')],
  ];
  if (r.wrongSauce) rows.push([tx('落錯醬 (冇貼士)', 'Wrong sauce (no tip)'), n(r.wrongSauce, '份')]);
  const parts = Object.entries(r.byFood || {}).map(([f, v]) => nm(C.foods[f]) + ' ' + money(v));
  if (parts.length > 1) rows.splice(2, 0, [tx('每樣收入', 'By food'), parts.join(' · ')]);
  if (r.chase) {
    rows.push([tx('撞到途人', 'People bumped'), n(r.chase.bumps, '個')], [tx('被捉機會', 'Chance of being caught'), Math.round(r.chase.chance * 100) + '%']);
    if (r.chase.left.length) rows.push([tx('留低咗', 'Left behind'), r.chase.left.map(f => nm(C.foods[f])).join(tx('、', ', ')) + tx(' (今日冇得再賣)', ' (gone for today)')]);
  }
  if (r.caught) rows.push([tx('罰款', 'Fine'), money(-r.fine)], [tx('充公', 'Taken'), tx('車仔同所有裝備', 'Cart and all gear')]);
  if (r.night) rows.push([tx('今日總收入', 'Earned today'), money(r.today)]);
  const next = S.levelEnd ? tx('睇吓過唔過關', 'See if you passed') : r.night ? tx(`第 ${dayInLevel(S.day)} 日朝早`, `Day ${dayInLevel(S.day)} morning`) : tx('準備' + SH(S.shift).name, 'Get ready for ' + SH(S.shift).en.toLowerCase());
  show(`
  <section class="screen summary ${r.caught ? 'bad' : r.chase ? 'good' : ''}">
    <small>${levelDayLabel(r.day)} · ${r.shiftName} · ${esc(r.district)}</small>
    <h2>${head}</h2>
    ${r.caught ? `<p class="scene" aria-hidden="true">${ART.officer()}${ART.cart()}${ART.officer()}</p>` : r.chase ? `<p class="scene" aria-hidden="true">${ART.kid()}${ART.cart(r.chase.packed)}</p>` : ''}
    <dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${typeof v === 'number' ? v : esc(v)}</dd></div>`).join('')}</dl>
    <div class="goal"><div class="goal-bar"><i style="width:${Math.max(0, Math.min(100, r.levelEarned / r.target * 100)).toFixed(1)}%"></i></div>
      <small>${tx(`今關賣到 ${money(r.levelEarned)} / 要賣夠 ${money(r.target)}`, `Sold this level ${money(r.levelEarned)} / need ${money(r.target)}`)} · ${r.cash < 0 ? tx('欠債', 'Debt') : tx('現金', 'Cash')} ${money(r.cash)}</small></div>
    <button class="big" data-act="next">${next}</button>
  </section>`, 'is-menu ' + r.shiftLook);
}
actions.next = () => (S.ended ? ending() : prep());

function levelEnd() {
  const e = S.levelEnd, lv = C.levels[e.level];
  if (e.final) { S.ended = true; S.won = e.passed; S.levelEnd = null; save(); return ending(); }
  const nextLv = C.levels[e.level + 1];
  show(`
  <section class="screen summary ${e.passed ? 'good' : 'bad'}">
    <small>${tx(`第 ${e.level + 1} 關`, `Level ${e.level + 1}`)} · ${esc(nm(lv))}</small>
    <h2>${e.passed ? tx('過關！', 'Level cleared!') : tx('未夠數…', 'Not enough…')}</h2>
    <p class="scene" aria-hidden="true">${ART.kid()}${ART.cart(S.loadout)}</p>
    <dl>
      <div><dt>${tx('今關賣到', 'Sold this level')}</dt><dd>${money(S.levelEarned || 0)}</dd></div>
      <div><dt>${tx('今期醫藥費', 'This part of the bill')}</dt><dd>${money(lv.target)}${e.passed ? tx(' ✓ 交咗', ' ✓ paid') : ''}</dd></div>
      <div><dt>${e.passed ? tx('交完仲有', 'Left after paying') : tx('手上現金', 'Cash')}</dt><dd>${money(S.cash)}</dd></div>
      <div><dt>${tx('已交', 'Paid so far')}</dt><dd>${money(S.paid || 0)} / ${money(BILL)}</dd></div>
    </dl>
    <p class="story">${e.passed
      ? tx(`下一關：${esc(nextLv.name)}。下一期要交 ${money(nextLv.target)}。${nextLv.sauces ? '呢區啲客人會揀醬，小心落啱。' : ''}`,
          `Next level: ${esc(nextLv.en)}. The next part of the bill is ${money(nextLv.target)}.${nextLv.sauces ? ' Customers here pick their sauce, so get it right.' : ''}`)
      : tx('今關賣唔夠，交唔到呢期。重新嚟過，今次揀啱食物、地方，走鬼唔好撞人。', "You didn't sell enough to pay this part. Try the level again: pick the right foods and place, and don't bump anyone when you run.")}</p>
    <button class="big" data-act="${e.passed ? 'nextlevel' : 'retrylevel'}">${e.passed ? tx(`去第 ${e.level + 2} 關`, `Go to level ${e.level + 2}`) : tx(`重玩第 ${e.level + 1} 關`, `Replay level ${e.level + 1}`)}</button>
  </section>`, 'is-menu night');
}
actions.nextlevel = () => { S.levelEnd = null; S.day++; S.shift = FIRST_SHIFT; startDay(); save(); prep(); };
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
    <h2>${win ? tx('湊夠錢喇！', 'You raised it all!') : tx('差少少…', 'So close…')}</h2>
    <p class="scene" aria-hidden="true">${ART.person('worker', 1)}${ART.kid()}${ART.cart(['fishball', 'eggette', 'tofu', 'shark'])}</p>
    <p class="story">${win
      ? tx('你交得起醫藥費。阿爸出院嗰日，第一句就問：「架車呢？」你笑住推佢出嚟。', 'The bill is paid. The day Dad leaves hospital, the first thing he asks is "Where\'s the cart?" You wheel it out, smiling.')
      : tx('最後一期唔夠錢，醫院肯俾你哋遲啲先還。阿爸攬住你話：「你已經做得好好。」', 'You couldn\'t pay the last part, but the hospital lets you pay later. Dad hugs you: "You did so well."')}</p>
    <dl>
      <div><dt>${tx('已交醫藥費', 'Bill paid')}</dt><dd>${money(S.paid || 0)} / ${money(BILL)}</dd></div>
      <div><dt>${tx('手上仲有', 'Cash left')}</dt><dd>${money(S.cash)}</dd></div>
      <div><dt>${tx('總共賣出', 'Total served')}</dt><dd>${S.totals.served}${tx(' 份', '')}</dd></div>
      <div><dt>${tx('走鬼走得甩', 'Escapes')}</dt><dd>${S.totals.escaped}${tx(' 次', '')}</dd></div>
      <div><dt>${tx('被捉', 'Times caught')}</dt><dd>${S.totals.caught}${tx(' 次', '')}</dd></div>
    </dl>
    ${win ? '' : `<button class="big" data-act="retrylevel">${tx(`重玩第 ${C.levels.length} 關`, `Replay level ${C.levels.length}`)}</button>`}
    <button class="${win ? 'big' : 'ghost'}" data-act="restart">${tx('由第 1 關再嚟', 'Start again from level 1')}</button>
  </section>`, 'is-menu night');
}
actions.restart = () => { clearSave(); newRun(); save(); prep(); };

// ---------- debug (?debug, or tap the title 5 times) ----------
function debugPanel() {
  return `<details class="debug"><summary>🐞 Debug</summary>
    <div class="dbg-row"><button data-act="dbgcash" data-arg="1000">+$1000</button><button data-act="dbgcash" data-arg="-1000">-$1000</button>
    <button data-act="dbgday" data-arg="1">${tx('下一日', 'Next day')}</button><button data-act="dbgall">${tx('全部解鎖', 'Unlock all')}</button></div>
    <small>${tx('開檔後頂部有「走鬼」掣，即刻觸發走鬼。', 'During a shift, the Raid button at the top starts a 走鬼 at once.')}</small></details>`;
}
actions.dbgcash = n => { if (!S) return; S.cash += +n; save(); prep(); };
actions.dbgday = () => { if (!S) return; if (S.day < TOTAL_DAYS) { S.levelEnd = null; S.day++; S.shift = FIRST_SHIFT; startDay(); } save(); prep(); };
actions.dbgall = () => { if (!S) return; S.allDistricts = true; for (const f of FOODS) { S.known[f] = true; S.gear[f].owned = true; } S.hasCart = true; save(); prep(); };

window.addEventListener('keydown', e => { if (e.key === 'Escape' && document.querySelector('.howto')) title(); });
title();
})();
