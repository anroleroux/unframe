/* ============================================================
   catalogue.js — makers and their works, each with a page of its own.

   Models: makers { id, name, slug, bio, image, image_alt, position,
                    published, updated_at }
           works  { id, maker_id, name, slug, kind, medium, size, year,
                    price, status, description, image, image_alt, position,
                    published, updated_at }
           old_addresses { id, maker_id, work_id, slug }   (written by the
                    database; work_id null: an old slug of the maker)
   kind is what it is in a few words ("stoneware bowl"), for titles. status
   is "available" or "sold". No price, or 0, reads "Price on request".
   A work's slug is unique within its maker.

   Routes, in this order. A work opened from its maker's page lies over it;
   opened any other way, it is a page. The address is the same.
     route("",                     home,    showHome);
     route("makers",               makers,  showMakers);
     route("makers/:maker",        maker,   showMaker);
     route("makers/:maker/:work",  maker,   showWorkOver);
     route("makers/:maker/:work",  work,    showWork);
     route("*",                    missing, showMissing);

   publicPages() and oldAddresses() tell make/pages.js what to build, and
   PUBLIC_MODELS what to read. An unpublished row never appears in them.

   Markup: <div id="home"></div>, and the same for makers, maker, work, missing
   Needs:  reactivity.js, store.js, format.js, router.js, head.js,
           enquiry.js. Style: catalogue.css, and dialog.css for the overlay.
   Server: supabase/db/008_makers_works.sql.
   ============================================================ */

var CURRENCY_CODE = "ZAR";          // the same money as format.js's CURRENCY
var PUBLIC_MODELS = {
    makers: "id,name,slug,bio,image,image_alt,position,published,updated_at",
    works: "id,maker_id,name,slug,kind,medium,size,year,price,status,description,image,image_alt,position,published,updated_at",
    old_addresses: "id,maker_id,work_id,slug"
};

/* ---- What is public ---- */

function allMakers() { return loadLocal("makers").filter(function (m) { return m.published; }).sort(byPosition); }

function allWorks() {
    var shown = {};
    allMakers().forEach(function (m) { shown[m.id] = true; });
    return loadLocal("works").filter(function (w) { return w.published && shown[w.maker_id]; }).sort(byPosition);
}

function worksBy(makerId) { return allWorks().filter(function (w) { return w.maker_id === makerId; }); }
function isSold(w) { return w.status === "sold"; }
function makerPath(m) { return "makers/" + m.slug + "/"; }
function workPath(w) { return makerPath(byId("makers", w.maker_id)) + w.slug + "/"; }

function findMaker(slug) { return allMakers().filter(function (m) { return m.slug === slug; })[0]; }
function findWork(makerSlug, slug) {
    var m = findMaker(makerSlug);
    return m && worksBy(m.id).filter(function (w) { return w.slug === slug; })[0];
}

/* ---- Words, for the page and for search engines ---- */

function priceLabel(w) { return w.price > 0 ? money(w.price) : "Price on request"; }
function makerAlt(m) { return m.image_alt || "Portrait of " + m.name; }
function workBy(w) { return w.name + (w.kind ? ", " + w.kind : "") + " by " + byId("makers", w.maker_id).name; }
function workAlt(w) { return w.image_alt || workBy(w); }

function workText(w) {
    return w.description || workBy(w) + "." + [w.medium, w.size, w.year].filter(Boolean).map(function (v) { return " " + v + "."; }).join("");
}

function makerText(m) {
    return m.bio || "Works by " + m.name + ".";
}

/* ---- Templates ---- */

function workPicture(w, large) {
    return w.image ? '<img src="' + esc(w.image) + '" alt="' + esc(workAlt(w)) + '"' + (large ? '' : ' loading="lazy"') + '>'
                   : '<span>' + esc(w.name) + '</span>';
}

