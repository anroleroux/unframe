/* ============================================================
   dialog.js — one dialog for every form.

     openDialog({
         title: "New party", note: "Adds a party.", submit: "Save",
         fields: field("Name", input("name", "", "required")),
         send: function (values) { return api("save", { model: "parties", row: values }); },
         done: "Thank you, we will be in touch."      (optional: shown instead of closing)
     });

   send() gets formValues(form) and may return a Promise. While it runs the
   button is busy; if it rejects, its message shows and what was typed
   stays. Escape or a click outside closes.

   Markup: <div id="dialog"></div>
   Needs:  reactivity.js, fields.js. Style: dialog.css.
   ============================================================ */

function dialogTemplate(state) {
    if (!state.open) return "";
    var body = state.sent
        ? '<p class="dialog__done">' + esc(state.done) + '</p>' +
          '<div class="dialog__foot"><button class="btn" type="button" onclick="closeDialog()">Close</button></div>'
        : (state.note ? '<p class="dialog__note">' + esc(state.note) + '</p>' : '') +
          state.fields +
          (state.error ? '<p class="error" role="alert">' + esc(state.error) + '</p>' : '') +
          '<div class="dialog__foot">' +
              '<button class="btn btn--ghost" type="button" onclick="closeDialog()">Cancel</button>' +
              '<button class="btn btn--primary" type="submit"' + (state.busy ? ' disabled' : '') + '>' +
                  esc(state.busy ? 'Saving…' : state.submit) + '</button>' +
          '</div>';
    return '<div class="overlay" data-key="dialog-' + state.opened + '" onmousedown="if (event.target === this) closeDialog()">' +
               '<form class="dialog" role="dialog" aria-modal="true" aria-label="' + esc(state.title) + '" onsubmit="sendDialog(event)">' +
                   '<div class="dialog__head"><h2>' + esc(state.title) + '</h2>' +
                       '<button class="icon-btn" type="button" onclick="closeDialog()" aria-label="Close">✕</button></div>' +
                   body +
               '</form>' +
           '</div>';
}

var dialog = mount(document.getElementById("dialog"),
    { open: false, opened: 0, title: "", note: "", fields: "", submit: "", done: "", busy: false, sent: false, error: "" },
    dialogTemplate);
var dialogSend = null;
var dialogFrom = null;          // where focus goes back to

function openDialog(options) {
    dialogFrom = document.activeElement;
    dialogSend = options.send;
    dialog.title = options.title;
    dialog.note = options.note || "";
    dialog.fields = options.fields || "";
    dialog.submit = options.submit || "Save";
    dialog.done = options.done || "";
    dialog.busy = dialog.sent = false;
    dialog.error = "";
    dialog.opened += 1;         // a fresh form, not the last one patched
    dialog.open = true;
    document.body.classList.add("is-locked");
    setTimeout(function () {
        var first = document.querySelector("#dialog .input");
        if (first) first.focus();
    }, 0);
}

function closeDialog() {
    if (!dialog.open) return;
    dialog.open = false;
    document.body.classList.remove("is-locked");
    if (dialogFrom && dialogFrom.isConnected) dialogFrom.focus();
}

function sendDialog(event) {
    event.preventDefault();
    if (dialog.busy) return;
    var values = formValues(event.target), opened = dialog.opened;
    dialog.busy = true;
    dialog.error = "";
    new Promise(function (resolve) { resolve(dialogSend(values)); }).then(function () {
        if (dialog.opened !== opened) return;       // closed and opened again meanwhile
        dialog.busy = false;
        if (dialog.done) dialog.sent = true; else closeDialog();
    }).catch(function (e) {
        if (dialog.opened !== opened) return;
        dialog.busy = false;
        dialog.error = e && e.message || "That did not send. Check your connection and try again.";
    });
}

window.addEventListener("keydown", function (e) { if (e.key === "Escape") closeDialog(); });
