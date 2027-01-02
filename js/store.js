/* ============================================================
   store.js — the localStorage data layer.

   One key per model, holding that model's JSON array of rows.
   Relations are ids (products.category_id → categories.id), joined in
   the component code, not in storage. Ids count up like a database's,
   so the same code keeps working when a back end lands.

   Needs: nothing.
   Gives: loadLocal, saveLocal, nextLocalId, findBy, byId, byPosition,
          putLocal, dropLocal, seedModels, resetDemo, slugify, slugsFor,
          downloadJson, readJsonFile.
   ============================================================ */

var unsaved = {};       // what storage would not take, for as long as the page is open

function loadLocal(model) {
    if (unsaved[model]) return JSON.parse(unsaved[model]);
    try {
        return JSON.parse(localStorage.getItem(model)) || [];
    } catch (e) {
        return [];                      // storage blocked or corrupt → empty
    }
}

function saveLocal(model, rows) {
    var text = JSON.stringify(rows);
    try {
        localStorage.setItem(model, text);
        delete unsaved[model];
    } catch (e) { unsaved[model] = text; /* storage blocked or full → the page still works, nothing persists */ }
}

function nextLocalId(model) {
    return loadLocal(model).reduce(function (max, row) {
        return row.id > max ? row.id : max;
    }, 0) + 1;
}

function findBy(model, key, value) {
    return loadLocal(model).filter(function (row) { return row[key] === value; })[0];
}

function byId(model, id) { return findBy(model, "id", id); }

/* For .sort(): rows with a `position`. */
function byPosition(a, b) { return a.position - b.position; }

/* Replace a row (matched by id), or append it. A row without an id gets
   the next one. Returns the row as stored. */
function putLocal(model, row) {
    var rows = loadLocal(model), found = false;
    row = JSON.parse(JSON.stringify(row));
    if (!row.id) row.id = nextLocalId(model);
    rows = rows.map(function (r) {
        if (r.id !== row.id) return r;
        found = true;
        return row;
    });
    if (!found) rows.push(row);
    saveLocal(model, rows);
    return row;
}

function dropLocal(model, id) {
    saveLocal(model, loadLocal(model).filter(function (r) { return r.id !== id; }));
}

/* ---- The demo seed ----  (dev builds only; see demo.js)
   Fill the models that are missing. When `version` differs from the one a
   model was last seeded with, it is replaced, so a changed demo reaches
   browsers that already hold the old one. Name only models the demo owns;
   what a visitor makes (cart_items, orders) stays theirs. */
function seedModels(version, models) {
    var seen = {};
    try { seen = JSON.parse(localStorage.getItem("demo_versions")) || {}; } catch (e) { /* blocked */ }
    Object.keys(models).forEach(function (model) {
        var missing = true;
        try { missing = localStorage.getItem(model) === null; } catch (e) { /* blocked */ }
        if (missing || seen[model] !== version) saveLocal(model, models[model]);
        seen[model] = version;
    });
    try { localStorage.setItem("demo_versions", JSON.stringify(seen)); } catch (e) { /* blocked */ }
}

/* A "Reset demo" button: forget the named models, then start again. */
function resetDemo(models) {
    models.forEach(function (key) {
        try { localStorage.removeItem(key); } catch (e) { /* blocked */ }
    });
    location.reload();
}

/* ---- Slugs ----  "Afternoon, Held" → afternoon-held */

function slugify(text) {
    return String(text).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "untitled";
}

/* id → unique slug for a set of rows; a clash takes -2, -3 in id order.
   `taken` reserves slugs the routes already use. */
function slugsFor(rows, label, taken) {
    var seen = {}, out = {};
    (taken || []).forEach(function (s) { seen[s] = true; });
    rows.slice().sort(function (a, b) { return a.id - b.id; }).forEach(function (row) {
        var base = slugify(label(row)), slug = base, n = 2;
        while (seen[slug]) slug = base + "-" + n++;
        seen[slug] = true;
        out[row.id] = slug;
    });
    return out;
}

/* ---- Files ----  export and import state as JSON */

function downloadJson(name, data) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
}

function readJsonFile(file) {
    return file.text().then(function (text) {
        try { return JSON.parse(text); } catch (e) { throw new Error("That is not a JSON file."); }
    });
}