function workCard(w, byline) {
    var m = byId("makers", w.maker_id);
    return '<li class="work-card" data-key="w' + w.id + '">' +
               '<a class="work-card__link" ' + linkAttrs(workPath(w)) + '>' +
                   '<span class="picture">' + workPicture(w) + '</span><strong>' + esc(w.name) + '</strong></a>' +
               (byline ? '<a class="muted" ' + linkAttrs(makerPath(m)) + '>' + esc(m.name) + '</a>' : '') +
               '<span class="muted">' + (isSold(w) ? 'Sold' : esc(priceLabel(w))) + '</span>' +
           '</li>';
}

function workGrid(works, byline) {
    return '<ul class="grid works">' + works.map(function (w) { return workCard(w, byline); }).join("") + '</ul>';
}

function homeTemplate(state) {
    if (!state.visible) return "";
    var fresh = allWorks().filter(function (w) { return !isSold(w); }).sort(function (a, b) { return b.id - a.id; }).slice(0, 8);
    return '<h1 class="page-title">' + esc(SITE_TITLE) + '</h1>' +
           '<p class="lead">' + esc(HOME_TEXT) + '</p>' +
           '<h2 class="section-title">New works</h2>' + workGrid(fresh, true) +
           '<p><a ' + linkAttrs("makers/") + '>All makers</a></p>';
}

function makersTemplate(state) {
    if (!state.visible) return "";
    return '<h1 class="page-title">Makers</h1>' +
           '<ul class="grid works">' + allMakers().map(function (m) {
               return '<li class="work-card" data-key="m' + m.id + '"><a class="work-card__link" ' + linkAttrs(makerPath(m)) + '>' +
                          '<span class="picture">' + (m.image ? '<img src="' + esc(m.image) + '" alt="' + esc(makerAlt(m)) + '" loading="lazy">' : '<span>' + esc(m.name) + '</span>') + '</span>' +
                          '<strong>' + esc(m.name) + '</strong></a>' +
                          '<span class="muted">' + plural(worksBy(m.id).length, "work") + '</span></li>';
           }).join("") + '</ul>';
}

function makerTemplate(state) {
    var m = state.visible && byId("makers", state.current);
    if (!m) return "";
    var works = worksBy(m.id), open = state.open && byId("works", state.open);
    return '<article data-key="m' + m.id + '">' +
               '<div class="maker">' +
                   (m.image ? '<span class="picture"><img src="' + esc(m.image) + '" alt="' + esc(makerAlt(m)) + '"></span>' : '') +
                   '<div class="stack"><a class="eyebrow" ' + linkAttrs("makers/") + '>Makers</a>' +
                       '<h1 class="page-title">' + esc(m.name) + '</h1><p class="prose">' + esc(makerText(m)) + '</p></div>' +
               '</div>' +
               '<h2 class="section-title">Works</h2>' +
               (works.length ? workGrid(works) : '<p class="empty">Nothing here yet.</p>') +
           '</article>' +
           (open ? '<div class="overlay" onclick="if (event.target === this) closeWork()">' +
                       '<div class="work-over" role="dialog" aria-modal="true" aria-label="' + esc(open.name) + '" data-key="w' + open.id + '">' +
                           '<a class="icon-btn work-over__close" id="work-close" aria-label="Close" ' + linkAttrs(makerPath(m)) + '>✕</a>' +
                           workDetails(open, "h2") + '</div></div>' : '');
}

