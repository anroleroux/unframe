/* ============================================================
   auth.js — signing in, with Supabase Auth over plain fetch (no SDK).

   Magic link, or email and password with "Forgot password?" and invites.
   The access token (an hour) and refresh token are kept in localStorage,
   so a reload stays signed in. Offline, any email signs in locally.

   session.status: "out" | "sent" (a link is on its way) | "in"
                 | "password" (came in by an invite or reset link: choose one)

   Call startAuth(changed) once, before the router: it reads the link's
   tokens out of the address. `changed` runs whenever the session does.

   In Supabase → Authentication → URL Configuration, list this site under
   Redirect URLs, or the emailed links go to the Site URL.

   Needs: nothing; online: online.js.
   Gives: session, startAuth, signIn, signInWithPassword, sendPasswordReset,
          setPassword, changePassword, signOut, accessToken, MIN_PASSWORD.
   ============================================================ */

var MIN_PASSWORD = 10;      // set the same, or lower, in Supabase → Auth → Email

var session = { status: "out", email: "", invited: false, error: "" };
var authChanged = function () {};

function setSession(status, email) {
    session.status = status;
    session.email = email || "";
    authChanged(session);
}

function startAuth(changed) {
    if (changed) authChanged = changed;
    //online-start
    if (authLinkFromHash()) return;
    setSession(loadAuth() ? "in" : "out", sessionEmail());
    return;
    //online-end
    var email = "";
    try { email = localStorage.getItem("local_user") || ""; } catch (e) { /* blocked */ }
    setSession(email ? "in" : "out", email);
}

/* Email a sign-in link. Resolves once it is sent. */
function signIn(email) {
    //online-start
    return authFetch("POST", "otp?redirect_to=" + encodeURIComponent(authReturnUrl()), { email: email, create_user: true })
        .then(function () { setSession("sent", email); });
    //online-end
    try { localStorage.setItem("local_user", email); } catch (e) { /* blocked */ }
    setSession("in", email);
    return Promise.resolve();
}

function signInWithPassword(email, password) {
    //online-start
    return authToken("password", { email: email, password: password })
        .then(function () { setSession("in", sessionEmail()); });
    //online-end
    return signIn(email);
}

/* Supabase answers the same whether or not the email has an account. */
function sendPasswordReset(email) {
    //online-start
    return authFetch("POST", "recover?redirect_to=" + encodeURIComponent(authReturnUrl()), { email: email });
    //online-end
    return Promise.resolve();
}

/* After an invite or reset link. */
function setPassword(password) {
    //online-start
    return accessToken().then(function (token) {
        return authFetch("PUT", "user", { password: password }, token);
    }).then(function () { setSession("in", sessionEmail()); });
    //online-end
    return Promise.resolve();
}

/* While signed in: checks the current one first. */
function changePassword(current, next) {
    //online-start
    return authToken("password", { email: session.email, password: current })
        .then(function () { return setPassword(next); });
    //online-end
    return Promise.resolve();
}

function signOut() {
    //online-start
    var auth = loadAuth();
    if (auth) authFetch("POST", "logout?scope=local", {}, auth.access_token).catch(function () {});
    storeAuth(null);
    //online-end
    try { localStorage.removeItem("local_user"); } catch (e) { /* blocked */ }
    setSession("out");
}

//online-start
var AUTH_KEY = "supabase_auth";
var pageAuth = null;                        // when storage is blocked: this page only

function loadAuth() {
    try { return JSON.parse(localStorage.getItem(AUTH_KEY)) || pageAuth; } catch (e) { return pageAuth; }
}

function storeAuth(auth) {
    pageAuth = auth;
    try {
        if (auth) localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
        else localStorage.removeItem(AUTH_KEY);
    } catch (e) { /* blocked */ }
}

/* Where emailed links come back to: this page, with no query or fragment. */
function authReturnUrl() { return location.origin + location.pathname; }

function authFetch(method, path, body, token) {
    var headers = { "apikey": SUPABASE_KEY, "Content-Type": "application/json" };
    if (token) headers["Authorization"] = "Bearer " + token;
    return fetch(SUPABASE_URL + "/auth/v1/" + path, { method: method, headers: headers, body: JSON.stringify(body) })
        .then(function (res) {
            return res.json().catch(function () { return {}; }).then(function (data) {
                if (!res.ok) throw authError(res.status, data);
                return data;
            });
        });
}

/* Supabase's answer, in words, with `status` for the code that asked. */
function authError(status, data) {
    var code = data.error_code || data.code;
    var e = new Error(
        code === "invalid_credentials" ? "That email and password do not match."
        : code === "same_password" ? "That is your current password. Choose a different one."
        : code === "weak_password" ? "That password is too easy to guess. Choose a longer one."
        : status === 429 ? "Too many tries. Wait a minute and try again."
        : status === 401 || status === 403 ? "Your session has ended. Please sign in again."
        : "That did not work. Check your connection and try again.");
    e.status = status;
    return e;
}

function authToken(grant, body) {
    return authFetch("POST", "token?grant_type=" + grant, body).then(function (data) {
        var auth = { access_token: data.access_token, refresh_token: data.refresh_token,
                     expires_at: Date.now() + data.expires_in * 1000 };
        storeAuth(auth);
        return auth;
    });
}

/* A usable access token, refreshed within a minute of expiry. Calls made
   together share one refresh: a refresh token is good once. */
var refreshing = null;

function accessToken() {
    var auth = loadAuth();
    if (!auth) return Promise.reject({ status: 401 });
    if (auth.expires_at - 60000 > Date.now()) return Promise.resolve(auth.access_token);
    if (!refreshing) {
        refreshing = authToken("refresh_token", { refresh_token: auth.refresh_token })
            .then(function (fresh) { return fresh.access_token; })
            .catch(function (e) {
                if (e.status === 400 || e.status === 401 || e.status === 403) signOut();     // no longer good
                throw e;
            })
            .finally(function () { refreshing = null; });
    }
    return refreshing;
}

/* The email the stored token belongs to. */
function sessionEmail() {
    var auth = loadAuth();
    try {
        var part = auth.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
        return JSON.parse(atob(part)).email || "";
    } catch (e) { return ""; }
}

/* A sign-in, invite or reset link comes back with the session in the
   address's #fragment, or an error if it has expired. */
function authLinkFromHash() {
    var p = new URLSearchParams(location.hash.slice(1));
    if (!p.get("access_token") && !p.get("error")) return false;
    history.replaceState(null, "", location.pathname + location.search);    // tokens out of the address bar
    if (p.get("error")) {
        session.error = p.get("error_code") === "otp_expired"
            ? "That link has expired or was already used. Ask for a new one."
            : "That link did not work. Ask for a new one.";
        setSession("out");
        return true;
    }
    storeAuth({ access_token: p.get("access_token"), refresh_token: p.get("refresh_token"),
                expires_at: Date.now() + Number(p.get("expires_in") || 3600) * 1000 });
    session.invited = p.get("type") === "invite";
    setSession(session.invited || p.get("type") === "recovery" ? "password" : "in", sessionEmail());
    return true;
}
//online-end
