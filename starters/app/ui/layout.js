/* ============================================================
   The app: every piece it uses, in an order where each comes after what
   it needs, then the wiring between them. Each token is replaced by the
   file make/web.map gives it; `make dev` deletes the online blocks.
   ============================================================ */

/* the core */
/* {{reactivity-js}} */
/* {{store-js}} */
/* {{format-js}} */
/* {{router-js}} */
/* {{fields-js}} */
/* {{images-js}} */

/* talking to the back end */
/* {{online-js}} */
/* {{auth-js}} */
/* {{api-js}} */

/* the demo data; not in stg or prd */
/* {{demo-js}} */

/* components */
/* {{toast-js}} */
/* {{dialog-js}} */
/* {{enquiry-js}} */
/* {{header-js}} */
/* {{lightbox-js}} */
/* {{crud-js}} */
/* {{signin-js}} */
/* {{tree-js}} */
/* {{chart-js}} */
/* {{viewer-js}} */
/* {{work-js}} */
/* {{pieces-js}} */

/* ---- Wiring ---- */

header.links = [["", "Tasks"], ["pieces", "Pieces"]];
header.account = true; //online
onRoute(function (path) { header.path = path; });

route("", work, function () { return showWork("tasks"); });
route("projects", work, function () { return showWork("projects"); });
route("pieces", pieces, function () { return "Pieces"; });
route("account", signin, function () { return "Account"; });
route("*", work, function () { return showWork("tasks"); });

startAuth(function (s) {
    authShown(s);
    header.email = s.email;
    rerender(work);
    if (s.status === "password") go("account", true);       // from an invite or reset link
});
startRouter();

//online-start
trackVisit();
//online-end
