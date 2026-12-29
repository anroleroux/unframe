/* ============================================================
   demo.js — the demo data, one array per model, in the shapes the README
   documents. In the dev build only. Change it together with the models,
   and raise DEMO_VERSION so browsers that hold the old demo take the new.
   ============================================================ */

var DEMO_VERSION = 1;

seedModels(DEMO_VERSION, {
    projects: [
        { id: 1, name: "Weather station" },
        { id: 2, name: "Garden" }
    ],
    tasks: [
        { id: 1, project_id: 1, title: "Order the sensors", status: "Done", notes: "Two spares as well." },
        { id: 2, project_id: 1, title: "Print the housing", status: "Doing", notes: "" },
        { id: 3, project_id: 1, title: "Choose a spot for it", status: "To do", notes: "Out of the wind, near a plug." },
        { id: 4, project_id: 2, title: "Fix the gate", status: "To do", notes: "" }
    ]
});
