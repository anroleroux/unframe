/* The site's script: each token is replaced by the file make/web.map gives it. */
/* {{online-js}} */
/* {{article-js}} */
/* {{forms-js}} */
/* {{reactions-js}} */

document.querySelectorAll('.year').forEach(function (el) { el.textContent = new Date().getFullYear(); });

//online-start
trackVisit();
//online-end
