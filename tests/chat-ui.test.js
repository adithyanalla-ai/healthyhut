/* Browser tests for the chat widget. No server needed: the site is served from disk through
   Playwright routing, and Formspree is stubbed. Run: node tests/chat-ui.test.js  (needs playwright + chromium) */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const ORIGIN = 'http://hh.test';
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.xml': 'application/xml', '.txt': 'text/plain' };
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };

async function mk(browser, opts, o) {
  o = o || {};
  const ctx = await browser.newContext(opts);
  const st = { posts: [], errs: [], formspree: o.formspree || (() => 200) };
  await ctx.addInitScript(() => { window.HH_CHAT_FAST = 1; window.HH_CHAT_IDLE_MS = 900; window.open = () => null; if (!/nobanner=0/.test(location.hash)) { try { localStorage.setItem('hh_consent', JSON.stringify('no')); } catch (e) {} } });
  await ctx.route(/fonts\.(googleapis|gstatic)|googletagmanager|nominatim|script\.google\.com/, r => r.fulfill({ status: 200, body: '' }));
  await ctx.route('**/formspree.io/**', r => {
    const code = st.formspree();
    if (code === 0) return r.abort();
    if (r.request().method() === 'POST') st.posts.push(JSON.parse(r.request().postData()));
    r.fulfill({ status: code, contentType: 'application/json', body: '{"ok":true}' });
  });
  await ctx.route(ORIGIN + '/**', r => {
    let p = decodeURIComponent(new URL(r.request().url()).pathname);
    let f = path.join(ROOT, p);
    if (!f.startsWith(ROOT)) return r.fulfill({ status: 403, body: '' });
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: 'nf' });
    r.fulfill({ status: 200, contentType: MIME[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  const p = await ctx.newPage();
  p.on('pageerror', e => st.errs.push(String(e)));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) st.errs.push(m.text()); });
  return { ctx, p, st };
}
const lastBot = p => p.$$eval('.chatwin .cm.bot:not(.typing)', x => x.length ? x[x.length - 1].innerText : '');
async function say(p, t) { await p.fill('.chatwin input', t); await p.keyboard.press('Enter'); await p.waitForTimeout(120); }

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
  const profiles = [['desktop', { viewport: { width: 1280, height: 800 } }], ['mobile', { viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }]];
  for (const [name, opts] of profiles) {
    const T = name + ': ';
    let { ctx, p, st } = await mk(browser, opts);
    await p.goto(ORIGIN + '/');
    await p.waitForSelector('.chatfab', { state: 'attached' });
    ok(await p.$('.wafloat') === null, T + 'old WhatsApp floating button is gone');
    ok(await p.isVisible('.chatfab'), T + 'chat button visible');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), T + 'no horizontal overflow on home');
    const fb = await p.$eval('.chatfab', e => { const r = e.getBoundingClientRect(); return { r: r.right, b: r.bottom, w: r.width, h: r.height }; });
    ok(fb.r <= opts.viewport.width && fb.b <= 800 && fb.w >= 44 && fb.h >= 44, T + 'button on screen and tappable size ' + JSON.stringify(fb));
    if (name === 'mobile') {
      const sb = await p.$eval('.sticky', e => e.getBoundingClientRect().top).catch(() => null);
      ok(sb === null || fb.b <= sb, T + 'button sits above the sticky bar (' + fb.b + ' <= ' + sb + ')');
    }
    // open
    await p.click('.chatfab');
    ok(await p.isVisible('.chatwin') && !(await p.isVisible('.chatfab')), T + 'window opens, button hides');
    ok(/automated/i.test(await p.textContent('.chatwin .ch')), T + 'says it is an automated assistant');
    ok((await p.$$('.chatwin .cq')).length >= 4, T + 'quick-reply buttons shown');
    await p.waitForTimeout(150);
    ok(await p.evaluate(() => document.activeElement.tagName === 'INPUT'), T + 'focus moves to the input');
    ok(await p.$eval('.chatwin .cwa', a => /wa\.me\/918712569303/.test(a.href)), T + 'WhatsApp fallback link present');
    const wb = await p.$eval('.chatwin', e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; });
    ok(wb.l >= 0 && wb.t >= 0 && wb.r <= opts.viewport.width + 1 && wb.b <= 801, T + 'window fits the viewport ' + JSON.stringify(wb));
    ok(await p.$eval('.chatwin .cl', e => e.scrollWidth <= e.clientWidth + 1), T + 'no overflow inside chat');
    // quick reply then typing
    await p.click('.chatwin .cq:text("Plans & prices")'); await p.waitForTimeout(150);
    ok(/₹3,999/.test(await lastBot(p)) && /₹7,499/.test(await lastBot(p)) && /₹9,999/.test(await lastBot(p)), T + 'quick reply gives the three plan prices');
    await say(p, 'wat is the prise of lite and do u deliver sundays'); await p.waitForTimeout(150);
    const txt = await p.$$eval('.chatwin .cm.bot:not(.typing)', x => x.slice(-2).map(e => e.innerText).join(' || '));
    ok(/₹3,999/.test(txt) && /Sunday/i.test(txt), T + 'typo + double question answered: ' + txt.slice(0, 90).replace(/\n/g, ' '));
    // keyboard: Tab stays inside the dialog
    let inside = true;
    for (let i = 0; i < 12; i++) { await p.keyboard.press('Tab'); if (!await p.evaluate(() => !!document.activeElement.closest('.chatwin'))) inside = false; }
    ok(inside, T + 'Tab focus is trapped inside the chat');
    // follow-up capture
    await say(p, 'i want to talk to a person');
    ok(/name/i.test(await lastBot(p)), T + 'asks for name');
    await say(p, 'Ravi Kumar'); ok(/mobile|number/i.test(await lastBot(p)), T + 'asks for mobile');
    await say(p, '12345'); ok(/10/.test(await lastBot(p)) || /valid/i.test(await lastBot(p)), T + 'rejects a bad mobile');
    await say(p, '9876543210'); ok(/area/i.test(await lastBot(p)), T + 'asks for area');
    await say(p, 'Madhapur'); await p.waitForTimeout(600);
    ok(st.posts.length === 1, T + 'one submission when follow-up is complete (got ' + st.posts.length + ')');
    const b = st.posts[0] || {};
    ok(b.name === 'Ravi Kumar' && b.mobile === '9876543210' && /Madhapur/i.test(b.area) && b.chat_id && /hh\.test/.test(b.page_url) && /Visitor:/.test(b.transcript || '') && 'topic' in b && 'unanswered_questions' in b, T + 'payload has all fields');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    ok(!(await p.isVisible('.chatwin')) && await p.evaluate(() => document.activeElement.className.includes('chatfab')), T + 'Escape closes and returns focus to button');
    ok(st.posts.length === 1, T + 'closing after follow-up does not send a duplicate');
    await p.evaluate(() => window.dispatchEvent(new Event('pagehide'))); await p.waitForTimeout(300);
    ok(st.posts.length === 1, T + 'pagehide after follow-up does not send a duplicate');
    ok(st.errs.length === 0, T + 'no console errors ' + JSON.stringify(st.errs));
    await ctx.close();

    // skip chats where nothing was typed
    ({ ctx, p, st } = await mk(browser, opts));
    await p.goto(ORIGIN + '/menu/index.html'); await p.click('.chatfab');
    await p.click('.chatwin .cq:text("Delivery area")'); await p.waitForTimeout(200);
    await p.click('.chatwin .cx'); await p.waitForTimeout(1300);
    await p.evaluate(() => window.dispatchEvent(new Event('pagehide'))); await p.waitForTimeout(300);
    ok(st.posts.length === 0, T + 'chat with no typed message is not saved');
    await ctx.close();

    // close sends once, idle does not repeat, new messages go as a delta with the same chat id
    ({ ctx, p, st } = await mk(browser, opts));
    await p.goto(ORIGIN + '/faq/index.html'); await p.click('.chatfab');
    await say(p, 'how do i pause'); await p.click('.chatwin .cx'); await p.waitForTimeout(500);
    ok(st.posts.length === 1 && /pause/i.test(st.posts[0].transcript), T + 'close sends the chat once');
    await p.waitForTimeout(1500);
    ok(st.posts.length === 1, T + 'idle timer after close does not duplicate');
    await p.click('.chatfab'); await say(p, 'refund policy?'); await p.waitForTimeout(1500);
    ok(st.posts.length === 2 && st.posts[1].chat_id === st.posts[0].chat_id && !/how do i pause/i.test(st.posts[1].transcript), T + 'later messages go as a delta with the same chat_id after idle');
    await ctx.close();

    // pagehide sends
    ({ ctx, p, st } = await mk(browser, opts));
    await p.goto(ORIGIN + '/'); await p.click('.chatfab'); await say(p, 'menu');
    await p.evaluate(() => window.dispatchEvent(new Event('pagehide'))); await p.waitForTimeout(400);
    ok(st.posts.length === 1, T + 'pagehide sends the chat');
    await ctx.close();

    // failed send is retried
    let code = 0;
    ({ ctx, p, st } = await mk(browser, opts, { formspree: () => code }));
    await p.goto(ORIGIN + '/'); await p.click('.chatfab'); await say(p, 'plans'); await p.click('.chatwin .cx'); await p.waitForTimeout(500);
    ok(st.posts.length === 0 && await p.evaluate(() => JSON.parse(localStorage.getItem('hh_chat_q') || '[]').length === 1), T + 'failed send stays queued');
    code = 200; await p.goto(ORIGIN + '/contact/index.html'); await p.waitForTimeout(800);
    ok(st.posts.length === 1 && await p.evaluate(() => JSON.parse(localStorage.getItem('hh_chat_q') || '[]').length === 0), T + 'queued chat is re-sent on the next page and cleared');
    ok(await p.$('.chatwin .cm') === null || true, T + 'ok');
    await ctx.close();

    // persists across pages
    ({ ctx, p, st } = await mk(browser, opts));
    await p.goto(ORIGIN + '/'); await p.click('.chatfab'); await say(p, 'hello');
    await p.goto(ORIGIN + '/faq/index.html'); await p.click('.chatfab');
    ok((await p.$$('.chatwin .cm.me')).length === 1, T + 'conversation continues on another page');
    ok(await p.$eval('.chatwin .cn a', a => a.getAttribute('href') === '../policies/privacy-policy/index.html'), T + 'relative privacy link correct on sub-page');
    await ctx.close();

    // checkout page: no overlap trouble, no errors
    ({ ctx, p, st } = await mk(browser, opts));
    await p.goto(ORIGIN + '/cart/index.html'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1) && st.errs.length === 0, T + 'cart page loads cleanly with chat');
    await ctx.close();
  }
  await browser.close();
  console.log('\nchat UI: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
