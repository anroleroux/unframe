/* ============================================================
   tree.js — nested rows, and tabs. Two templates, no state of their own.

     tree(rows, { selected: 4, path: function (r) { return "p/" + r.id; },
                  sub: function (r) { return "Component"; },
                  side: function (r) { return "12%"; } })
     rows: { id, parent_id, name }; parent_id null at the top.

     tabs([{ path: "p/4/tasks", label: "Tasks", on: true, count: 3 }])

   Needs: reactivity.js (esc), router.js (linkAttrs). Style: tree.css.
   ============================================================ */

function tree(rows, options, parent) {
    var under = rows.filter(function (r) { return (r.parent_id || null) === (parent || null); });
    if (!under.length) return "";
    return '<ul class="tree">' + under.map(function (r) {
        return '<li><a class="tree__node' + (r.id === options.selected ? ' is-on' : '') + '" ' + linkAttrs(options.path(r)) + '>' +
                   '<span class="tree__text">' + (options.sub ? '<span class="eyebrow">' + esc(options.sub(r)) + '</span>' : '') +
                       '<span>' + esc(r.name) + '</span></span>' +
                   (options.side ? '<span class="hint">' + esc(options.side(r)) + '</span>' : '') +
               '</a>' + tree(rows, options, r.id) + '</li>';
    }).join("") + '</ul>';
}

/* Every row below `id`, children first to last. */
function descendantsOf(rows, id) {
    return rows.filter(function (r) { return r.parent_id === id; }).reduce(function (all, r) {
        return all.concat(r, descendantsOf(rows, r.id));
    }, []);
}

function tabs(list) {
    return '<div class="tabs">' + list.map(function (t) {
        return '<a class="tabs__tab' + (t.on ? ' is-on' : '') + '"' + (t.on ? ' aria-current="page"' : '') + ' ' + linkAttrs(t.path) + '>' +
                   esc(t.label) + (t.count !== undefined ? ' <span class="hint">' + esc(t.count) + '</span>' : '') + '</a>';
    }).join("") + '</div>';
}
