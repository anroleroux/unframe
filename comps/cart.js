/* ============================================================
   cart.js — the cart drawer, and the cart_items model behind it.

   Model: cart_items { id, product_id, qty }
          shipping_methods { id, name, eta, price, free_over, position }
          free_over: free from this subtotal on, or null

   Call restoreCart() at start, and again when fresh products arrive.
   Views that show the cart but don't own it register themselves:
   cartViews.push(function () { header.count = cartCount(); }).

   Markup: <div id="cart"></div>
   Needs:  reactivity.js, store.js, format.js, router.js. Style: cart.css.
   ============================================================ */

var cartViews = [];

function cartCount() { return cart.items.reduce(function (n, row) { return n + row.qty; }, 0); }

function cartSubtotal() {
    return cents(cart.items.reduce(function (t, row) {
        var p = byId("products", row.product_id);
        return t + (p ? p.price * row.qty : 0);
    }, 0));
}

function cartRow(productId) {
    return cart.items.filter(function (row) { return row.product_id === productId; })[0];
}

/* How many more of a product can go in before the cart outruns stock. */
function roomFor(productId) {
    var p = byId("products", productId), row = cartRow(productId);
    return p ? p.stock - (row ? row.qty : 0) : 0;
}

function persistCart() {
    saveLocal("cart_items", cart.items);
    cartViews.forEach(function (fn) { fn(); });
}

/* The saved cart, less what has left the catalogue, trimmed to stock. */
function restoreCart() {
    cart.items = loadLocal("cart_items").filter(function (row) {
        var p = byId("products", row.product_id);
        row.qty = p ? Math.min(row.qty, p.stock) : 0;
        return row.qty > 0;
    });
    persistCart();
}

/* Add n, up to the stock there is. Returns how many were added. */
function addToCart(productId, n) {
    var add = Math.min(n, roomFor(productId));
    if (add <= 0) return 0;
    var row = cartRow(productId);
    if (row) row.qty += add;
    else cart.items.push({ id: nextLocalId("cart_items"), product_id: productId, qty: add });
    persistCart();
    return add;
}

function stepLine(id, step) {
    var row = cart.items.filter(function (r) { return r.id === id; })[0];
    if (!row || (step > 0 && roomFor(row.product_id) <= 0)) return;
    row.qty += step;
    if (row.qty <= 0) return removeLine(id);
    persistCart();
}

function removeLine(id) {
    cart.items = cart.items.filter(function (r) { return r.id !== id; });
    persistCart();
}

function emptyCart() {
    cart.items = [];
    persistCart();
}

/* ---- Shipping ---- */

function shippingMethods() { return loadLocal("shipping_methods").sort(byPosition); }

function shippingCost(method, subtotal) {
    if (!method) return 0;
    return method.free_over !== null && subtotal >= method.free_over ? 0 : method.price;
}

function freeShippingBar(subtotal) {
    var m = shippingMethods().filter(function (s) { return s.free_over !== null; })[0];
    if (!m) return "";
    var left = m.free_over - subtotal;
    return '<div class="free"><span>' + (left <= 0 ? 'Free shipping unlocked' : money(left) + ' to free shipping') + '</span>' +
               '<div class="free__track"><div style="width:' + Math.min(100, subtotal / m.free_over * 100) + '%"></div></div></div>';
}

/* − 2 +  : less and more are the JS each button runs. */
function stepper(qty, less, more, atMin, atMax) {
    return '<span class="stepper">' +
               '<button type="button" aria-label="One fewer" onclick="' + less + '"' + (atMin ? ' disabled' : '') + '>−</button>' +
               '<span>' + qty + '</span>' +
               '<button type="button" aria-label="One more" onclick="' + more + '"' + (atMax ? ' disabled' : '') + '>+</button>' +
           '</span>';
}

/* ---- The drawer ---- */

function cartLine(row) {
    var p = byId("products", row.product_id);
    if (!p) return "";
    return '<div class="line" data-key="l' + row.id + '">' +
               '<div class="line__top"><a ' + linkAttrs("parts/" + p.slug) + '>' + esc(p.name) + '</a><strong>' + money(p.price * row.qty) + '</strong></div>' +
               '<div class="line__top">' +
                   stepper(row.qty, 'stepLine(' + row.id + ', -1)', 'stepLine(' + row.id + ', 1)', false, roomFor(p.id) <= 0) +
                   '<button class="btn btn--ghost btn--small" type="button" onclick="removeLine(' + row.id + ')">Remove</button>' +
               '</div>' +
           '</div>';
}

function cartTemplate(state) {
    if (!state.open) return "";
    var subtotal = cartSubtotal();
    return '<div class="drawer" onclick="if (event.target === this) closeCart()">' +
               '<aside class="drawer__panel" role="dialog" aria-modal="true" aria-label="Cart">' +
                   '<div class="drawer__head"><h2>Cart</h2>' +
                       '<button class="icon-btn" type="button" onclick="closeCart()" aria-label="Close">✕</button></div>' +
                   (state.items.length
                       ? '<div class="drawer__lines">' + state.items.map(cartLine).join("") + '</div>' +
                         '<div class="drawer__foot">' + freeShippingBar(subtotal) +
                             '<div class="line__top"><span>Subtotal</span><strong>' + money(subtotal) + '</strong></div>' +
                             '<a class="btn btn--primary" ' + linkAttrs("checkout") + '>Checkout</a></div>'
                       : '<p class="empty">Your cart is empty.</p>') +
               '</aside>' +
           '</div>';
}

var cart = mount(document.getElementById("cart"), { open: false, items: [] }, cartTemplate);

function openCart() {
    cart.open = true;
    document.body.classList.add("is-locked");
}

function closeCart() {
    if (!cart.open) return;
    cart.open = false;
    document.body.classList.remove("is-locked");
}

onRoute(closeCart);
window.addEventListener("keydown", function (e) { if (e.key === "Escape") closeCart(); });
