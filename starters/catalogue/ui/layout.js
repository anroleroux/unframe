/* ============================================================
   The app: every piece it uses, in an order where each comes after what
   it needs, then the wiring between them. Each token is replaced by the
   file make/web.map gives it; `make dev` deletes the online blocks.
   make/pages.js runs this same script to write the pages.
   ============================================================ */

/* the core */
/* {{reactivity-js}} */
/* {{store-js}} */
/* {{format-js}} */
/* {{router-js}} */
/* {{head-js}} */
/* {{fields-js}} */

/* talking to the back end */
/* {{online-js}} */
/* {{auth-js}} */
/* {{api-js}} */

/* the demo data; not in stg or prd */
/* {{demo-js}} */

/* This site's own words. PAGE_IMAGE is 1200 × 630, for pages without a
   picture of their own. */
var HOME_TEXT = "Ceramics and furniture from a few small workshops. Each piece is made once.";
PAGE_IMAGE = "img/preview.png";
var PRIVATE_PAGES = ["account/", "manage/", "manage/works/"];

/* components */
/* {{toast-js}} */
/* {{dialog-js}} */
/* {{enquiry-js}} */
/* {{header-js}} */
/* {{search-js}} */
/* {{catalogue-js}} */
/* {{crud-js}} */
/* {{signin-js}} */
/* {{tree-js}} */
/* {{manage-js}} */

/* ---- Wiring ---- */

header.links = [["makers/", "Makers"], ["manage/", "Manage"]];
header.search = header.account = true;
onRoute(function (path) { header.path = path; });

searchRows = function (q) {
    return allWorks().filter(function (w) {
        return (workBy(w) + " " + w.medium + " " + w.description).toLowerCase().indexOf(q) !== -1;
    }).map(function (w) {
        return { path: workPath(w), title: w.name, sub: byId("makers", w.maker_id).name,
                 side: isSold(w) ? "Sold" : priceLabel(w), image: w.image };
    });
};

route("", home, showHome);
route("makers", makers, showMakers);
route("makers/:maker", maker, showMaker);
route("makers/:maker/:work", maker, showWorkOver);      // over its maker's page,
route("makers/:maker/:work", work, showWork);           // or opened directly
route("account", signin, function () { return "Account"; });
route("manage", manage, showManage);
route("manage/:model", manage, showManage);
route("*", missing, showMissing);

startAuth(function (s) {
    authShown(s);
    header.email = s.email;
    rerender(manage);
    if (s.status === "password") go("account", true);       // from an invite or reset link
});

var ready;                      // offline the rows are here already
//online-start
trackVisit();
ready = loadPublic(PUBLIC_MODELS).then(function (ok) { catalogueChanged(); return ok; });
//online-end
startRouter(ready);
