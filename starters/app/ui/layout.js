/* ============================================================
   The app: every piece it uses, in an order where each comes after what
   it needs, then the wiring between them. Each token is replaced by the
   file make/web.map gives it; `make dev` deletes the online blocks.
   ============================================================ */

/* the core */
/* {{reactivity-js}} */
/* {{store-js}} */
/* {{format-js}} */
/* {{router-js}} */
/* {{fields-js}} */
/* {{images-js}} */

/* talking to the back end */
/* {{online-js}} */
/* {{auth-js}} */
/* {{api-js}} */

/* the demo data; not in stg or prd */
/* {{demo-js}} */

/* components */
/* {{toast-js}} */
/* {{dialog-js}} */
/* {{enquiry-js}} */
/* {{header-js}} */
/* {{search-js}} */
/* {{lightbox-js}} */
/* {{cart-js}} */
/* {{shop-js}} */
/* {{checkout-js}} */
/* {{crud-js}} */
/* {{signin-js}} */
/* {{tree-js}} */
/* {{chart-js}} */
/* {{viewer-js}} */
/* {{manage-js}} */
/* {{pieces-js}} */

/* ---- Wiring ---- */

header.links = [["", "Shop"], ["pieces", "Pieces"], ["manage", "Manage"]];
header.search = header.cart = header.account = true;
cartViews.push(function () { header.count = cartCount(); rerender(listing, product, checkout); });
onRoute(function (path) { header.path = path; });

searchRows = function (q) {
    return allProducts().filter(function (p) {
        return (p.name + " " + p.description).toLowerCase().indexOf(q) !== -1;
    }).map(function (p) {
        var c = byId("categories", p.category_id);
        return { path: productPath(p), title: p.name, sub: c ? c.name : "", side: money(p.price), image: p.image };
    });
};

route("", listing, function () { listing.category = null; });
route("c/:slug", listing, showCategory);
route("parts/:slug", product, showProduct);
route("checkout", checkout, function () { return "Checkout"; });
route("order/:reference", receipt, showReceipt);
route("account", signin, function () { return "Account"; });
route("manage", manage, showManage);
route("manage/:model", manage, showManage);
route("pieces", pieces, function () { return "Pieces"; });
route("*", listing, function () { listing.category = null; });

startAuth(function (s) {
    authShown(s);
    header.email = s.email;
    rerender(manage);
    if (s.status === "password") go("account", true);       // from an invite or reset link
});
restoreCart();
startRouter();

//online-start
trackVisit();
loadPublic({ categories: "id,name,slug,position", products: PRODUCT_COLUMNS,
             shipping_methods: "id,name,eta,price,free_over,position" }).then(function () {
    restoreCart();
    applyRoute();                   // a new product's address may only be known now
    rerender(listing, product, checkout);
});
//online-end
