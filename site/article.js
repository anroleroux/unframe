/* ============================================================
   article.js — contents, numbering and cross-references for an article,
   driven by classes in its HTML; the list of changes; back to top.

     <div class="toc"><ul></ul></div>        filled from the h2s and h3s
     h2, h3            go in the contents
     .num              gets a number: 1, 2 … (h3: 2.1); add .rom for i, ii
     .ref data-ref="x" can be pointed at; anything else that is numbered
                       (class "ref num figure") counts by its type and is
                       labelled "Figure 1." (or data-label)
     <span class="figure-number" data-fid="x">figure</span>
                       becomes a link reading "figure 1"

     <button class="changes-toggle" aria-expanded="false" aria-controls="changes">2026-07-01</button>
     <ol class="changes" id="changes" hidden>…</ol>

   Works on each layer by itself. Needs: theme.js loaded first.
   ============================================================ */

(function () {
  function roman(n) {
    var out = '';
    [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'],
     [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']].forEach(function (p) { while (n >= p[0]) { out += p[1]; n -= p[0]; } });
    return out;
  }
  function shown(n, el) { return el.classList.contains('rom') ? roman(n) : String(n); }

  function number(el, text) {
    var span = document.createElement('span');
    span.className = 'numbering';
    span.textContent = text + ' ';
    el.insertBefore(span, el.firstChild);
  }

  ['alm', 'cos'].forEach(function (layer) {
    var root = document.getElementById(layer + '-layer'), article = root.querySelector('article');
    if (!article) return;
    var list = root.querySelector('.toc ul'), refs = {}, counts = {}, chapter = '';
    if (list) list.textContent = '';

    article.querySelectorAll('h2, h3, .ref').forEach(function (el) {
      var level = el.tagName === 'H2' ? 1 : el.tagName === 'H3' ? 2 : 0, text = el.textContent.trim(), n = '';
      if (level) {
        var type = level === 1 ? 'h2' : 'h3';
        if (level === 1) { counts.h3 = 0; chapter = ''; }
        if (el.classList.contains('num')) {
          counts[type] = (counts[type] || 0) + 1;
          n = shown(counts[type], el);
          if (level === 1) chapter = n; else if (chapter) n = chapter + '.' + n;
          number(el, level === 1 ? n + '.' : n);
        }
        el.id = layer + '-' + (el.dataset.ref || text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
        if (list) {
          var li = document.createElement('li'), a = document.createElement('a');
          if (level === 2) li.className = 'sub';
          a.href = '#' + el.id;
          a.textContent = el.textContent;
          li.appendChild(a);
          list.appendChild(li);
        }
      } else if (el.classList.contains('num')) {
        var kind = Array.prototype.filter.call(el.classList, function (c) { return !/^(ref|num|rom|block)$/.test(c); })[0] || 'item';
        counts[kind] = (counts[kind] || 0) + 1;
        n = shown(counts[kind], el);
        number(el.querySelector('figcaption, h4, p') || el, (el.dataset.label || kind.charAt(0).toUpperCase() + kind.slice(1)) + ' ' + n + '.');
        if (el.dataset.ref) el.id = layer + '-' + el.dataset.ref;
      }
      if (el.dataset.ref) refs[el.dataset.ref] = n;
    });

    article.querySelectorAll('.figure-number').forEach(function (el) {
      var key = el.dataset.fid;
      if (!(key in refs)) return;
      var a = document.createElement('a');
      a.href = '#' + layer + '-' + key;
      a.textContent = (el.textContent.trim() + ' ' + refs[key]).trim();
      el.textContent = '';
      el.appendChild(a);
    });
  });

  /* "updated": both layers' lists open and close together */
  var toggles = document.querySelectorAll('.changes-toggle');
  toggles.forEach(function (button) {
    button.addEventListener('click', function () {
      var open = button.getAttribute('aria-expanded') !== 'true';
      toggles.forEach(function (b) {
        b.setAttribute('aria-expanded', String(open));
        document.getElementById(b.getAttribute('aria-controls')).hidden = !open;
      });
    });
  });

  var up = document.getElementById('scroll-top');
  if (up) {
    var place = function () { up.hidden = window.scrollY < window.innerHeight; };
    window.addEventListener('scroll', place, { passive: true });
    up.addEventListener('click', function () { window.scrollTo({ top: 0 }); });
    place();
  }
})();
