/* ============================================================
   online.js — the Supabase side of an online build, over plain fetch.

   The whole file sits between online markers, so `make dev` deletes it.
   The URL and publishable key are not secrets (they ship in the page;
   row-level security does the guarding), but `make stg` / `make prd`
   write them in so the two can point at different projects.

   Needs: store.js.
   Gives: SUPABASE_URL, SUPABASE_KEY, DB_ENV, sessionToken, callFunction,
          loadPublic, trackVisit.
   Server: supabase/functions/track-visit, and whatever you call.
   ============================================================ */

//online-start
var SUPABASE_URL = "__SUPABASE_URL__";
var SUPABASE_KEY = "__SUPABASE_PUBLISHABLE_KEY__";

// Which build this is: 1 = production, 0 = staging. `make stg` rewrites
// it. The edge functions trust the request's origin first and this only
// where the origin can't tell.
var DB_ENV = 1;

/* The browser's random token, sent with every write; the server ties
   each row to the session it names. */
var pageToken = null;                       // when storage is blocked: this page only

function sessionToken() {
    var token = pageToken;
    try { token = localStorage.getItem("session_token") || token; } catch (e) { /* blocked */ }
    if (!token) {
        token = pageToken = crypto.randomUUID();
        try { localStorage.setItem("session_token", token); } catch (e) { /* blocked */ }
    }
    return token;
}

/* POST to an edge function. Resolves with the parsed body; rejects with
   { status, body } so callers can tell a 409 from a 429. */
function callFunction(name, body, accessToken) {
    var isForm = body instanceof FormData;
    var headers = { "apikey": SUPABASE_KEY, "Authorization": "Bearer " + (accessToken || SUPABASE_KEY) };
    if (!isForm) headers["Content-Type"] = "application/json";
    return fetch(SUPABASE_URL + "/functions/v1/" + name, {
        method: "POST", headers: headers, body: isForm ? body : JSON.stringify(body)
    }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
            if (!res.ok) throw { status: res.status, body: data };
            return data;
        });
    });
}

/* Refresh the local cache of public models straight from PostgREST:
     loadPublic({ products: "id,name,price", categories: "id,name" })
   Only this build's rows, a thousand at a time, which is the most Supabase
   gives at once. Resolves with true, or false when it failed. Components keep reading loadLocal(); if the
   fetch fails, the last copy stands. Only for tables that are public on
   purpose (supabase/README.md). */
function loadPublic(models) {
    return Promise.all(Object.keys(models).map(function (model) {
        var all = [];
        function more() {
            return fetch(SUPABASE_URL + "/rest/v1/" + model + "?select=" + models[model] + "&env=eq." + DB_ENV +
                         "&order=id&limit=1000&offset=" + all.length, { headers: { "apikey": SUPABASE_KEY } })
                .then(function (res) {
                    if (!res.ok) throw new Error(model + " " + res.status);
                    return res.json();
                })
                .then(function (rows) {
                    all = all.concat(rows);
                    return rows.length < 1000 ? [model, all] : more();
                });
        }
        return more();
    })).then(function (all) {
        all.forEach(function (pair) { saveLocal(pair[0], pair[1]); });      // all or none
        return true;
    }).catch(function () { return false; /* offline or down → keep the cached copy */ });
}

/* One page view per load. Never blocks or affects the page. */
function trackVisit() {
    fetch(SUPABASE_URL + "/functions/v1/track-visit", {
        method: "POST", keepalive: true,
        headers: { "apikey": SUPABASE_KEY, "Authorization": "Bearer " + SUPABASE_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ token: sessionToken(), env: DB_ENV,
                               page: location.pathname, referrer: document.referrer || null })
    }).catch(function () {});
}
//online-end
