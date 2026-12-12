// Fills the star count of the GitHub button in the navigation bar. The
// number is kept for the browser session so that moving between pages does
// not ask the GitHub API again.
(function () {
  var targets = document.querySelectorAll('.github-star-count');
  if (!targets.length) return;

  function show(count) {
    var text = count >= 1000 ? (count / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : String(count);
    targets.forEach(function (el) {
      el.textContent = text;
      el.hidden = false;
    });
  }

  var key = 'bor-github-stars';
  try {
    var cached = sessionStorage.getItem(key);
    if (cached !== null) { show(Number(cached)); return; }
  } catch (e) { /* storage unavailable: fetch every time */ }

  fetch('https://api.github.com/repos/VuteTech/bor', { headers: { Accept: 'application/vnd.github+json' } })
    .then(function (res) { return res.ok ? res.json() : null; })
    .then(function (repo) {
      if (!repo || typeof repo.stargazers_count !== 'number') return;
      show(repo.stargazers_count);
      try { sessionStorage.setItem(key, String(repo.stargazers_count)); } catch (e) { /* ignore */ }
    })
    .catch(function () { /* the button works without the count */ });
})();
