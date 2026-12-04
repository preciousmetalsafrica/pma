'use strict';
(() => {
  const main = document.querySelector('main');
  if (!main) return;
  const parent = document.createElement('div');
  parent.className = 'pma-chat-entry';
  const link = document.createElement('a');
  link.className = 'pma-chat-launch';
  link.href = '/buyer-chat/';
  const arabic = document.documentElement.lang === 'ar';
  link.textContent = arabic ? 'محادثة دعم المشترين (بالإنجليزية)' : 'Chat with PMA';
  parent.append(link);
  const header = document.querySelector('header.navbar,header');
  if (header?.classList.contains('navbar')) {
    const menu = document.querySelector('.navbar-menu-links nav');
    const referenceHome = document.body.hasAttribute('data-reference-home');
    const desktop = document.querySelector(referenceHome ? 'footer nav[aria-label="Company"]' : '.navbar-menu-desktop nav');
    for (const nav of [menu, desktop]) if (nav) {
      const item = link.cloneNode(true);
      item.className = nav.closest('header') ? 'nav-link' : '';
      nav.append(item);
    }
    if (!menu || !desktop) main.prepend(parent);
  } else if (main.querySelector('.pma-search-main') || document.body.classList.contains('pma-search-page')) {
    main.prepend(parent);
  } else {
    main.prepend(parent);
  }
})();
