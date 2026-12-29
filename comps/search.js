/* ============================================================
   search.js — a search box over the page. "/" opens it, Enter takes the
   first hit, Escape closes.

   Say what it searches, answering rows ready to show:
     searchRows = function (q) {                      q is lower case
         return allProducts().filter(…).map(function (p) {
             return { path: "parts/" + p.slug, title: p.name, sub: "Hardware", side: money(p.price), image: p.image };
         });
     };

   The input is static markup, so typing never meets a re-render; only the
   results below it are a mount.

   Markup:
     <div class="search" id="search" hidden onclick="closeSearch()">
         <div class="search__panel" role="dialog" aria-label="Search" onclick="event.stopPropagation()">
             <input class="input" id="search-input" placeholder="Search" aria-label="Search" autocomplete="off"
                    oninput="search.query = this.value" onkeydown="searchKey(event)">
             <div id="search-results"></div>
         </div>
     </div>
   Needs: reactivity.js, router.js. Style: search.css.
   ============================================================ */

var SEARCH_MAX = 8;
var searchRows = function () { return []; };

function searchResults(query) {
    var q = query.trim().toLowerCase();
    return q ? searchRows(q).slice(0, SEARCH_MAX) : [];
}

function searchTemplate(state) {
    var rows = searchResults(state.query);
    if (!rows.length) return state.query.trim() ? '<p class="search__none">Nothing found. Try another word.</p>' : '';
    return rows.map(function (r) {
        return '<a class="result" ' + linkAttrs(r.path) + '>' +
                   (r.image ? '<img src="' + esc(r.image) + '" alt="">' : '') +
                   '<span class="result__text"><strong>' + esc(r.title) + '</strong>' +
                       (r.sub ? '<span class="muted">' + esc(r.sub) + '</span>' : '') + '</span>' +
                   (r.side ? '<span>' + esc(r.side) + '</span>' : '') +
               '</a>';
    }).join("");
}

var search = mount(document.getElementById("search-results"), { query: "" }, searchTemplate);

function openSearch() {
    document.getElementById("search").hidden = false;
    document.body.classList.add("is-locked");
    rerender(search);                       // the rows may have changed since
    var box = document.getElementById("search-input");
    box.focus();
    box.select();
}

function closeSearch() {
    var box = document.getElementById("search");
    if (box.hidden) return;
    box.hidden = true;
    document.body.classList.remove("is-locked");
}

function searchKey(event) {
    if (event.key !== "Enter") return;
    var first = searchResults(search.query)[0];
    if (first) go(first.path);
}

onRoute(closeSearch);
window.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeSearch();
    var typing = /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName);
    if (e.key === "/" && !typing) { e.preventDefault(); openSearch(); }
});
