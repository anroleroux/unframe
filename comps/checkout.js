/* ============================================================
   checkout.js — contact, shipping, the order summary, and the receipt.

   Offline an order is recorded in localStorage and stock goes down; no
   payment is taken. Online the `order` function prices the cart itself
   and answers where to pay:
     Paystack → { authorization_url }      the browser goes there
     PayFast  → { process_url, fields }    the browser posts a form there
   Both bring the buyer back to order/<reference>, where the `payment`
   function says how it went. Card details never touch this page.

   Model (offline): orders { id, reference, name, email, address, city,
          postcode, shipping_method_id, subtotal, shipping, total, status,
          created_at }, order_items { id, order_id, product_id, title,
          quantity, price }

   Routes: route("checkout",         checkout, function () { return "Checkout"; });
           route("order/:reference", receipt,  showReceipt);
   Markup: <div id="checkout"></div> <div id="receipt"></div>
   Needs:  reactivity.js, store.js, format.js, router.js, fields.js,
           cart.js; online: online.js. Style: checkout.css.
   Server: supabase/functions/order, payment and a gateway's webhook,
           db/004_orders.sql.
   ============================================================ */

function chosenShipping() {
    return byId("shipping_methods", checkout.shipping) || shippingMethods()[0] || null;
}

function checkoutTemplate(state) {
    if (!state.visible) return "";
    var subtotal = cartSubtotal(), method = chosenShipping(), ship = shippingCost(method, subtotal);

    var options = shippingMethods().map(function (m) {
        var on = method && m.id === method.id, cost = shippingCost(m, subtotal);
        return '<button type="button" class="ship' + (on ? ' is-on' : '') + '" aria-pressed="' + !!on + '" onclick="checkout.shipping = ' + m.id + '">' +
                   '<span><strong>' + esc(m.name) + '</strong><span class="hint">' + esc(m.eta) + '</span></span>' +
                   '<span>' + (cost ? money(cost) : 'Free') + '</span></button>';
    }).join("");

    var lines = cart.items.map(function (row) {
        var p = byId("products", row.product_id);
        return p ? '<div class="line__top"><span>' + esc(p.name) + ' × ' + row.qty + '</span><span>' + money(p.price * row.qty) + '</span></div>' : '';
    }).join("");

    return '<h1 class="page-title">Checkout</h1>' +
           '<form class="checkout" onsubmit="placeOrder(event)">' +
               '<div class="stack">' +
                   '<fieldset><legend>Contact</legend>' +
                       draftField("checkout", "name", "Full name", 'required maxlength="200" autocomplete="name"') +
                       draftField("checkout", "email", "Email", 'required type="email" autocomplete="email"') +
                   '</fieldset>' +
                   '<fieldset><legend>Shipping</legend>' +
                       draftField("checkout", "address", "Address", 'required maxlength="500" autocomplete="street-address"') +
                       '<div class="pair">' +
                           draftField("checkout", "city", "City", 'required maxlength="200" autocomplete="address-level2"') +
                           draftField("checkout", "postcode", "Postcode", 'required maxlength="20" autocomplete="postal-code"') +
                       '</div>' + options +
                   '</fieldset>' + honeypot() +
               '</div>' +
               '<aside class="card stack">' +
                   '<h2>' + plural(cartCount(), "item") + '</h2>' + lines +
                   '<div class="line__top"><span>Shipping</span><span>' + (ship ? money(ship) : 'Free') + '</span></div>' +
                   '<div class="line__top checkout__total"><strong>Total</strong><strong>' + money(subtotal + ship) + '</strong></div>' +
                   (state.error ? '<p class="error" role="alert">' + esc(state.error) + '</p>' : '') +
                   '<button class="btn btn--primary" type="submit"' + (cartCount() && !state.busy ? '' : ' disabled') + '>' +
                       (state.busy ? 'One moment…' : 'Place order') + '</button>' +
               '</aside>' +
           '</form>';
}

var checkout = mount(document.getElementById("checkout"),
    { visible: false, shipping: null, busy: false, error: "", _draft: {} }, checkoutTemplate);

