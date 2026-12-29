/* ============================================================
   reactions.js — applause under an article, and its weekly visits.

     <button class="button" data-react="1">Valuable <span class="count"></span></button>
     <button class="button" data-react="2">Enjoyable <span class="count"></span></button>
     <span class="visits" hidden>visits <span class="spark-here"></span> <span class="count"></span></span>

   Every click counts; the server limits how fast. A reaction is a number,
   1 to 3; what each means is only written in the page. Offline, clicks
   are counted in this browser.

   Needs: online: online.js. Server: functions/react and visits, db/005.
   ============================================================ */

(function () {
  var buttons = document.querySelectorAll('[data-react]'), key = 'reactions:' + location.pathname, counts = {};

  function show() {
    buttons.forEach(function (b) { b.querySelector('.count').textContent = counts[b.dataset.react] || 0; });
  }
  function react(code) {
    counts[code] = (counts[code] || 0) + 1;         // at once; the server's answer corrects it
    show();
    //online-start
    callFunction('react', { token: sessionToken(), env: DB_ENV, page: location.pathname, reaction: Number(code) })
      .then(function (d) { counts = d.counts; show(); })
      .catch(function (e) { if (e.body && e.body.counts) { counts = e.body.counts; show(); } });
    return;
    //online-end
    try { localStorage.setItem(key, JSON.stringify(counts)); } catch (e) { /* blocked */ }
  }
  buttons.forEach(function (b) { b.addEventListener('click', function () { react(b.dataset.react); }); });

  //online-start
  if (buttons.length) callFunction('react', { env: DB_ENV, page: location.pathname }).then(function (d) { counts = d.counts; show(); }).catch(function () {});
  var visits = document.querySelectorAll('.visits');
  if (visits.length) callFunction('visits', { env: DB_ENV, page: location.pathname }).then(function (d) {
    if (!d.series.length) return;
    var max = Math.max.apply(null, d.series.map(function (w) { return w.views; })) || 1, last = d.series.length - 1;
    var points = d.series.map(function (w, i) { return (last ? 2 + i / last * 68 : 36).toFixed(1) + ',' + (16 - w.views / max * 14).toFixed(1); });
    visits.forEach(function (v) {
      v.querySelector('.spark-here').innerHTML = '<svg class="spark" width="72" height="18" viewBox="0 0 72 18" fill="none" aria-hidden="true">' +
        '<polyline points="' + points.join(' ') + '" stroke="currentColor" stroke-width="1.2"/>' +
        '<circle cx="' + points[last].split(',')[0] + '" cy="' + points[last].split(',')[1] + '" r="1.6" fill="currentColor"/></svg>';
      v.querySelector('.count').textContent = d.total;
      v.hidden = false;
    });
  }).catch(function () {});
  //online-end
  try { counts = JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { counts = {}; }
  show();
})();
