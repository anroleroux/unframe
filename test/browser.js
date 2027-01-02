/* Drives the built demo in Chromium. Run by test/run.sh, which serves it.
   node test/browser.js http://localhost:PORT   (needs playwright) */
const { chromium } = require('playwright');
const at = process.argv[2], shots = process.env.SHOTS;
const errors = [];
let failed = 0;
function ok(name, pass, got) {
  if (!pass) failed++;
  console.log((pass ? 'ok   ' : 'FAIL ') + name + (pass || got === undefined ? '' : ' → ' + JSON.stringify(got)));
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const context = await browser.newContext({ viewport: { width: 1200, height: 850 }, reducedMotion: 'reduce' });
  await context.route(/fonts\.g|cdn\.jsdelivr/, (r) => {
    const three = process.env.THREE_DIR, m = /three@[\d.]+\/(.*)$/.exec(r.request().url());
    return three && m ? r.fulfill({ path: three + '/' + m[1], contentType: 'text/javascript' }) : r.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  const shot = (n) => shots && page.screenshot({ path: shots + '/' + n + '.png' });
  const text = (s) => page.locator(s).innerText();
  const path = () => new URL(page.url()).pathname;

  // the shop
  await page.goto(at + '/shop/');
  ok('five products', await page.locator('.product-card').count() === 5);
  await shot('shop');
  await page.click('.tabs >> text=Electronics');
  ok('a category has its own address', path() === '/shop/c/electronics' && await page.locator('.product-card').count() === 2, path());
  await page.goBack();
  ok('Back returns to all', await page.locator('.product-card').count() === 5);
  await page.click('text=Corner bracket');
  ok('a product has its own address and title', path() === '/shop/parts/corner-bracket' && (await page.title()).startsWith('Corner bracket'));
  await page.reload();
  ok('a deep link loads', (await text('#product h1')) === 'Corner bracket');
  await page.click('[aria-label="One more"]'); await page.click('text=Add to cart');
  await page.click('text=View cart');
  ok('the cart holds two', /R37\.00/.test(await text('.drawer')), await text('.drawer'));
  await page.click('.drawer [aria-label="One more"]'); await page.click('.drawer [aria-label="One more"]');
  ok('stock caps the cart', await page.locator('.drawer [aria-label="One more"]').isDisabled());
  await shot('cart');
  await page.click('.drawer >> text=Checkout');
  await page.fill('[name=name]', 'Ada <b>'); await page.fill('[name=email]', 'ada@example.com');
  await page.click('.ship >> text=Collect');
  ok('typing outlives a re-render', await page.inputValue('[name=name]') === 'Ada <b>');
  ok('the total follows shipping', /Total\s*R74\.00/.test(await text('.checkout aside')), await text('.checkout aside'));
  await page.fill('[name=address]', '1 Road'); await page.fill('[name=city]', 'Town'); await page.fill('[name=postcode]', '0001');
  await shot('checkout');
  await page.click('text=Place order');
  ok('the order is confirmed', /Thank you/.test(await text('#receipt')) && /\/order\/demo-/.test(path()));
  ok('the cart is empty and stock went down', await page.evaluate(() => cartCount() === 0 && byId('products', 2).stock === 0));

  // search
  await page.keyboard.press('/'); await page.keyboard.type('probe');
  ok('search finds', /Temperature probe/.test(await text('#search-results')));
  await page.keyboard.press('Enter');
  ok('Enter opens the first hit', path() === '/shop/parts/temperature-probe' && !(await page.isVisible('#search')));

  // the enquiry dialog
  await page.click('text=Ask a question');
  await page.fill('.dialog [name=name]', 'Ada'); await page.fill('.dialog [name=email]', 'ada@example.com');
  await page.fill('.dialog [name=message]', 'Hello'); await page.click('.dialog >> text=Send');
  ok('an enquiry is acknowledged', /We will reply/.test(await text('.dialog')));
  await page.keyboard.press('Escape');
  ok('Escape closes the dialog', !(await page.isVisible('.dialog')));

  // sign in, then change the catalogue
  await page.click('.nav >> text=Manage');
  ok('manage asks for sign-in', /Sign in to change/.test(await text('#manage')));
  await page.click('#manage .btn');
  await page.fill('#signin [name=email]', 'ada@example.com'); await page.click('text=Send me a link');
  ok('signed in', /ada@example.com/.test(await text('#header')));
  await page.click('.nav >> text=Manage');
  await page.click('text=Add product');
  await page.fill('#editProducts [name=name]', 'Corner bracket'); await page.selectOption('#editProducts [name=category_id]', '3');
  await page.fill('#editProducts [name=price]', '1399'); await page.fill('#editProducts [name=stock]', '3');
  await page.click('#editProducts >> text=Save');
  ok('a new product gets its own slug', await page.evaluate(() => byId('products', 6).slug === 'corner-bracket-2' && byId('products', 6).category_id === 3),
    await page.evaluate(() => byId('products', 6)));
  await page.click('#editProducts .row >> nth=5');
  await page.click('[aria-label="Edit Price"]'); await page.fill('.editable--open input', '1250.5'); await page.keyboard.press('Enter');
  ok('edited in place', /R1,250\.50/.test(await text('#editProducts')), await text('#editProducts'));
  await page.click('[aria-label="Edit Category"]'); await page.selectOption('.editable--open select', '1'); await page.click('.editable--open >> text=Save');
  ok('a select saves a number', await page.evaluate(() => byId('products', 6).category_id === 1 && editProducts.editing_field === null));
  await shot('edit');
  await page.click('#editProducts >> text=Delete');
  ok('Delete asks once more', /Sure\?/.test(await text('#editProducts')));
  await page.click('text=Sure?');
  ok('deleted', await page.evaluate(() => loadLocal('products').length === 5) && await page.locator('#editProducts .row').count() === 5);
  await page.click('#manage >> text=Categories');
  await page.click('text=Add category'); await page.fill('#editCategories [name=name]', 'Kits & boxes'); await page.click('#editCategories >> text=Save');
  await page.click('.nav >> text=Shop');
  ok('a new category shows in the shop', /Kits & boxes/.test(await text('.tabs')) && !(await page.isVisible('#editCategories .row')));

  // the other pieces
  await page.goto(at + '/app/');
  await page.waitForSelector('#editTasks .row');
  ok('the app starts with its tasks, without signing in', await page.locator('#editTasks .row').count() === 4);
  await shot('app');
  await page.click('text=Add task'); await page.fill('#editTasks [name=title]', 'Water <it>');
  await page.selectOption('#editTasks [name=project_id]', '2'); await page.selectOption('#editTasks [name=status]', 'Doing');
  await page.click('#editTasks >> text=Save');
  ok('a task is added to its project', /Water <it>\s*Garden\s*Doing/.test(await text('#editTasks .row >> nth=4')), await text('#editTasks .row >> nth=4'));
  await page.click('.tabs >> text=Projects'); await page.waitForSelector('#editProjects .row');
  ok('projects count their open tasks', /Garden\s*2 open tasks/.test(await text('#editProjects')), await text('#editProjects'));
  await page.reload(); await page.waitForSelector('#editProjects .row');
  ok('the app has its own addresses', path() === '/app/projects');
  await page.goto(at + '/nowhere'); ok('an unknown address says so', await page.isVisible('text=There is no page here'));
  await page.goto(at + '/app/');

  // the page of components
  await page.click('.nav >> text=Pieces');
  await page.hover('.chart__hit >> nth=1', { force: true });
  ok('the chart says what happened', /First prototype/.test(await text('.chart__tip')));
  await shot('pieces');
  await page.click('[aria-label="Open Circuit board"]'); await page.keyboard.press('ArrowRight');
  ok('the lightbox steps', /Drivers · 3 of 3/.test(await text('.lightbox')));
  await page.keyboard.press('Escape');
  await page.setInputFiles('input[type=file]', { name: 'a.svg.png', mimeType: 'image/png',
    buffer: Buffer.from(await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 2000; c.height = 1000; c.getContext('2d').fillRect(0, 0, 9, 9); return c.toDataURL().split(',')[1]; }), 'base64') });
  await page.waitForSelector('img[alt^="Your picture"]');
  ok('a picture is shrunk to 400 px', await page.evaluate(() => new Promise((r) => { const i = new Image(); i.onload = () => r(i.width === 400 && i.height === 200); i.src = pieces.image; })));
  ok('the viewer is in its place', await page.locator('[data-viewer] .viewer').count() === 1);
  if (process.env.THREE_DIR) {
    await page.click('text=Enable 3D');
    await page.waitForSelector('.viewer.is-live', { timeout: 20000 });
    ok('the 3D model loads', await page.locator('.layer').count() === 2);
    await page.evaluate(() => { pieces.image = ''; });
    await page.waitForTimeout(300);
    ok('the canvas outlives a re-render', await page.locator('.viewer.is-live canvas').count() === 1);
    await page.locator('[data-viewer]').scrollIntoViewIfNeeded();
    await shot('viewer');
  }

  // narrow
  await page.setViewportSize({ width: 390, height: 844 });
  for (const p of ['shop/', 'shop/parts/m3-screw-kit', 'shop/checkout', 'shop/account', 'shop/manage', 'app/', 'app/projects', 'app/pieces']) {
    await page.goto(at + '/' + p);
    await page.waitForSelector('.nav');
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok('no sideways scroll on a phone: /' + p, over <= 0, over);
    if (p === 'shop/') await shot('phone-shop');
  }
  await shot('phone');

  // opened from disk, without a server
  if (process.env.SHOP_FILE) {
    await page.goto('file://' + process.env.SHOP_FILE);
    await page.click('.product-card >> nth=0 >> text=Add');
    await page.reload(); await page.waitForSelector('.product-card');
    ok('a shop runs from a file, and keeps its data', await page.evaluate(() => cartCount()) === 1);
    ok('its pictures load too', await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().then(() => true, () => false))).then((all) => all.length > 0 && all.every(Boolean))));
    await page.goto(at + '/shop/');
  }

  // the catalogue: one page to use, a file for each address
  const cat = at + '/catalogue/';
  await page.setViewportSize({ width: 1200, height: 850 });
  await page.goto(cat);
  await shot('catalogue');
  await page.evaluate(() => { window.sameLoad = true; });
  await page.click('.nav >> text=Makers'); await page.click('#makers >> text=Ada Marsh');
  ok('a maker opens in place, with its own address and title', path() === '/catalogue/makers/ada-marsh/' && await page.title() === 'Ada Marsh | Example catalogue' && await page.evaluate(() => window.sameLoad), [path(), await page.title()]);
  await shot('catalogue-maker');
  await page.click('#maker .work-card >> text=Tall jug');
  ok('a work opens over its maker', path() === '/catalogue/makers/ada-marsh/tall-jug/' && await page.isVisible('.work-over') && await page.isVisible('#maker h1'));
  ok('its head follows', await page.evaluate(() => document.querySelectorAll('link[rel=canonical]').length === 1 && document.querySelector('link[rel=canonical]').href.endsWith('/makers/ada-marsh/tall-jug/') &&
    JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent).offers.availability === 'https://schema.org/SoldOut'));
  await shot('catalogue-over');
  const headNow = () => page.evaluate(() => [document.title].concat([...document.querySelectorAll('[data-head]')].map((e) => e.outerHTML)).join('\n'));
  const stepped = await headNow();
  await page.reload();
  ok('opened directly it is a page, with the same head', !(await page.isVisible('.work-over')) && await text('#work h1') === 'Tall jug' && await headNow() === stepped, [stepped, await headNow()]);
  ok('a sold work leads to what is left', /Sold/.test(await text('#work .work__price')) && /Available by Ada Marsh[^]*River bowl/.test(await text('#work')) && !(await page.isVisible('#work >> text=Ask about')));
  await shot('catalogue-work');
  await page.goBack(); await page.waitForSelector('#maker h1');
  await page.click('#maker .work-card >> text=River bowl'); await page.keyboard.press('Escape');
  await page.waitForSelector('.work-over', { state: 'detached' });
  ok('Escape goes back to the maker', path() === '/catalogue/makers/ada-marsh/' && !(await page.evaluate(() => document.body.classList.contains('is-locked'))));
  await page.goBack(); await page.waitForSelector('.work-over');
  await page.goBack(); await page.waitForSelector('.work-over', { state: 'detached' });
  ok('Back steps through them', path() === '/catalogue/makers/ada-marsh/' && await page.isVisible('#maker h1'));
  await page.goto(cat + 'makers/ada/tall-jug/'); await page.waitForURL('**/makers/ada-marsh/tall-jug/');
  ok('an old address leads on', await text('#work h1') === 'Tall jug');
  for (const p of ['makers/nobody/', 'makers/ada-marsh/nothing/', 'makers/cleo-draft/', 'makers/ben-okoro/unfinished-chair/']) {
    const r = await page.goto(cat + p); await page.waitForSelector('text=There is no page here');
    ok('404 for ' + p, r.status() === 404);
  }
  await page.goto(cat + 'manage/');            // signed in since the shop: the same origin
  await page.click('.tabs >> text=Works'); await page.click('#editWorks .row >> nth=5');
  await page.click('[aria-label="Edit Name"]'); await page.fill('.editable--open input', 'Finished chair'); await page.keyboard.press('Enter'); await page.waitForSelector('.editable--open', { state: 'detached' });
  await page.click('[aria-label="Edit Published"]'); await page.selectOption('.editable--open select', 'true'); await page.click('.editable--open >> text=Save'); await page.waitForSelector('.editable--open', { state: 'detached' });
  ok('renamed, a work keeps its slug; published is a boolean', await page.evaluate(() => byId('works', 6).slug === 'unfinished-chair' && byId('works', 6).published === true), await page.evaluate(() => byId('works', 6)));
  await page.setViewportSize({ width: 390, height: 844 });
  for (const p of ['', 'makers/', 'makers/ada-marsh/', 'makers/ada-marsh/river-bowl/', 'manage/works/']) {
    await page.goto(cat + p); await page.waitForSelector('.nav');
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok('no sideways scroll on a phone: /catalogue/' + p, over <= 0, over);
  }
  await page.goto(cat + 'makers/ada-marsh/river-bowl/'); await shot('catalogue-phone');
  if (process.env.SHOP_FILE) {
    await page.goto('file://' + process.env.SHOP_FILE.replace('/shop/', '/catalogue/'));
    await page.click('#home .work-card__link >> nth=0');
    ok('a catalogue runs from a file', /#\/makers\//.test(page.url()) && await page.isVisible('#work h1'), page.url());
  }

  // the site
  await page.setViewportSize({ width: 1200, height: 850 });
  await page.goto(at + '/site/');
  await shot('site');
  await page.click('.list a');
  await page.waitForURL('**/example.html');
  ok('contents are numbered', /1\. Numbering\s+1\.1 The rules\s+2\. Response/.test(await text('.toc')), await text('.toc'));
  ok('references resolve', /so figure 1 keeps.*in section 1\.1\./.test(await text('article p >> nth=0')), await text('article p >> nth=0'));
  ok('ids are unique', await page.evaluate(() => { const ids = [...document.querySelectorAll('[id]')].map((e) => e.id); return new Set(ids).size === ids.length; }));
  await page.click('.changes-toggle');
  ok('the changes open', /second figure/.test(await text('.changes')));
  await page.click('[data-react="1"]'); await page.reload();
  ok('a reaction is counted', /1/.test(await text('[data-react="1"] .count')));
  await shot('site-article');
  await page.emulateMedia({ colorScheme: 'dark' }); await shot('site-dark'); await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(at + '/site/contact.html');
  await page.fill('[name=name]', 'Ada'); await page.fill('[name=email]', 'a@example.com'); await page.fill('[name=message]', 'Hi');
  await page.click('form button');
  ok('the contact form answers', /Sent/.test(await text('.form-status')));
  await page.setViewportSize({ width: 390, height: 844 });
  for (const p of ['', 'example.html', 'contact.html']) {
    await page.goto(at + '/site/' + p);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok('no sideways scroll on a phone: /site/' + p, over <= 0, over);
  }
  await shot('site-phone');

  ok('no script errors', !errors.length, errors);
  await browser.close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e, errors); process.exit(1); });
