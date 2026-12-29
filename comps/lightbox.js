/* ============================================================
   lightbox.js — pictures, large, over the page.

     openLightbox([{ src, caption }, …], 0)

   Arrow keys step, Escape or a click outside closes.
   Markup: <div id="lightbox"></div>
   Needs:  reactivity.js. Style: lightbox.css.
   ============================================================ */

function lightboxTemplate(state) {
    var it = state.images[state.at];
    if (!it) return "";
    var many = state.images.length > 1;
    return '<div class="lightbox" role="dialog" aria-modal="true" aria-label="Picture" onclick="if (event.target === this) closeLightbox()">' +
               '<figure><img src="' + esc(it.src) + '" alt="' + esc(it.caption) + '">' +
                   '<figcaption>' + esc(it.caption) + (many ? ' · ' + (state.at + 1) + ' of ' + state.images.length : '') + '</figcaption></figure>' +
               (many ? '<button class="lightbox__prev" type="button" aria-label="Previous" onclick="stepLightbox(-1)">‹</button>' +
                       '<button class="lightbox__next" type="button" aria-label="Next" onclick="stepLightbox(1)">›</button>' : '') +
               '<button class="lightbox__close" type="button" aria-label="Close" onclick="closeLightbox()">✕</button>' +
           '</div>';
}

var lightbox = mount(document.getElementById("lightbox"), { images: [], at: 0 }, lightboxTemplate);

function openLightbox(images, at) {
    lightbox.images = images;
    lightbox.at = at || 0;
    document.body.classList.add("is-locked");
}

function stepLightbox(step) {
    var n = lightbox.images.length;
    if (n) lightbox.at = (lightbox.at + step + n) % n;
}

function closeLightbox() {
    if (!lightbox.images.length) return;
    lightbox.images = [];
    document.body.classList.remove("is-locked");
}

window.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") stepLightbox(-1);
    if (e.key === "ArrowRight") stepLightbox(1);
});
