/* The catalogue starter's production build, from a stand-in database, and
   then in Chromium with and without JavaScript, and with the database slow
   or gone. node test/pages.js   (run by test/run.sh, after make demo) */
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), http = require('http'), path = require('path');
let failed = 0;
function ok(name, pass, got) { if (!pass) failed++; console.log((pass ? 'ok   ' : 'FAIL ') + name + (pass || got === undefined ? '' : ' → ' + JSON.stringify(got))); }

const dir = path.join(__dirname, '../build/catalogue'), dist = dir + '/ui/dist';
const day = '2026-03-04T10:00:00+00:00';
const maker = (id, name, slug, more) => ({ id, name, slug, bio: name + ' works by hand.', image: '', image_alt: '', position: id, published: true, updated_at: day, ...more });
const work = (id, maker_id, name, slug, more) => ({ id, maker_id, name, slug, kind: 'bowl', medium: 'Clay', size: '9 cm', year: '2025', price: 120.5, status: 'available',
  description: 'Made in spring.', image: 'https://img.example/' + id + '.jpg', image_alt: '', position: id, published: true, updated_at: day, ...more });
let db = {
  makers: [maker(1, 'Jo </script><b>"$&', 'jo'), maker(2, 'Mo', 'mo')],
  works: [work(1, 1, 'One', 'one', { description: '</script><script>window.bad = 1</script> $& "quoted"' }), work(2, 1, 'Two', 'two', { status: 'sold' })]
    .concat(Array.from({ length: 1100 }, (_, i) => work(i + 3, 2, 'Bowl ' + i, 'bowl-' + i))),
  old_addresses: [{ id: 1, maker_id: 1, work_id: null, slug: 'joanna' }, { id: 2, maker_id: 2, work_id: 1, slug: 'first' }],
};
let wait = 0, down = false, asked = [];
const api = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x'), model = url.pathname.split('/').pop();
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS' || !url.pathname.startsWith('/rest/')) return res.end('{}');
  asked.push(url.searchParams.get('env'));
  if (down) { res.statusCode = 500; return res.end('{}'); }
  const from = Number(url.searchParams.get('offset') || 0);      // as Supabase does, never more than 1000
  setTimeout(() => res.end(JSON.stringify(db[model].slice(from, from + Math.min(1000, Number(url.searchParams.get('limit') || 1000))))), wait);
});
const build = (to, ...more) => new Promise((done) => {
  const p = spawn('make', ['-s', '-C', dir, to, 'SUPABASE_URL=http://localhost:5596', 'SUPABASE_PUBLISHABLE_KEY=k', ...more]);
  let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  p.on('close', (status) => done({ status, out }));
});
const read = (p) => fs.existsSync(dist + '/' + p) ? fs.readFileSync(dist + '/' + p, 'utf8') : '';

