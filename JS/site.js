// Shared by every page: menu on narrow screens, site search, chapters and reading progress in the guide.
(() => {
  'use strict';

  const menuButton = document.querySelector('.menu-toggle');
  const menu = document.querySelector('.site-nav');
  function setMenu(open) {
    menu.classList.toggle('is-open', open);
    menuButton.setAttribute('aria-expanded', String(open));
  }
  if (menuButton && menu) {
    menuButton.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
    menu.addEventListener('click', (event) => { if (event.target.closest('a')) setMenu(false); });
    document.addEventListener('click', (event) => { if (!event.target.closest('.site-bar')) setMenu(false); });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menu.classList.contains('is-open')) {
        setMenu(false);
        menuButton.focus();
      }
    });
  }

  // Search. The index is a file of this website; what the visitor types stays in the browser.
  const opener = document.querySelector('.search-open');
  if (opener && 'showModal' in HTMLDialogElement.prototype) {
    let dialog, input, status, list, loading;
    const fold = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const words = (text) => fold(text).match(/[a-z0-9]+/g) || [];

    function load() {
      loading ??= fetch('/search-index.json?v=1')
        .then((response) => { if (!response.ok) throw new Error(response.status); return response.json(); })
        .then((entries) => entries.map((e) => ({ ...e, title: fold(e.t), head: fold(e.h), body: fold(e.x), near: words(`${e.t} ${e.h}`) })))
        .catch((error) => { loading = undefined; throw error; });
      return loading;
    }

    // Points for a word with one typing error, or two in a long word.
    function similar(a, b) {
      const limit = a.length < 4 || /\d/.test(a) ? 0 : a.length < 8 ? 1 : 2;
      if (!limit || Math.abs(a.length - b.length) > limit) return 0;
      let before, last = [], row = Array.from({ length: b.length + 1 }, (_, i) => i);
      for (let i = 1; i <= a.length; i++) {
        before = last; last = row; row = [i];
        for (let j = 1; j <= b.length; j++) {
          row[j] = Math.min(row[j - 1] + 1, last[j] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
          if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
        }
      }
      return row[b.length] > limit ? 0 : row[b.length] < 2 ? 6 : 3;
    }

    function score(entry, tokens, whole) {
      // The page named exactly as the query, such as a code, comes first.
      let total = entry.title.startsWith(whole) ? (entry.h ? 20 : 40) : 0;
      for (const token of tokens) {
        const points = (entry.title.includes(token) ? 8 : 0) + (entry.head.includes(token) ? 10 : 0) + (entry.body.includes(token) ? 2 : 0)
          || entry.near.reduce((best, word) => Math.max(best, similar(token, word)), 0);
        if (!points) return 0;
        total += points;
      }
      return total;
    }

    async function search() {
      const query = input.value;
      const tokens = words(query);
      if (!tokens.length) {
        list.replaceChildren();
        status.textContent = 'Type a feature, a setting or a code such as OFS-1806.';
        return;
      }
      const whole = fold(query.trim());
      let entries;
      try {
        entries = await load();
      } catch {
        status.textContent = 'Search is not available now. Open the User Guide instead.';
        return;
      }
      if (input.value !== query) return;
      const found = entries.map((entry) => ({ entry, points: score(entry, tokens, whole) }))
        .filter((item) => item.points).sort((a, b) => b.points - a.points).slice(0, 12);
      status.textContent = found.length ? `Results: ${found.length}` : 'Nothing was found. Try another word.';
      list.replaceChildren(...found.map(({ entry }) => {
        const item = document.createElement('li');
        const link = document.createElement('a');
        const place = document.createElement('small');
        link.href = entry.u;
        link.textContent = entry.h || entry.t;
        place.textContent = entry.h ? entry.t : entry.x.slice(0, 90);
        link.append(place);
        item.append(link);
        return item;
      }));
      list.scrollTop = 0;
    }

    function build() {
      dialog = document.createElement('dialog');
      dialog.className = 'search-dialog';
      dialog.setAttribute('aria-label', 'Search the website');
      const field = document.createElement('div');
      field.className = 'search-field';
      input = document.createElement('input');
      input.type = 'text';
      input.placeholder = 'Search the guide';
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.setAttribute('aria-label', 'Search the guide');
      const close = document.createElement('button');
      close.type = 'button';
      close.append(Object.assign(document.createElement('kbd'), { textContent: 'Esc' }));
      close.setAttribute('aria-label', 'Close search');
      field.append(input, close);
      status = document.createElement('p');
      status.className = 'search-status';
      status.setAttribute('role', 'status');
      list = document.createElement('ul');
      list.className = 'search-results';
      dialog.append(field, status, list);
      document.body.append(dialog);

      input.addEventListener('input', search);
      close.addEventListener('click', () => dialog.close());
      dialog.addEventListener('click', (event) => { if (event.target === dialog || event.target.closest('.search-results a')) dialog.close(); });
      dialog.addEventListener('keydown', (event) => {
        const links = [...list.querySelectorAll('a')];
        const at = links.indexOf(document.activeElement);
        if (event.key === 'ArrowDown' && links.length) links[Math.min(at + 1, links.length - 1)].focus();
        else if (event.key === 'ArrowUp' && at >= 0) (links[at - 1] || input).focus();
        else if (event.key === 'Enter' && document.activeElement === input && links.length) links[0].click();
        else return;
        event.preventDefault();
      });
    }

    function open() {
      if (!dialog) build();
      if (dialog.open) return;
      dialog.showModal();
      input.select();
      load().catch(() => {});
      search();
    }
    opener.addEventListener('click', open);
    document.addEventListener('keydown', (event) => {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        open();
      }
    });
  } else if (opener) {
    opener.hidden = true;
  }

  // On narrow screens the list of chapters opens on request.
  const chapters = document.querySelector('.docs-nav');
  const heading = chapters && chapters.querySelector(':scope > strong');
  if (heading) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chapters-toggle';
    button.textContent = heading.textContent;
    button.setAttribute('aria-expanded', 'false');
    button.addEventListener('click', () => button.setAttribute('aria-expanded', String(chapters.classList.toggle('is-open'))));
    chapters.addEventListener('click', (event) => {
      if (!event.target.closest('a')) return;
      chapters.classList.remove('is-open');
      button.setAttribute('aria-expanded', 'false');
    });
    heading.after(button);
    chapters.classList.add('can-collapse');
  }

  // Reading progress in the guide.
  const content = document.querySelector('.docs-content');
  if (content) {
    const bar = document.createElement('div');
    bar.className = 'progress';
    bar.setAttribute('aria-hidden', 'true');
    document.body.append(bar);
    let frame = 0;
    const render = () => {
      frame = 0;
      const room = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${room > 0 ? Math.min(1, scrollY / room) : 0})`;
    };
    const schedule = () => { frame ||= requestAnimationFrame(render); };
    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', schedule);
    render();
  }
})();
