'use strict';
(() => {
  const form = document.querySelector('form[role="search"]');
  const input = document.getElementById('pma-query');
  const clear = document.getElementById('pma-search-clear');
  const status = document.getElementById('pma-search-status');
  const list = document.getElementById('pma-search-results');
  const normalize = text => text.normalize('NFKD').toLowerCase()
    .replace(/\p{M}/gu, '').replace(/[أإآٱ]/gu, 'ا').replace(/ى/gu, 'ي')
    .replace(/[ـ]/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const entries = Array.from(list.children, (node, index) => ({
    node, index, title: normalize(node.firstElementChild.textContent), words: normalize(node.dataset.terms)
  }));
  function render() {
    const query = normalize(input.value);
    const tokens = query ? query.split(' ') : [];
    let count = 0;
    const ranks = entries.map(entry => {
      const match = tokens.every(token => entry.title.includes(token) || entry.words.includes(token));
      entry.node.hidden = !match;
      if (match) count++;
      const licence = token => token.replace(/licen[cs]e?s?/g, 'licens');
      const title = licence(entry.title), term = licence(query);
      const score = !term ? 0 : title === term ? 100 : title.includes(term) ? 50 :
        tokens.reduce((total, token) => total + (title.includes(licence(token)) ? 4 : 0), 0);
      return { ...entry, score };
    });
    for (const entry of ranks.sort((a, b) => b.score - a.score || a.index - b.index)) list.append(entry.node);
    const message = !query ? status.dataset.all : count ? status.dataset.count.replace('{count}', count) : status.dataset.none;
    if (status.textContent !== message) status.textContent = message;
    clear.hidden = !input.value;
  }
  function applyLocation() {
    input.value = (new URLSearchParams(location.search).get('q') || '').slice(0, 120);
    render();
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    const url = new URL(location.href);
    const value = input.value.trim();
    if (value) url.searchParams.set('q', value); else url.searchParams.delete('q');
    if (url.href !== location.href) history.pushState(null, '', url);
    render();
  });
  clear.addEventListener('click', () => {
    input.value = '';
    form.requestSubmit();
    input.focus();
  });
  input.addEventListener('input', render);
  addEventListener('popstate', applyLocation);
  applyLocation();
})();

