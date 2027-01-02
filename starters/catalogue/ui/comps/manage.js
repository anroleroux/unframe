/* ============================================================
   manage.js — this app's own: change the makers and works. Behind
   sign-in. Online each save also rebuilds the site (db/009_rebuild.sql).
   ============================================================ */

function manageTemplate(state) {
    if (!state.visible) return "";
    if (session.status !== "in") {
        return '<div class="card empty"><h1 class="page-title">Manage</h1><p>Sign in to change the catalogue.</p>' +
                   '<a class="btn btn--primary" ' + linkAttrs("account/") + '>Sign in</a></div>';
    }
    return tabs([
        { path: "manage/", label: "Makers", on: state.model === "makers" },
        { path: "manage/works/", label: "Works", on: state.model === "works" }
    ]);
}

var manage = mount(document.getElementById("manage"), { visible: false, model: "makers" }, manageTemplate);

var YES_NO = [{ value: false, label: "No, a draft" }, { value: true, label: "Yes" }];

/* A new row goes last, with an address of its own. Renaming it later
   leaves the address alone. */
function placeNew(row, rows) {
    row.position = rows.length + 1;
    row.slug = slugsFor([row], function (r) { return r.name; }, rows.filter(function (r) { return r.maker_id === row.maker_id; })
        .map(function (r) { return r.slug; }))[row.id];
}

function shownState(r, side) { return r.published ? side : "Draft"; }

crud("editMakers", {
    model: "makers", one: "maker",
    fields: [
        { key: "name", label: "Name", required: true },
        { key: "bio", label: "About", type: "textarea" },
        { key: "image", label: "Picture (address)" },
        { key: "image_alt", label: "What the picture shows" },
        { key: "published", label: "Published", type: "select", options: YES_NO }
    ],
    row: function (r) { return { title: r.name, sub: "makers/" + r.slug, side: shownState(r, "") }; },
    before: placeNew, changed: catalogueChanged
});

crud("editWorks", {
    model: "works", one: "work",
    fields: [
        { key: "name", label: "Name", required: true },
        { key: "maker_id", label: "Maker", type: "select",
          options: function () { return loadLocal("makers").map(function (m) { return { value: m.id, label: m.name }; }); } },
        { key: "kind", label: "Kind, as in “stoneware bowl”" },
        { key: "medium", label: "Medium" },
        { key: "size", label: "Size" },
        { key: "year", label: "Year" },
        { key: "price", label: "Price (0: on request)", type: "number", show: function (v, r) { return priceLabel(r); } },
        { key: "status", label: "Status", type: "select", options: [{ value: "available", label: "Available" }, { value: "sold", label: "Sold" }] },
        { key: "description", label: "Description", type: "textarea" },
        { key: "image", label: "Picture (address)" },
        { key: "image_alt", label: "What the picture shows" },
        { key: "published", label: "Published", type: "select", options: YES_NO }
    ],
    row: function (r) {
        var m = byId("makers", r.maker_id);
        return { title: r.name, sub: m ? m.name : "", side: shownState(r, isSold(r) ? "Sold" : priceLabel(r)) };
    },
    before: placeNew, changed: catalogueChanged
});

/* The two lists live beside the manage mount, so the route turns the right
   one on; any other route turns both off again (onRoute runs first). */
onRoute(function () { editMakers.visible = editWorks.visible = false; });

function showManage(params) {
    if (params.model && params.model !== "works") return false;
    manage.model = params.model || "makers";
    if (session.status === "in") {
        var name = manage.model === "works" ? "editWorks" : "editMakers";
        window[name].visible = true;
        loadCrud(name);
    }
    return "Manage";
}
