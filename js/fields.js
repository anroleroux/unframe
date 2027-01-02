/* ============================================================
   fields.js — form fields, and values edited in place.

   Needs: reactivity.js (esc). saveField also needs api.js.
   Gives: field, input, textarea, select, checkbox, honeypot, formValues,
          draftField, editableField (+ beginEdit, cancelEdit, saveField),
          pickedValue, sure, stopClick.
   Style: styles/app.css (.field, .input, .editable).
   ============================================================ */

/* ---- Fields for a <form>, read with formValues(form) on submit, so
   typing never needs a re-render. ---- */

function field(label, control, hint) {
    return '<label class="field"><span class="field__label">' + esc(label) + '</span>' + control +
               (hint ? '<span class="hint">' + esc(hint) + '</span>' : '') + '</label>';
}

/* attrs is raw HTML: 'required type="email" autocomplete="email"' */
function input(name, value, attrs) {
    return '<input class="input" name="' + esc(name) + '" value="' + esc(value) + '" ' + (attrs || "") + '>';
}

function textarea(name, value, attrs) {
    return '<textarea class="input input--area" name="' + esc(name) + '" ' + (attrs || "") + '>' + esc(value) + '</textarea>';
}

/* options: [{ value, label }] */
function select(name, value, options, attrs) {
    return '<select class="input" name="' + esc(name) + '" ' + (attrs || "") + '>' + options.map(function (o) {
        return '<option value="' + esc(o.value) + '"' + (String(o.value) === String(value) ? ' selected' : '') + '>' +
            esc(o.label) + '</option>';
    }).join("") + '</select>';
}

function checkbox(name, label, checked, attrs) {
    return '<label class="check"><input type="checkbox" name="' + esc(name) + '"' + (checked ? ' checked' : '') + ' ' +
        (attrs || "") + '> <span>' + esc(label) + '</span></label>';
}

/* A field people never see. Bots fill it, and the edge functions then
   answer "ok" and store nothing. */
function honeypot() {
    return '<input class="trap" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">';
}

/* Every named field, trimmed: { name: "…", agree: true }. Passwords are
   left as typed. */
function formValues(form) {
    var out = {};
    Array.prototype.forEach.call(form.elements, function (el) {
        if (!el.name || (el.type === "radio" && !el.checked)) return;
        out[el.name] = el.type === "checkbox" ? el.checked
                     : el.type === "file" ? el.files[0] || null
                     : el.type === "password" ? el.value : el.value.trim();
    });
    return out;
}

/* A field whose text lives in `<mount>._draft`, which the core never
   watches: typing doesn't re-render, and a re-render (or leaving the view
   and coming back) keeps what was typed. */
function draftField(mountName, name, label, attrs) {
    var draft = window[mountName]._draft || {};
    return field(label, input(name, draft[name] || "",
        (attrs || "") + ' oninput="' + mountName + '._draft.' + name + ' = this.value"'));
}

/* ---- Edit in place ----
   One row of a detail view: label, value, pencil; the pencil swaps the
   value for a control with Save and Cancel. The mount's state needs
   `selected` (the row), `editing_field: null`, `error: ""` and `model`.
   type: "text" | "number" | "textarea" | "select" (then options). */

function editableField(mountName, label, key, display, type, options) {
    var m = window[mountName];
    if (m.editing_field !== key) {
        return '<div class="editable">' +
                   '<span class="editable__label">' + esc(label) + '</span>' +
                   '<span class="editable__value">' + esc(display) + '</span>' +
                   '<button class="icon-btn" type="button" aria-label="Edit ' + esc(label) + '" ' +
                       'onclick="beginEdit(\'' + mountName + '\', \'' + key + '\')">&#9998;</button>' +
               '</div>';
    }
    var keep = mountName + '._draft = this.value';
    var control = type === "select" ? select(key, m._draft, options, 'onchange="' + keep + '"')
                : type === "textarea" ? textarea(key, m._draft, 'oninput="' + keep + '"')
                : input(key, m._draft, 'type="' + type + '" oninput="' + keep + '"' + (type === "number" ? ' step="any"' : ''));
    return '<form class="editable editable--open" onsubmit="saveField(event, \'' + mountName + '\', \'' + key + '\', \'' + type + '\')">' +
               '<span class="editable__label">' + esc(label) + '</span>' + control +
               '<span class="editable__buttons">' +
                   '<button class="btn btn--primary btn--small" type="submit">Save</button>' +
                   '<button class="btn btn--ghost btn--small" type="button" onclick="cancelEdit(\'' + mountName + '\')">Cancel</button>' +
               '</span>' +
           '</form>';
}

/* A select gives text: back to the id, or the true or false, it stands for. */
function pickedValue(v) {
    return v === "true" ? true : v === "false" ? false : /^\d+$/.test(v) ? Number(v) : v;
}

function beginEdit(mountName, key) {
    var m = window[mountName];
    m._draft = m.selected[key];
    m.editing_field = key;
}

function cancelEdit(mountName) { window[mountName].editing_field = null; }

/* The row is changed on screen only once the save has worked. */
function saveField(event, mountName, key, type) {
    event.preventDefault();
    var m = window[mountName], value = m._draft;
    if (type === "number") value = parseFloat(value) || 0;
    if (type === "select") value = pickedValue(value);
    var row = Object.assign({}, m.selected);
    row[key] = value;
    return api("save", { model: m.model, row: row }).then(function (res) {
        m.selected = res.row;
        m.editing_field = null;
        m.error = "";
    }).catch(function (e) { m.error = e.message; });
}

/* ---- Small things ---- */

/* Delete buttons ask once more, on the button itself: the first click
   turns the text into "Sure?" for a few seconds, and only a click on
   that goes ahead. onclick="if (sure(this)) removeRow(3)" */
var SURE_MS = 4000;

function sure(button) {
    if (button.dataset.armed) return true;
    var text = button.textContent;
    button.dataset.armed = "1";
    button.textContent = "Sure?";
    setTimeout(function () {
        if (!button.dataset.armed) return;
        delete button.dataset.armed;
        button.textContent = text;
    }, SURE_MS);
    return false;
}

function stopClick(event) { event.stopPropagation(); }
