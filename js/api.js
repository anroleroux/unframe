/* ============================================================
   api.js — one door to the data: api(action, params) → Promise.

   Online it posts to the `api` edge function; offline, localApi answers
   the same actions from localStorage with the same shapes, so components
   cannot tell the difference and carry no online markers themselves.
   Failures reject with an Error whose message is for people.

   Built in, for any model:
     list   { model }        → { rows }
     save   { model, row }   → { row }     (no id → a new row)
     remove { model, id }    → { ok }

   Add your own to BOTH sides, same name and shape:
     localActions.claim = function (p) { …; return { device: row }; };

   For a Go service instead of Supabase, change only the online half.

   Needs: store.js; online: online.js and auth.js.
   Gives: api, localActions.
   Server: supabase/functions/api.
   ============================================================ */

function api(action, params) {
    //online-start
    return accessToken().then(function (token) {
        return callFunction("api", Object.assign({ action: action, env: DB_ENV }, params || {}), token);
    }).then(function (data) {
        // keep the cache the public views read in step with the change
        if (action === "save") putLocal(params.model, data.row);
        if (action === "remove") dropLocal(params.model, params.id);
        return data;
    }).catch(function (e) {
        throw new Error(e.status === 401 ? "Please sign in again."
            : e.status === 403 ? "This login may not change that."
            : e.status === 429 ? "Too many changes at once. Wait a minute and try again."
            : e.body && e.body.message || "That did not work. Check your connection and try again.");
    });
    //online-end
    return new Promise(function (resolve) {
        if (!localActions[action]) throw new Error("Unknown action: " + action);
        resolve(localActions[action](params || {}));
    });
}

var localActions = {
    list: function (p) { return { rows: loadLocal(p.model) }; },
    save: function (p) { return { row: putLocal(p.model, p.row) }; },
    remove: function (p) { dropLocal(p.model, p.id); return { ok: true }; }
};
