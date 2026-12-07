/* Run: node tests/chat-engine.test.js   (no dependencies) */
const E = require('../assets/chat.js');
const KB = require('../assets/chat-knowledge.js');
let pass = 0, fail = 0; const allText = [];
function ask(q, state) { const st = state || E.newState(); const r = E.respond(st, q); r.replies.forEach(x => allText.push(x.text)); return { r, st, text: r.replies.map(x => x.text).join('\n'), ids: E.classify(q) }; }
function check(name, ok, info) { if (ok) pass++; else { fail++; console.log('FAIL', name, info || ''); } }

/* [question, [intents that must be detected], text regex (optional), text regex that must NOT appear (optional)] */
const CASES = [
  ['i want to stop my plan', ['cancel']],
  ['how many days in a month will you deliver', ['delivery_days'], /26 delivery days/],
  ['khana veg hai ya nonveg', ['nonveg']],
  ['my number is 9876543210 call me', ['human']],
  ['is it oily', ['team_only']],
  ['do you have kids meals', ['team_only']],
  ['do you have jowar rotis', ['team_only']],
  ['what if i am out of station for a week', ['pause']],
  ['is it home made food', ['kitchen_info']],
  ['sorry wrong chat', ['ack']],
  ['hi', ['greeting']], ['hello there', ['greeting']], ['hii', ['greeting']], ['namaste', ['greeting']], ['good morning', ['greeting']], ['heyyy', ['greeting']],
  ['what plans do you have', ['plans'], /Lite ₹3,999.*Balance ₹7,499.*Complete ₹9,999/s],
  ['plans', ['plans']],
  ['price?', ['price'], /₹3,999/],
  ['how much is lite', ['price'], /Lite: ₹3,999 per person per month, plus 5% GST/],
  ['balance plan cost', ['price'], /₹7,499/],
  ['complete kitna hai', ['price'], /₹9,999/],
  ['lite entha', ['price'], /₹3,999/],
  ['entha price', ['price'], /₹3,999.*₹7,499.*₹9,999/s],
  ['prise of ballance', ['price'], /₹7,499/],
  ['whats the diffrence between lite and complete', ['compare'], /Lite ₹3,999.*Complete ₹9,999/s],
  ['which plan is best for me', ['compare']],
  ['compare plans', ['compare']],
  ['do you have breakfast', ['menu'], /Breakfast dishes \(6\)/],
  ['lunch menu', ['menu'], /Lunch dishes \(6\)/],
  ['snaks items', ['menu'], /Snacks dishes \(6\)/],
  ['dinner kya hai', ['menu'], /Dinner dishes \(6\)/],
  ['khana kya milta hai', ['menu']],
  ['menu', ['menu'], /24 millet dishes/],
  ['what is the monday menu', ['menu_day'], /rotate|day-by-day/],
  ['will the food repeat everyday', ['menu_day']],
  ['is it vegetarian', ['veg'], /Every dish.*vegetarian/s],
  ['is everything veg', ['veg']],
  ['do you have vegan options', ['veg']],
  ['any chicken?', ['nonveg'], /vegetarian.*Sunday chicken\/egg add-on.*no price yet/s],
  ['non veg available?', ['nonveg']],
  ['egg biryani', ['nonveg']],
  ['sunday delivery', ['sunday'], /Monday to Saturday.*no price yet/s],
  ['peanut allergy', ['allergen'], /Peanuts/],
  ['i am allergic to nuts', ['allergen'], /Tree nuts/],
  ['do you use sesame', ['allergen'], /Baked Ragi Murukku/],
  ['gluten free?', ['medical'], /can.t give medical|not published nutrition/i],
  ['i have diabetes', ['medical'], /doctor/],
  ['can i lose weight with this', ['medical'], /not medical advice|doctor/],
  ['how many calories', ['medical']],
  ['do you deliver to 500013', ['delivery_area'], /Yes, PIN 500013/],
  ['deliver to 560001', ['delivery_area'], /couldn.t match PIN 560001/],
  ['delivery to kukatpally?', ['delivery_area'], /across Hyderabad/],
  ['do you deliver in bangalore', ['delivery_area'], /only within Hyderabad/],
  ['delivery undha', ['delivery_area']],
  ['hyderabad lo delivery vastara', ['delivery_area']],
  ['delivery charges?', ['delivery_charge'], /included in all plans/],
  ['is delivery free', ['delivery_charge']],
  ['what time do you deliver', ['delivery_time'], /don.t have exact delivery timings/],
  ['kitne baje delivery hoga', ['delivery_time']],
  ['when will you start', ['start_date'], /January 2027/],
  ['kab shuru hoga', ['start_date']],
  ['eppudu start chestaru', ['start_date']],
  ['when does delivery begin', ['start_date']],
  ['how do i subscribe', ['subscribe'], /waitlist, not orders or payments/],
  ['i want to order', ['subscribe']],
  ['how to order', ['subscribe']],
  ['can i pay by upi', ['payment'], /can.t take orders or payments/],
  ['how to pay', ['payment']],
  ['can i pause my plan', ['pause'], /8 PM the previous day.*added to the end/s],
  ['i will be travelling next week', ['pause']],
  ['pause or cancel', ['pause', 'cancel']],
  ['cancel subscription', ['cancel'], /full refund before the start date/],
  ['refund policy', ['refund']],
  ['i got wrong food want refund', ['refund']],
  ['can i change my plan', ['change'], /customised.*team confirms/s],
  ['can i customise', ['customise'], /price changes accordingly.*team confirms/s],
  ['i want only dinner please', ['customise']],
  ['corporate lunch for my office', ['corporate'], /one delivery point and one invoice/],
  ['team lunch for 20 people', ['corporate']],
  ['do you take bulk orders', ['corporate']],
  ['single dish order', ['single_dish'], /subscriptions only/i],
  ['can i order one meal', ['single_dish']],
  ['any discount', ['discount'], /don.t have any information on discounts/],
  ['do you give free trial', ['discount']],
  ['contact number', ['contact'], /8712569303/],
  ['your email?', ['contact'], /hello@healthyhut\.in/],
  ['instagram', ['contact'], /@healthyhut\.india/],
  ['where is your kitchen', ['contact'], /DD Colony, Bagh Amberpet/],
  ['fssai number', ['fssai'], /23623030000604/],
  ['who are you', ['identity'], /automated assistant/],
  ['are you a bot', ['identity']],
  ['talk to a person', ['human']],
  ['call me', ['human']],
  ['i want to complain', ['complaint'], /sorry/i],
  ['thanks', ['thanks']], ['thank you so much', ['thanks']], ['shukriya', ['thanks']],
  ['bye', ['bye']], ['ok', ['ack']],
  ['ragi idli allergens', ['allergen'], /Peanuts/],
  ['what is in millet biryani', ['dish'], /Millet Biryani: lunch, vegetarian. Main allergens: Milk \(paneer, raita\)/],
  ['do you have pesarattu', ['dish'], /Pesarattu with Millet Stuffing/],
  ['ragi dishes', ['menu'], /Ragi Idli.*Ragi Sangati/s],
  ['price and delivery area', ['price', 'delivery_area']],
  ['how much is complete and do you deliver to 500050', ['price', 'delivery_area'], /₹9,999.*Yes, PIN 500050/s],
  ['balance price. and is it veg?', ['price', 'veg']],
  ['balance plan entha and delivery undha', ['price', 'delivery_area']],
  ['hi, how much is lite and is it vegetarian', ['price', 'veg'], /₹3,999/, /^Hi!/],
  ['pause or cancel kaise karu', ['pause', 'cancel']],
  ['can i get a refund if i cancel', ['refund']],
  ['my diabetic father can he eat this', ['medical']],
  ['vegan options and allergens', ['veg', 'allergen']],
  ['Hello! What plans do you have and what is the price?', ['price']],
  ['delivery time and charges', ['delivery_time']],
  ['is gst included', ['gst'], /exclude 5% GST/],
  ['do you give invoice', ['corporate']],
  ['join waitlist', ['waitlist'], /January 2027.*name/s],
  ['i am interested', ['waitlist']],
  ['prices pls', ['price']],
  ['menu for lunch and dinner', ['menu'], /Lunch dishes.*Dinner dishes/s],
  ['wat is the cost of complet plan', ['price'], /₹9,999/],
  ['delivry to hyderbad', ['delivery_area']],
  ['vegiterian?', ['veg']],
  ['ala order cheyali', ['subscribe']],
  ['is millet healthy', ['medical']],
  ['do you publish nutrition values', ['nutrition'], /not published nutrition values yet/],
  ['how are you', ['smalltalk']],
];
for (const [q, want, re, not] of CASES) {
  const a = ask(q);
  check(q + ' [intents]', want.every(w => a.ids.includes(w)), 'got ' + JSON.stringify(a.ids));
  if (re) check(q + ' [text]', re.test(a.text), a.text.slice(0, 200));
  if (not) check(q + ' [not]', !not.test(a.text), a.text.slice(0, 120));
}

