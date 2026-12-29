/* ============================================================
   crud.js — list, add, edit in place and delete, for any model.

     crud("editCategories", {
         model: "categories", one: "category",
         fields: [
             { key: "name", label: "Name", required: true },
             { key: "price", label: "Price", type: "number", show: money },
             { key: "category_id", label: "Category", type: "select",
               options: function () { return [{ value: 1, label: "Drinks" }]; } },
             { key: "description", label: "Description", type: "textarea" }
         ],
         row: function (r) { return { title: r.name, sub: r.description, side: "" }; },
         before: function (row) { row.slug = slugify(row.name); },     (optional: last touches)
         changed: function () { rerender(listing); }                   (optional: after a change)
     });

   This makes a global mount named editCategories, rendering into
   <div id="editCategories"></div> while `visible`. Call
   loadCrud("editCategories") from its route to fetch the rows.

   Needs:  reactivity.js, fields.js, api.js, toast.js. Style: app.css, crud.css.
   Server: supabase/functions/api (list the model and its fields there).
   ============================================================ */

function crud(name, options) {
    window[name] = mount(document.getElementById(name),
        { visible: false, list: [], selected: null, adding: false, editing_field: null, busy: false, error: "",
          model: options.model, options: options, _draft: null },
        function (state) { return state.visible ? crudTemplate(name, state) : ""; });
    return window[name];
}

function crudOptions(f) { return typeof f.options === "function" ? f.options() : f.options || []; }

/* A field's value as people read it. */
function crudShown(f, row) {
    var value = row[f.key];
    if (f.show) return f.show(value, row);
    if (f.type !== "select") return value === null || value === undefined ? "" : value;
    var picked = crudOptions(f).filter(function (o) { return String(o.value) === String(value); })[0];
    return picked ? picked.label : "—";
}

function crudTemplate(name, state) {
    var o = state.options, one = o.one || o.model;
    var error = state.error ? '<p class="error" role="alert">' + esc(state.error) + '</p>' : '';

    if (state.selected) {
        return '<div class="card stack" data-key="row' + state.selected.id + '">' +
                   '<div class="actions actions--apart">' +
                       '<button class="btn btn--ghost btn--small" type="button" onclick="closeCrud(\'' + name + '\')">← Back</button>' +
                       '<button class="btn btn--danger btn--small" type="button" onclick="if (sure(this)) removeCrud(\'' + name + '\')">Delete</button>' +
                   '</div>' + error +
                   '<div>' + o.fields.map(function (f) {
                       return editableField(name, f.label, f.key, crudShown(f, state.selected), f.type || "text",
                                            f.type === "select" ? crudOptions(f) : null);
                   }).join("") + '</div>' +
               '</div>';
    }

    if (state.adding) {
        return '<form class="card stack" data-key="add" onsubmit="addCrud(event, \'' + name + '\')">' +
                   '<h2>New ' + esc(one) + '</h2>' +
                   o.fields.map(function (f) {
                       var attrs = f.required ? "required" : "";
                       return field(f.label, f.type === "select" ? select(f.key, "", crudOptions(f), attrs)
                                           : f.type === "textarea" ? textarea(f.key, "", attrs + ' rows="3"')
                                           : input(f.key, "", attrs + (f.type === "number" ? ' type="number" step="any"' : "")));
                   }).join("") + error +
                   '<div class="actions">' +
                       '<button class="btn btn--primary" type="submit"' + (state.busy ? ' disabled' : '') + '>Save</button>' +
                       '<button class="btn btn--ghost" type="button" onclick="closeCrud(\'' + name + '\')">Cancel</button>' +
                   '</div>' +
               '</form>';
    }

    return '<div class="actions actions--apart" data-key="list">' +
               '<span class="muted">' + state.list.length + ' in all</span>' +
               '<button class="btn btn--primary" type="button" onclick="' + name + '.adding = true">Add ' + esc(one) + '</button>' +
           '</div>' + error +
           '<ul class="rows">' + state.list.map(function (r) {
               var shown = o.row(r);
               return '<li><button class="row" type="button" onclick="selectCrud(\'' + name + '\', ' + r.id + ')">' +
                          '<span class="row__text"><strong>' + esc(shown.title) + '</strong>' +
                              (shown.sub ? '<span class="muted">' + esc(shown.sub) + '</span>' : '') + '</span>' +
                          '<span>' + esc(shown.side || "") + '</span>' +
                      '</button></li>';
           }).join("") + '</ul>';
}

function loadCrud(name) {
    var m = window[name];
    closeCrud(name);
    return api("list", { model: m.model }).then(function (res) { m.list = res.rows; })
        .catch(function (e) { m.error = e.message; });
}

function selectCrud(name, id) {
    var m = window[name];
    m.error = "";
    m.selected = m.list.filter(function (r) { return r.id === id; })[0];
}

/* Back to the list. An edit in place has changed the row, so it is
   put back into the list too. */
function closeCrud(name) {
    var m = window[name], row = m.selected;
    if (row) {
        m.list = m.list.map(function (r) { return r.id === row.id ? row : r; });
        if (m.options.changed) m.options.changed();
    }
    m.selected = null;
    m.adding = false;
    m.editing_field = null;
    m.error = "";
}

function addCrud(event, name) {
    event.preventDefault();
    var m = window[name], values = formValues(event.target), row = {};
    if (m.busy) return;
    m.options.fields.forEach(function (f) {
        var v = values[f.key];
        row[f.key] = f.type === "number" ? parseFloat(v) || 0
                   : f.type === "select" && /^\d+$/.test(v) ? Number(v) : v;
    });
    if (m.options.before) m.options.before(row, m.list);
    m.busy = true;
    m.error = "";
    api("save", { model: m.model, row: row }).then(function (res) {
        m.busy = false;
        m.adding = false;
        m.list.push(res.row);
        if (m.options.changed) m.options.changed();
        notify("Saved");
    }).catch(function (e) {
        m.busy = false;
        m.error = e.message;
    });
}

function removeCrud(name) {
    var m = window[name], id = m.selected.id;
    api("remove", { model: m.model, id: id }).then(function () {
        m.selected = null;
        m.list = m.list.filter(function (r) { return r.id !== id; });
        if (m.options.changed) m.options.changed();
        notify("Deleted");
    }).catch(function (e) { m.error = e.message; });
}
