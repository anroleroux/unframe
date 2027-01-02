/* ============================================================
   demo.js — the demo data, one array per model, in the shapes the README
   documents. In the dev build only. Change it together with the models,
   and raise DEMO_VERSION so browsers that hold the old demo take the new.
   ============================================================ */

var DEMO_VERSION = 1;

seedModels(DEMO_VERSION, {
    makers: [
        { id: 1, name: "Ada Marsh", slug: "ada-marsh", image: "", image_alt: "", position: 1, published: true, updated_at: "2026-01-10T08:00:00Z",
          bio: "Ada Marsh throws stoneware in a shed by the river, and fires it twice a month." },
        { id: 2, name: "Ben Okoro", slug: "ben-okoro", image: "", image_alt: "", position: 2, published: true, updated_at: "2026-01-12T08:00:00Z",
          bio: "Ben Okoro makes chairs and stools from fallen oak, with hand tools and no screws." },
        { id: 3, name: "Cleo Draft", slug: "cleo-draft", image: "", image_alt: "", position: 3, published: false, updated_at: "2026-01-15T08:00:00Z",
          bio: "Not published yet, so this has no page." }
    ],
    works: [
        { id: 1, maker_id: 1, name: "River bowl", slug: "river-bowl", kind: "stoneware bowl", medium: "Stoneware, ash glaze", size: "28 × 9 cm", year: "2025",
          price: 1450, status: "available", position: 1, published: true, updated_at: "2026-02-01T08:00:00Z",
          description: "A wide bowl with an ash glaze that pools blue at the bottom.", image: "img/bowl.svg", image_alt: "A wide blue bowl on a short foot" },
        { id: 2, maker_id: 1, name: "Tall jug", slug: "tall-jug", kind: "stoneware jug", medium: "Stoneware, iron glaze", size: "14 × 31 cm", year: "2024",
          price: 980, status: "sold", position: 2, published: true, updated_at: "2026-02-03T08:00:00Z",
          description: "Pours without a drip. Dark iron glaze, left bare at the foot.", image: "img/jug.svg", image_alt: "A tall dark jug with a round handle" },
        { id: 3, maker_id: 1, name: "Salt dish", slug: "salt-dish", kind: "stoneware dish", medium: "Stoneware", size: "8 × 4 cm", year: "2025",
          price: 0, status: "available", position: 3, published: true, updated_at: "2026-02-04T08:00:00Z", description: "", image: "", image_alt: "" },
        { id: 4, maker_id: 2, name: "Three-legged stool", slug: "three-legged-stool", kind: "oak stool", medium: "Oak, linseed oil", size: "34 × 45 cm", year: "2025",
          price: 2600, status: "available", position: 4, published: true, updated_at: "2026-02-05T08:00:00Z",
          description: "Stands level on any floor. The seat is carved from one plank.", image: "img/stool.svg", image_alt: "An oak stool with three splayed legs" },
        { id: 5, maker_id: 2, name: "River bowl", slug: "river-bowl", kind: "oak bowl", medium: "Oak, beeswax", size: "24 × 7 cm", year: "2026",
          price: 720, status: "available", position: 5, published: true, updated_at: "2026-02-06T08:00:00Z",
          description: "Turned green and left to dry into its own shape.", image: "", image_alt: "" },
        { id: 6, maker_id: 2, name: "Unfinished chair", slug: "unfinished-chair", kind: "oak chair", medium: "Oak", size: "", year: "2026",
          price: 5200, status: "available", position: 6, published: false, updated_at: "2026-02-07T08:00:00Z",
          description: "A draft, so this has no page.", image: "", image_alt: "" }
    ],
    // Ada's address was once just "ada", and the stool was called something else
    old_addresses: [
        { id: 1, maker_id: 1, work_id: null, slug: "ada" },
        { id: 2, maker_id: 2, work_id: 4, slug: "milking-stool" }
    ]
});