/* unknown / off-topic: must say so, never guess, offer the team, record the question, give the WhatsApp link */
for (const q of ['what is the weather today', 'who won the cricket match', 'tell me a joke', 'what is the capital of france', 'i love pizza', 'asdfgh', 'can you recommend a good movie']) {
  const a = ask(q);
  check(q + ' [unknown]', /not sure|don.t want to guess/.test(a.text) && /wa\.me|#wa/.test(JSON.stringify(a.r.replies)) && a.st.unanswered.length === 1 && a.st.pending === 'callback_offer', a.text.slice(0, 160));
  check(q + ' [unknown quick]', a.r.replies[0].quick && a.r.replies[0].quick[0] === 'Yes, ask the team');
}
{ const a = ask('how much is lite and who is the prime minister');
  check('mixed known+unknown', /₹3,999/.test(a.text) && /not sure about the other part/.test(a.text) && a.st.unanswered.length === 1, a.text); }

/* follow-up capture */
{ const st = E.newState(); let a = ask('talk to a person', st);
  check('capture asks name', /your name/i.test(a.text) && st.mode === 'ask_name');
  a = ask('Ravi Kumar', st); check('capture asks mobile', /10-digit mobile/.test(a.text) && st.mode === 'ask_mobile');
  a = ask('12345', st); check('bad mobile rejected', /doesn.t look like a 10-digit/.test(a.text) && st.mode === 'ask_mobile');
  a = ask('5555555555', st); check('mobile must start 6-9', /doesn.t look like/.test(a.text));
  a = ask('+91 98765 43210', st); check('mobile accepted with +91', /Which area/.test(a.text) && st.data.mobile === '9876543210');
  a = ask('Ameerpet', st); check('capture done', a.r.followupDone && /Thank you, Ravi Kumar/.test(a.text) && st.data.area === 'Ameerpet' && st.followup && st.mode === 'idle', a.text); }
{ const st = E.newState(); ask('join waitlist', st); const a = ask('cancel', st); check('cancel capture', st.mode === 'idle' && /not saved your details/.test(a.text) && !st.data.name); }
{ const st = E.newState(); ask('my name', st); ask('who won the cricket match', st); const a = ask('yes', st); check('yes after unknown starts capture', st.mode === 'ask_name' && /your name/i.test(a.text), a.text); }
{ const st = E.newState(); ask('any discount', st); const a = ask('no thanks', st); check('no thanks declines', st.pending === null && st.mode === 'idle' && /No problem/.test(a.text)); }
{ const st = E.newState(); ask('delivery time', st); const a = ask('yes please', st); check('yes please after offer', st.mode === 'ask_name', a.text); }
{ const st = E.newState(); ask('peanut allergy', st); const a = ask('Request a callback', st); check('callback quick reply', st.mode === 'ask_name' && /allergens/.test(st.data.topic), JSON.stringify(st.data)); }
{ const st = E.newState(); ask('talk to a person', st); const a = ask('what is the price?', st); check('question in name step is not taken as name', st.mode === 'ask_name' && /just your name/.test(a.text)); }
{ const st = E.newState(); st.data.name = 'Asha'; st.data.mobile = '9876543210'; st.data.area = 'Madhapur'; const a = ask('talk to a person', st);
  check('known details reused', a.r.followupDone === true && /Thank you, Asha/.test(a.text)); }
check('parseMobile', E.parseMobile('098765 43210') === '9876543210' && E.parseMobile('1234567890') === '' && E.parseMobile('98765') === '');
check('pin rule', E.inRange('500001') && E.inRange('500100') && !E.inRange('500101') && !E.inRange('561526'));

/* invariants over every reply produced above */
const money = new Set(); const bad = [];
allText.forEach(t => { (t.match(/₹[\d,]+/g) || []).forEach(m => money.add(m)); if (/(\d+)\s?%/.test(t) && !/^\D*5% GST/.test(t) && (t.match(/\d+\s?%/g) || []).some(x => x.replace(/\s/g, '') !== '5%')) bad.push(t.slice(0, 80)); if (/discount of|% off|free trial (is|available)|guarantee|cure|treat(s|ment) /i.test(t) && !/don.t have any information|treatment for|medical/i.test(t)) bad.push(t.slice(0, 80)); });
check('only the three plan prices appear', [...money].sort().join(',') === '₹3,999,₹7,499,₹9,999', [...money].join(','));
check('no stray percentages or promises', bad.length === 0, bad.join(' | '));
check('all text ≤ 1500 chars', allText.every(t => t.length <= 1500));
const every = new Set(KB.intents.map(i => i.id).concat(['dish']));
const hit = new Set(); CASES.forEach(([q]) => E.classify(q).forEach(i => hit.add(i)));
const missing = [...every].filter(i => !hit.has(i)); console.log('intents not exercised by a case:', missing.join(', ') || 'none');
console.log(`\n${CASES.length} enquiries + flows: ${pass} checks passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
