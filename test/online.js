/* The staging build against test/backend.ts, in Chromium, then the
   functions asked directly. node test/online.js SITE BACKEND "psql command" */
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const { createHash, createHmac } = require('crypto');
const [site, backend, psql] = process.argv.slice(2);
let failed = 0; const errors = [];
function ok(name, pass, got) { if (!pass) failed++; console.log((pass ? 'ok   ' : 'FAIL ') + name + (pass || got === undefined ? '' : ' → ' + JSON.stringify(got))); }
const sql = (q) => execSync(psql + ' -Atq', { input: q }).toString().trim();
const TOKEN = '11111111-1111-4111-8111-111111111111';
async function post(fn, body, headers = {}) {
  const r = await fetch(backend + '/functions/v1/' + fn, { method: 'POST', headers: { Origin: site, 'Content-Type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  const t = await r.text(); let b; try { b = JSON.parse(t); } catch { b = t; }
  return { status: r.status, body: b };
}
const buyer = { token: TOKEN, name: "Jo O'Neil", email: 'jo@example.com', address: '1 Road', city: 'Town', postcode: '0001', shipping_method_id: 1, return_url: site + '/order' };

(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ reducedMotion: 'reduce', userAgent: 'Mozilla/5.0 test' })).newPage();
  page.setDefaultTimeout(6000);
  page.on('pageerror', (e) => errors.push(e.message));
  const text = (s) => page.locator(s).innerText();

  await page.goto(site + '/');
  await page.waitForSelector('text=Screw kit');
  ok('the catalogue comes from the database, this env only', await page.locator('.product-card').count() === 2);
  ok('staging is kept out of search', await page.locator('meta[name=robots]').getAttribute('content') === 'noindex, nofollow');
  await page.click('.product-card >> nth=0 >> text=Add'); await page.goto(site + '/checkout');
  await page.waitForSelector('text=Courier');
  for (const [k, v] of Object.entries({ name: 'Jo', email: 'jo@example.com', address: '1 Road', city: 'Town', postcode: '0001' })) await page.fill('#checkout [name=' + k + ']', v);
  await page.click('text=Place order');
  await page.waitForSelector('text=Your order is confirmed');
  ok('paid by Paystack and back', sql("SELECT status, total, paid_cents FROM orders") === 'paid|117.10|11710', sql("SELECT status, total, paid_cents FROM orders"));
  ok('stock is taken once', sql('SELECT stock FROM products WHERE id = 1') === '2');
  await page.waitForFunction(() => cartCount() === 0);
  await page.reload(); await page.waitForSelector('text=Your order is confirmed');
  ok('asking again changes nothing', sql('SELECT stock FROM products WHERE id = 1') === '2');
  ok('page views are kept, with their session', Number(sql('SELECT COUNT(*) FROM page_views JOIN sessions s ON s.id = session_id WHERE s.env = 0')) >= 3);

  // sign in: wrong, then not an admin, then admin
  await page.evaluate(() => { signin.password = true; go('account'); });
  const login = async (email, pass) => { await page.fill('#signin [name=email]', email); await page.fill('#signin [name=password]', pass); await page.click('#signin button[type=submit]'); };
  await login('admin@example.com', 'wrong');
  await page.waitForSelector('text=do not match'); ok('a wrong password is refused', true);
  await login('other@example.com', 'correct horse');
  await page.waitForSelector('text=Signed in as');
  await page.evaluate(() => go('manage'));
  await page.waitForSelector('text=may not change that'); ok('someone else may not manage', true);
  await page.evaluate(() => { signOut(); go('account'); });
  await login('admin@example.com', 'correct horse');
  await page.waitForSelector('text=Signed in as');
  await page.evaluate(() => { const a = loadAuth(); a.expires_at = 0; storeAuth(a); go('manage'); });
  await page.waitForSelector('#editProducts .row'); ok('an old token is refreshed, and an admin manages', await page.locator('#editProducts .row').count() === 2);
  await page.click('text=Add product'); await page.fill('#editProducts [name=name]', 'Hex <set>'); await page.selectOption('#editProducts [name=category_id]', '1');
  await page.fill('#editProducts [name=price]', '42.50'); await page.fill('#editProducts [name=stock]', '4'); await page.click('#editProducts >> text=Save');
  await page.waitForSelector('text=Hex <set>');
  ok('a row is saved in its env', sql("SELECT env, slug, price FROM products WHERE name = 'Hex <set>'") === '0|hex-set|42.50');
  const adminToken = await page.evaluate(() => accessToken());
  await page.evaluate(() => { location.hash = ''; signOut(); });
  const asAdmin = (body) => post('api', { env: 0, ...body }, { Authorization: 'Bearer ' + adminToken });
  const made = await asAdmin({ action: 'save', model: 'projects', row: { name: 'P' } });
  const task = await asAdmin({ action: 'save', model: 'tasks', row: { title: 'T', project_id: made.body.row && made.body.row.id, status: 'Doing', notes: '' } });
  ok("the app starter's models are saved too", task.status === 200 && task.body.row.status === 'Doing', [made, task]);
  const refresh = 'admin@example.com';
  await page.goto('about:blank'); await page.goto(site + '/#access_token=' + adminToken + '&refresh_token=' + refresh + '&expires_in=3600&type=recovery');
  await page.waitForSelector('text=Choose the password'); ok('a reset link asks for a new password', !page.url().includes('access_token'), page.url());
  ok('no script errors', !errors.length, errors);
  await browser.close();

  // the functions, directly
  let r = await post('order', { ...buyer, items: [{ product_id: 1, quantity: 1, price: 0.01 }] });
  ok('the browser cannot set a price', sql('SELECT total FROM orders ORDER BY id DESC LIMIT 1') === '117.10');
  const ref = r.body.reference, event = JSON.stringify({ event: 'charge.success', data: { status: 'success', reference: ref, amount: 100, currency: 'ZAR', id: 9 } });
  r = await post('paystack-webhook', event, { 'x-paystack-signature': 'ff' });
  ok('an unsigned notice is refused', r.status === 401);
  r = await post('paystack-webhook', event, { 'x-paystack-signature': createHmac('sha512', 'sk_test_x').update(event).digest('hex') });
  ok('a wrong amount is a mismatch', sql(`SELECT status FROM orders WHERE reference = '${ref}'`) === 'mismatch' && sql('SELECT stock FROM products WHERE id = 1') === '2');
  r = await post('order', { ...buyer, items: [{ product_id: 1, quantity: 3 }] });
  ok('more than the stock is refused', r.status === 409, r);
  r = await post('order', { ...buyer, items: [{ product_id: 3, quantity: 1 }] });
  ok("the other env's products cannot be bought", r.status === 409, r);
  r = await post('order', { ...buyer, return_url: 'https://evil.example/', items: [{ product_id: 1, quantity: 1 }] });
  ok('it only sends buyers back to this site', r.status === 400);

  // PayFast: a notice as PayFast would send it
  const pf = (over = {}, pass = "it's a pass") => {
    const enc = (v) => encodeURIComponent(v).replace(/%20/g, '+').replace(/[!'()*~]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
    const f = { m_payment_id: 'order-0-22222222-2222-4222-8222-222222222222', pf_payment_id: '99', payment_status: 'COMPLETE', item_name: 'Order (9)!', item_description: '', amount_gross: '50.00', amount_fee: '-2.30', merchant_id: '10000100', ...over };
    const s = Object.entries(f).map(([k, v]) => k + '=' + enc(v)).join('&');
    return s + '&signature=' + createHash('md5').update(s + '&passphrase=' + enc(pass)).digest('hex');
  };
  sql(`INSERT INTO orders (env, session_id, reference, name, email, address, city, postcode, subtotal, shipping, total, gateway)
       VALUES (0, 1, 'order-0-22222222-2222-4222-8222-222222222222', 'a', 'a@b.c', 'a', 'b', 'c', 50, 0, 50, 'payfast');
       INSERT INTO order_items (order_id, product_id, title, quantity, price) SELECT MAX(id), 1, 'x', 1, 50 FROM orders`);
  const st = () => sql("SELECT status FROM orders WHERE gateway = 'payfast'");
  ok('a PayFast notice signed wrongly is refused', (await post('payfast-notify', pf({}, 'nope'))).status === 400 && st() === 'pending');
  ok("another merchant's notice is refused", (await post('payfast-notify', pf({ merchant_id: '5' }))).status === 400 && st() === 'pending');
  await post('payfast-notify', pf({ payment_status: 'CANCELLED' })); ok('a cancelled payment settles nothing', st() === 'pending');
  r = await post('payfast-notify', pf()); await post('payfast-notify', pf());
  ok('a genuine one settles once', st() === 'paid' && sql('SELECT stock FROM products WHERE id = 1') === '1', [r, st()]);

  // forms, reactions, privacy, limits
  r = await post('enquiry', { token: TOKEN, name: 'Jo', email: 'jo@example.com', message: 'Hi' });
  await post('enquiry', { token: TOKEN, name: 'Bot', email: 'jo@example.com', message: 'Hi', website: 'x' });
  ok('an enquiry is kept, a bot is not', r.status === 200 && sql('SELECT COUNT(*) FROM enquiries') === '1', r);
  await post('subscribe', { token: TOKEN, email: 'Jo@Example.com' }); r = await post('subscribe', { token: TOKEN, email: 'jo@example.com' });
  ok('an address subscribes once', r.status === 200 && sql('SELECT COUNT(*) FROM subscribers') === '1');
  r = await post('react', { token: TOKEN, page: '/a', reaction: 2 });
  ok('a reaction is counted', r.body.counts && r.body.counts['2'] === 1, r);
  await post('track-visit', { token: TOKEN, page: '/a' }, { 'User-Agent': 'Mozilla' }); r = await post('visits', { page: '/a' });
  ok('visits per week', r.body.total === 1 && r.body.series.length === 1, r);
  let last; for (let i = 0; i < 6; i++) last = await post('enquiry', { token: TOKEN, name: 'Jo', email: 'jo@example.com', message: 'Hi' });
  ok('too many are slowed', last.status === 429);
  ok('a stranger is told no by CORS', !(await fetch(backend + '/functions/v1/visits', { method: 'POST', headers: { Origin: 'https://evil.example' }, body: '{}' })).headers.get('access-control-allow-origin'));

  // makers and works: who may read them, their addresses, and rebuilding
  const calls = () => sql('SELECT COUNT(*) FROM net.calls');
  const anon = async (q) => (await fetch(backend + '/rest/v1/' + q)).json();
  const slugOf = (id, t = 'works') => sql(`SELECT slug FROM ${t} WHERE id = ${id}`);
  r = await asAdmin({ action: 'save', model: 'makers', row: { name: 'Zoë & Søn', published: true } });
  const m1 = r.body.row && r.body.row.id;
  ok('a maker gets a slug from its name, as in the browser', r.status === 200 && r.body.row.slug === 'zoe-s-n', r);
  ok('without its settings no rebuild is asked for, and the save stands', calls() === '0');
  sql("INSERT INTO vault.decrypted_secrets VALUES ('rebuild_url_0', 'https://api.github.com/x'), ('rebuild_token', 't')");
  const m2 = (await asAdmin({ action: 'save', model: 'makers', row: { name: 'Draft', published: false } })).body.row.id;
  ok('a change asks for a rebuild', calls() === '1' && sql("SELECT url || (body ->> 'ref') || (headers ->> 'Authorization') FROM net.calls") === 'https://api.github.com/xmainBearer t');
  const add = async (row) => (await asAdmin({ action: 'save', model: 'works', row: { maker_id: m1, published: true, ...row } })).body.row;
  const w1 = await add({ name: 'Blue morning', price: 10 }), w2 = await add({ name: 'Blue Morning!' }), w3 = await add({ name: 'Blue morning', maker_id: m2 }), w4 = await add({ name: 'Draft', published: false });
  ok('slugs are unique within a maker', w1.slug === 'blue-morning' && w2.slug === 'blue-morning-2' && w3.slug === 'blue-morning', [w1, w2, w3]);
  ok('drafts, and the works of one, cannot be read', JSON.stringify((await anon('works?select=id&order=id')).map((w) => w.id)) === JSON.stringify([w1.id, w2.id]) && (await anon('makers?select=id')).length === 1);
  let before = Number(calls());
  sql(`UPDATE works SET position = position + 1 WHERE env = 0`);
  ok('many rows at once ask once', Number(calls()) === before + 1);
  sql(`UPDATE works SET position = position WHERE env = 0`);
  ok('a save that changes nothing leaves the date alone', sql(`SELECT COUNT(DISTINCT updated_at) FROM works`) === '1');
  await asAdmin({ action: 'save', model: 'works', row: { id: w1.id, name: 'Evening' } });
  ok('renamed, it keeps its slug', slugOf(w1.id) === 'blue-morning' && sql('SELECT COUNT(*) FROM old_addresses') === '0');
  await asAdmin({ action: 'save', model: 'works', row: { id: w1.id, slug: 'The Evening' } });
  ok('a changed slug is tidied, and the old one kept', slugOf(w1.id) === 'the-evening' && (await anon('old_addresses?select=slug,work_id'))[0].slug === 'blue-morning');
  ok('a new work does not take an address that leads elsewhere', (await add({ name: 'Blue morning' })).slug === 'blue-morning-3');
  await asAdmin({ action: 'save', model: 'works', row: { id: w1.id, slug: 'blue-morning' } });
  ok('back at its first slug, only the other leads on', sql('SELECT slug FROM old_addresses') === 'the-evening', sql('SELECT slug FROM old_addresses'));
  await asAdmin({ action: 'save', model: 'works', row: { id: w1.id, maker_id: m2 } });
  ok('moved to another maker, it finds a free slug and leaves its address', slugOf(w1.id) === 'blue-morning-2' && sql(`SELECT maker_id FROM old_addresses WHERE slug = 'blue-morning'`) === String(m1));
  await asAdmin({ action: 'save', model: 'makers', row: { id: m1, slug: 'zoe' } });
  ok("a maker's old slug is kept; a draft's old addresses are not shown", JSON.stringify(await anon('old_addresses?select=slug,work_id')) === JSON.stringify([{ slug: 'zoe-s-n', work_id: null }]), await anon('old_addresses?select=slug,work_id'));
  r = await asAdmin({ action: 'remove', model: 'makers', id: m1 });
  ok('a maker with works is not deleted', r.status === 400 && slugOf(m1, 'makers') === 'zoe', r);
  before = Number(calls());
  await asAdmin({ action: 'remove', model: 'works', id: w1.id });
  ok('a deletion asks too, and takes its old addresses along', Number(calls()) === before + 1 && sql(`SELECT COUNT(*) FROM old_addresses WHERE work_id = ${w1.id}`) === '0');
  sql('ALTER TABLE net.calls RENAME TO broken');
  ok('a save outlives a failing call', (await asAdmin({ action: 'save', model: 'works', row: { id: w2.id, name: 'Still' } })).status === 200 && sql(`SELECT name FROM works WHERE id = ${w2.id}`) === 'Still');

  for (const t of ['orders', 'order_items', 'enquiries', 'subscribers', 'sessions', 'page_views', 'admins', 'rate_limits', 'reactions', 'projects', 'tasks']) {
    const rows = await (await fetch(backend + '/rest/v1/' + t)).json();
    ok('the public key reads nothing from ' + t, Array.isArray(rows) && rows.length === 0, rows);
  }
  const w = await fetch(backend + '/rest/v1/products?id=eq.1', { method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: '{"price":1}' });
  ok('the public key cannot change a price', sql('SELECT price FROM products WHERE id = 1') === '18.10', w.status);
  const rpc = await fetch(backend + '/rest/v1/rpc/mark_order_paid', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ p_reference: ref, p_amount: 1, p_currency: 'ZAR', p_gateway_id: '', p_fees: 0, p_paid_at: null }) });
  ok('the public key cannot settle an order', rpc.status === 401 || rpc.status === 403 || rpc.status === 404, rpc.status);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e, errors); process.exit(1); });
