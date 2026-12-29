/* ============================================================
   pieces.js — this app's own: the components the shop has no place for.
   ============================================================ */

var PIECES_TREE = [
    { id: 1, parent_id: null, name: "Weather station" },
    { id: 2, parent_id: 1, name: "Housing" },
    { id: 3, parent_id: 1, name: "Electronics" },
    { id: 4, parent_id: 3, name: "Power" },
    { id: 5, parent_id: 3, name: "Sensors" }
];
var PIECES_IMAGES = [
    { src: "img/screws.svg", caption: "M3 screw kit" },
    { src: "img/board.svg", caption: "Buck converter 5 V" },
    { src: "img/driver.svg", caption: "Hex driver set" }
];

viewerSource = function () {
    return { name: "Corner bracket", image: "",
             meshes: [{ name: "bracket", file: "models/bracket.stl", color: "#8fa3bd" },
                      { name: "screw", file: "models/screw.stl", color: "#c9a24b" }] };
};

function piecesTemplate(state) {
    if (!state.visible) return "";
    return '<div class="pieces">' +
        '<section><h1 class="page-title">Pieces</h1><p class="muted">Components the shop has no place for.</p></section>' +
        '<section><h2 class="section-title">Chart</h2>' + lineChart({
            label: "Orders, by value", format: moneyShort, step: true,
            series: [{ name: "Sold", points: [
                         { at: "2026-01-05", value: 0, note: "Shop opened" }, { at: "2026-02-11", value: 4200, note: "First bulk order" },
                         { at: "2026-04-02", value: 9800, note: "Tools added" }, { at: "2026-05-20", value: 15400, note: "Restock" }] },
                     { name: "Planned", dashed: true, points: [{ at: "2026-01-05", value: 0 }, { at: "2026-05-20", value: 12000 }, { at: "2026-08-01", value: 26000 }] }]
        }) + '</section>' +
        '<section><h2 class="section-title">Tree</h2><div class="split">' +
            tree(PIECES_TREE, { selected: 3, path: function () { return "pieces"; } }) +
            '<p class="muted">' + plural(descendantsOf(PIECES_TREE, 3).length, "row") + ' under Electronics.</p></div></section>' +
        '<section><h2 class="section-title">3D viewer</h2><div data-viewer="bracket" data-key="viewer" data-keep></div></section>' +
        '<section><h2 class="section-title">Lightbox</h2><div class="actions">' + PIECES_IMAGES.map(function (im, i) {
            return '<button class="icon-btn" style="width: 96px; height: 72px" type="button" aria-label="Open ' + esc(im.caption) + '" onclick="openLightbox(PIECES_IMAGES, ' + i + ')">' +
                       '<img src="' + im.src + '" alt=""></button>';
        }).join("") + '</div></section>' +
        '<section><h2 class="section-title">Pictures and files</h2><div class="stack">' +
            '<label class="btn">Pick a picture<input type="file" accept="image/*" hidden onchange="pieceUpload(this)"></label>' +
            (state.image ? '<img src="' + esc(state.image) + '" alt="Your picture, made smaller" width="200">' : '') +
            '<div class="actions"><button class="btn" type="button" onclick="downloadJson(\'catalogue.json\', { categories: allCategories(), products: allProducts() })">Download the catalogue</button>' +
            '<button class="btn btn--ghost" type="button" onclick="if (sure(this)) resetDemo([\'categories\', \'products\', \'shipping_methods\', \'cart_items\', \'orders\', \'order_items\'])">Reset the demo</button></div>' +
        '</div></section>' +
    '</div>';
}

var pieces = mount(document.getElementById("pieces"), { visible: false, image: "" }, piecesTemplate);

function pieceUpload(el) {
    if (!el.files[0]) return;
    uploadImage(el.files[0]).then(function (res) { pieces.image = res.image; })
        .catch(function () { notify(new Error("That picture could not be read.")); });
}
