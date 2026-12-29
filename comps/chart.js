/* ============================================================
   chart.js — values over time, as one inline SVG. No library.

     lineChart({
         label: "The company's value",
         format: moneyShort,
         step: true,                       hold each value until the next
         series: [{ name: "Value", points: [{ at: "2026-01-04", value: 1200, note: "First sale" }] },
                  { name: "Projected", dashed: true, points: […] }],
         band: { name: "Low – high", points: [{ at, low, high }] }     (optional)
     })                                   → HTML for a template

   Hover or focus a marker for what happened; the same figures are there as
   a table; the last value is labelled at its end.
     sparkline([3, 5, 2, 9])              → a word-sized line

   Needs: reactivity.js (esc). Style: chart.css.
   ============================================================ */

function chartTime(at) { return new Date(at).getTime(); }
function chartDate(at) { return new Date(at).toISOString().slice(0, 10); }

/* A round step that gives about `n` gridlines: 1, 2 or 5 × 10ⁿ. */
function chartStep(range, n) {
    var raw = range / n || 1, mag = Math.pow(10, Math.floor(Math.log10(raw))), r = raw / mag;
    return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 5 ? 5 : 10) * mag;
}

function lineChart(o) {
    var series = o.series.filter(function (s) { return s.points.length; }), band = o.band && o.band.points.length ? o.band : null;
    var format = o.format || String;
    if (!series.length) return '<p class="empty">Nothing to show yet.</p>';

    var W = 760, H = 260, L = 60, R = 130, T = 16, B = 30, iw = W - L - R, ih = H - T - B;
    var times = [], values = [0];
    series.forEach(function (s) { s.points.forEach(function (p) { times.push(chartTime(p.at)); values.push(p.value); }); });
    if (band) band.points.forEach(function (p) { times.push(chartTime(p.at)); values.push(p.low, p.high); });
    var t0 = Math.min.apply(null, times), t1 = Math.max.apply(null, times);
    var top = Math.max.apply(null, values), bottom = Math.min.apply(null, values), step = chartStep(top - bottom, 4);
    var y1 = Math.ceil(top / step) * step || step, y0 = Math.floor(bottom / step) * step;
    var r1 = function (n) { return Math.round(n * 10) / 10; };
    var x = function (at) { return r1(L + (t1 === t0 ? iw : (chartTime(at) - t0) / (t1 - t0) * iw)); };
    var y = function (v) { return r1(T + ih - (v - y0) / (y1 - y0) * ih); };

    var grid = "", i;
    for (i = 0; y0 + i * step <= y1 + step / 1e6; i++) {
        var v = y0 + i * step;
        grid += '<line class="chart__grid" x1="' + L + '" x2="' + (L + iw) + '" y1="' + y(v) + '" y2="' + y(v) + '"/>' +
                '<text class="chart__tick" x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + esc(format(Number(v.toPrecision(12)))) + '</text>';
    }
    var days = (t1 - t0) / 864e5, marks = t1 === t0 ? 1 : 5;
    for (i = 0; i < marks; i++) {
        var at = new Date(t0 + (marks === 1 ? 0 : (t1 - t0) * i / (marks - 1)));
        grid += '<text class="chart__tick" x="' + x(at) + '" y="' + (H - 8) + '" text-anchor="middle">' +
            esc(at.toLocaleDateString(undefined, days > 300 ? { month: "short", year: "numeric" } : { day: "numeric", month: "short" })) + '</text>';
    }

    /* Out along the points; stepped, across at the old value and then up or down. */
    var path = function (points, key) {
        return points.map(function (p, n) {
            var to = x(p.at) + ',' + y(p[key]);
            return !n ? to : (o.step ? 'L' + x(p.at) + ',' + y(points[n - 1][key]) : '') + 'L' + to;
        }).join("");
    };
    var area = "";
    if (band) {
        var back = path(band.points, "low").split("L").reverse().join("L");
        area = '<path class="chart__band" d="M' + path(band.points, "high") + 'L' + back + 'Z"/>';
    }

    var lines = "", dots = "", ends = [];
    series.forEach(function (s, n) {
        var cls = ' chart--' + (n + 1) + (s.dashed ? ' chart--dashed' : ''), last = s.points[s.points.length - 1];
        lines += '<path class="chart__line' + cls + '" d="M' + path(s.points, "value") + '"/>';
        ends.push({ value: last.value, y: y(last.value) + 4, text: format(last.value) + " " + s.name.toLowerCase() });
        if (s.dashed) return;
        s.points.forEach(function (p) {
            dots += '<circle class="chart__dot' + cls + '" cx="' + x(p.at) + '" cy="' + y(p.value) + '" r="4"/>' +
                    '<circle class="chart__hit" cx="' + x(p.at) + '" cy="' + y(p.value) + '" r="12" tabindex="0" ' +
                        'data-when="' + esc(chartDate(p.at)) + '" data-note="' + esc(p.note || s.name) + '" data-value="' + esc(format(p.value)) + '" ' +
                        'onmouseenter="chartTip(this)" onfocus="chartTip(this)" onmouseleave="chartTip(this, true)" onblur="chartTip(this, true)"/>';
        });
    });
    ends.sort(function (a, b) { return a.y - b.y; });
    ends.forEach(function (e, n) { if (n) e.y = Math.max(e.y, ends[n - 1].y + 15); });      // labels never touch
    var labels = ends.map(function (e) {
        return '<text class="chart__end" x="' + (L + iw + 10) + '" y="' + r1(e.y) + '">' + esc(e.text) + '</text>';
    }).join("");

    var rows = [];
    series.forEach(function (s) { s.points.forEach(function (p) { rows.push({ at: chartDate(p.at), name: s.name, note: p.note || "", value: format(p.value) }); }); });
    if (band) band.points.forEach(function (p) { rows.push({ at: chartDate(p.at), name: band.name, note: "", value: format(p.low) + " – " + format(p.high) }); });
    rows.sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; });

    var legend = series.map(function (s, n) { return '<span class="chart__key chart--' + (n + 1) + (s.dashed ? ' chart--dashed' : '') + '">' + esc(s.name) + '</span>'; });
    if (band) legend.push('<span class="chart__key chart__key--band">' + esc(band.name) + '</span>');

    return '<figure class="chart">' +
               (legend.length > 1 ? '<figcaption class="chart__legend">' + legend.join("") + '</figcaption>' : '') +
               '<div class="chart__plot"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || "Chart") + '">' +
                   area + grid + lines + dots + labels + '</svg>' +
                   '<div class="chart__tip" hidden></div></div>' +
               '<details><summary>Show as a table</summary><table class="table"><thead><tr><th>Date</th><th>Series</th><th>What happened</th><th>Value</th></tr></thead><tbody>' +
                   rows.map(function (r) { return '<tr><td>' + r.at + '</td><td>' + esc(r.name) + '</td><td>' + esc(r.note) + '</td><td>' + esc(r.value) + '</td></tr>'; }).join("") +
               '</tbody></table></details>' +
           '</figure>';
}

