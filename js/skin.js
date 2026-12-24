(() => {
  'use strict';
  const html = document.documentElement;
  const skin = html.dataset.skin;
  document.querySelectorAll('[data-skin-only]').forEach((el) => {
    if (!el.dataset.skinOnly.split(/\s+/).includes(skin)) el.remove();
    else el.removeAttribute('data-skin-only');
  });
  window.STYLE = (window.PAINTERS || {})[skin];
  window.V4SKIN = (window.TRANSITIONS || {})[skin];
})();
