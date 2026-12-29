/* ============================================================
   work.js — this app's own: projects and their tasks. Example models;
   shows how crud.js is given them. Locally anyone may change them;
   online, only an admin who is signed in.
   ============================================================ */

var STATUSES = ["To do", "Doing", "Done"];

function mayWork() {
    return session.status === "in"; //online
    return true;
}

function workTemplate(state) {
    if (!state.visible) return "";
    if (!mayWork()) {
        return '<div class="card empty"><h1 class="page-title">Tasks</h1><p>Sign in to see and change them.</p>' +
                   '<a class="btn btn--primary" ' + linkAttrs("account") + '>Sign in</a></div>';
    }
    return tabs([
        { path: "", label: "Tasks", on: state.model === "tasks" },
        { path: "projects", label: "Projects", on: state.model === "projects" }
    ]);
}

var work = mount(document.getElementById("work"), { visible: false, model: "tasks" }, workTemplate);

function projectOptions() {
    return loadLocal("projects").map(function (p) { return { value: p.id, label: p.name }; });
}

crud("editProjects", {
    model: "projects", one: "project",
    fields: [{ key: "name", label: "Name", required: true }],
    row: function (r) {
        var open = loadLocal("tasks").filter(function (t) { return t.project_id === r.id && t.status !== "Done"; });
        return { title: r.name, sub: plural(open.length, "open task") };
    }
});

crud("editTasks", {
    model: "tasks", one: "task",
    fields: [
        { key: "title", label: "Title", required: true },
        { key: "project_id", label: "Project", type: "select", options: projectOptions },
        { key: "status", label: "Status", type: "select",
          options: STATUSES.map(function (s) { return { value: s, label: s }; }) },
        { key: "notes", label: "Notes", type: "textarea" }
    ],
    row: function (r) {
        var p = byId("projects", r.project_id);
        return { title: r.title, sub: p ? p.name : "", side: r.status };
    }
});

/* The lists live beside the work mount, so the route turns the right one
   on; any other route turns both off again (onRoute runs first). */
onRoute(function () { editProjects.visible = editTasks.visible = false; });

function showWork(model) {
    work.model = model;
    if (mayWork()) {
        var name = model === "projects" ? "editProjects" : "editTasks";
        // tasks show their project's name, so that list comes first
        api("list", { model: "projects" }).then(function (res) { saveLocal("projects", res.rows); })
            .catch(function () {}).then(function () { return api("list", { model: "tasks" }); })
            .then(function (res) { saveLocal("tasks", res.rows); }).catch(function () {})
            .then(function () { window[name].visible = work.visible && work.model === model; loadCrud(name); });
    }
    return model === "projects" ? "Projects" : "Tasks";
}