(async () => {
  await new Promise((r) => api.listen(5596, r));
  const t = Date.now(), made = await build('prd', 'SITE_URL=http://localhost:8124/');
  ok('the production build', made.status === 0 && asked.every((e) => e === 'eq.1'), made.out);
  ok('over a thousand pages, in ' + Math.round((Date.now() - t) / 1000) + ' s', read('makers/mo/bowl-1099/index.html').includes('<h1'));
  const html = read('makers/jo/one/index.html'), map = read('sitemap.xml');
  ok('the sitemap lists every public page, once', (map.match(/<loc>/g) || []).length === 2 + 2 + 1102 && map.includes('<loc>http://localhost:8124/makers/jo/two/</loc><lastmod>2026-03-04</lastmod>') && !/joanna|manage|account/.test(map));
  ok('robots.txt names it', read('robots.txt').includes('Allow: /\nSitemap: http://localhost:8124/sitemap.xml'));
  ok('production lets search engines in', !/noindex/.test(html) && /noindex/.test(read('manage/index.html')) && /noindex/.test(read('404.html')));
  ok('an old address leads on, a work of an old maker too', ['makers/joanna', 'makers/joanna/one', 'makers/mo/first', 'makers/joanna/two'].every((p) => /http-equiv="refresh"/.test(read(p + '/index.html'))));
  ok('no demo and no placeholder is left', !/DEMO_VERSION = |__S[A-Z_]+__/.test(read('app.js')) && !fs.existsSync(dist + '/render.js'));

  const server = spawn('python3', [path.join(__dirname, '../make/serve.py'), dist, '/', '8124'], { stdio: 'ignore' });
  process.on('exit', () => server.kill());
  await new Promise((r) => setTimeout(r, 800));
  const browser = await chromium.launch(), at = 'http://localhost:8124/', errors = [];
  const open = async (options) => {
    const p = await (await browser.newContext(options)).newPage();
    p.setDefaultTimeout(6000);
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route('https://img.example/**', (r) => r.abort());
    return p;
  };

  // what a crawler reads
  const plain = await open({ javaScriptEnabled: false });
  for (const p of ['', 'makers/', 'makers/jo/', 'makers/jo/one/', 'makers/jo/two/']) {
    await plain.goto(at + p);
    const attr = (s, a) => plain.locator(s).getAttribute(a);
    const alts = await plain.locator('main img').evaluateAll((all) => all.map((i) => i.alt));
    ok('without JavaScript: /' + p, await plain.title() && await attr('meta[name=description]', 'content') && await attr('link[rel=canonical]', 'href') === at + p &&
      await plain.locator('h1').count() === 1 && await plain.isVisible('h1') && /^http/.test(await attr('meta[property="og:image"]', 'content')) && alts.every(Boolean) &&
      await plain.locator('a[href*="#"]').count() === 0, alts);
  }
  await plain.goto(at + 'makers/');
  await plain.click('main >> text=Jo <'); await plain.click('main >> text=Two');
  ok('without JavaScript the links still lead there', plain.url() === at + 'makers/jo/two/');
  await plain.goto(at + 'makers/jo/one/');
  const data = JSON.parse(await plain.locator('script[type="application/ld+json"]').textContent());
  ok('Product data, whatever is in the text', data['@type'] === 'Product' && data.offers.price === '120.50' && data.offers.priceCurrency === 'ZAR' && /InStock$/.test(data.offers.availability) && data.description === db.works[0].description && data.image[0] === 'https://img.example/1.jpg', data);
  ok('a descriptive title', await plain.title() === 'One, bowl by ' + db.makers[0].name + ' | Example catalogue', await plain.title());

  // the browser takes over what the build wrote
  wait = 600;
  const page = await open();
  await page.addInitScript(() => {
    window.least = Infinity;
    document.addEventListener('DOMContentLoaded', () => new MutationObserver(() => { window.least = Math.min(window.least, document.querySelector('main').innerText.length); })
      .observe(document.querySelector('main'), { childList: true, subtree: true, attributes: true }));
  });
  await page.goto(at + 'makers/jo/');
  await page.evaluate(() => { window.h1 = document.querySelector('h1'); });
  ok('the content is there while the data is on its way', await page.isVisible('h1') && await page.locator('[data-built]').count() === 1);
  await page.waitForFunction(() => !document.querySelector('[data-built]'));
  ok('taking over neither empties nor replaces it', await page.evaluate(() => window.h1.isConnected && window.least > 50), await page.evaluate(() => window.least));
  await page.click('#maker >> text=One'); await page.waitForSelector('.work-over');
  ok('nothing in a text runs', await page.evaluate(() => window.bad === undefined));
  wait = 0;

  // rows that changed since the build
  db.works.push(work(5000, 1, 'Just made', 'just-made')); db.works = db.works.filter((w) => w.id !== 2);
  const early = await page.goto(at + 'makers/jo/just-made/'); await page.waitForSelector('#work >> text=Just made');
  ok('a new work shows before its page is built', early.status() === 404);
  await page.goto(at + 'makers/jo/two/'); await page.waitForSelector('text=There is no page here');
  ok('a removed one is gone before its page is', await page.locator('meta[name=robots]').getAttribute('content') === 'noindex');
  const again = await build('prd', 'SITE_URL=http://localhost:8124/');
  ok('after the next build: one more page, one less', again.status === 0 && read('makers/jo/just-made/index.html') && !read('makers/jo/two/index.html') && !read('sitemap.xml').includes('/two/'));
  ok('and the removed one is a 404', (await page.goto(at + 'makers/jo/two/')).status() === 404);

  // storage refused
  const strict = await open();
  await strict.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }));
  await strict.goto(at + 'makers/jo/one/'); await strict.waitForFunction(() => !document.querySelector('[data-built]'));
  ok('it works where storage is blocked', await strict.isVisible('#work h1'));

  // the database gone
  down = true;
  const alone = await open();
  await alone.goto(at + 'makers/jo/'); await alone.waitForTimeout(300);
  await alone.click('#maker >> text=One'); await alone.waitForURL('**/makers/jo/one/');
  ok('without the database the pages still work', await alone.isVisible('#work h1'));
  ok('and a build stops', (await build('prd', 'DOMAIN=example.com')).status !== 0);
  down = false;
  ok('no script errors', !errors.length, errors);
  await browser.close();

  // builds that must not go out
  const full = db;
  db = { makers: [], works: [], old_addresses: [] };
  ok('a build with no rows stops, unless told', (await build('prd', 'DOMAIN=example.com')).status !== 0 && (await build('prd', 'DOMAIN=example.com', 'EMPTY=yes')).status === 0);
  db = { ...full, works: [work(1, 1, 'Out', '../../out')] };
  ok('a slug cannot leave the folder', (await build('prd', 'DOMAIN=example.com')).status !== 0);
  ok('a build without its address stops', (await build('prd')).status !== 0);
  db = { ...full, works: full.works.slice(0, 2) };
  asked = [];
  const stg = await build('stg', 'DOMAIN=example.com');
  ok('staging reads its own rows and keeps out of search', stg.status === 0 && asked.every((e) => e === 'eq.0') && /DB_ENV = 0;/.test(read('app.js')) && ['index.html', 'makers/jo/one/index.html', 'makers/joanna/index.html'].every((p) => /noindex/.test(read(p))) && /Disallow: \/\n/.test(read('robots.txt')) && !read('sitemap.xml'), stg.out);
  ok('the domain is in the addresses', /href="https:\/\/example.com\/makers\/jo\/one\/"/.test(read('makers/jo/one/index.html')) && read('CNAME') === 'example.com\n');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