/* Plain DOM: hovering doesn't re-render the page. */
function chartTip(hit, hide) {
    var box = hit.closest(".chart__plot"), tip = box.querySelector(".chart__tip");
    if (hide) { tip.hidden = true; return; }
    tip.innerHTML = '<span>' + esc(hit.dataset.when) + '</span><span>' + esc(hit.dataset.note) + '</span><strong>' + esc(hit.dataset.value) + '</strong>';
    tip.hidden = false;
    var b = box.getBoundingClientRect(), r = hit.getBoundingClientRect(), w = tip.offsetWidth;
    tip.style.left = box.scrollLeft + Math.max(0, Math.min(b.width - w, r.left - b.left + r.width / 2 - w / 2)) + "px";
    tip.style.top = Math.max(0, r.top - b.top - tip.offsetHeight - 6) + "px";
}

function sparkline(values) {
    if (!values.length) return "";
    var W = 72, H = 18, pad = 2, max = Math.max.apply(null, values) || 1;
    var points = values.map(function (v, i) {
        var x = values.length < 2 ? W / 2 : pad + i / (values.length - 1) * (W - pad * 2);
        return x.toFixed(1) + "," + (H - pad - v / max * (H - pad * 2)).toFixed(1);
    });
    var last = points[points.length - 1].split(",");
    return '<svg class="spark" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" fill="none" aria-hidden="true">' +
               '<polyline points="' + points.join(" ") + '" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round"/>' +
               '<circle cx="' + last[0] + '" cy="' + last[1] + '" r="1.6" fill="currentColor"/></svg>';
}
