/* ============================================================
   forms.js — send any form on a static page to an edge function.

     <form data-send="enquiry">
       <label>Name <input name="name" required></label> …
       <input class="trap" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
       <button class="button primary">Send</button>
       <p class="form-status" role="status"></p>
     </form>

   data-done is what it says afterwards. The offline build says the same
   and sends nothing.

   Needs: online: online.js. Server: functions/enquiry, functions/subscribe.
   ============================================================ */

document.addEventListener('submit', function (event) {
  var form = event.target.closest('form[data-send]');
  if (!form) return;
  event.preventDefault();
  var status = form.querySelector('.form-status'), button = form.querySelector('button');
  var values = {};
  new FormData(form).forEach(function (v, k) { values[k] = String(v).trim(); });

  function send() {
    //online-start
    return callFunction(form.dataset.send, Object.assign({ token: sessionToken(), env: DB_ENV }, values));
    //online-end
    return Promise.resolve();
  }

  button.disabled = true;
  status.textContent = 'Sending…';
  send().then(function () {
    form.reset();
    status.textContent = form.dataset.done || 'Sent. Thank you.';
  }).catch(function (e) {
    status.textContent = e.status === 429 ? 'You have sent a few already. Please try again in a little while.'
      : e.status === 400 ? 'Something is missing or not quite right. Please check the form.'
      : 'That did not send. Check your connection and try again.';
  }).finally(function () { button.disabled = false; });
});
