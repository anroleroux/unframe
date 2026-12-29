/* ============================================================
   toast.js — one short message at the bottom of the screen.

     notify("Saved")
     notify(error)                              an Error shows as a failure
     notify("+1 M3 screws", { label: "View cart", run: openCart })

   Markup: <div id="toast"></div>
   Needs:  reactivity.js. Style: toast.css.
   ============================================================ */

function toastTemplate(state) {
    if (!state.text) return "";
    return '<div class="toast toast--' + esc(state.kind) + '" role="status">' +
               '<span>' + esc(state.text) + '</span>' +
               (state.label ? '<button type="button" onclick="toastAct()">' + esc(state.label) + '</button>' : '') +
           '</div>';
}

var toast = mount(document.getElementById("toast"), { text: "", kind: "ok", label: "" }, toastTemplate);
var toastTimer = 0;
var toastRun = null;

function notify(message, action) {
    var failed = message instanceof Error;
    clearTimeout(toastTimer);
    toast.kind = failed ? "error" : "ok";
    toast.text = failed ? message.message : message;
    toast.label = action ? action.label : "";
    toastRun = action ? action.run : null;
    toastTimer = setTimeout(hideToast, failed ? 6000 : 3000);
}

function hideToast() {
    clearTimeout(toastTimer);
    toast.text = "";
}

function toastAct() {
    var run = toastRun;
    hideToast();
    if (run) run();
}
