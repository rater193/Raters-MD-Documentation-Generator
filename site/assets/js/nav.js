// assets/js/nav.js
(function () {
  const nav = document.querySelector('.nav');
  if (!nav) return;

  // Normalize URLs (ignore hash/query)
  const norm = (u) => {
    const x = new URL(u, window.location.href);
    x.hash = ''; x.search = '';
    return x.href;
  };

  const here = norm(window.location.href);
  let active = null;

  // Prefer exact absolute match; fall back to filename match
  const links = Array.from(nav.querySelectorAll('a[href]'));
  for (const a of links) {
    if (norm(a.href) === here) { active = a; break; }
  }
  if (!active) {
    const file = (here.split('/').pop() || 'index.html');
    active = nav.querySelector(`a[href="${decodeURIComponent(file)}"]`);
  }
  if (!active) return;

  // Mark active and open all ancestor <details>
  active.classList.add('active');
  let el = active.parentElement;
  while (el && el !== nav) {
    if (el.tagName === 'DETAILS') el.open = true;
    el = el.parentElement;
  }

  // Make sure the active link is visible
  try { active.scrollIntoView({ block: 'center' }); } catch (_) {}
})();
