/* ============================================================
   signin.js — the account page: sign in, forgot password, choose a
   password, sign out.

   signin.password = false offers only the emailed link; true also takes
   a password. Route: route("account", signin, function () { return "Account"; });
   Start with: startAuth(authShown), before startRouter().

   Markup: <div id="signin"></div>
   Needs:  reactivity.js, fields.js, auth.js, toast.js. Style: app.css.
   ============================================================ */

function signinTemplate(state) {
    if (!state.visible) return "";
    var error = state.error ? '<p class="error" role="alert">' + esc(state.error) + '</p>' : '';
    var button = function (label) {
        return '<button class="btn btn--primary" type="submit"' + (state.busy ? ' disabled' : '') + '>' + (state.busy ? 'One moment…' : label) + '</button>';
    };
    var email = field("Email", input("email", state.email, 'required type="email" autocomplete="username"'));
    var fresh = field("New password", input("password", "", 'required type="password" autocomplete="new-password" minlength="' + MIN_PASSWORD + '"'),
                      "At least " + MIN_PASSWORD + " characters") +
                field("New password again", input("confirm", "", 'required type="password" autocomplete="new-password"'));
    var link = function (label, step) {
        return '<button class="btn btn--ghost" type="button" onclick="signinStep(\'' + step + '\')">' + label + '</button>';
    };
    var body;

    if (state.status === "in" && state.step !== "change") {
        body = '<h1 class="page-title">Account</h1><p>Signed in as <strong>' + esc(state.email) + '</strong>.</p>' +
               '<div class="actions"><button class="btn" type="button" onclick="signOut()">Sign out</button>' +
               (state.password ? link("Change password", "change") : '') + '</div>';
    } else if (state.status === "in") {
        body = '<form class="stack" onsubmit="submitChange(event)"><h1 class="page-title">Change password</h1>' +
               field("Current password", input("current", "", 'required type="password" autocomplete="current-password"')) +
               fresh + error + '<div class="actions">' + button("Save") + link("Cancel", "") + '</div></form>';
    } else if (state.status === "password") {
        body = '<form class="stack" onsubmit="submitNewPassword(event)"><h1 class="page-title">' + (session.invited ? 'Welcome' : 'New password') + '</h1>' +
               '<p>Choose the password you will sign in with.</p>' + fresh + error + button("Save password") + '</form>';
    } else if (state.status === "sent") {
        body = '<h1 class="page-title">Check your email</h1><p>We sent a link to <strong>' + esc(state.email) + '</strong>. Open it on this device to sign in.</p>' +
               '<button class="btn btn--ghost" type="button" onclick="signinAgain()">Use a different email</button>';
    } else if (state.step === "forgot") {
        body = '<form class="stack" onsubmit="submitForgot(event)"><h1 class="page-title">Forgot password</h1>' +
               '<p>We will send you a link to choose a new one.</p>' + email + error +
               '<div class="actions">' + button("Send the link") + link("Back", "") + '</div></form>';
    } else {
        body = '<form class="stack" onsubmit="submitSignIn(event)"><h1 class="page-title">Sign in</h1>' +
               (state.password ? '' : '<p>No password: we email you a link.</p>') + email +
               (state.password ? field("Password", input("password", "", 'required type="password" autocomplete="current-password"')) : '') +
               error + '<div class="actions">' + button(state.password ? "Sign in" : "Send me a link") +
               (state.password ? link("Forgot password?", "forgot") : '') + '</div></form>';
    }
    return '<div class="card card--narrow stack" data-key="' + state.status + state.step + '">' + body + '</div>';
}

var signin = mount(document.getElementById("signin"),
    { visible: false, password: false, status: "out", step: "", email: "", busy: false, error: "" }, signinTemplate);

/* Give this to startAuth(): shows whatever the session now is. */
function authShown(s) {
    signin.status = s.status;
    signin.email = s.email;
    signin.error = s.error;
    signin.busy = false;
}

function signinStep(step) {
    signin.error = "";
    signin.step = step;
}

function signinAgain() { setSession("out"); }

/* Run one of auth.js's calls from a form: busy meanwhile, errors in words. */
function signinRun(work, after) {
    signin.busy = true;
    signin.error = "";
    work.then(function () {
        signin.busy = false;
        signin.step = "";
        if (after) after();
    }).catch(function (e) {
        signin.busy = false;
        signin.error = e.message || "Your session has ended. Please sign in again.";
    });
}

function submitSignIn(event) {
    event.preventDefault();
    var v = formValues(event.target);
    signinRun(signin.password ? signInWithPassword(v.email, v.password) : signIn(v.email));
}

function submitForgot(event) {
    event.preventDefault();
    var email = formValues(event.target).email;
    signinRun(sendPasswordReset(email), function () {
        notify("If " + email + " has an account, a link is on its way.");
    });
}

function newPassword(v) {
    if (v.password.length < MIN_PASSWORD) throw new Error("Use at least " + MIN_PASSWORD + " characters.");
    if (v.password !== v.confirm) throw new Error("The two new passwords are not the same.");
    return v.password;
}

function submitNewPassword(event) {
    event.preventDefault();
    var v = formValues(event.target);
    try { signinRun(setPassword(newPassword(v)), function () { notify("Your password is saved."); }); }
    catch (e) { signin.error = e.message; }
}

function submitChange(event) {
    event.preventDefault();
    var v = formValues(event.target);
    try { signinRun(changePassword(v.current, newPassword(v)), function () { notify("Your password is changed."); }); }
    catch (e) { signin.error = e.message; }
}