function workDetails(w, heading) {
    var m = byId("makers", w.maker_id);
    return '<div class="work" data-key="w' + w.id + '">' +
               '<div class="work__picture">' + workPicture(w, true) + '</div>' +
               '<div class="stack">' +
                   '<' + heading + ' class="page-title">' + esc(w.name) + '</' + heading + '>' +
                   '<p>' + (w.kind ? esc(w.kind.charAt(0).toUpperCase() + w.kind.slice(1)) + ' by ' : 'By ') +
                       '<a ' + linkAttrs(makerPath(m)) + '>' + esc(m.name) + '</a></p>' +
                   '<p class="work__price">' + esc(priceLabel(w)) +
                       ' <span class="pill' + (isSold(w) ? '' : ' pill--good') + '">' + (isSold(w) ? 'Sold' : 'Available') + '</span></p>' +
                   '<dl class="facts">' + [["Medium", w.medium], ["Size", w.size], ["Year", w.year]].map(function (f) {
                       return f[1] ? '<div><dt>' + f[0] + '</dt><dd>' + esc(f[1]) + '</dd></div>' : '';
                   }).join("") + '</dl>' +
                   '<p class="prose">' + esc(workText(w)) + '</p>' +
                   (isSold(w) ? '' : '<button class="btn btn--primary" type="button" onclick="askAbout(' + w.id + ')">Ask about this work</button>') +
               '</div>' +
           '</div>';
}

function askAbout(id) { openEnquiry(workBy(byId("works", id))); }

/* A work's page ends with what can still be bought: first by the same
   maker, then by others. */
function workTemplate(state) {
    var w = state.visible && byId("works", state.current);
    if (!w) return "";
    var m = byId("makers", w.maker_id), left = allWorks().filter(function (o) { return o.id !== w.id && !isSold(o); });
    var same = left.filter(function (o) { return o.maker_id === w.maker_id; });
    var others = left.filter(function (o) { return o.maker_id !== w.maker_id; })
        .sort(function (a, b) { return (b.kind === w.kind) - (a.kind === w.kind); });
    return '<article data-key="work' + w.id + '">' + workDetails(w, "h1") +
               (same.length ? '<h2 class="section-title">Available by ' + esc(m.name) + '</h2>' + workGrid(same.slice(0, 8)) : '') +
               (others.length && same.length < 4 ? '<h2 class="section-title">Related works</h2>' + workGrid(others.slice(0, 4), true) : '') +
               '<p><a ' + linkAttrs(makerPath(m)) + '>All works by ' + esc(m.name) + '</a></p>' +
           '</article>';
}

function missingTemplate(state) {
    return state.visible ? '<div class="empty"><h1 class="page-title">There is no page here</h1>' +
        '<p>It may have been taken down. <a ' + linkAttrs("makers/") + '>See all makers</a></p></div>' : "";
}

var home = mount(document.getElementById("home"), { visible: false }, homeTemplate);
var makers = mount(document.getElementById("makers"), { visible: false }, makersTemplate);
var maker = mount(document.getElementById("maker"), { visible: false, current: null, open: null }, makerTemplate);
var work = mount(document.getElementById("work"), { visible: false, current: null }, workTemplate);
var missing = mount(document.getElementById("missing"), { visible: false }, missingTemplate);

function catalogueChanged() { rerender(home, makers, maker, work); }

/* ---- Routes ---- */

function showHome() {
    var first = allWorks()[0] || {};
    return { title: SITE_TITLE, description: summary(HOME_TEXT), image: first.image, image_alt: first.image && workAlt(first) };
}

function showMakers() {
    var all = allMakers(), pictured = all.filter(function (m) { return m.image; })[0];
    return { title: "Makers | " + SITE_TITLE,
             description: summary("Works by " + all.map(function (m) { return m.name; }).join(", ") + "."),
             image: pictured && pictured.image, image_alt: pictured && makerAlt(pictured) };
}

function showMaker(params) {
    var m = findMaker(params.maker);
    if (!m) return false;
    var first = worksBy(m.id).filter(function (w) { return w.image; })[0];
    var stay = maker.visible && maker.current === m.id;         // a work over it was closed
    maker.current = m.id;
    return { title: m.name + " | " + SITE_TITLE, description: summary(makerText(m)), stay: stay,
             image: m.image || first && first.image, image_alt: m.image ? makerAlt(m) : first && workAlt(first) };
}

