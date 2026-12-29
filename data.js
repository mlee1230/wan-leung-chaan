// 搵兩餐 — every tunable number lives here.
// All of these are guesses ([tune]). Change them freely; nothing else in the
// game hard-codes a price, time or chance.
window.CONFIG = {
  daysPerLevel: 3,         // each level is this many days...
  shifts: [                // ...and every day has these shifts, in order
    { key: 'afternoon', name: '下晝', en: 'Afternoon', look: 'day', risk: 1, crowd: 'afternoon' },
    // A third shift can go in between, e.g.
    // { key: 'evening', name: '晚飯', en: 'Dinner', look: 'dusk', risk: 1, crowd: 'evening' },
    { key: 'night', name: '夜晚', en: 'Night', look: 'night', risk: 1.1, crowd: 'night' },
  ],
  startCash: 600,          // HK$ at the start of Day 1
  shiftSeconds: 32,        // default shift length (levels can set their own)
  queueSlots: 4,           // customers that can wait at the cart at once
  walkInSeconds: 0.8,      // a customer walks up to the cart before ordering
  // People walking past in the background.
  street: { maxWalkers: 8, every: [0.7, 1.6], speed: [7, 13] }, // speed in % of width per second
  trayMax: 3,              // finished portions a station can hold
  cartBaseWeight: 1,       // weight of the empty cart in the chase
  secondHandGearFactor: 0.5, // second-hand gear costs this share of the new price...
  secondHandSlow: 1.3,       // ...but its timed steps take this much longer
  repStart: 50,            // reputation (0-100) per district
  repWalkout: -4,
  repServe: 1,

  // Levels: one district each, unlocked in order. `target` is this level's
  // installment of Dad's hospital bill: sell at least that much during the
  // level and it is paid at the end. Miss it and you replay the level.
  // The whole bill is the sum of all targets.
  // `sauces`: weights for the sauce customers ask for on 魚蛋 / 臭豆腐
  // (null = they don't mind). `chase`: multipliers on chase speed and crowding.
  // `shiftSeconds` / `spawnMult`: shift length and customer rate for the level
  // (sauce levels get longer, calmer shifts).
  // `fine` and `cart`: what getting caught costs in that level (fine, then a
  // second-hand cart). Kept small early so one catch doesn't end level 1.
  levels: [
    { name: '深水埗', en: 'Sham Shui Po', district: 'ssp', target: 450, fine: 300, cart: 200, sauces: null, shiftSeconds: 32, spawnMult: 1,
      chase: { speed: 1, crowd: 1 } },
    { name: '旺角', en: 'Mong Kok', district: 'mk', target: 900, fine: 700, cart: 400, sauces: { hot: 3, sweet: 3, both: 1 }, shiftSeconds: 48, spawnMult: 0.75,
      chase: { speed: 1.1, crowd: 1.15 } },
    { name: '尖沙咀', en: 'Tsim Sha Tsui', district: 'tst', target: 1300, fine: 1000, cart: 500, sauces: { hot: 3, sweet: 3, both: 3, plain: 1 }, shiftSeconds: 48, spawnMult: 0.75,
      chase: { speed: 1.2, crowd: 1.3 } },
    { name: '銅鑼灣', en: 'Causeway Bay', district: 'cwb', target: 1700, fine: 1200, cart: 600, sauces: { hot: 2, sweet: 2, both: 4, plain: 2 }, shiftSeconds: 48, spawnMult: 0.75,
      chase: { speed: 1.3, crowd: 1.45 } },
  ],
  sauceNames: { hot: '辣醬', sweet: '甜醬', both: '辣+甜', plain: '走醬', any: '' },
  sauceNamesEn: { hot: 'Hot sauce', sweet: 'Hoisin', both: 'Hot + hoisin', plain: 'No sauce', any: '' },

  // Customers walking past: one every `spawnEvery` seconds (randomised),
  // sped up by the district's `busy` and the weather's `spawn`.
  spawnEvery: 1.15,
  // Chance a passer-by stops = stopBase + stopFromMenu * (share of what they
  // like that is on your cart). More foods loaded = more customers stop.
  stopBase: 0.35,
  stopFromMenu: 0.65,
  tipFast: 4,              // tip for serving in the first half of patience
  tipFavourite: 4,         // extra tip for serving a type its favourite food
  tipRightSauce: 4,        // extra tip for getting a sauce order right (wrong sauce = no tip at all)
  wrongSaucePause: 1,      // each wrong sauce adds this many seconds before the next customer...
  wrongSaucePauseMax: 5,   // ...up to this much; resets every shift

  foods: {
    fishball: {
      name: '魚蛋', en: 'Fish balls', price: 12, stock: 80, weight: 1, gear: 200,
      learnDay: 1, startOwned: true,
      // Fish balls wait in a pot of soup: skewer them, then sauce them.
      // time = seconds the step runs on its own after you tap it (0 = instant)
      // burn = seconds you have, after the step finishes, to tap the next one
      // sauce = this step is where you add 辣醬 / 甜醬
      steps: [
        { label: '串', en: 'Skewer', time: 0 },
        { label: '醬', en: 'Sauce', time: 0, sauce: true },
      ],
    },
    eggette: {
      name: '雞蛋仔', en: 'Egg waffle', price: 20, stock: 100, weight: 2, gear: 600,
      learnDay: 2,
      steps: [
        { label: '倒漿', en: 'Pour', time: 0 },
        { label: '合模', en: 'Close', time: 1, burn: 2.5 },   // the timed flip
        { label: '反轉', en: 'Flip', time: 1.25, burn: 5 },
        { label: '倒出', en: 'Turn out', time: 0 },
      ],
    },
    tofu: {
      name: '臭豆腐', en: 'Stinky tofu', price: 28, stock: 120, weight: 2, gear: 1000,
      learnDay: 4,
      riskMult: 1.25,      // the smell brings complaints: raises 走鬼 chance
      chaseSlow: 1.25,     // hot fryer on board: slower cart in the chase
      steps: [
        { label: '炸', en: 'Fry', time: 1.5, burn: 5 },
        { label: '瀝油', en: 'Drain', time: 0.5 },
        { label: '醬', en: 'Sauce', time: 0, sauce: true },
      ],
    },
    shark: {
      name: '碗仔翅', en: 'Faux shark fin soup', price: 36, stock: 160, weight: 3, gear: 1600,
      learnDay: 7,
      chaseSlow: 1.4,      // a big pot of soup: the slowest cart
      steps: [
        { label: '舀', en: 'Ladle', time: 0 },
        { label: '醋+胡椒', en: 'Vinegar', time: 0 },
      ],
      pot: { start: 80, drain: 3.5, tap: 22, min: 40 }, // keep the pot hot
    },
  },

  customers: {
    student: { name: '學生', en: 'Student', patience: 11, tipMult: 1, fav: 'fishball',
      prefs: { fishball: 6, eggette: 2, tofu: 0, shark: 0.5 } },
    tourist: { name: '遊客', en: 'Tourist', patience: 15, tipMult: 2, fav: 'eggette',
      prefs: { fishball: 3, eggette: 6, tofu: 0, shark: 1 } },
    elder:   { name: '阿伯阿婆', en: 'Old folks', patience: 20, tipMult: 1, fav: 'shark',
      prefs: { fishball: 5, eggette: 1, tofu: 7, shark: 5 } },
    night:   { name: 'MK仔', en: 'MK kid', patience: 15, tipMult: 1.5, fav: 'tofu',
      prefs: { fishball: 4, eggette: 1, tofu: 9, shark: 4 } },
  },

  // A district opens with the level that names it.
  districts: {
    ssp: { name: '深水埗', en: 'Sham Shui Po', risk: 0.04, busy: 1.0, shark: 1.3,
      blurb: '阿伯阿婆多，食環少', blurbEn: 'Lots of old folks, few inspectors',
      signs: ['押', '藥房', '電器', '粥麵'],
      crowd: { afternoon: { elder: 4, student: 4 }, evening: { elder: 4, student: 2, night: 1 }, night: { elder: 3, night: 2, student: 2 } } },
    mk:  { name: '旺角', en: 'Mong Kok', risk: 0.08, busy: 1.25, shark: 1.0,
      blurb: '放學學生多，夜晚 MK仔', blurbEn: 'Students after school, MK kids at night',
      signs: ['波鞋', '手袋', '麻雀', '涼茶'],
      crowd: { afternoon: { student: 5, elder: 2, tourist: 1 }, evening: { student: 3, night: 3, tourist: 1 }, night: { night: 6, student: 1 } } },
    tst: { name: '尖沙咀', en: 'Tsim Sha Tsui', risk: 0.11, busy: 1.3, shark: 0.6,
      blurb: '遊客最多，食環好密', blurbEn: 'Most tourists, inspectors everywhere',
      signs: ['找換', '金行', '酒店', '影相'],
      crowd: { afternoon: { tourist: 6, student: 1 }, evening: { tourist: 5, night: 1, elder: 1 }, night: { tourist: 3, night: 2 } } },
    cwb: { name: '銅鑼灣', en: 'Causeway Bay', risk: 0.13, busy: 1.45, shark: 1.2,
      blurb: '夜晚人山人海，制服都多', blurbEn: 'Packed at night, lots of uniforms',
      signs: ['波鋪', '卡拉OK', '燒味', '百貨'],
      crowd: { afternoon: { tourist: 2, student: 2, elder: 1, night: 1 }, evening: { tourist: 3, night: 3, student: 1 }, night: { night: 7, tourist: 1 } } },
  },

  // 走鬼 is rare now: chance per shift = district.risk * weather.risk (bad weather lowers it)
  // * shift.risk (* 臭豆腐 riskMult if loaded).
  zgWindow: [0.25, 0.85],  // when in the shift it can happen (share of shift)

  weather: {
    fine: { name: '天晴', en: 'Fine', weight: 4, spawn: 1, patience: 1, risk: 1, food: {} },
    hot:  { name: '炎熱', en: 'Very hot', weight: 2, spawn: 1, patience: 0.9, risk: 0.8,
      food: { shark: 0.25, fishball: 1.3, eggette: 1.3 } },
    cold: { name: '寒冷', en: 'Cold', weight: 2, spawn: 1, patience: 1, risk: 0.6,
      food: { shark: 2.2 }, potDrain: 1.5 },
    rain: { name: '有雨', en: 'Rain', weight: 2, spawn: 0.7, patience: 0.8, risk: 0.3, food: {} },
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
