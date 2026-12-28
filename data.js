// 搵兩餐 — every tunable number lives here.
// All of these are first guesses from the design doc ([tune]). Change them
// freely; nothing else in the game hard-codes a price, time or chance.
window.CONFIG = {
  days: 14,
  startCash: 300,          // HK$ at the start of Day 1
  target: 5000,            // HK$ needed at the end of Day 14 (Dad's hospital bill)
  shiftSeconds: 120,       // length of one selling shift
  queueSlots: 4,           // customers that can wait at the cart at once
  trayMax: 3,              // finished portions a station can hold
  cartBaseWeight: 1,       // weight of the empty cart in the chase
  secondHandCart: 400,     // cost of a replacement cart after being caught
  secondHandGearFactor: 0.5, // second-hand gear costs this share of the new price...
  secondHandSlow: 1.3,       // ...but its timed steps take this much longer
  fine: 1000,              // HK$ fine when caught
  repStart: 50,            // reputation (0-100) per district
  repWalkout: -4,
  repServe: 1,

  // Customers walking past: one every `spawnEvery` seconds (randomised),
  // sped up by the district's `busy` and the weather's `spawn`.
  spawnEvery: 3.4,
  // Chance a passer-by stops = stopBase + stopFromMenu * (share of what they
  // like that is on your cart). More foods loaded = more customers stop.
  stopBase: 0.35,
  stopFromMenu: 0.65,
  tipFast: 2,              // tip for serving in the first half of patience
  tipFavourite: 2,         // extra tip for serving a type its favourite food

  foods: {
    fishball: {
      name: '魚蛋', emoji: '🍢', price: 6, stock: 40, weight: 1, gear: 100,
      learnDay: 1, startOwned: true,
      // time = seconds the step runs on its own after you tap it (0 = instant)
      // burn = seconds you have, after the step finishes, to tap the next one
      steps: [
        { label: '炸', time: 2.5, burn: 6 },
        { label: '串+醬', time: 0 },
      ],
    },
    eggette: {
      name: '雞蛋仔', emoji: '🧇', price: 10, stock: 50, weight: 2, gear: 300,
      learnDay: 2,
      steps: [
        { label: '倒漿', time: 0 },
        { label: '合模', time: 2, burn: 2.5 },   // the timed flip
        { label: '反轉', time: 2.5, burn: 5 },
        { label: '倒出', time: 0 },
      ],
    },
    tofu: {
      name: '臭豆腐', emoji: '🟫', price: 14, stock: 60, weight: 2, gear: 500,
      learnDay: 5,
      riskMult: 1.25,      // the smell brings complaints: raises 走鬼 chance
      steps: [
        { label: '炸', time: 3, burn: 5 },
        { label: '瀝油', time: 1 },
        { label: '淋醬', time: 0 },
      ],
    },
    shark: {
      name: '碗仔翅', emoji: '🍲', price: 18, stock: 80, weight: 3, gear: 800,
      learnDay: 8,
      steps: [
        { label: '舀', time: 0 },
        { label: '醋+胡椒', time: 0 },
      ],
      pot: { start: 80, drain: 3.5, tap: 22, min: 40 }, // keep the pot hot
    },
  },

  customers: {
    student: { name: '學生', emoji: '🧑‍🎓', patience: 11, tipMult: 1, fav: 'fishball',
      prefs: { fishball: 6, eggette: 2, tofu: 0, shark: 0.5 } },
    tourist: { name: '遊客', emoji: '🤳', patience: 16, tipMult: 2, fav: 'eggette',
      prefs: { fishball: 2, eggette: 6, tofu: 0, shark: 1 } },
    elder:   { name: '阿伯阿婆', emoji: '👵', patience: 22, tipMult: 1, fav: 'shark',
      prefs: { fishball: 2, eggette: 1, tofu: 4, shark: 5 } },
    night:   { name: '夜貓子', emoji: '🧑‍🎤', patience: 16, tipMult: 1.5, fav: 'tofu',
      prefs: { fishball: 2, eggette: 1, tofu: 5, shark: 4 } },
  },

  districts: {
    ssp: { name: '深水埗', unlockDay: 1, risk: 0.2, busy: 1.0, shark: 1.3,
      blurb: '阿伯阿婆多，食環少',
      signs: ['押', '藥房', '鴨寮街', '粥麵'],
      crowd: { afternoon: { elder: 6, student: 1 }, night: { elder: 4, night: 2 } } },
    mk:  { name: '旺角', unlockDay: 3, risk: 0.4, busy: 1.25, shark: 1.0,
      blurb: '放學學生多，夜晚夜貓子',
      signs: ['波鞋街', '女人街', '麻雀', '涼茶'],
      crowd: { afternoon: { student: 6, elder: 1, tourist: 1 }, night: { night: 5, student: 1 } } },
    tst: { name: '尖沙咀', unlockDay: 6, risk: 0.55, busy: 1.3, shark: 0.6,
      blurb: '遊客最多，食環好密',
      signs: ['找換', '金行', '酒店', '影相'],
      crowd: { afternoon: { tourist: 6, student: 1 }, night: { tourist: 3, night: 2 } } },
    cwb: { name: '銅鑼灣', unlockDay: 9, risk: 0.6, busy: 1.45, shark: 1.2,
      blurb: '夜晚人山人海，制服都多',
      signs: ['時代', '卡拉OK', '燒味', '百貨'],
      crowd: { afternoon: { tourist: 2, student: 2, elder: 1, night: 1 }, night: { night: 7, tourist: 1 } } },
  },

  // Chance per shift that 食環 shows up = district.risk * weather.risk
  // (* 臭豆腐 riskMult if loaded). Night shifts use nightRisk.
  nightRisk: 1.1,
  zgWindow: [0.25, 0.85],  // when in the shift it can happen (share of shift)

  weather: {
    fine: { name: '天晴', icon: '☀️', weight: 4, spawn: 1, patience: 1, risk: 1, food: {} },
    hot:  { name: '炎熱', icon: '🥵', weight: 2, spawn: 1, patience: 0.9, risk: 1,
      food: { shark: 0.25, fishball: 1.3, eggette: 1.3 } },
    cold: { name: '寒冷', icon: '🥶', weight: 2, spawn: 1, patience: 1, risk: 1,
      food: { shark: 2.2 }, potDrain: 1.5 },
    rain: { name: '有雨', icon: '🌧️', weight: 2, spawn: 0.7, patience: 0.8, risk: 0.5, food: {} },
  },
  forecastAccuracy: 0.8,   // chance the 天文台 forecast is right

  packSeconds: 4,          // time to throw foods into the cart when 走鬼 hits
  chase: {
    baseSeconds: 11,       // chase length with an empty cart...
    perWeight: 1.2,        // ...plus this much per unit of cart weight
    switchBase: 0.07,      // seconds to change lane with an empty cart...
    switchPerWeight: 0.035,// ...plus this per unit of weight (heavier = slower)
    spawnEvery: 0.72,      // seconds between rows of pedestrians
    doubleRow: 0.3,        // chance a row blocks two lanes instead of one
    speed: 0.55,           // street scroll speed, in screen heights per second
    catchPerBump: 0.2,     // each person you hit adds this to the catch chance
    maxCatch: 0.9,         // zero bumps is always an escape
  },
};
