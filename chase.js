// 搵兩餐 — the 走鬼 chase: a 3-lane runner on a canvas.
// HK_CHASE.start(container, { weight, packed, district, night, onDone })
// returns a stop() function. onDone({ bumps, chance, caught }).
(() => {
'use strict';
const C = window.CONFIG;
// Pedestrian sprites: drawn people (art.js) plus delivery trolleys.
const PEOPLE = () => {
  const A = window.ART, list = [];
  for (const k of A.KINDS) for (let s = 0; s < 2; s++) list.push(A.img(A.person(k, s)));
  list.push(A.img(A.trolley()), A.img(A.trolley()));
  return list;
};

function start(root, opts) {
  const K = C.chase, sfx = window.HK_SFX || {}, tx = opts.tx || ((zh) => zh);
  const slow = opts.slow || 1, LV = opts.level || { speed: 1, crowd: 1 };
  // 臭豆腐 / 碗仔翅 make the cart slower: longer run, slower lane changes
  const duration = (K.baseSeconds + K.perWeight * opts.weight) * slow;
  const switchTime = (K.switchBase + K.switchPerWeight * opts.weight) * slow;
  const scroll = K.speed * LV.speed;
  root.innerHTML = `
    <div class="chase-hud">
      <div><b>${tx('走鬼！', '走鬼! Run!')}</b><small>${tx('避開途人，衝去後巷', 'Dodge people, get to the back alley')}${slow > 1 ? tx(' · 車重推得慢', ' · heavy cart, slow going') : ''}</small></div>
      <div class="bumps"><b id="bumps">0</b><small>${tx('撞到', 'Bumped')}</small></div>
      <div class="dist"><i id="distbar"></i><span>${tx('後巷', 'Alley')}</span></div>
    </div>
    <canvas id="chaseCanvas" aria-label="${tx('走鬼：三條線，用左右避開途人', 'Chase: three lanes, use left and right to dodge people')}"></canvas>
    <div class="chase-ctrl">
      <button class="lane-btn" data-dir="-1" aria-label="${tx('向左', 'Left')}">◀</button>
      <button class="lane-btn" data-dir="1" aria-label="${tx('向右', 'Right')}">▶</button>
    </div>
    <div class="chase-result" id="chaseResult" hidden></div>`;
  const cv = root.querySelector('canvas'), ctx = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1;
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  };
  resize();
  const ro = new ResizeObserver(resize); ro.observe(cv);

  const A = window.ART, peeps = PEOPLE(), kidImg = A.img(A.kid()), copImg = A.img(A.officer()), cartImg = A.img(A.cart(opts.packed));
  let lane = 1, x = 1, t = 0, bumps = 0, spawnT = 0.6, shake = 0, done = false, lastDouble = false;
  const obs = [], deco = [];
  for (let i = 0; i < 8; i++) deco.push(newSign(i / 8));
  function newSign(y) {
    const signs = opts.district.signs;
    return { y, side: Math.random() < 0.5 ? 0 : 1, text: signs[Math.floor(Math.random() * signs.length)],
      hue: [350, 45, 190, 300, 120][Math.floor(Math.random() * 5)],
      rate: 0.3 + Math.random() * 0.5, phase: Math.random() };
  }
  const move = d => { if (done) return; lane = Math.max(0, Math.min(2, lane + d)); sfx.tap && sfx.tap(); };
  const onBtn = e => { const b = e.target.closest('[data-dir]'); if (!b) return; e.preventDefault(); move(+b.dataset.dir); };
  const onKey = e => {
    if (done) return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); move(-1); }
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); move(1); }
  };
  root.addEventListener('pointerdown', onBtn);
  window.addEventListener('keydown', onKey);

  const laneX = l => W / 2 + (l - 1) * Math.min(W * 0.3, 150);
  const playerY = () => H * 0.74;
  const bumpsEl = root.querySelector('#bumps'), distEl = root.querySelector('#distbar');

  function update(dt) {
    t += dt;
    // lane movement: heavier cart = slower switch
    const step = dt / switchTime;
    if (Math.abs(lane - x) <= step) x = lane; else x += Math.sign(lane - x) * step;
    // spawn rows of people, never blocking all three lanes
    spawnT -= dt;
    if (spawnT <= 0 && t < duration - 1.4) {
      spawnT = K.spawnEvery / LV.crowd * (0.75 + Math.random() * 0.5);
      // never two double rows back to back, so a clean run is always possible
      const dbl = !lastDouble && Math.random() < K.doubleRow; lastDouble = dbl;
      const lanes = [0, 1, 2].sort(() => Math.random() - 0.5).slice(0, dbl ? 2 : 1);
      for (const l of lanes) obs.push({ lane: l, y: -0.08, img: peeps[Math.floor(Math.random() * peeps.length)], hit: false });
    }
    const v = scroll * dt;
    for (const o of obs) o.y += v;
    for (const d of deco) { d.y += v; if (d.y > 1.1) Object.assign(d, newSign(-0.1)); }
    while (obs.length && obs[0].y > 1.15) obs.shift();
    // collisions
    const py = playerY() / H, px = x;
    for (const o of obs) {
      if (o.hit) continue;
      if (Math.abs(o.y - py) < 0.045 && Math.abs(o.lane - px) < 0.55) {
        o.hit = true; bumps++; shake = 0.25; sfx.bump && sfx.bump();
        if (navigator.vibrate) try { navigator.vibrate(60); } catch (e) {}
        bumpsEl.textContent = bumps;
      }
    }
    shake = Math.max(0, shake - dt);
    distEl.style.width = Math.min(100, t / duration * 100) + '%';
    if (t >= duration) finish();
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sx = shake > 0 ? (Math.random() - 0.5) * 10 : 0;
    ctx.translate(sx, 0);
    // street
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, opts.night ? '#0b0f1c' : '#2a2f3d'); g.addColorStop(1, opts.night ? '#1a2033' : '#454b5c');
    ctx.fillStyle = g; ctx.fillRect(-10, 0, W + 20, H);
    const lw = Math.min(W * 0.3, 150), left = laneX(0) - lw / 2, right = laneX(2) + lw / 2;
    // shop fronts on both sides with neon signs
    ctx.fillStyle = opts.night ? '#151a2b' : '#3a3546';
    ctx.fillRect(-10, 0, left + 10, H); ctx.fillRect(right, 0, W - right + 10, H);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const d of deco) {
      const sw = Math.max(26, left - 8), cx = d.side ? right + (W - right) / 2 : left / 2;
      if (sw < 20) continue;
      const y = d.y * H;
      // neon flicker: each sign blinks off briefly at its own rhythm
      const ph = (t * d.rate + d.phase) % 1, off = ph < 0.06 || (ph > 0.1 && ph < 0.13);
      ctx.save();
      if (off) ctx.globalAlpha = 0.25;
      ctx.shadowColor = `hsl(${d.hue} 100% 60%)`; ctx.shadowBlur = opts.night ? 14 : 4;
      ctx.strokeStyle = `hsl(${d.hue} 100% ${opts.night ? 62 : 55}%)`; ctx.lineWidth = 2;
      const bw = Math.min(sw - 8, 26 + d.text.length * 14);
      ctx.strokeRect(cx - bw / 2, y - 16, bw, 32);
      ctx.fillStyle = `hsl(${d.hue} 100% ${opts.night ? 70 : 62}%)`;
      ctx.font = `900 ${Math.min(18, bw / d.text.length)}px "Noto Sans HK", sans-serif`;
      ctx.fillText(d.text, cx, y);
      ctx.restore();
    }
    // lane dashes
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 3; ctx.setLineDash([22, 26]);
    ctx.lineDashOffset = -(t * scroll * H) % 48;
    for (const l of [0.5, 1.5]) { const lx = laneX(l); ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx, H); ctx.stroke(); }
    ctx.setLineDash([]);
    // alley at the end
    const remain = duration - t;
    if (remain < 2.2) {
      const ay = (1 - remain / 2.2) * H * 0.55 - 40;
      ctx.fillStyle = '#05070c'; ctx.fillRect(left, ay - 60, right - left, 70);
      ctx.fillStyle = '#ffd23f'; ctx.font = '900 22px "Noto Sans HK", sans-serif'; ctx.fillText(tx('後巷 → 安全', 'Alley → safe'), W / 2, ay - 25);
    }
    // pedestrians
    const fs = Math.min(46, lw * 0.42);
    const sprite = (im, cx, cy, h) => { if (im.complete && im.naturalWidth) { const w = h * im.naturalWidth / im.naturalHeight; ctx.drawImage(im, cx - w / 2, cy - h / 2, w, h); } };
    for (const o of obs) {
      ctx.globalAlpha = o.hit ? 0.45 : 1;
      sprite(o.img, laneX(o.lane), o.y * H, fs * 1.5);
      if (o.hit && o.y * H < playerY() + 60) { ctx.font = '700 15px "Noto Sans HK", sans-serif'; ctx.fillStyle = '#ff6b6b'; ctx.fillText(tx('哎呀！', 'Oof!'), laneX(o.lane), o.y * H - fs * 0.9); }
    }
    ctx.globalAlpha = 1;
    // the cart: weight shows as a bigger, lower box with the packed foods on it
    const px = laneX(x), py = playerY();
    // heavier cart = drawn bigger
    const cw = Math.min(lw * 0.95, 62 + opts.weight * 6);
    sprite(cartImg, px, py, cw * 50 / 80);
    sprite(kidImg, px, py + cw * 0.42, fs * 1.3);
    // officers behind, closer with every bump
    const gap = Math.max(0, 1 - bumps * 0.22);
    const oy = Math.min(H - fs * 0.5, H + 10 - (1 - gap) * H * 0.12);
    sprite(copImg, laneX(0.6), oy, fs * 1.4);
    sprite(copImg, laneX(1.4), oy + 8, fs * 1.4);
  }

  function finish() {
    if (done) return; done = true;
    const chance = bumps === 0 ? 0 : Math.min(K.maxCatch, bumps * K.catchPerBump);
    const caught = bumps > 0 && Math.random() < chance;
    const box = root.querySelector('#chaseResult');
    box.hidden = false;
    box.innerHTML = `<b>${bumps === 0 ? tx('一個都冇撞到！', 'Not a single bump!') : tx(`撞到 ${bumps} 個人`, `Bumped ${bumps} ${bumps === 1 ? 'person' : 'people'}`)}</b>
      <p>${tx('被捉機會', 'Chance of being caught')} ${Math.round(chance * 100)}%</p><p class="roll" id="roll">…</p>`;
    setTimeout(() => {
      const r = root.querySelector('#roll'); if (!r) return;
      r.textContent = caught ? tx('「企喺度！」被捉咗', '"Stop right there!" Caught') : tx('走甩咗！', 'Got away!');
      r.className = 'roll ' + (caught ? 'bad' : 'good');
      const btn = document.createElement('button');
      btn.className = 'big'; btn.textContent = tx('繼續', 'Continue');
      btn.addEventListener('click', () => { stop(); opts.onDone({ bumps, chance, caught }); });
      box.appendChild(btn); btn.focus();
    }, 900);
  }

  let last = performance.now(), raf = 0, alive = true;
  const frame = now => {
    if (!alive) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!done) update(dt);
    if (W && H) draw();
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  function stop() {
    alive = false; cancelAnimationFrame(raf); ro.disconnect();
    window.removeEventListener('keydown', onKey); root.removeEventListener('pointerdown', onBtn);
  }
  return stop;
}

window.HK_CHASE = { start };
})();
