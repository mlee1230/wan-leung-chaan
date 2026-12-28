// 搵兩餐 — every tunable number lives here.
// All of these are guesses ([tune]). Change them freely; nothing else in the
// game hard-codes a price, time or chance.
window.CONFIG = {
  daysPerLevel: 3,         // each level is this many days, two shifts a day
  startCash: 600,          // HK$ at the start of Day 1
  shiftSeconds: 75,        // length of one selling shift
  queueSlots: 4,           // customers that can wait at the cart at once
  trayMax: 3,              // finished portions a station can hold
  cartBaseWeight: 1,       // weight of the empty cart in the chase
  secondHandGearFactor: 0.5, // second-hand gear costs this share of the new price...
  secondHandSlow: 1.3,       // ...but its timed steps take this much longer
  repStart: 50,            // reputation (0-100) per district
  repWalkout: -4,
  repServe: 1,

  // Levels: one district each, unlocked in order. `target` is this level's
  // installment of Dad's hospital bill: at the end of the level's last day you
  // need that much cash, and it is paid. Miss it and you replay the level.
  // The whole bill is the sum of all targets.
  // `sauces`: weights for the sauce customers ask for on 魚蛋 / 臭豆腐
  // (null = they don't mind). `chase`: multipliers on chase speed and crowding.
  // `fine` and `cart`: what getting caught costs in that level (fine, then a
  // second-hand cart). Kept small early so one catch doesn't end level 1.
  levels: [
    { name: '深水埗', district: 'ssp', target: 700, fine: 300, cart: 200, sauces: null,
      chase: { speed: 1, crowd: 1 } },
    { name: '旺角', district: 'mk', target: 1500, fine: 700, cart: 400, sauces: { hot: 3, sweet: 3, both: 1 },
      chase: { speed: 1.1, crowd: 1.15 } },
    { name: '尖沙咀', district: 'tst', target: 1800, fine: 1000, cart: 500, sauces: { hot: 3, sweet: 3, both: 3, plain: 1 },
      chase: { speed: 1.2, crowd: 1.3 } },
    { name: '銅鑼灣', district: 'cwb', target: 2500, fine: 1200, cart: 600, sauces: { hot: 2, sweet: 2, both: 4, plain: 2 },
      chase: { speed: 1.3, crowd: 1.45 } },
  ],
  sauceNames: { hot: '辣醬', sweet: '甜醬', both: '辣+甜', plain: '走醬', any: '' },

  // Customers walking past: one every `spawnEvery` seconds (randomised),
  // sped up by the district's `busy` and the weather's `spawn`.
  spawnEvery: 2.3,
  // Chance a passer-by stops = stopBase + stopFromMenu * (share of what they
  // like that is on your cart). More foods loaded = more customers stop.
  stopBase: 0.35,
  stopFromMenu: 0.65,
  tipFast: 4,              // tip for serving in the first half of patience
  tipFavourite: 4,         // extra tip for serving a type its favourite food

  foods: {
    fishball: {
      name: '魚蛋', emoji: '🍢', price: 12, stock: 80, weight: 1, gear: 200,
      learnDay: 1, startOwned: true,
      // Fish balls wait in a pot of soup: skewer them, then sauce them.
      // time = seconds the step runs on its own after you tap it (0 = instant)
      // burn = seconds you have, after the step finishes, to tap the next one
      // sauce = this step is where you add 辣醬 / 甜醬
      steps: [
        { label: '串', time: 0 },
        { label: '醬', time: 0, sauce: true },
      ],
    },
    eggette: {
      name: '雞蛋仔', emoji: '🧇', price: 20, stock: 100, weight: 2, gear: 600,
      learnDay: 2,
      steps: [
        { label: '倒漿', time: 0 },
        { label: '合模', time: 2, burn: 2.5 },   // the timed flip
        { label: '反轉', time: 2.5, burn: 5 },
        { label: '倒出', time: 0 },
      ],
    },
    tofu: {
      name: '臭豆腐', emoji: '🟫', price: 28, stock: 120, weight: 2, gear: 1000,
      learnDay: 4,
      riskMult: 1.25,      // the smell brings complaints: raises 走鬼 chance
      chaseSlow: 1.25,     // hot fryer on board: slower cart in the chase
      steps: [
        { label: '炸', time: 3, burn: 5 },
        { label: '瀝油', time: 1 },
        { label: '醬', time: 0, sauce: true },
      ],
    },
    shark: {
      name: '碗仔翅', emoji: '🍲', price: 36, stock: 160, weight: 3, gear: 1600,
      learnDay: 7,
      chaseSlow: 1.4,      // a big pot of soup: the slowest cart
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
    tourist: { name: '遊客', emoji: '🤳', patience: 15, tipMult: 2, fav: 'eggette',
      prefs: { fishball: 3, eggette: 6, tofu: 0, shark: 1 } },
    elder:   { name: '阿伯阿婆', emoji: '👵', patience: 20, tipMult: 1, fav: 'shark',
      prefs: { fishball: 5, eggette: 1, tofu: 4, shark: 5 } },
    night:   { name: 'MK仔', emoji: '🧑‍🎤', patience: 15, tipMult: 1.5, fav: 'tofu',
      prefs: { fishball: 4, eggette: 1, tofu: 5, shark: 4 } },
  },

  // A district opens with the level that names it.
  districts: {
    ssp: { name: '深水埗', risk: 0.15, busy: 1.0, shark: 1.3,
      blurb: '阿伯阿婆多，食環少',
      signs: ['押', '藥房', '電器', '粥麵'], shopIcons: ['💍', '💊', '📻', '🍜'],
      crowd: { afternoon: { elder: 4, student: 4 }, night: { elder: 3, night: 2, student: 2 } } },
    mk:  { name: '旺角', risk: 0.4, busy: 1.25, shark: 1.0,
      blurb: '放學學生多，夜晚 MK仔',
      signs: ['波鞋', '手袋', '麻雀', '涼茶'], shopIcons: ['👟', '👜', '🀄', '🍵'],
      crowd: { afternoon: { student: 6, elder: 1, tourist: 1 }, night: { night: 5, student: 1 } } },
    tst: { name: '尖沙咀', risk: 0.55, busy: 1.3, shark: 0.6,
      blurb: '遊客最多，食環好密',
      signs: ['找換', '金行', '酒店', '影相'], shopIcons: ['💱', '💎', '🛎️', '📷'],
      crowd: { afternoon: { tourist: 6, student: 1 }, night: { tourist: 3, night: 2 } } },
    cwb: { name: '銅鑼灣', risk: 0.6, busy: 1.45, shark: 1.2,
      blurb: '夜晚人山人海，制服都多',
      signs: ['波鋪', '卡拉OK', '燒味', '百貨'], shopIcons: ['⚽', '🎤', '🍖', '🛍️'],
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
    // each packed food's chaseSlow multiplies lane-change time and chase length
    spawnEvery: 0.72,      // seconds between rows of pedestrians (÷ level crowd)
    doubleRow: 0.3,        // chance a row blocks two lanes instead of one
    speed: 0.55,           // street scroll speed, screen heights per second (× level speed)
    catchPerBump: 0.2,     // each person you hit adds this to the catch chance
    maxCatch: 0.9,         // zero bumps is always an escape
  },
};
