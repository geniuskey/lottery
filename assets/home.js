(() => {
  const byId = id => document.getElementById(id);
  const filters = [...document.querySelectorAll('[data-filter]')];
  const players = byId('players');
  const query = byId('query');
  const openSearch = byId('openSearch');
  const favorites = byId('favorites');
  const randomGame = byId('randomGame');
  const empty = byId('empty');
  const normalize = text => text.toLowerCase().replace(/\s+/g, '');

  function read(key, fallback) {
    try { return localStorage.getItem('playpick-home-' + key) ?? fallback; }
    catch { return fallback; }
  }

  function save(key, value) {
    try { localStorage.setItem('playpick-home-' + key, value); }
    catch { /* Filters and favorites still work within this page. */ }
  }

  let genre = read('filter', 'all');
  if (!filters.some(button => button.dataset.filter === genre)) genre = 'all';
  players.value = read('players', '0');
  if (!players.value) players.value = '0';
  let onlySaved = false;
  function loadFavorites() {
    return new Set(read('favorites', '').split(',').filter(Boolean));
  }
  let saved = loadFavorites();
  let visible = [];

  const games = [...document.querySelectorAll('.game')].map(tile => {
    const link = tile.querySelector('a');
    const slug = link.getAttribute('href').split('/')[1];
    const title = link.querySelector('h2').textContent;
    const genres = link.dataset.category.split(' ');
    const labels = filters.filter(button => genres.includes(button.dataset.filter));
    const text = [title, slug, link.querySelector('p').textContent,
      ...labels.map(button => button.textContent)].map(normalize).join(' ');
    const capacity = Number(link.querySelector('.limit span').textContent);
    const button = byId('favoriteButton').content.firstElementChild.cloneNode(true);
    button.setAttribute('aria-label', title + ' 즐겨찾기');
    tile.append(button);
    button.addEventListener('click', () => {
      if (saved.has(slug)) saved.delete(slug);
      else saved.add(slug);
      save('favorites', [...saved].join(','));
      render();
      if (tile.hidden) favorites.focus({ preventScroll: true });
    });
    return { tile, link, slug, genres, text, capacity, button };
  });

  function render() {
    const search = normalize(query.value);
    favorites.setAttribute('aria-pressed', onlySaved);
    favorites.title = onlySaved ? '즐겨찾기 필터 해제' : '즐겨찾기만 보기';
    for (const button of filters) {
      button.setAttribute('aria-pressed', button.dataset.filter === genre);
    }
    visible = games.filter(({ tile, slug, genres, text, capacity, button }) => {
      const liked = saved.has(slug);
      button.setAttribute('aria-pressed', liked);
      button.title = liked ? '즐겨찾기 해제' : '즐겨찾기 추가';
      tile.hidden = (onlySaved && !liked) || (genre !== 'all' && !genres.includes(genre))
        || capacity < Number(players.value) || !text.includes(search);
      return !tile.hidden;
    });
    byId('gameCount').value = visible.length + '개';
    randomGame.disabled = !visible.length;
    empty.hidden = visible.length > 0;
    if (!visible.length) {
      empty.querySelector('p').textContent = onlySaved && !saved.size
        ? '게임 카드의 하트를 눌러 즐겨찾기에 추가해 보세요.'
        : '조건에 맞는 게임이 없어요. 검색어나 필터를 바꿔 보세요.';
    }
  }

  function applyFilters() {
    save('filter', genre);
    save('players', players.value);
    render();
  }

  filters.forEach(button => button.addEventListener('click', () => {
    genre = button.dataset.filter;
    applyFilters();
  }));
  players.addEventListener('change', applyFilters);
  favorites.addEventListener('click', () => {
    onlySaved = !onlySaved;
    render();
  });
  byId('reset').addEventListener('click', () => {
    genre = 'all';
    players.value = '0';
    onlySaved = false;
    query.value = '';
    applyFilters();
    filters[0].focus();
  });
  randomGame.addEventListener('click', () => {
    const game = visible[Math.floor(Math.random() * visible.length)];
    if (game) location.assign(game.link.href);
  });

  function showSearch(open) {
    openSearch.setAttribute('aria-expanded', open);
    if (open) query.focus();
    else {
      query.value = '';
      render();
      openSearch.focus();
    }
  }
  openSearch.addEventListener('click', () => showSearch(openSearch.getAttribute('aria-expanded') !== 'true'));
  query.addEventListener('input', () => {
    openSearch.setAttribute('aria-expanded', 'true');
    render();
  });
  document.addEventListener('keydown', event => {
    if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === '/' && event.target !== query) {
      event.preventDefault();
      showSearch(true);
    } else if (event.target === query && event.key === 'Enter' && visible.length === 1) {
      location.assign(visible[0].link.href);
    } else if (event.target === query && event.key === 'Escape' && !query.value) {
      if (openSearch.offsetWidth) showSearch(false);
      else query.blur();
    }
  });

  window.addEventListener('storage', event => {
    if (event.key === 'playpick-home-favorites' || event.key === null) {
      saved = loadFavorites();
      render();
    }
  });
  window.addEventListener('pageshow', () => {
    if (query.value) openSearch.setAttribute('aria-expanded', 'true');
    render();
  });
  render();
})();
