/* ============================================================
   head.js — what search engines and link previews read of a page.

   A route's enter function answers with the page instead of a title:

     return { title: "Blue bowl, stoneware bowl by Ada Marsh | Shop",
              description: summary(w.description),
              image: w.image, image_alt: w.image_alt,      (optional)
              data: { "@type": "Product", … },             (optional: schema.org)
              noindex: true };                             (optional)

   The router passes it to setHead on every step, and make/pages.js writes
   the same tags into each built file, so the two can't differ.

   The build writes the address of the home page into SITE_URL, and
   layout.html holds the first tags between <!-- head-start --> and
   <!-- head-end -->. PAGE_IMAGE, set by the app, stands in for a page
   without a picture (and for an SVG, which previews don't show).

   Needs: reactivity.js (esc), router.js (SITE_TITLE).
   Gives: SITE_URL, PAGE_IMAGE, absoluteUrl, summary, headTags, setHead.
   ============================================================ */

var SITE_URL = "__SITE_URL__";
var PAGE_IMAGE = "";

function absoluteUrl(url) { return new URL(url, SITE_URL).href; }

/* One line of at most `max` characters, cut between words. */
function summary(text, max) {
    var line = String(text || "").replace(/\s+/g, " ").trim();
    max = max || 155;
    return line.length <= max ? line : line.slice(0, max).replace(/\s+\S*$/, "").replace(/[\s,;:.]+$/, "") + "…";
}

function headTags(path, page) {
    var url = absoluteUrl(path), tags = [];
    function meta(kind, name, content) {
        if (content) tags.push('<meta ' + kind + '="' + name + '" content="' + esc(content) + '" data-head>');
    }
    tags.push('<title>' + esc(page.title) + '</title>');
    meta("name", "description", page.description);
    if (page.noindex) {
        meta("name", "robots", "noindex");
        return tags.join("\n");
    }
    var own = page.image && !/\.svg($|\?)/i.test(page.image), image = own ? page.image : PAGE_IMAGE;
    tags.push('<link rel="canonical" href="' + esc(url) + '" data-head>');
    meta("property", "og:type", "website");
    meta("property", "og:title", page.title);
    meta("property", "og:description", page.description);
    meta("property", "og:url", url);
    if (image) {
        meta("property", "og:image", absoluteUrl(image));
        meta("property", "og:image:alt", own ? page.image_alt : SITE_TITLE);
        meta("name", "twitter:card", "summary_large_image");
    }
    if (page.data) {
        // "<" escaped, so no text in it can end the script
        tags.push('<script type="application/ld+json" data-head>' +
            JSON.stringify(Object.assign({ "@context": "https://schema.org" }, page.data)).replace(/</g, "\\u003c") + '<' + '/script>');
    }
    return tags.join("\n");
}

function setHead(path, page) {
    document.querySelectorAll("[data-head]").forEach(function (tag) { tag.remove(); });
    document.head.insertAdjacentHTML("beforeend", headTags(path, page).replace(/^<title>.*\n?/, ""));
    document.title = page.title;
}
