/* ============================================================
   format.js — money, dates and counts as people read them.

   Needs: nothing.
   Gives: CURRENCY, money, wholeMoney, moneyShort, cents, plural,
          secondsSince, ago, stamp.
   ============================================================ */

var CURRENCY = "R";  /* South African rand */

/* R1,399.00 */
function money(amount) {
    return (amount < 0 ? "−" : "") + CURRENCY +
        Math.abs(Number(amount)).toFixed(2).replace(/\B(?=(\d{3})+\.)/g, ",");
}

/* The same without the cents when they are .00: R2,000 */
function wholeMoney(amount) { return money(amount).replace(/\.00$/, ""); }

/* For chart axes: R1.25m, R30k, R950 */
function moneyShort(v) {
    var a = Math.abs(v), sign = v < 0 ? "−" : "";
    if (a >= 1e6) return sign + CURRENCY + (Math.round(a / 1e4) / 100) + "m";
    if (a >= 1e4) return sign + CURRENCY + Math.round(a / 1e3) + "k";
    return sign + CURRENCY + Math.round(a);
}

/* Round to whole cents, so sums of prices store as 9.3, not 9.2999…. */
function cents(amount) { return Math.round(amount * 100) / 100; }

/* plural(1, "part") → "1 part"; plural(3, "part") → "3 parts" */
function plural(n, one, many) { return n + " " + (n === 1 ? one : many || one + "s"); }

function secondsSince(iso) {
    return iso ? (Date.now() - new Date(iso).getTime()) / 1000 : Infinity;
}

/* "just now", "4 min ago", "3 h ago", "12 Nov". */
function ago(iso) {
    var s = secondsSince(iso);
    if (s === Infinity) return "never";
    if (s < 45) return "just now";
    if (s < 3600) return Math.max(1, Math.round(s / 60)) + " min ago";
    if (s < 86400) return Math.round(s / 3600) + " h ago";
    return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function stamp(iso) {
    return new Date(iso).toLocaleString(undefined, {
        day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"
    });
}
