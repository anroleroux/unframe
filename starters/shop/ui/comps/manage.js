/* ============================================================
   manage.js — this app's own: change the catalogue. Behind sign-in.
   Shows how crud.js is given models.
   ============================================================ */

function manageTemplate(state) {
    if (!state.visible) return "";
    if (session.status !== "in") {
        return '<div class="card empty"><h1 class="page-title">Manage</h1><p>Sign in to change the catalogue.</p>' +
                   '<a class="btn btn--primary" ' + linkAttrs("account") + '>Sign in</a></div>';
    }
    return tabs([
        { path: "manage", label: "Products", on: state.model === "products" },
        { path: "manage/categories", label: "Categories", on: state.model === "categories" }
    ]);
}

var manage = mount(document.getElementById("manage"), { visible: false, model: "products" }, manageTemplate);

function catalogueChanged() { rerender(listing, product); }

/* A new row goes last, with an address of its own. */
function placeNew(row, rows) {
    row.position = rows.length + 1;
    row.slug = slugsFor([row], function (r) { return r.name; }, rows.map(function (r) { return r.slug; }))[row.id];
}

crud("editCategories", {
    model: "categories", one: "category",
    fields: [{ key: "name", label: "Name", required: true }],
    row: function (r) { return { title: r.name }; },
    before: placeNew, changed: catalogueChanged
});

crud("editProducts", {
    model: "products", one: "product",
    fields: [
        { key: "name", label: "Name", required: true },
        { key: "category_id", label: "Category", type: "select",
          options: function () { return allCategories().map(function (c) { return { value: c.id, label: c.name }; }); } },
        { key: "price", label: "Price", type: "number", show: money, required: true },
        { key: "stock", label: "Stock", type: "number" },
        { key: "description", label: "Description", type: "textarea" }
    ],
    row: function (r) { return { title: r.name, sub: stockLabel(r), side: money(r.price) }; },
    before: function (row, rows) { row.image = ""; placeNew(row, rows); },
    changed: catalogueChanged
});

/* The two lists live beside the manage mount, so the route turns the right
   one on; any other route turns both off again (onRoute runs first). */
onRoute(function () { editCategories.visible = editProducts.visible = false; });

function showManage(params) {
    if (params.model && params.model !== "categories") return false;
    manage.model = params.model || "products";
    if (session.status === "in") {
        var name = manage.model === "categories" ? "editCategories" : "editProducts";
        window[name].visible = true;
        loadCrud(name);
    }
    return "Manage";
}
