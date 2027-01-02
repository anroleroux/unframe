/* ============================================================
   header.js — the bar: name, links, search, cart, who is signed in.

   Set the links once:  header.links = [["", "Shop"], ["manage", "Manage"]];
   The router keeps `path` current: onRoute(function (p) { header.path = p; });
   Leave out what the app doesn't have (search, cart, session).

   Markup: <header id="header"></header>
   Needs:  reactivity.js, router.js. Style: header.css.
   ============================================================ */

function headerTemplate(state) {
    var links = state.links.map(function (l) {
        var at = l[0].replace(/\/$/, "");
        var here = at === state.path || (at && state.path.indexOf(at + "/") === 0);
        return '<a class="nav__link' + (here ? ' is-here' : '') + '"' + (here ? ' aria-current="page"' : '') + ' ' +
                   linkAttrs(l[0]) + '>' + esc(l[1]) + '</a>';
    }).join("");
    return '<div class="bar"><div class="bar__inner">' +
               '<a class="brand" ' + linkAttrs("") + '>' + esc(state.brand) + '</a>' +
               '<nav class="nav">' + links + '</nav>' +
               '<div class="bar__right">' +
                   (state.search ? '<button class="icon-btn" type="button" onclick="openSearch()" aria-label="Search">' + ICON_SEARCH + '</button>' : '') +
                   (state.cart ? '<button class="icon-btn" type="button" onclick="openCart()" aria-label="Cart, ' + state.count + ' items">' + ICON_CART +
                       (state.count ? '<span class="bar__count">' + state.count + '</span>' : '') + '</button>' : '') +
                   (state.account ? '<a class="nav__link" ' + linkAttrs("account") + '>' + esc(state.email || "Sign in") + '</a>' : '') +
               '</div>' +
           '</div></div>';
}

var ICON_SEARCH = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg>';
var ICON_CART = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M3 4h2l2.4 11h11l2-8H6.2"></path><circle cx="9" cy="20" r="1.4"></circle><circle cx="18" cy="20" r="1.4"></circle></svg>';

var header = mount(document.getElementById("header"),
    { brand: SITE_TITLE, links: [], path: "", search: false, cart: false, count: 0, account: false, email: "" },
    headerTemplate);