function placeOrder(event) {
    event.preventDefault();
    if (!cart.items.length || checkout.busy) return;
    var values = formValues(event.target), method = chosenShipping();

    //online-start
    checkout.busy = true;
    checkout.error = "";
    callFunction("order", Object.assign(values, {
        token: sessionToken(), env: DB_ENV,
        items: cart.items.map(function (row) { return { product_id: row.product_id, quantity: row.qty }; }),
        shipping_method_id: method ? method.id : null,
        return_url: location.origin + hrefFor("order")
    })).then(function (data) {
        try { localStorage.setItem("paying_for", data.reference); } catch (e) { /* blocked */ }
        payAt(data);
    }).catch(function (e) {
        checkout.busy = false;
        checkout.error = e.status === 409 ? "Something in your cart has just sold out, or there are fewer left. Please check your cart."
            : e.status === 503 ? "We are not taking payments just yet. Please try again soon."
            : e.status === 429 ? "Too many orders at once. Please wait a while and try again."
            : e.status === 400 ? "Please check your details."
            : "Your order did not go through and nothing was charged. Please try again.";
        if (e.status === 409) loadPublic({ products: PRODUCT_COLUMNS }).then(restoreCart);
    });
    return;
    //online-end

    var order = putLocal("orders", {
        reference: "demo-" + Date.now().toString(36), status: "paid",
        name: values.name, email: values.email, address: values.address, city: values.city, postcode: values.postcode,
        shipping_method_id: method ? method.id : null, subtotal: cartSubtotal(),
        shipping: shippingCost(method, cartSubtotal()),
        total: cents(cartSubtotal() + shippingCost(method, cartSubtotal())), created_at: new Date().toISOString()
    });
    cart.items.forEach(function (row) {
        var p = byId("products", row.product_id);
        putLocal("order_items", { order_id: order.id, product_id: p.id, title: p.name, quantity: row.qty, price: p.price });
        p.stock = Math.max(0, p.stock - row.qty);
        putLocal("products", p);
    });
    checkout._draft = {};
    emptyCart();
    go("order/" + order.reference, true);       // Back skips the spent checkout
}

//online-start
/* The columns the shop reads; also used at start by loadPublic. */
var PRODUCT_COLUMNS = "id,category_id,name,slug,description,price,stock,image,position";

/* Leave for the gateway. */
function payAt(data) {
    if (data.authorization_url) return location.assign(data.authorization_url);
    var form = document.createElement("form");
    form.method = "POST";
    form.action = data.process_url;
    Object.keys(data.fields).forEach(function (name) {
        var el = document.createElement("input");
        el.type = "hidden";
        el.name = name;
        el.value = data.fields[name];
        form.appendChild(el);
    });
    document.body.appendChild(form);
    form.submit();
}

/* Back from the gateway with the browser's button: the page wakes up as
   it was left, so let the buyer press again. */
window.addEventListener("pageshow", function (e) { if (e.persisted) checkout.busy = false; });
//online-end

/* ---- The receipt ---- */

var RECEIPT = {
    checking:   ["One moment", "We are checking your payment."],
    paid:       ["Thank you", "Your order is confirmed. We have emailed you a receipt."],
    processing: ["Almost there", "Your payment is still going through. We will email you once it is done."],
    pending:    ["Almost there", "Your payment is still going through. We will email you once it is done."],
    unpaid:     ["Not paid", "The payment was not completed, so nothing was charged. Your cart is as you left it."],
    oversold:   ["We are sorry", "Something sold out while you were paying. We will be in touch about a refund."],
    mismatch:   ["One moment", "We need to check this payment by hand, and will be in touch."],
    unknown:    ["We can't tell yet", "We could not check this payment. If you paid, a receipt is on its way by email."]
};

function receiptTemplate(state) {
    if (!state.visible) return "";
    var words = RECEIPT[state.status] || RECEIPT.unknown;
    var again = state.status === "unpaid";
    return '<div class="card empty"><p class="eyebrow">Order ' + esc(state.reference) + '</p>' +
               '<h1 class="page-title">' + esc(words[0]) + '</h1><p>' + esc(words[1]) + '</p>' +
               '<a class="btn" ' + linkAttrs(again ? "checkout" : "") + '>' + (again ? 'Back to checkout' : 'Keep shopping') + '</a></div>';
}

var receipt = mount(document.getElementById("receipt"), { visible: false, reference: "", status: "checking" }, receiptTemplate);

function showReceipt(params) {
    receipt.reference = params.reference;
    //online-start
    checkPayment(params.reference, 0);
    return "Your order";
    //online-end
    var order = findBy("orders", "reference", params.reference);
    if (!order) return false;
    receipt.status = order.status;
    return "Your order";
}

//online-start
/* PayFast tells the server, not the browser, so "pending" is asked again
   a few times before the page settles for it. */
function checkPayment(reference, tries) {
    if (/[?&]cancelled=1/.test(location.search)) { receipt.status = "unpaid"; return; }
    if (!tries) receipt.status = "checking";
    callFunction("payment", { reference: reference }).then(function (data) {
        if (receipt.reference !== reference) return;
        if (data.status === "pending" && tries < 5) {
            setTimeout(function () { checkPayment(reference, tries + 1); }, 2000);
            return;
        }
        receipt.status = data.status;
        // the cart was for this order only the first time we see it settled
        var paying = null;
        try { paying = localStorage.getItem("paying_for"); } catch (e) { /* blocked */ }
        if (paying === reference && !/pending|unpaid/.test(data.status)) {
            checkout._draft = {};
            emptyCart();
            localStorage.removeItem("paying_for");
        }
    }).catch(function () { receipt.status = "unknown"; });
}
//online-end
