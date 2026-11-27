(() => {
  'use strict';

  // --- CONFIGURATION API v5 + FALLBACK v3.1 ---
  const API_V5_KEY = 'rc_live_fc9df64303734f9d84092a75e36067cc';
  const API_V5_URL = 'https://api.restcountries.com/countries/v5';
  const API_V5_FIELDS = 'codes.alpha_2,names.common,names.translations,flag.url_svg';
  const API_V3_FALLBACK_URL = 'https://restcountries.com/v3.1/all?fields=cca2,name,translations,flags';

  const STORAGE_KEY = 'flagGameData';
  const SESSION_CACHE_KEY = 'flagCountriesCatalog_v1';

  const THRESHOLD = 0.85;
  const DIFFICULTY_INCREMENT = 0.5;
  const MIN_DIFFICULTY = 1;
  const MAX_DIFFICULTY = 100;

  // --- ÉTAT DU JEU ---
  let countriesData = [];
  let currentCountry = null;
  let lastCountryCode = null;
  let score = 0;
  let streak = 0;
  let activeMode = 'adaptive'; // 'adaptive' | 'hard' | 'unseen'
  let activeTab = 'play'; // 'play' | 'stats'
  let listFilter = 'hard'; // 'hard' | 'seen'
  let roundState = 'loading'; // 'loading' | 'answering' | 'revealed' | 'empty' | 'error'
  let dataSourceLabel = '';

  // --- RÉFÉRENCES DOM ---
  const dom = {
    tabPlay: document.getElementById('tab-play'),
    tabStats: document.getElementById('tab-stats'),
    panelPlay: document.getElementById('panel-play'),
    panelStats: document.getElementById('panel-stats'),

    score: document.getElementById('score'),
    streak: document.getElementById('streak'),
    streakPill: document.getElementById('streak-pill'),
    viewCount: document.getElementById('view-count'),
    avgDifficulty: document.getElementById('avg-difficulty'),

    modePills: document.querySelectorAll('.mode-pill'),
    countAdaptive: document.getElementById('count-adaptive'),
    countHard: document.getElementById('count-hard'),
    countUnseen: document.getElementById('count-unseen'),
    apiSourceBadge: document.getElementById('api-source-badge'),

    stateLoading: document.getElementById('state-loading'),
    stateError: document.getElementById('state-error'),
    errorDetail: document.getElementById('error-detail'),
    retryLoad: document.getElementById('retry-load'),
    stateEmptyPool: document.getElementById('state-empty-pool'),
    emptyPoolTitle: document.getElementById('empty-pool-title'),
    emptyPoolText: document.getElementById('empty-pool-text'),
    switchAdaptive: document.getElementById('switch-adaptive'),
    playStage: document.getElementById('play-stage'),

    flagFrame: document.getElementById('flag-frame'),
    flagImage: document.getElementById('flag-image'),

    guessForm: document.getElementById('guess-form'),
    guessInput: document.getElementById('guess-input'),
    submitButton: document.getElementById('submit-guess'),
    skipButton: document.getElementById('skip-guess'),

    feedbackBanner: document.getElementById('feedback-banner'),
    feedbackIcon: document.getElementById('feedback-icon'),
    feedbackCountry: document.getElementById('feedback-country'),
    similarityBadge: document.getElementById('similarity-badge'),
    feedbackSub: document.getElementById('feedback-sub'),
    nextButton: document.getElementById('next-question'),

    // Stats panel
    statDiscovered: document.getElementById('stat-discovered'),
    statDiscoveredPct: document.getElementById('stat-discovered-pct'),
    progressDiscovered: document.getElementById('progress-discovered'),
    statMastery: document.getElementById('stat-mastery'),
    statMasteredCount: document.getElementById('stat-mastered-count'),
    progressMastery: document.getElementById('progress-mastery'),
    statAccuracy: document.getElementById('stat-accuracy'),
    statCorrectViews: document.getElementById('stat-correct-views'),
    statHardCount: document.getElementById('stat-hard-count'),
    hardestFilterPills: document.querySelectorAll('.mini-pill'),
    hardestEmpty: document.getElementById('hardest-empty'),
    hardestTableWrap: document.getElementById('hardest-table-wrap'),
    hardestTbody: document.getElementById('hardest-tbody'),

    resetTrigger: document.getElementById('reset-trigger'),
    resetConfirmBar: document.getElementById('reset-confirm-bar'),
    resetConfirm: document.getElementById('reset-confirm'),
    resetCancel: document.getElementById('reset-cancel')
  };

  // --- FETCH & CACHE CATALOGUE PAYS ---

  async function fetchFromV5() {
    let all = [];
    let offset = 0;
    let hasMore = true;
    const limit = 100;

    while (hasMore) {
      const url = `${API_V5_URL}?limit=${limit}&offset=${offset}&response_fields=${API_V5_FIELDS}`;
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${API_V5_KEY}`
        }
      });

      if (!response.ok) {
        throw new Error(`REST Countries v5 HTTP ${response.status}`);
      }

      const result = await response.json();
      const objects = result.data?.objects || [];
      all = all.concat(objects);

      const total = result.data?.meta?.total || 250;
      if (objects.length < limit || all.length >= total) {
        hasMore = false;
      } else {
        offset += limit;
      }
    }

    const normalized = all
      .map((obj) => {
        const code = obj.codes?.alpha_2;
        const nameEn = obj.names?.common;
        const nameFr =
          obj.translations?.fra?.common ||
          obj.names?.translations?.fra?.common ||
          nameEn;
        const flagUrl = obj.flag?.url_svg;
        if (!code || !nameEn || !flagUrl) return null;
        return { code, nameEn, nameFr, flagUrl };
      })
      .filter(Boolean);

    if (normalized.length === 0) {
      throw new Error('Aucun pays renvoyé par v5');
    }
    return normalized;
  }

  async function fetchFromV3Fallback() {
    const response = await fetch(API_V3_FALLBACK_URL);
    if (!response.ok) {
      throw new Error(`REST Countries v3.1 HTTP ${response.status}`);
    }
    const list = await response.json();
    if (!Array.isArray(list) || list.length === 0) {
      throw new Error('Aucun pays renvoyé par v3.1');
    }

    return list
      .map((obj) => {
        const code = obj.cca2;
        const nameEn = obj.name?.common;
        const nameFr = obj.translations?.fra?.common || nameEn;
        const flagUrl = obj.flags?.svg || obj.flags?.png;
        if (!code || !nameEn || !flagUrl) return null;
        return { code, nameEn, nameFr, flagUrl };
      })
      .filter(Boolean);
  }

  async function loadCountriesCatalog() {
    // 1. Check sessionStorage cache first
    try {
      const cachedRaw = sessionStorage.getItem(SESSION_CACHE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (Array.isArray(cached.countries) && cached.countries.length > 0) {
          dataSourceLabel = cached.source ? `${cached.source} (cache)` : 'cache';
          return cached.countries;
        }
      }
    } catch {
      // Ignore corrupt sessionStorage
    }

    // 2. Try REST Countries v5 primary endpoint
    try {
      const countries = await fetchFromV5();
      dataSourceLabel = 'API v5';
      try {
        sessionStorage.setItem(
          SESSION_CACHE_KEY,
          JSON.stringify({ source: 'API v5', countries })
        );
      } catch {
        // Quota exceeded; ignore
      }
      return countries;
    } catch (v5Err) {
      console.warn('REST Countries v5 indisponible, bascule sur v3.1 :', v5Err);
    }

    // 3. Resilient fallback to REST Countries v3.1
    const countries = await fetchFromV3Fallback();
    dataSourceLabel = 'API v3.1';
    try {
      sessionStorage.setItem(
        SESSION_CACHE_KEY,
        JSON.stringify({ source: 'API v3.1', countries })
      );
    } catch {
      // Ignore
    }
    return countries;
  }

  // --- PERSISTANCE (localStorage["flagGameData"] FORMAT EXACT) ---

  function hydrateGameData(catalog) {
    let storedMap = {};
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          storedMap = parsed.reduce((acc, item) => {
            if (item && item.code) {
              acc[item.code] = item;
            }
            return acc;
          }, {});
        }
      }
    } catch (e) {
      console.warn('Données flagGameData illisibles, réinitialisation locale.', e);
    }

    return catalog.map((c) => {
      const saved = storedMap[c.code];
      return {
        code: c.code,
        nameEn: c.nameEn,
        nameFr: c.nameFr,
        flagUrl: c.flagUrl,
        difficulty: saved && typeof saved.difficulty === 'number' ? Math.max(MIN_DIFFICULTY, Math.min(MAX_DIFFICULTY, saved.difficulty)) : 1,
        views: saved && typeof saved.views === 'number' ? saved.views : 0,
        correct: saved && typeof saved.correct === 'number' ? saved.correct : 0
      };
    });
  }

  function saveGameData() {
    const payload = countriesData.map((c) => ({
      code: c.code,
      difficulty: c.difficulty,
      views: c.views,
      correct: c.correct
    }));
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {
      console.warn('Impossible de sauvegarder flagGameData :', e);
    }
  }

  // --- FILTRAGE & TIRAGE PONDÉRÉ ---

  function getPoolForMode(mode) {
    if (mode === 'hard') {
      return countriesData.filter((c) => c.difficulty > 1.5);
    }
    if (mode === 'unseen') {
      return countriesData.filter((c) => c.views === 0);
    }
    return countriesData;
  }

  function selectCountryFromPool(pool) {
    if (pool.length === 0) return null;
    if (pool.length === 1) return pool[0];

    const candidates = lastCountryCode
      ? pool.filter((c) => c.code !== lastCountryCode)
      : pool;
    const effectivePool = candidates.length > 0 ? candidates : pool;

    if (activeMode === 'unseen') {
      return effectivePool[Math.floor(Math.random() * effectivePool.length)];
    }

    const totalWeight = effectivePool.reduce((sum, c) => sum + c.difficulty, 0);
    let randomValue = Math.random() * totalWeight;

    for (const country of effectivePool) {
      randomValue -= country.difficulty;
      if (randomValue <= 0) {
        return country;
      }
    }
    return effectivePool[Math.floor(Math.random() * effectivePool.length)];
  }

  // --- VÉRIFICATION JARO-WINKLER ---

  function evaluateGuess(guess, nameEn, nameFr) {
    const normalizedGuess = normalizeString(guess);
    const normalizedEn = normalizeString(nameEn);
    const normalizedFr = normalizeString(nameFr);

    if (normalizedGuess.length === 0) {
      return { valid: false, empty: true, similarity: 0 };
    }

    const scoreEn = jaroWinklerSimilarity(normalizedGuess, normalizedEn);
    const scoreFr = jaroWinklerSimilarity(normalizedGuess, normalizedFr);
    const best = Math.max(scoreEn, scoreFr);

    return {
      valid: best >= THRESHOLD,
      empty: false,
      exact: best === 1.0,
      similarity: best
    };
  }

  // --- AFFICHAGE & UI ---

  function setViewState(state) {
    roundState = state;
    dom.stateLoading.hidden = state !== 'loading';
    dom.stateError.hidden = state !== 'error';
    dom.stateEmptyPool.hidden = state !== 'empty';
    dom.playStage.hidden = state !== 'answering' && state !== 'revealed';
  }

  function updateRibbonAndCounts() {
    const totalViews = countriesData.reduce((sum, c) => sum + c.views, 0);
    const totalDiff = countriesData.reduce((sum, c) => sum + c.difficulty, 0);
    const avgDiff = countriesData.length > 0 ? totalDiff / countriesData.length : 1;

    dom.score.textContent = String(score);
    dom.streak.textContent = String(streak);
    dom.streakPill.classList.toggle('hot-streak', streak >= 3);
    dom.viewCount.textContent = String(totalViews);
    dom.avgDifficulty.textContent = avgDiff.toFixed(2);

    dom.countAdaptive.textContent = String(countriesData.length);
    dom.countHard.textContent = String(countriesData.filter((c) => c.difficulty > 1.5).length);
    dom.countUnseen.textContent = String(countriesData.filter((c) => c.views === 0).length);

    if (dataSourceLabel) {
      dom.apiSourceBadge.textContent = `${countriesData.length} pays · ${dataSourceLabel}`;
      dom.apiSourceBadge.hidden = false;
    }

    saveGameData();
  }

  function displayNewQuestion() {
    const pool = getPoolForMode(activeMode);
    if (pool.length === 0) {
      currentCountry = null;
      if (activeMode === 'hard') {
        dom.emptyPoolTitle.textContent = 'Aucun drapeau difficile pour le moment !';
        dom.emptyPoolText.textContent =
          'Seuls les pays avec une difficulté supérieure à 1.5 apparaissent ici. Jouez en mode Adaptatif pour repérer ceux à réviser.';
      } else {
        dom.emptyPoolTitle.textContent = 'Bravo, vous avez vu tous les drapeaux !';
        dom.emptyPoolText.textContent =
          'Chaque pays du catalogue a déjà été affiché au moins une fois. Passez en mode Adaptatif ou Difficiles pour approfondir.';
      }
      setViewState('empty');
      updateRibbonAndCounts();
      return;
    }

    currentCountry = selectCountryFromPool(pool);
    lastCountryCode = currentCountry.code;
    currentCountry.views += 1;

    setViewState('answering');

    // Reset flag skeleton & load new SVG smoothly
    dom.flagFrame.classList.remove('loaded');
    dom.flagImage.onload = () => {
      dom.flagFrame.classList.add('loaded');
    };
    dom.flagImage.onerror = () => {
      dom.flagFrame.classList.add('loaded');
    };
    dom.flagImage.src = currentCountry.flagUrl;
    dom.flagImage.alt = 'Drapeau à deviner';
    if (dom.flagImage.complete && dom.flagImage.naturalWidth > 0) {
      dom.flagFrame.classList.add('loaded');
    }

    dom.guessInput.value = '';
    dom.guessInput.disabled = false;
    dom.submitButton.disabled = false;
    dom.skipButton.disabled = false;
    dom.feedbackBanner.hidden = true;
    dom.feedbackBanner.className = 'feedback-banner';

    updateRibbonAndCounts();

    // Focus input on desktop/when tab is active
    if (activeTab === 'play') {
      dom.guessInput.focus();
    }
  }

  function formatCountryNames(country) {
    if (normalizeString(country.nameFr) === normalizeString(country.nameEn)) {
      return country.nameFr;
    }
    return `${country.nameFr} (${country.nameEn})`;
  }

  function revealOutcome({ status, badgeText, prevDiff, nextDiff, extraHint }) {
    roundState = 'revealed';
    dom.guessInput.disabled = true;
    dom.submitButton.disabled = true;
    dom.skipButton.disabled = true;

    dom.feedbackBanner.className = `feedback-banner is-${status}`;
    dom.feedbackIcon.textContent = status === 'success' ? '✓' : status === 'skip' ? '👁' : '✕';
    dom.feedbackCountry.textContent = formatCountryNames(currentCountry);
    dom.similarityBadge.textContent = badgeText;

    const diffDelta = `Difficulté : ${prevDiff.toFixed(1)} → ${nextDiff.toFixed(1)}`;
    const accuracyPct = Math.round((currentCountry.correct / currentCountry.views) * 100);
    const statsNote = `${currentCountry.correct}/${currentCountry.views} (${accuracyPct} %)`;
    dom.feedbackSub.textContent = extraHint
      ? `${extraHint} · ${diffDelta} · ${statsNote}`
      : `${diffDelta} · ${statsNote}`;

    dom.feedbackBanner.hidden = false;
    updateRibbonAndCounts();
    dom.nextButton.focus();
  }

  function handleGuess(e) {
    if (e) e.preventDefault();
    if (roundState !== 'answering' || !currentCountry) return;

    const rawGuess = dom.guessInput.value;
    const evaluation = evaluateGuess(rawGuess, currentCountry.nameEn, currentCountry.nameFr);

    if (evaluation.empty) {
      dom.guessInput.classList.remove('shake');
      void dom.guessInput.offsetWidth;
      dom.guessInput.classList.add('shake');
      dom.guessInput.focus();
      return;
    }

    const prevDiff = currentCountry.difficulty;

    if (evaluation.valid) {
      score += 1;
      streak += 1;
      currentCountry.correct += 1;
      currentCountry.difficulty = Math.max(MIN_DIFFICULTY, prevDiff - DIFFICULTY_INCREMENT);

      const pct = Math.round(evaluation.similarity * 100);
      revealOutcome({
        status: 'success',
        badgeText: evaluation.exact ? 'Exact !' : `Accepté (${pct} %)`,
        prevDiff,
        nextDiff: currentCountry.difficulty
      });
    } else {
      streak = 0;
      currentCountry.difficulty = Math.min(MAX_DIFFICULTY, prevDiff + DIFFICULTY_INCREMENT);
      const pct = Math.round(evaluation.similarity * 100);
      revealOutcome({
        status: 'error',
        badgeText: pct >= 70 ? `Proche (${pct} %)` : 'Incorrect',
        prevDiff,
        nextDiff: currentCountry.difficulty,
        extraHint: `Votre réponse : « ${rawGuess.trim()} »`
      });
    }
  }

  function handleSkip() {
    if (roundState !== 'answering' || !currentCountry) return;
    const prevDiff = currentCountry.difficulty;
    streak = 0;
    currentCountry.difficulty = Math.min(MAX_DIFFICULTY, prevDiff + DIFFICULTY_INCREMENT);

    revealOutcome({
      status: 'skip',
      badgeText: 'Passé / Révélé',
      prevDiff,
      nextDiff: currentCountry.difficulty
    });
  }

  // --- STATISTIQUES & PROGRESSION ---

  function renderStatsPanel() {
    const total = countriesData.length;
    const seenList = countriesData.filter((c) => c.views > 0);
    const seenCount = seenList.length;
    const discoveredPct = total > 0 ? Math.round((seenCount / total) * 100) : 0;

    const masteredCount = countriesData.filter(
      (c) => c.correct >= 1 && c.difficulty <= 1.0 && c.correct / c.views >= 0.75
    ).length;
    const masteryPct = total > 0 ? Math.round((masteredCount / total) * 100) : 0;

    const totalViews = countriesData.reduce((s, c) => s + c.views, 0);
    const totalCorrect = countriesData.reduce((s, c) => s + c.correct, 0);
    const accuracyPct = totalViews > 0 ? Math.round((totalCorrect / totalViews) * 100) : null;
    const hardCount = countriesData.filter((c) => c.difficulty > 1.5).length;

    dom.statDiscovered.textContent = `${seenCount} / ${total}`;
    dom.statDiscoveredPct.textContent = `${discoveredPct} % du catalogue`;
    dom.progressDiscovered.style.width = `${discoveredPct}%`;

    dom.statMastery.textContent = `${masteryPct} %`;
    dom.statMasteredCount.textContent = `${masteredCount} pays maîtrisé${masteredCount > 1 ? 's' : ''}`;
    dom.progressMastery.style.width = `${masteryPct}%`;

    dom.statAccuracy.textContent = accuracyPct === null ? '—' : `${accuracyPct} %`;
    dom.statCorrectViews.textContent = `${totalCorrect} bonne${totalCorrect > 1 ? 's' : ''} réponse${totalCorrect > 1 ? 's' : ''} / ${totalViews} vue${totalViews > 1 ? 's' : ''}`;
    dom.statHardCount.textContent = String(hardCount);

    // Table of hardest or seen flags
    let rows =
      listFilter === 'hard'
        ? countriesData.filter((c) => c.difficulty > 1.0 || (c.views > 0 && c.correct < c.views))
        : seenList.slice();

    rows.sort((a, b) => {
      if (b.difficulty !== a.difficulty) return b.difficulty - a.difficulty;
      const accA = a.views > 0 ? a.correct / a.views : 1;
      const accB = b.views > 0 ? b.correct / b.views : 1;
      if (accA !== accB) return accA - accB;
      return b.views - a.views;
    });

    if (listFilter === 'hard') {
      rows = rows.slice(0, 25);
    }

    if (rows.length === 0) {
      dom.hardestEmpty.hidden = false;
      dom.hardestTableWrap.hidden = true;
      dom.hardestTbody.innerHTML = '';
      return;
    }

    dom.hardestEmpty.hidden = true;
    dom.hardestTableWrap.hidden = false;

    const fragment = document.createDocumentFragment();
    rows.forEach((c) => {
      const tr = document.createElement('tr');
      const acc = c.views > 0 ? Math.round((c.correct / c.views) * 100) : 0;
      const diffClass = c.difficulty >= 3 ? 'high' : c.difficulty > 1.5 ? 'mid' : 'low';

      const tdFlag = document.createElement('td');
      const img = document.createElement('img');
      img.className = 'mini-flag';
      img.src = c.flagUrl;
      img.alt = c.nameFr;
      img.loading = 'lazy';
      tdFlag.appendChild(img);

      const tdName = document.createElement('td');
      const frDiv = document.createElement('div');
      frDiv.className = 'country-cell-fr';
      frDiv.textContent = c.nameFr;
      tdName.appendChild(frDiv);
      if (normalizeString(c.nameFr) !== normalizeString(c.nameEn)) {
        const enDiv = document.createElement('div');
        enDiv.className = 'country-cell-en';
        enDiv.textContent = c.nameEn;
        tdName.appendChild(enDiv);
      }

      const tdViews = document.createElement('td');
      tdViews.className = 'num';
      tdViews.textContent = String(c.views);

      const tdAcc = document.createElement('td');
      tdAcc.className = 'num';
      tdAcc.textContent = `${acc} % (${c.correct}/${c.views})`;

      const tdDiff = document.createElement('td');
      tdDiff.className = 'num';
      const badge = document.createElement('span');
      badge.className = `diff-badge ${diffClass}`;
      badge.textContent = c.difficulty.toFixed(1);
      tdDiff.appendChild(badge);

      tr.append(tdFlag, tdName, tdViews, tdAcc, tdDiff);
      fragment.appendChild(tr);
    });

    dom.hardestTbody.innerHTML = '';
    dom.hardestTbody.appendChild(fragment);
  }

  function switchTab(tab) {
    activeTab = tab;
    const isPlay = tab === 'play';

    dom.tabPlay.classList.toggle('active', isPlay);
    dom.tabPlay.setAttribute('aria-selected', String(isPlay));
    dom.tabStats.classList.toggle('active', !isPlay);
    dom.tabStats.setAttribute('aria-selected', String(!isPlay));

    dom.panelPlay.hidden = !isPlay;
    dom.panelPlay.classList.toggle('active', isPlay);
    dom.panelStats.hidden = isPlay;
    dom.panelStats.classList.toggle('active', !isPlay);

    if (!isPlay) {
      dom.resetConfirmBar.hidden = true;
      dom.resetTrigger.hidden = false;
      renderStatsPanel();
    } else if (roundState === 'answering') {
      dom.guessInput.focus();
    }
  }

  function setMode(mode) {
    if (activeMode === mode) return;
    activeMode = mode;
    dom.modePills.forEach((pill) => {
      pill.classList.toggle('active', pill.dataset.mode === mode);
    });
    if (countriesData.length > 0) {
      displayNewQuestion();
    }
  }

  function resetProgress() {
    localStorage.removeItem(STORAGE_KEY);
    score = 0;
    streak = 0;
    lastCountryCode = null;
    countriesData.forEach((c) => {
      c.difficulty = 1;
      c.views = 0;
      c.correct = 0;
    });
    dom.resetConfirmBar.hidden = true;
    dom.resetTrigger.hidden = false;
    updateRibbonAndCounts();
    renderStatsPanel();
    displayNewQuestion();
  }

  // --- ÉVÉNEMENTS ---

  function bindEvents() {
    dom.tabPlay.addEventListener('click', () => switchTab('play'));
    dom.tabStats.addEventListener('click', () => switchTab('stats'));

    dom.modePills.forEach((pill) => {
      pill.addEventListener('click', () => setMode(pill.dataset.mode));
    });

    dom.switchAdaptive.addEventListener('click', () => setMode('adaptive'));
    dom.retryLoad.addEventListener('click', () => initGame());

    dom.guessForm.addEventListener('submit', handleGuess);
    dom.skipButton.addEventListener('click', handleSkip);
    dom.nextButton.addEventListener('click', displayNewQuestion);

    // Global Enter key to advance to next flag after answer is revealed
    document.addEventListener('keydown', (e) => {
      if (activeTab !== 'play' || roundState !== 'revealed') return;
      if (e.key === 'Enter' && document.activeElement !== dom.nextButton) {
        e.preventDefault();
        displayNewQuestion();
      }
    });

    dom.hardestFilterPills.forEach((pill) => {
      pill.addEventListener('click', () => {
        listFilter = pill.dataset.listFilter;
        dom.hardestFilterPills.forEach((p) => p.classList.toggle('active', p === pill));
        renderStatsPanel();
      });
    });

    dom.resetTrigger.addEventListener('click', () => {
      dom.resetTrigger.hidden = true;
      dom.resetConfirmBar.hidden = false;
    });

    dom.resetCancel.addEventListener('click', () => {
      dom.resetConfirmBar.hidden = true;
      dom.resetTrigger.hidden = false;
    });

    dom.resetConfirm.addEventListener('click', resetProgress);
  }

  // --- INITIALISATION ---

  async function initGame() {
    setViewState('loading');
    try {
      const catalog = await loadCountriesCatalog();
      countriesData = hydrateGameData(catalog);
      updateRibbonAndCounts();
      displayNewQuestion();
    } catch (error) {
      console.error('Initialisation du jeu de drapeaux échouée :', error);
      dom.errorDetail.textContent =
        "Impossible de joindre l'API REST Countries (v5 et secours v3.1). Vérifiez votre connexion puis réessayez.";
      setViewState('error');
    }
  }

  bindEvents();
  initGame();
})();