function workPage(w) {
    var m = byId("makers", w.maker_id), url = absoluteUrl(workPath(w));
    var data = { "@type": "Product", name: w.name, description: workText(w), url: url,
                 category: w.kind || undefined, material: w.medium || undefined, size: w.size || undefined,
                 image: w.image ? [absoluteUrl(w.image)] : undefined,
                 brand: { "@type": "Brand", name: m.name } };
    if (w.price > 0) {
        data.offers = { "@type": "Offer", url: url, price: Number(w.price).toFixed(2), priceCurrency: CURRENCY_CODE,
                        availability: "https://schema.org/" + (isSold(w) ? "SoldOut" : "InStock") };
    }
    return { title: workBy(w) + " | " + SITE_TITLE, image: w.image, image_alt: workAlt(w), data: data,
             description: summary((isSold(w) ? "Sold. " : "") + workText(w)) };
}

var workFrom = null;            // the link that opened it, for focus to go back to

function showWorkOver(params) {
    var w = maker.visible && findWork(params.maker, params.work);
    if (!w || maker.current !== w.maker_id) return false;
    workFrom = document.activeElement;
    maker.open = w.id;
    document.body.classList.add("is-locked");
    setTimeout(function () {
        var close = document.getElementById("work-close");
        if (close) close.focus();
    }, 0);
    return Object.assign(workPage(w), { stay: true });
}

function showWork(params) {
    var w = findWork(params.maker, params.work);
    if (!w) return false;
    work.current = w.id;
    return workPage(w);
}

function closeWork() {
    if (maker.visible && maker.open) go(makerPath(byId("makers", maker.current)));
}

onRoute(function () {
    if (!maker.open) return;
    maker.open = null;
    document.body.classList.remove("is-locked");
    if (workFrom && workFrom.isConnected) workFrom.focus({ preventScroll: true });
});
window.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !(typeof dialog !== "undefined" && dialog.open)) closeWork();
});

/* An old address leads on to the new one, also before the next build. */
function showMissing() {
    var path = currentPath().replace(/\/*$/, "/");
    var moved = oldAddresses().filter(function (o) { return o.from === path; })[0];
    return moved ? { redirect: moved.to } : { title: "No page here | " + SITE_TITLE, noindex: true };
}

/* ---- For the build ---- */

function publicPages() {
    var latest = function (rows) {
        return rows.map(function (r) { return r.updated_at || ""; }).sort().pop() || "";
    };
    var works = allWorks(), all = allMakers();
    return [{ path: "", updated: latest(works.concat(all)) }, { path: "makers/", updated: latest(all) }]
        .concat(all.map(function (m) { return { path: makerPath(m), updated: latest([m].concat(worksBy(m.id))) }; }))
        .concat(works.map(function (w) { return { path: workPath(w), updated: latest([w]) }; }));
}

/* [{ from, to }]: every address a public page had before. A maker's old
   slug moves all of its works too. An address in use again is left out. */
function oldAddresses() {
    var old = loadLocal("old_addresses"), works = allWorks(), out = [], live = {};
    publicPages().forEach(function (p) { live[p.path] = true; });
    function add(from, to) {
        if (!live[from]) out.push({ from: from, to: to });
        live[from] = true;
    }
    function slugsOf(makerId) {
        var m = byId("makers", makerId);
        return (m ? [m.slug] : []).concat(old.filter(function (o) { return o.maker_id === makerId && !o.work_id; })
            .map(function (o) { return o.slug; }));
    }
    allMakers().forEach(function (m) {
        slugsOf(m.id).forEach(function (slug) { add("makers/" + slug + "/", makerPath(m)); });
    });
    works.forEach(function (w) {
        old.filter(function (o) { return o.work_id === w.id; })
            .concat({ maker_id: w.maker_id, slug: w.slug })
            .forEach(function (o) {
                slugsOf(o.maker_id).forEach(function (slug) { add("makers/" + slug + "/" + o.slug + "/", workPath(w)); });
            });
    });
    return out;
}
