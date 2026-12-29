/* ============================================================
   theme.js — almanac by day, cosmos by night: the page crossfades with
   the sun where the visitor is, or stays on the theme they choose.

   Markup, in this order, directly under <body>:
     <button class="sun-panel-toggle" …>☀</button>
     <aside id="sun-panel" hidden></aside>          filled in here
     <div id="live-wrapper">
       <div id="alm-layer" class="almanac">…</div>
       <div id="cos-layer" class="cosmos"></div>
     </div>
   An empty cosmos layer is filled with a copy of the almanac one, so a
   page's words are written once. For words that differ, use the classes
   almanac-only and cosmos-only; or write out both layers.
   Ids in the copy become cos-<id>. Listen on classes, not ids.

   Any element with data-now="date|time|year" shows it, ticking.

   The place comes from the browser's time zone (a guess at longitude, no
   lookup) unless SUN_PLACE is set before this file.

   Needs: nothing. Load it first. Gives: theme("day" | "night" | null).
   Style: root.css, almanac.css, cosmos.css.
   ============================================================ */

(function () {
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var alm = document.getElementById('alm-layer'), cos = document.getElementById('cos-layer');
  var panel = document.getElementById('sun-panel'), toggle = document.querySelector('.sun-panel-toggle');
  var place = window.SUN_PLACE || { lat: -30, lon: -new Date().getTimezoneOffset() / 4 };
  var chosen = null, scrubbed = null;
  try { chosen = localStorage.getItem('theme'); } catch (e) { /* blocked */ }

  if (!cos.children.length) {
    Array.prototype.forEach.call(alm.children, function (el) { cos.appendChild(el.cloneNode(true)); });
    cos.querySelectorAll('[id]').forEach(function (el) { el.id = 'cos-' + el.id; });
    cos.querySelectorAll('[aria-controls]').forEach(function (el) { el.setAttribute('aria-controls', 'cos-' + el.getAttribute('aria-controls')); });
  }

  panel.innerHTML =
    '<svg viewBox="0 0 220 70" aria-hidden="true"><line x1="0" y1="50" x2="220" y2="50" stroke="currentColor" opacity=".5"/>' +
      '<circle class="sun" r="6" fill="#d9992b"/></svg>' +
    '<dl><dt>Sun</dt><dd class="phase"></dd><dt>Time</dt><dd class="time"></dd></dl>' +
    '<label>Hour of the day<input type="range" min="0" max="24" step="0.05"></label>' +
    '<div class="modes"><button type="button" data-mode="">Auto</button><button type="button" data-mode="day">Day</button><button type="button" data-mode="night">Night</button></div>';
  var slider = panel.querySelector('input'), sun = panel.querySelector('.sun');

  /* Degrees the sun stands above the horizon (Spencer's series). */
  function elevation(at) {
    var rad = Math.PI / 180, day = Math.floor((at - Date.UTC(at.getUTCFullYear(), 0, 1)) / 864e5);
    var g = 2 * Math.PI / 365 * day;
    var decl = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g);
    var eot = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .04089 * Math.sin(2 * g)) / 60;
    var hour = at.getUTCHours() + at.getUTCMinutes() / 60 + place.lon / 15 + eot;
    var angle = (hour - 12) * 15 * rad, lat = place.lat * rad;
    return Math.asin(Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(angle)) / rad;
  }

  function pad(n) { return String(n).padStart(2, '0'); }

  function tick() {
    var now = new Date(), at = new Date(now);
    if (scrubbed === null) slider.value = now.getHours() + now.getMinutes() / 60;
    else at.setHours(Math.floor(scrubbed), Math.floor(scrubbed % 1 * 60), 0, 0);
    var up = elevation(at);
    var t = Math.max(0, Math.min(1, (up + 1) / 2)), night = 1 - t * t * (3 - 2 * t);     // fades over the last 2°
    if (chosen) night = chosen === 'night' ? 1 : 0;
    var dark = night > .5;

    alm.style.opacity = 1 - night;
    cos.style.opacity = night;
    alm.inert = dark;                       // the hidden layer takes no clicks, focus or reading
    cos.inert = !dark;
    document.body.classList.toggle('night', dark);

    panel.querySelector('.phase').textContent = up.toFixed(0) + '°, ' +
      (up > 10 ? 'day' : up > 0 ? 'golden hour' : up > -6 ? 'twilight' : 'night');
    panel.querySelector('.time').textContent = pad(at.getHours()) + ':' + pad(at.getMinutes());
    sun.setAttribute('cx', 10 + (at.getHours() + at.getMinutes() / 60) / 24 * 200);
    sun.setAttribute('cy', 50 - Math.max(-30, Math.min(80, up)) / 80 * 42);
    panel.querySelectorAll('[data-mode]').forEach(function (b) {
      b.setAttribute('aria-pressed', String((chosen || '') === b.dataset.mode && (chosen !== null || scrubbed === null)));
    });
    document.querySelectorAll('[data-now]').forEach(function (el) {
      var k = el.dataset.now;
      el.textContent = k === 'year' ? now.getFullYear()
        : k === 'time' ? pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds())
        : now.toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' });
    });
  }

  window.theme = function (mode) {
    chosen = mode || null;
    scrubbed = null;
    try { if (chosen) localStorage.setItem('theme', chosen); else localStorage.removeItem('theme'); } catch (e) { /* blocked */ }
    tick();
  };
  panel.addEventListener('click', function (e) { if (e.target.dataset.mode !== undefined) theme(e.target.dataset.mode); });
  slider.addEventListener('input', function () { chosen = null; scrubbed = Math.min(23.99, Number(slider.value)); tick(); });
  toggle.addEventListener('click', function () {
    panel.hidden = !panel.hidden;
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
  });
  tick();
  setInterval(tick, 1000);

  /* Stars at one density however long the page is: the viewBox is the
     layer's own size in pixels. */
  var stars = document.createElementNS(SVG_NS, 'svg'), drawn = '';
  stars.setAttribute('class', 'stars');
  stars.setAttribute('aria-hidden', 'true');
  cos.insertBefore(stars, cos.firstChild);
  new ResizeObserver(function () {
    var w = cos.offsetWidth, h = cos.offsetHeight, size = Math.round(w / 40) + 'x' + Math.round(h / 80);
    if (!w || size === drawn) return;
    drawn = size;
    var out = '', n = Math.min(400, Math.round(w * h / 38000));
    for (var i = 0; i < n; i++) {
      out += '<circle cx="' + (i * 137.508 % w).toFixed(1) + '" cy="' + ((i * 7321 + 47) % h) + '" r="' +
        (.4 + i * 31 % 11 / 18).toFixed(2) + '" fill="#ece2c8" opacity="' + (.25 + i * 19 % 7 / 12).toFixed(2) + '"/>';
    }
    stars.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    stars.innerHTML = out;
  }).observe(cos);
})();
