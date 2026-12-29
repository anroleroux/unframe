/* ============================================================
   embed.js — frame another page of your own as an editor, and pass a
   document in and out of it with postMessage. Same origin only.

     '<iframe id="editor" src="editor/index.html" data-key="editor" data-keep></iframe>'

     var editor = embed("editor", {
         ready: function () { editor.load(config); },
         save:  function (doc) { … },             they pressed Save in there
         error: function (message) { … }
     });
     editor.get()      asks for the document as it stands; it comes to save()

   In the framed page, include this file too and call:
     embedded({ load: function (doc) { … }, get: function () { return doc; } });
     embeddedSave(doc)                       from its own Save button

   Needs: nothing.
   ============================================================ */

function embed(id, on) {
    window.addEventListener("message", function (e) {
        var frame = document.getElementById(id);
        if (!frame || e.source !== frame.contentWindow || e.origin !== location.origin || !e.data) return;
        if (e.data.type === "embed:ready" && on.ready) on.ready();
        if (e.data.type === "embed:save" && on.save) on.save(e.data.doc);
        if (e.data.type === "embed:error" && on.error) on.error(e.data.message);
    });
    var send = function (type, doc) {
        document.getElementById(id).contentWindow.postMessage({ type: type, doc: doc }, location.origin);
    };
    return {
        load: function (doc) { send("embed:load", doc); },
        get: function () { send("embed:get"); }
    };
}

function embeddedTell(message) {
    if (window.parent !== window) window.parent.postMessage(message, location.origin);
}

function embeddedSave(doc) { embeddedTell({ type: "embed:save", doc: doc }); }

function embedded(handlers) {
    window.addEventListener("message", function (e) {
        if (e.source !== window.parent || e.origin !== location.origin || !e.data) return;
        try {
            if (e.data.type === "embed:load") handlers.load(e.data.doc);
            if (e.data.type === "embed:get") embeddedSave(handlers.get());
        } catch (err) {
            embeddedTell({ type: "embed:error", message: err.message });
        }
    });
    embeddedTell({ type: "embed:ready" });
}
