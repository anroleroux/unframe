/* ============================================================
   demo.js — the demo data, one array per model, in the shapes the README
   documents. In the dev build only. Change it together with the models,
   and raise DEMO_VERSION so browsers that hold the old demo take the new.
   ============================================================ */

var DEMO_VERSION = 1;

seedModels(DEMO_VERSION, {
    categories: [
        { id: 1, name: "Hardware", slug: "hardware", position: 1 },
        { id: 2, name: "Electronics", slug: "electronics", position: 2 },
        { id: 3, name: "Tools", slug: "tools", position: 3 }
    ],
    products: [
        { id: 1, category_id: 1, name: "M3 screw kit", slug: "m3-screw-kit", price: 149, stock: 24, position: 1,
          description: "Two hundred stainless button-head screws, 6 to 20 mm, in a sorted box.", image: "img/screws.svg" },
        { id: 2, category_id: 1, name: "Corner bracket", slug: "corner-bracket", price: 18.5, stock: 4, position: 2,
          description: "Printed bracket for 20 mm extrusion, with two M5 holes.", image: "" },
        { id: 3, category_id: 2, name: "Buck converter 5 V", slug: "buck-converter-5-v", price: 89, stock: 12, position: 3,
          description: "Steps 7 to 28 V down to 5 V at 3 A. Screw terminals on both sides.", image: "img/board.svg" },
        { id: 4, category_id: 2, name: "Temperature probe", slug: "temperature-probe", price: 65, stock: 0, position: 4,
          description: "Waterproof digital probe on one metre of cable.", image: "" },
        { id: 5, category_id: 3, name: "Hex driver set", slug: "hex-driver-set", price: 420, stock: 7, position: 5,
          description: "1.5, 2, 2.5 and 3 mm, hardened tips, aluminium handles.", image: "img/driver.svg" }
    ],
    shipping_methods: [
        { id: 1, name: "Courier", eta: "2 to 3 working days", price: 99, free_over: 750, position: 1 },
        { id: 2, name: "Collect", eta: "Ready the next day", price: 0, free_over: null, position: 2 }
    ]
});
