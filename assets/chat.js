/* Healthy Hut chat assistant: rule-based, runs entirely in the browser (no external AI, no API keys).
   Knowledge lives in assets/chat-knowledge.js. This file holds the matching engine and the chat window. */
(function (root) {
'use strict';
var KB = root.HH_CHAT_KB || (typeof require !== 'undefined' ? require('./chat-knowledge.js') : null);
if (!KB) return;

/* ---------------------------------------------------------------- engine */
function parseKey(k) {
  var w = 1, m = k.match(/\^(\d+)$/);
  if (m) { w = +m[1]; k = k.slice(0, m.index); }
  var t = k.split(' '), pre = false, last = t[t.length - 1];
  if (/\*$/.test(last)) { pre = true; t[t.length - 1] = last.slice(0, -1); }
  return { t: t, w: w, pre: pre };
}
var GENERIC = {};
('with and millet rice meal vegetable vegetables veg curry little foxtail fruit bowl seeds dates nuts mix roasted baked steamed soup salad chutney ghee curd pepper leafy greens stuffing peanut coconut tree roti vegan kodo ragi').split(' ').forEach(function (w) { GENERIC[w] = 1; });
function dishTokens(d) {
  return d.name.toLowerCase().replace(/[^a-z ]+/g, ' ').split(/\s+/).filter(function (w) { return w.length >= 3 && !GENERIC[w]; });
}
var DISH_WORDS = {};
KB.dishes.forEach(function (d) { dishTokens(d).forEach(function (w) { DISH_WORDS[w] = 1; }); });

var INTENTS = KB.intents.map(function (it) {
  return { id: it.id, absorbs: it.absorbs || [], keys: it.keys.map(parseKey).filter(function (k) { return k.w > 0; }) };
});
INTENTS.push({ id: 'dish', absorbs: [], keys: Object.keys(DISH_WORDS).map(function (w) { return { t: [w], w: 4, pre: false }; }) });

var STOP = {}, VOCAB = {};
KB.stop.forEach(function (w) { STOP[w] = 1; });
INTENTS.forEach(function (it) { it.keys.forEach(function (k) { k.t.forEach(function (w) { if (/^[a-z]+$/.test(w)) VOCAB[w] = 1; }); }); });
var VOCABW = {};
INTENTS.forEach(function (it) { it.keys.forEach(function (k) { k.t.forEach(function (w) { if (k.w > (VOCABW[w] || 0)) VOCABW[w] = k.w; }); }); });
var VOCAB_LIST = Object.keys(VOCAB).filter(function (w) { return w.length >= 4; });
/* everyday words that must never be "corrected" into a Healthy Hut word (prime -> price, cricket -> chicken) */
var COMMON = {};
('cook cooked cooking prime minister movie movies match weather cricket game games song songs music news money name time year years week month day days night today good great bad best nice cool love like hate want need help give take make made know think tell told said talk call phone friend friends family mother father brother sister child children kids baby man woman boy girl people person home house road city town india country world water rice bread tea coffee juice pizza burger cake sweet salt oil tomato potato onion garlic fruit apple mango banana orange lemon market shop store school college office work job car bike bus train flight ticket hotel room bed book pen paper phone mobile laptop computer internet website email google facebook cricket football tennis player team won win lost lose play played running run walk sleep wake eat ate drink drank sing dance joke story picture photo video film actor star president capital france paris london america china japan student teacher doctor police court law rain sun moon star hot cold warm cool wind snow sky sea river mountain forest garden flower tree animal dog cat cow bird fish horse lion tiger').split(' ').forEach(function (w) { COMMON[w] = 1; });

function osa(a, b) {
  var la = a.length, lb = b.length, d = [], i, j;
  for (i = 0; i <= la; i++) { d[i] = [i]; }
  for (j = 1; j <= lb; j++) d[0][j] = j;
  for (i = 1; i <= la; i++) for (j = 1; j <= lb; j++) {
    var c = a[i - 1] === b[j - 1] ? 0 : 1;
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[la][lb];
}
function correct(t) {
  if (t.length < 4 || VOCAB[t] || STOP[t] || COMMON[t] || /[^a-z]/.test(t)) return t;
  var lim = t.length <= 7 ? 1 : 2, best = null, bd = 9;
  for (var i = 0; i < VOCAB_LIST.length; i++) {
    var w = VOCAB_LIST[i];
    if (Math.abs(w.length - t.length) > lim) continue;
    if (t.length <= 5 && w[0] !== t[0]) continue;
    var d = osa(t, w);
    if (d <= lim && (d < bd || (d === bd && (VOCABW[w] || 0) > (VOCABW[best] || 0)))) { best = w; bd = d; }
  }
  return best || t;
}
/* squeeze repeated letters ("heyyy", "hiii", "thanksss") when the squeezed form is a known word */
function squeeze(t) {
  if (!/(.)\1\1/.test(t)) return t;
  var s = t.replace(/(.)\1{2,}/g, '$1$1'), s1 = t.replace(/(.)\1{1,}/g, '$1');
  return VOCAB[s] ? s : (VOCAB[s1] ? s1 : s);
}
function normalise(text) {
  return String(text || '').toLowerCase().replace(/₹/g, ' rs ').replace(/[’'`]/g, '')
    .replace(/[^a-z0-9ऀ-ॿఀ-౿ ]+/g, ' ').replace(/\s+/g, ' ').trim();
}
function tokenise(text) {
  return normalise(text).split(' ').filter(Boolean).map(function (t) {
    if (/^\d{6}$/.test(t)) return 'pincode6';
    return correct(squeeze(t));
  });
}
function classify(tokens, minFirst) {
  var used = {}, picks = [];
  while (picks.length < 4) {
    var best = null;
    for (var a = 0; a < INTENTS.length; a++) {
      var it = INTENTS[a], sc = 0, pos = [];
      for (var b = 0; b < it.keys.length; b++) {
        var k = it.keys[b], n = k.t.length;
        for (var i = 0; i + n <= tokens.length; i++) {
          var ok = true;
          for (var j = 0; j < n; j++) {
            var tk = tokens[i + j];
            if (used[i + j] || !(tk === k.t[j] || (k.pre && j === n - 1 && tk.indexOf(k.t[j]) === 0))) { ok = false; break; }
          }
          if (ok) { sc += k.w; for (j = 0; j < n; j++) pos.push(i + j); }
        }
      }
      if (sc > 0 && (!best || sc > best.sc)) best = { id: it.id, sc: sc, pos: pos, absorbs: it.absorbs };
    }
    if (!best || best.sc < 2) break;
    best.pos.forEach(function (p) { used[p] = 1; });
    picks.push(best);
  }
  picks.forEach(function (p) { p.at = Math.min.apply(null, p.pos); });
  return picks.filter(function (p) {
    return !picks.some(function (q) { return q !== p && q.absorbs.indexOf(p.id) > -1; });
  }).sort(function (a, b) { return a.at - b.at; });
}
function contentWords(tokens) {
  return tokens.filter(function (t) { return !STOP[t] && !/^\d+$/.test(t) && t.length > 1; });
}

function fill(s, extra) {
  var c = KB.contact, map = { phone: c.phone, email: c.email, insta: c.instagram, kitchen: c.kitchen, fssai: c.fssai, start: KB.startMonth, gst: KB.gstPct, count: KB.dishes.length };
  for (var k in extra) map[k] = extra[k];
  return s.replace(/\{(\w+)\}/g, function (m, k) { return map[k] != null ? map[k] : m; });
}
function inr(n) { return '₹' + n.toLocaleString('en-IN'); }
function planByName(tokens) {
  return KB.plans.filter(function (p) { return tokens.indexOf(p.key) > -1 || (p.key === 'balance' && (tokens.indexOf('balanced') > -1 || tokens.indexOf('ballance') > -1)); });
}
function planLine(p) {
  return p.name + ': ' + inr(p.price) + ' per person per month, plus ' + KB.gstPct + '% GST. Includes ' + p.meals + '. 26 delivery days (Monday to Saturday), with delivery included across Hyderabad.';
}
var MEAL_MAP = { breakfast: 'Breakfast', tiffin: 'Breakfast', tiffins: 'Breakfast', nashta: 'Breakfast', naashta: 'Breakfast', lunch: 'Lunch', dopahar: 'Lunch', snack: 'Snacks', snacks: 'Snacks', evening: 'Snacks', dinner: 'Dinner' };
function mealsIn(tokens) {
  var out = [];
  tokens.forEach(function (t) { var m = MEAL_MAP[t]; if (m && out.indexOf(m) < 0) out.push(m); });
  if (tokens.join(' ').indexOf('raat ka khana') > -1 && out.indexOf('Dinner') < 0) out.push('Dinner');
  return out;
}
function milletIn(tokens) {
  var s = ' ' + tokens.join(' ') + ' ', out = [];
  if (/ ragi /.test(s)) out.push('ragi');
  if (/ foxtail /.test(s) || / korra /.test(s)) out.push('foxtail');
  if (/ kodo /.test(s) || / arikelu /.test(s)) out.push('kodo');
  if (/ little /.test(s) || / sama /.test(s) || / samalu /.test(s)) out.push('little');
  return out;
}
function dishDesc(d) {
  return d.name + ': ' + d.cat.toLowerCase() + ', ' + d.diet.toLowerCase() + '. Main allergens: ' + d.allergens.replace(/^None of the main allergens listed$/, 'none of the main allergens listed') + '.';
}
function findDishes(tokens) {
  var scored = KB.dishes.map(function (d) {
    var dt = dishTokens(d), n = 0;
    dt.forEach(function (w) { if (tokens.indexOf(w) > -1) n++; });
    return { d: d, n: n };
  }).filter(function (x) { return x.n > 0; });
  if (!scored.length) return [];
  var top = Math.max.apply(null, scored.map(function (x) { return x.n; }));
  return scored.filter(function (x) { return x.n === top; }).map(function (x) { return x.d; });
}
var ALLERGEN_TERMS = [
  { re: /peanut|groundnut/, label: 'Peanuts', match: /peanut/ },
  { re: /^(nut|nuts|cashew|almond|pistachio)$/, label: 'Tree nuts', match: /tree nuts/ },
  { re: /^(milk|dairy|lactose|ghee|curd|paneer)$/, label: 'Milk', match: /milk/ },
  { re: /sesame/, label: 'Sesame', match: /sesame/ },
  { re: /coconut/, label: 'Coconut', match: /coconut/ },
  { re: /^seeds$/, label: 'Seeds', match: /seeds/ }
];

function inRange(pin) { var n = +pin; return n >= KB.pinRange[0] && n <= KB.pinRange[1]; }
var OUTSIDE = /(bangalore|bengaluru|chennai|mumbai|delhi|pune|vijayawada|warangal|vizag|visakhapatnam|kolkata|karimnagar|nizamabad|guntur|tirupati|outstation|other city|other cities|outside hyderabad)/;

var QUICK = {
  plans: ['Compare plans', 'Join the waitlist', 'Menu'],
  price: ['Compare plans', 'Join the waitlist', 'Delivery area'],
  menu: ['Breakfast', 'Lunch', 'Snacks', 'Dinner'],
  delivery: ['Check my PIN', 'Plans & prices', 'Join the waitlist'],
  waitlist: ['Plans & prices', 'Menu']
};

/* Each handler returns { text, quick, offer, topic, start, unanswered } */
function handle(id, ctx) {
  var A = KB.answers, T = ctx.tokens, raw = ctx.raw, r = { topic: id };
  function say(key, extra) { r.text = fill(A[key], extra || {}); return r; }
  switch (id) {
    case 'greeting': case 'thanks': case 'bye': case 'ack': case 'smalltalk': case 'identity': case 'gst': case 'fssai': case 'contact':
    case 'delivery_days': case 'single_dish':
      say(id); if (id === 'greeting') r.quick = KB.defaultQuick; if (id === 'contact') r.quick = ['Join the waitlist', 'Plans & prices'];
      if (id === 'single_dish') r.quick = ['Plans & prices', 'Join the waitlist'];
      if (id === 'thanks' || id === 'bye' || id === 'ack' || id === 'smalltalk') r.topic = null;
      if (id === 'greeting') r.topic = null;
      return r;
    case 'price': case 'plan_detail': {
      var ps = planByName(T);
      if (ps.length) { r.text = ps.map(planLine).join('\n\n'); r.quick = ['Compare plans', 'Join the waitlist']; }
      else { say('plans_overview'); r.quick = QUICK.price; }
      r.topic = 'plans and prices'; return r;
    }
    case 'plans': say('plans_overview'); r.quick = QUICK.plans; r.topic = 'plans and prices'; return r;
    case 'compare': say('compare'); r.quick = ['Join the waitlist', 'Menu', 'Request a callback']; r.topic = 'plan comparison'; return r;
    case 'delivery_days': say('delivery_days_full'); r.quick = ['Pause or cancel', 'Plans & prices']; r.topic = 'delivery days'; return r;
    case 'kitchen_info': say('kitchen_info'); r.offer = true; r.quick = ['Request a callback', 'Menu']; r.topic = 'kitchen / freshness'; return r;
    case 'team_only': say('team_only'); r.offer = true; r.quick = ['Yes, ask the team', 'No thanks']; r.topic = 'other question (not answered)'; r.unanswered = raw; return r;
    case 'delivery_charge': say('delivery_included'); r.quick = QUICK.delivery; r.topic = 'delivery'; return r;
    case 'sunday': say('sunday'); r.quick = ['Request a callback', 'Plans & prices']; r.offer = true; r.topic = 'non-veg / Sunday add-on'; return r;
    case 'nonveg': say('nonveg'); r.quick = ['Request a callback', 'Plans & prices']; r.offer = true; r.topic = 'non-veg / Sunday add-on'; return r;
    case 'veg': say('veg'); r.quick = ['Menu', 'Allergens']; r.topic = 'veg / vegan'; return r;
    case 'menu': {
      var mi = milletIn(T);
      if (mi.length && !mealsIn(T).length) return handle('dish', ctx);
      var ms = mealsIn(T);
      if (ms.length) {
        r.text = ms.map(function (m) {
          var ds = KB.dishes.filter(function (d) { return d.cat === m; });
          return m + ' dishes (' + ds.length + '):\n' + ds.map(function (d) { return '• ' + d.name; }).join('\n');
        }).join('\n\n') + '\n\nDishes rotate through our monthly plans. Allergens are listed on each dish: [Menu](@menu/index.html).';
        r.quick = ['Plans & prices', 'Allergens', 'Join the waitlist'];
      } else { say('menu_general'); r.quick = QUICK.menu; }
      r.topic = 'menu'; return r;
    }
    case 'menu_day': say('menu_day'); r.quick = ['Request a callback', 'Menu']; r.offer = true; r.topic = 'menu by day'; return r;
    case 'dish': {
      var mi2 = milletIn(T), ds2 = findDishes(T);
      if (!ds2.length && mi2.length) {
        ds2 = KB.dishes.filter(function (d) { var m = d.millet.toLowerCase(); return mi2.some(function (x) { return m.indexOf(x) > -1; }); });
        r.text = 'Dishes made with ' + mi2.join(' / ') + ' millet:\n' + ds2.map(function (d) { return '• ' + d.name + ' (' + d.cat.toLowerCase() + ')'; }).join('\n') + '\n\nAll dishes rotate through our monthly plans. We do not sell single dishes.';
      } else if (ds2.length === 1) {
        r.text = dishDesc(ds2[0]) + '\n\nThis dish rotates through our monthly plans. We do not sell single dishes. [Menu](@menu/index.html)';
      } else if (ds2.length > 1 && ds2.length <= 4) {
        r.text = ds2.map(dishDesc).join('\n\n') + '\n\nThese dishes rotate through our monthly plans. We do not sell single dishes.';
      } else { return handle('menu', ctx); }
      r.quick = ['Allergens', 'Plans & prices', 'Join the waitlist']; r.topic = 'menu'; return r;
    }
    case 'allergen': {
      var terms = [];
      T.forEach(function (t) { ALLERGEN_TERMS.forEach(function (a) { if (a.re.test(t) && terms.indexOf(a) < 0) terms.push(a); }); });
      if (T.indexOf('tree') > -1 && T.indexOf('nuts') > -1 && terms.indexOf(ALLERGEN_TERMS[1]) < 0) terms.push(ALLERGEN_TERMS[1]);
      if (terms.length) {
        var parts = terms.map(function (a) {
          var ds = KB.dishes.filter(function (d) { return a.match.test(d.allergens.toLowerCase()); });
          return 'Dishes listing ' + a.label.toLowerCase() + ' as a main allergen:\n' + ds.map(function (d) { return '• ' + d.name + ' (' + d.allergens + ')'; }).join('\n');
        });
        r.text = parts.join('\n\n') + '\n\nOur kitchen handles peanuts, tree nuts, milk, sesame, coconut and seeds, so cross-contact is possible. If you have a severe allergy, please message us before ordering. I can ask the team to call you.';
      } else say('allergen');
      r.quick = ['Request a callback', 'Menu']; r.offer = true; r.topic = 'allergens'; return r;
    }
    case 'medical': say('medical'); r.quick = ['Request a callback', 'Menu']; r.offer = true; r.topic = 'health / medical (not answered)'; r.unanswered = raw; return r;
    case 'nutrition': say('nutrition'); r.quick = ['Request a callback', 'Menu']; r.offer = true; r.topic = 'nutrition (not answered)'; r.unanswered = raw; return r;
    case 'delivery_area': {
      var pm = raw.match(/(?:^|\D)(\d{6})(?:\D|$)/), s = ' ' + T.join(' ') + ' ';
      if (pm) { if (inRange(pm[1])) { say('pin_yes', { pin: pm[1] }); r.quick = ['Plans & prices', 'Join the waitlist']; } else { say('pin_no', { pin: pm[1] }); r.offer = true; r.quick = ['Request a callback', 'Plans & prices']; r.unanswered = raw; } }
      else if (OUTSIDE.test(normalise(raw))) { say('delivery_outside'); r.offer = true; r.quick = ['Request a callback', 'Delivery area']; }
      else { say('delivery_area'); r.quick = ['Plans & prices', 'Join the waitlist']; }
      r.topic = 'delivery area'; return r;
    }
    case 'delivery_time': say('delivery_time'); r.offer = true; r.quick = ['Request a callback', 'Delivery area']; r.topic = 'delivery time'; r.unanswered = raw; return r;
    case 'start_date': say('start_date'); r.quick = ['Join the waitlist', 'Plans & prices']; r.topic = 'start date'; return r;
    case 'subscribe': say('subscribe'); r.quick = ['Join the waitlist', 'Plans & prices']; r.topic = 'how to subscribe'; return r;
    case 'payment': say('payment'); r.quick = ['Join the waitlist', 'Plans & prices']; r.topic = 'payment'; return r;
    case 'pause': say('pause'); r.quick = ['Cancellation', 'Plans & prices']; r.topic = 'pause'; return r;
    case 'cancel': say('cancel'); r.quick = ['Refunds', 'Request a callback']; r.topic = 'cancellation'; return r;
    case 'refund': say('refund'); r.quick = ['Request a callback', 'Plans & prices']; r.topic = 'refund'; return r;
    case 'customise': say('customise'); r.offer = true; r.quick = ['Request a callback', 'Plans & prices']; r.topic = 'customisation'; return r;
    case 'change': say('change'); r.offer = true; r.quick = ['Request a callback', 'Plans & prices']; r.topic = 'change plan'; return r;
    case 'corporate': say('corporate'); r.offer = true; r.quick = ['Request a callback', 'Plans & prices']; r.topic = 'corporate'; return r;
    case 'discount': say('discount'); r.offer = true; r.quick = ['Yes, ask the team', 'No thanks']; r.topic = 'discount / trial (not answered)'; r.unanswered = raw; return r;
    case 'waitlist': say('waitlist'); r.start = true; r.topic = 'waitlist'; return r;
    case 'human': say('human'); r.start = true; r.topic = 'talk to team'; return r;
    case 'complaint': say('complaint'); r.start = true; r.topic = 'complaint'; r.unanswered = raw; return r;
  }
  return null;
}

var YES = /^(yes|yeah|yep|yup|sure|ok|okay|please|pls|haan|han|ha|avunu|ofcourse|definitely|yes please|ok please|sure please|go ahead|do it|ask the team|ask team|ask them|yes ask the team)( .*)?$/;
var NO = /^(no|nope|nah|no thanks|no thank you|not now|nahi|nahin|vaddu|later|nothing|dont|do not|no need|never mind|nevermind|skip|cancel|stop)( .*)?$/;
var CANCEL = /^(cancel|stop|skip|never mind|nevermind|no thanks|no|nahi|vaddu|forget it|leave it)$/;

function newState() { return { mode: 'idle', pending: null, done: false, data: { name: '', mobile: '', area: '', topic: '' }, topics: [], unanswered: [], followup: false }; }
function pushUniq(arr, v) { if (v && arr.indexOf(v) < 0) arr.push(v); }
function parseMobile(s) {
  var d = String(s || '').replace(/[\s\-().]/g, '').replace(/^\+?91/, '').replace(/^0/, '');
  return /^[6-9]\d{9}$/.test(d) ? d : '';
}
function askNext(st) {
  var d = st.data;
  if (!d.name) { st.mode = 'ask_name'; return 'What\'s your name?'; }
  if (!d.mobile) { st.mode = 'ask_mobile'; return 'Thanks, ' + d.name + '. What\'s your 10-digit mobile number?'; }
  if (!d.area) { st.mode = 'ask_area'; return 'Which area of Hyderabad are you in?'; }
  return null;
}
function finishCapture(st) {
  st.mode = 'idle'; st.pending = null; st.followup = true;
  return 'Thank you, ' + st.data.name + '! I\'ve noted your request, and our team will follow up on ' + st.data.mobile + '. Is there anything else I can help you with?';
}
function startCapture(st, topic) {
  st.data.topic = topic || st.data.topic || 'follow-up'; st.pending = null; st.done = false;
  var q = askNext(st);
  if (q) return q;
  st.done = true;
  return finishCapture(st);
}

/* respond(state, text) -> { replies: [{text, quick}], followupDone } ; mutates state */
function respond(st, text) {
  st = st || newState();
  var out = { replies: [], followupDone: false, state: st };
  var raw = String(text || '').trim().slice(0, 500);
  var norm = normalise(raw);
  function reply(t, q) { out.replies.push({ text: t, quick: q || null }); }

  /* --- collecting follow-up details */
  if (st.mode !== 'idle') {
    if (CANCEL.test(norm)) { st.mode = 'idle'; reply('No problem, I have not saved your details. Is there anything else I can help you with?', KB.defaultQuick); return out; }
    if (st.mode === 'ask_name') {
      var nm = raw.replace(/^(my name is|i am|im|this is|name)\s+/i, '').trim();
      if (!/[a-zऀ-ॿఀ-౿]/i.test(nm) || nm.length < 2 || nm.length > 60 || /\?/.test(nm) || nm.split(/\s+/).length > 6) { reply('Please type just your name, or type "cancel" to skip.'); return out; }
      st.data.name = nm.replace(/\s+/g, ' ');
    } else if (st.mode === 'ask_mobile') {
      var mb = parseMobile(raw);
      if (!mb) { reply('That doesn\'t look like a 10-digit Indian mobile number (it should start with 6, 7, 8 or 9). Please try again, or type "cancel" to skip.'); return out; }
      st.data.mobile = mb;
    } else if (st.mode === 'ask_area') {
      var ar = raw.trim();
      if (ar.length < 2 || ar.length > 80 || /\?/.test(ar)) { reply('Please type your area or locality in Hyderabad (for example Kukatpally), or type "cancel" to skip.'); return out; }
      st.data.area = ar;
    }
    var q = askNext(st);
    if (q) reply(q); else { reply(finishCapture(st), KB.defaultQuick); out.followupDone = true; }
    return out;
  }

  /* --- yes / no to "shall I ask the team?" */
  if (st.pending === 'callback_offer') {
    if (YES.test(norm) && contentWords(tokenise(raw)).filter(function (w) { return !/^(yes|yeah|yep|yup|sure|ok|okay|please|pls|haan|han|ha|avunu|ask|team|them|go|ahead)$/.test(w); }).length === 0) {
      var cq = startCapture(st, st.data.topic || 'follow-up');
      reply('Sure, I\'ll ask our team to follow up with you. ' + cq);
      out.followupDone = !!st.done;
      return out;
    }
    if (NO.test(norm) && norm.split(' ').length <= 3) { st.pending = null; reply(KB.answers.callback_declined, KB.defaultQuick); return out; }
    st.pending = null;
  }

  /* --- ordinary question(s) */
  var segs = raw.split(/[?.!;\n]+/).map(function (s) { return s.trim(); }).filter(Boolean);
  if (!segs.length) segs = [raw];
  var answers = [], seen = {}, unknownParts = [], quick = null, offer = false, startTopic = null;
  segs.forEach(function (seg) {
    var tokens = tokenise(seg), picks = classify(tokens);
    /* a lone greeting/ack word next to real content is dropped */
    if (picks.length > 1) picks = picks.filter(function (p) { return !/^(greeting|ack|thanks)$/.test(p.id) || picks.length === 1; });
    if (!picks.length) { if (tokens.length) unknownParts.push(seg); return; }
    picks.forEach(function (p) {
      if (seen[p.id]) return; seen[p.id] = 1;
      var h = handle(p.id, { tokens: tokens, raw: seg });
      if (!h) return;
      answers.push(h);
    });
    /* parts of the segment that match nothing, e.g. "price and who won the match" */
    seg.split(/ (?:and|aur|mariyu|also|plus|or) |&|,/i).forEach(function (part) {
      var pt = tokenise(part);
      if (contentWords(pt).length >= 2 && !classify(pt).length) unknownParts.push(part.trim());
    });
  });
  var texts = [];
  answers.forEach(function (h) {
    texts.push(h.text);
    if (h.topic) pushUniq(st.topics, h.topic);
    if (h.unanswered) pushUniq(st.unanswered, h.unanswered);
    if (h.quick) quick = h.quick;
    if (h.offer) offer = true;
    if (h.start && !startTopic) startTopic = h.topic;
  });
  if (unknownParts.length) {
    unknownParts.forEach(function (u) { pushUniq(st.unanswered, u); });
    if (!answers.length) texts.push(KB.answers.unknown + ' Or [message us on WhatsApp](#wa).');
    else texts.push('I\'m not sure about the other part of your message (' + unknownParts.join('; ') + '), and I don\'t want to guess. I can ask our team to follow up on it.');
    offer = true;
    if (!answers.length) quick = null;
  }
  if (startTopic) {
    st.data.topic = st.topics.join(', ') || startTopic;
    var mm = raw.match(/(?:^|\D)([6-9]\d{9})(?:\D|$)/);
    if (mm && !st.data.mobile) st.data.mobile = mm[1];
    var qn = startCapture(st, st.data.topic);
    var body = texts.join('\n\n');
    reply(body + (qn ? '\n\n' + qn : ''), null);
    out.followupDone = !!st.done;
    return out;
  }
  if (offer) {
    st.pending = 'callback_offer';
    st.data.topic = st.topics.join(', ') || st.data.topic;
    if (!/Shall I ask them|ask the team to|ask our team|ask the team/.test(texts.join(' '))) texts.push('Would you like the team to follow up with you?');
    var qk = (!answers.length || unknownParts.length) ? ['Yes, ask the team', 'No thanks'] : (quick && quick.indexOf('Request a callback') > -1 ? quick : (quick || []).concat(['Request a callback']));
    reply(texts.join('\n\n'), qk.slice(0, 5));
    return out;
  }
  reply(texts.join('\n\n'), quick || KB.defaultQuick);
  return out;
}

var Engine = { respond: respond, newState: newState, classify: function (t) { return classify(tokenise(t)).map(function (p) { return p.id; }); }, tokenise: tokenise, parseMobile: parseMobile, inRange: inRange };
root.HHChatEngine = Engine;
if (typeof module !== 'undefined' && module.exports) { module.exports = Engine; }
if (typeof document === 'undefined') return;

/* ---------------------------------------------------------------- chat window */
var H = root.HH || {}, C = H.cfg || {};
var ROOT = document.body.getAttribute('data-root') || '';
var LOG_URL = C.chatLog || '';
var IDLE_MS = root.HH_CHAT_IDLE_MS || 180000;
var FAST = !!root.HH_CHAT_FAST;
var store = { get: function (k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } }, set: function (k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
function lget(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
function lset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
function uid() { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function waHref() { return 'https://wa.me/' + (C.whatsapp || '') + '?text=' + encodeURIComponent('Hi Healthy Hut, I have a question.'); }
function fmt(t) {
  return esc(t).replace(/\[([^\]]+)\]\(@([^)]+)\)/g, function (m, l, p) { return '<a href="' + ROOT + p + '">' + l + '</a>'; })
    .replace(/\[([^\]]+)\]\(#wa\)/g, function (m, l) { return '<a href="' + esc(waHref()) + '" target="_blank" rel="noopener">' + l + '</a>'; });
}

var S = store.get('hh_chat') || { id: uid(), started: new Date().toISOString(), msgs: [], sent: 0, typed: 0, part: 0, bot: Engine.newState() };
var fab, win, logEl, quickEl, inp, typingEl, timer = null, open = false, prevFocus = null;
function persist() { store.set('hh_chat', S); }
function bumpIdle() { clearTimeout(timer); timer = setTimeout(function () { flush('idle'); }, IDLE_MS); }

/* --- saving: one submission per chat, only new messages after that, queued for retry */
function buildPayload() {
  if (!S.typed) return null;
  var fresh = S.msgs.slice(S.sent);
  if (!fresh.some(function (m) { return m.r === 'v'; })) return null;
  var d = S.bot.data;
  S.part = (S.part || 0) + 1;
  return {
    id: S.id + '-' + S.part,
    body: {
      _subject: 'Healthy Hut chat - ' + (d.name || 'visitor'),
      chat_id: S.id, part: S.part, started_at: S.started, page_url: location.href,
      name: d.name || '', mobile: d.mobile || '', area: d.area || '',
      topic: S.bot.topics.join(', '), unanswered_questions: S.bot.unanswered.join(' | '),
      transcript: fresh.map(function (m) { return (m.r === 'v' ? 'Visitor: ' : 'Bot: ') + m.t; }).join('\n')
    }, tries: 0
  };
}
function post(item, keep) {
  return fetch(LOG_URL, { method: 'POST', headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify(item.body), keepalive: !!keep })
    .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r; });
}
function drop(id) { lset('hh_chat_q', lget('hh_chat_q', []).filter(function (q) { return q.id !== id; })); }
function flush(why) {
  clearTimeout(timer);
  if (!LOG_URL) return;
  var item = buildPayload();
  if (!item) return;
  S.sent = S.msgs.length; persist();
  var q = lget('hh_chat_q', []); q.push(item); lset('hh_chat_q', q);   /* stored until the server confirms */
  post(item, true).then(function () { drop(item.id); }).catch(function () { /* stays queued; retried next visit */ });
}
function retryQueue() {
  if (!LOG_URL) return;
  var q = lget('hh_chat_q', []);
  q.forEach(function (item) {
    if (item._busy) return;
    item.tries = (item.tries || 0) + 1;
    if (item.tries > 6) { drop(item.id); return; }
    post(item, false).then(function () { drop(item.id); }).catch(function () {});
  });
  if (q.length) lset('hh_chat_q', q);
}

/* --- window */
function addMsg(role, text, quick, silent) {
  S.msgs.push({ r: role, t: text });
  var el = document.createElement('div');
  el.className = 'cm ' + (role === 'v' ? 'me' : 'bot');
  el.innerHTML = fmt(text);
  logEl.insertBefore(el, typingEl);
  if (!silent) { persist(); }
  logEl.scrollTop = logEl.scrollHeight;
  if (role === 'b') renderQuick(quick);
}
function renderQuick(list) {
  quickEl.innerHTML = '';
  (list || []).forEach(function (q) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'cq'; b.textContent = q;
    b.addEventListener('click', function () { send(q, false); });
    quickEl.appendChild(b);
  });
}
function showBot(replies, i, done) {
  if (i >= replies.length) { if (done) done(); return; }
  typingEl.hidden = false; logEl.scrollTop = logEl.scrollHeight;
  var r = replies[i], wait = FAST ? 0 : Math.min(900, 300 + r.text.length * 3);
  setTimeout(function () {
    typingEl.hidden = true;
    addMsg('b', r.text, r.quick);
    showBot(replies, i + 1, done);
  }, wait);
}
function send(text, typed) {
  text = String(text || '').trim();
  if (!text) return;
  if (typed) S.typed++;
  addMsg('v', text.slice(0, 500), null);
  quickEl.innerHTML = '';
  var res = Engine.respond(S.bot, text);
  persist(); bumpIdle();
  showBot(res.replies, 0, function () { persist(); bumpIdle(); if (res.followupDone) flush('followup'); });
}
function setOpen(v) {
  open = v; win.hidden = !v; fab.setAttribute('aria-expanded', v ? 'true' : 'false'); fab.hidden = v;
  document.documentElement.classList.toggle('chat-open', v);
  if (v) {
    prevFocus = document.activeElement;
    if (!S.msgs.length) { addMsg('b', KB.answers.greeting, KB.defaultQuick); } else { renderQuick(lastQuick()); }
    setTimeout(function () { inp.focus(); }, 30);
    bumpIdle();
  } else { flush('close'); try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); fab.focus(); } catch (e) {} }
}
function lastQuick() {
  for (var i = S.msgs.length - 1; i >= 0; i--) { if (S.msgs[i].r === 'b') return i === S.msgs.length - 1 ? KB.defaultQuick : null; }
  return null;
}
function build() {
  fab = document.createElement('button');
  fab.type = 'button'; fab.className = 'chatfab'; fab.setAttribute('aria-haspopup', 'dialog'); fab.setAttribute('aria-expanded', 'false'); fab.setAttribute('aria-controls', 'hhchat');
  fab.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="currentColor"><path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/></svg><span>Chat with us</span>';
  win = document.createElement('section');
  win.id = 'hhchat'; win.className = 'chatwin'; win.hidden = true; win.setAttribute('role', 'dialog'); win.setAttribute('aria-modal', 'true'); win.setAttribute('aria-labelledby', 'hhchat-t');
  win.innerHTML = '<div class="ch"><div><b id="hhchat-t">Healthy Hut assistant</b><small>Automated assistant, not a person</small></div><button type="button" class="cx" aria-label="Close chat">&times;</button></div>' +
    '<div class="cl" role="log" aria-live="polite" aria-label="Chat messages"><div class="cm bot typing" hidden><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="sr">Assistant is typing</span></div></div>' +
    '<div class="cqs" aria-label="Suggested replies"></div>' +
    '<form class="cf" autocomplete="off"><input type="text" name="msg" maxlength="300" placeholder="Type your message" aria-label="Type your message"><button type="submit" class="btn sm">Send</button></form>' +
    '<p class="cn">Automated assistant. This chat is saved so our team can follow up. <a href="' + ROOT + 'policies/privacy-policy/index.html">Privacy policy</a> · <a class="cwa" href="' + esc(waHref()) + '" target="_blank" rel="noopener">Message us on WhatsApp</a></p>';
  document.body.appendChild(win); document.body.appendChild(fab);
  logEl = win.querySelector('.cl'); quickEl = win.querySelector('.cqs'); inp = win.querySelector('input'); typingEl = win.querySelector('.typing');
  S.msgs.forEach(function (m) {
    var el = document.createElement('div'); el.className = 'cm ' + (m.r === 'v' ? 'me' : 'bot'); el.innerHTML = fmt(m.t); logEl.insertBefore(el, typingEl);
  });
  fab.addEventListener('click', function () { setOpen(true); });
  win.querySelector('.cx').addEventListener('click', function () { setOpen(false); });
  win.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); var v = inp.value; inp.value = ''; send(v, true); });
  win.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); return; }
    if (e.key !== 'Tab') return;
    var f = Array.prototype.slice.call(win.querySelectorAll('button:not([hidden]),input,a[href]')).filter(function (x) { return x.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  root.addEventListener('pagehide', function () { flush('pagehide'); });
  root.addEventListener('online', retryQueue);
  root.HHChat = { open: function () { setOpen(true); }, close: function () { setOpen(false); }, flush: flush, state: S, retry: retryQueue };
  retryQueue();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})(typeof window !== 'undefined' ? window : globalThis);
