/* ============================================================
   enquiry.js — a contact form, a sign-up form, or an application.

     openEnquiry("M3 screws")           asks about something by name
     openEnquiry()                      a general message
     <form onsubmit="subscribe(event)"> with an input named "email"

   Offline the message is acknowledged in the browser and goes nowhere.

   Needs:  reactivity.js, fields.js, dialog.js; subscribe also toast.js;
           online: online.js.
   Server: supabase/functions/enquiry and subscribe, db/003_enquiries.sql.
   ============================================================ */

function openEnquiry(subject) {
    openDialog({
        title: subject ? "Ask about " + subject : "Send a message",
        submit: "Send",
        done: "Sent. We will reply to you by email.",
        fields: field("Name", input("name", "", 'required maxlength="200" autocomplete="name"')) +
                field("Email", input("email", "", 'required type="email" autocomplete="email"')) +
                field("Message", textarea("message", "", 'required rows="4" maxlength="5000"')) +
                honeypot(),
        send: function (v) { return postForm("enquiry", Object.assign({ subject: subject || "" }, v)); }
    });
}

function subscribe(event) {
    event.preventDefault();
    var form = event.target;
    postForm("subscribe", formValues(form))
        .then(function () { form.reset(); notify("Thank you, you are on the list."); })
        .catch(notify);
}

/* Send a public form to its edge function; failures reject in words. */
function postForm(name, values) {
    //online-start
    return callFunction(name, Object.assign({ token: sessionToken(), env: DB_ENV }, values)).catch(function (e) {
        throw new Error(e.status === 429 ? "You have sent a few already. Please try again in a little while."
            : e.status === 400 ? "Something is missing or not quite right. Please check the form."
            : "That did not send. Check your connection and try again.");
    });
    //online-end
    return Promise.resolve();
}
