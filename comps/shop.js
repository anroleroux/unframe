/* ============================================================
   shop.js — a catalogue: the list with its categories, and one product.

   Models: categories { id, name, slug, position }
           products   { id, category_id, name, slug, description, price,
                        stock, image, position }   image: a URL, or ""

   Routes:
     route("",            listing, function () { listing.category = null; });
     route("c/:slug",     listing, showCategory);
     route("parts/:slug", product, showProduct);

   Markup: <div id="listing"></div> <div id="product"></div>
   Needs:  reactivity.js, store.js, format.js, router.js, cart.js,
           lightbox.js, enquiry.js. Style: shop.css.
   Server: supabase/db/002_catalogue.sql.
   ============================================================ */

function allCategories() { return loadLocal("categories").sort(byPosition); }
function allProducts() { return loadLocal("products").sort(byPosition); }
function productPath(p) { return "parts/" + p.slug; }

function stockLabel(p) {
    return p.stock <= 0 ? "Out of stock" : p.stock <= 5 ? "Only " + p.stock + " left" : "In stock";
}

/* Its picture, or its name where there is none yet. */
function productPicture(p) {
    return p.image ? '<img src="' + esc(p.image) + '" alt="' + esc(p.name) + '" loading="lazy">'
                   : '<span>' + esc(p.name) + '</span>';
}

function listingTemplate(state) {
    if (!state.visible) return "";
    var tabs = [{ id: null, slug: "", name: "All" }].concat(allCategories());
    var rows = allProducts().filter(function (p) { return !state.category || p.category_id === state.category; });
    return '<div class="tabs">' + tabs.map(function (c) {
               return '<a class="tabs__tab' + (c.id === state.category ? ' is-on' : '') + '" ' +
                   linkAttrs(c.slug ? "c/" + c.slug : "") + '>' + esc(c.name) + '</a>';
           }).join("") + '</div>' +
           (rows.length ? '<div class="grid">' + rows.map(productCard).join("") + '</div>'
                        : '<p class="empty">Nothing here yet.</p>');
}

function productCard(p) {
    return '<article class="card product-card" data-key="p' + p.id + '">' +
               '<a class="product-card__picture" ' + linkAttrs(productPath(p)) + '>' + productPicture(p) + '</a>' +
               '<a class="product-card__name" ' + linkAttrs(productPath(p)) + '>' + esc(p.name) + '</a>' +
               '<p class="muted">' + esc(stockLabel(p)) + '</p>' +
               '<div class="product-card__foot"><strong>' + money(p.price) + '</strong>' +
                   '<button class="btn btn--small" type="button" onclick="quickAdd(' + p.id + ')"' +
                       (roomFor(p.id) <= 0 ? ' disabled' : '') + '>Add</button></div>' +
           '</article>';
}

function productTemplate(state) {
    var p = state.visible && byId("products", state.current);
    if (!p) return "";
    var c = byId("categories", p.category_id), room = roomFor(p.id), qty = Math.max(1, Math.min(state.qty, room));
    return '<div class="product" data-key="p' + p.id + '">' +
               '<button class="product__picture" type="button"' + (p.image ? ' onclick="zoomProduct(' + p.id + ')"' : ' disabled') + '>' +
                   productPicture(p) + '</button>' +
               '<div class="stack">' +
                   (c ? '<a class="eyebrow" ' + linkAttrs("c/" + c.slug) + '>' + esc(c.name) + '</a>' : '') +
                   '<h1 class="page-title">' + esc(p.name) + '</h1>' +
                   '<p>' + esc(p.description) + '</p>' +
                   '<p class="product__price">' + money(p.price) + ' <span class="hint">' + esc(stockLabel(p)) + '</span></p>' +
                   '<div class="actions">' +
                       stepper(qty, 'product.qty = ' + (qty - 1), 'product.qty = ' + (qty + 1), qty <= 1, qty >= room) +
                       '<button class="btn btn--primary" type="button" onclick="quickAdd(' + p.id + ', ' + qty + ')"' +
                           (room <= 0 ? ' disabled' : '') + '>' + (room > 0 || p.stock <= 0 ? 'Add to cart' : 'All of them are in your cart') + '</button>' +
                       '<button class="btn btn--ghost" type="button" onclick="openEnquiry(byId(\'products\', ' + p.id + ').name)">Ask a question</button>' +
                   '</div>' +
               '</div>' +
           '</div>';
}

var listing = mount(document.getElementById("listing"), { visible: false, category: null }, listingTemplate);
var product = mount(document.getElementById("product"), { visible: false, current: null, qty: 1 }, productTemplate);

function showCategory(params) {
    var c = findBy("categories", "slug", params.slug);
    if (!c) return false;
    listing.category = c.id;
    return c.name;
}

function showProduct(params) {
    var p = findBy("products", "slug", params.slug);
    if (!p) return false;
    if (product.current !== p.id) product.qty = 1;
    product.current = p.id;
    return p.name;
}

function zoomProduct(id) {
    var p = byId("products", id);
    openLightbox([{ src: p.image, caption: p.name }]);
}

function quickAdd(id, n) {
    var added = addToCart(id, n || 1);
    if (added) notify("+" + added + " " + byId("products", id).name, { label: "View cart", run: openCart });
    product.qty = 1;
}
