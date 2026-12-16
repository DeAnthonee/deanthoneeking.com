/* skin.js: hands the engine the skin the picker in <head> chose (html[data-skin]). Runs after the markup and the
   skins' scripts, before deck.js: it removes the markup tagged for another skin (data-skin-only), so the engine
   never sees it, then points window.STYLE (the canvas painters) and window.V4SKIN (the transitions) at this skin. */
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
