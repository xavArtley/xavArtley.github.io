/* ==========================================================================
   Flashcards Hub & Modern Study Viewer Logic
   Preserves 100% localStorage compatibility:
   localStorage["flashcard_statuses_" + deckId] => { [card.id]: "mastered" | "review" }
   ========================================================================== */

const STORAGE_PREFIX = 'flashcard_statuses_';

function storageKey(deckId) {
  return `${STORAGE_PREFIX}${deckId}`;
}

function readDeckStatuses(deckId) {
  try {
    const raw = localStorage.getItem(storageKey(deckId));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeDeckStatuses(deckId, statuses) {
  try {
    localStorage.setItem(storageKey(deckId), JSON.stringify(statuses));
  } catch (err) {
    console.warn('Impossible de sauvegarder la progression dans localStorage:', err);
  }
}

function removeDeckStatuses(deckId) {
  try {
    localStorage.removeItem(storageKey(deckId));
  } catch (err) {
    console.warn('Impossible de supprimer la progression:', err);
  }
}

function computeDeckStats(deckId, totalCards) {
  const statuses = readDeckStatuses(deckId);
  let mastered = 0;
  let review = 0;
  for (const val of Object.values(statuses)) {
    if (val === 'mastered') mastered++;
    else if (val === 'review') review++;
  }
  const total = Math.max(Number(totalCards) || 0, mastered + review);
  const remaining = Math.max(0, total - mastered - review);
  const masteryPct = total > 0 ? Math.round((mastered / total) * 100) : 0;
  const reviewPct = total > 0 ? Math.round((review / total) * 100) : 0;
  return { total, mastered, review, remaining, masteryPct, reviewPct };
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function fetchJsonSafe(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function fisherYatesShuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/* ==========================================================================
   HUB PAGE (flashcards/index.html)
   ========================================================================== */
async function initHub() {
  const activeGrid = document.getElementById('decks-grid');
  const stagingSection = document.getElementById('staging-section');
  const stagingGrid = document.getElementById('staging-decks-grid');
  if (!activeGrid) return;

  const [activeDecksRaw, stagingDecksRaw] = await Promise.all([
    fetchJsonSafe('decks.json'),
    fetchJsonSafe('en_attente.json'),
  ]);

  const activeDecks = Array.isArray(activeDecksRaw) ? activeDecksRaw : [];
  const stagingDecks = Array.isArray(stagingDecksRaw) ? stagingDecksRaw : [];

  if (activeDecks.length === 0 && stagingDecks.length === 0) {
    activeGrid.innerHTML = `
      <div class="fc-state-box">
        Impossible de charger le catalogue des flashcards (<code>decks.json</code>).<br>
        Vérifiez que la page est ouverte via un serveur HTTP.
      </div>
    `;
    return;
  }

  // Render active decks
  const activeTotalCards = activeDecks.reduce((acc, d) => acc + (Number(d.cardCount) || 0), 0);
  const activePill = document.getElementById('active-decks-pill');
  if (activePill) {
    activePill.textContent = `${activeDecks.length} séries · ${activeTotalCards} cartes`;
  }

  activeGrid.innerHTML = activeDecks.map((d) => renderDeckCard(d, false)).join('');

  // Render staging decks ("Decks en préparation")
  if (stagingDecks.length > 0 && stagingSection && stagingGrid) {
    const stagingTotalCards = stagingDecks.reduce((acc, d) => acc + (Number(d.cardCount) || 0), 0);
    const stagingPill = document.getElementById('staging-decks-pill');
    if (stagingPill) {
      stagingPill.textContent = `${stagingDecks.length} séries · ${stagingTotalCards} cartes`;
    }
    stagingGrid.innerHTML = stagingDecks.map((d) => renderDeckCard(d, true)).join('');
    stagingSection.hidden = false;
  }

  // Compute global summary across all available decks
  const allDecks = [...activeDecks, ...stagingDecks];
  let gTotal = 0;
  let gMastered = 0;
  let gReview = 0;
  for (const d of allDecks) {
    const st = computeDeckStats(d.id, d.cardCount);
    gTotal += st.total;
    gMastered += st.mastered;
    gReview += st.review;
  }
  const gRemaining = Math.max(0, gTotal - gMastered - gReview);
  const gMasteryPct = gTotal > 0 ? Math.round((gMastered / gTotal) * 100) : 0;
  const gReviewPct = gTotal > 0 ? Math.min(100 - gMasteryPct, Math.round((gReview / gTotal) * 100)) : 0;

  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setTxt('global-mastery-pct', `${gMasteryPct} %`);
  setTxt('global-count-mastered', String(gMastered));
  setTxt('global-count-review', String(gReview));
  setTxt('global-count-remaining', String(gRemaining));
  setTxt('global-decks-meta', `${allDecks.length} séries · ${gTotal} cartes disponibles`);

  const segM = document.getElementById('global-seg-mastered');
  const segR = document.getElementById('global-seg-review');
  const gBar = document.getElementById('global-progress-bar');
  if (segM) segM.style.width = `${gMasteryPct}%`;
  if (segR) segR.style.width = `${gReviewPct}%`;
  if (gBar) gBar.setAttribute('aria-valuenow', String(gMasteryPct));
}

function renderDeckCard(deck, isStaging) {
  const stats = computeDeckStats(deck.id, deck.cardCount);
  const reviewBarPct = Math.min(100 - stats.masteryPct, stats.reviewPct);
  const viewerUrl = `viewer.html?deck=${encodeURIComponent(deck.id)}`;
  const reviewUrl = `viewer.html?deck=${encodeURIComponent(deck.id)}&filter=review`;
  const isComplete = stats.total > 0 && stats.mastered >= stats.total;

  return `
    <article class="fc-deck-card${isStaging ? ' fc-deck-card--staging' : ''}">
      <div class="fc-deck-top">
        <span class="fc-deck-icon" aria-hidden="true">${escapeHtml(deck.icon || '📚')}</span>
        <div class="fc-deck-badges">
          ${deck.category ? `<span class="fc-badge fc-badge--category">${escapeHtml(deck.category)}</span>` : ''}
          <span class="fc-badge fc-badge--count">${stats.total} cartes</span>
          ${isStaging ? `<span class="fc-badge fc-badge--staging">En préparation</span>` : ''}
          ${isComplete ? `<span class="fc-badge fc-badge--complete">Maîtrisé ✓</span>` : ''}
        </div>
      </div>

      <h3 class="fc-deck-title">
        <a href="${viewerUrl}">${escapeHtml(deck.title)}</a>
      </h3>

      <p class="fc-deck-desc">${escapeHtml(deck.description || '')}</p>

      <div class="fc-deck-progress">
        <div class="fc-progress-track" role="progressbar" aria-label="Progression ${escapeHtml(deck.title)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${stats.masteryPct}">
          <div class="fc-progress-seg fc-progress-seg--mastered" style="width: ${stats.masteryPct}%"></div>
          <div class="fc-progress-seg fc-progress-seg--review" style="width: ${reviewBarPct}%"></div>
        </div>
        <div class="fc-deck-progress-meta">
          <div class="fc-deck-counts">
            <span class="fc-deck-count-item"><span class="fc-dot fc-dot--mastered"></span>${stats.mastered} maîtrisées</span>
            <span class="fc-deck-count-item"><span class="fc-dot fc-dot--review"></span>${stats.review} à revoir</span>
            <span class="fc-deck-count-item"><span class="fc-dot fc-dot--remaining"></span>${stats.remaining} restantes</span>
          </div>
          <span class="fc-deck-pct">${stats.masteryPct}%</span>
        </div>
      </div>

      <div class="fc-deck-actions">
        <a href="${viewerUrl}" class="fc-btn-primary">
          Réviser →
        </a>
        ${stats.review > 0 ? `
          <a href="${reviewUrl}" class="fc-btn-review-shortcut" title="Réviser uniquement les cartes marquées À revoir">
            À revoir (${stats.review})
          </a>
        ` : ''}
      </div>
    </article>
  `;
}

/* ==========================================================================
   STUDY VIEWER PAGE (flashcards/viewer.html)
   ========================================================================== */
function initViewer() {
  const viewerRoot = document.getElementById('fc-viewer');
  if (!viewerRoot) return;

  const state = {
    deckId: '',
    deckMeta: null,
    isStaging: false,
    allCards: [],
    filteredCards: [],
    currentCategory: 'all',
    currentStatusFilter: 'all',
    isShuffled: false,
    currentIndex: 0,
    isFlipped: false,
    hintVisible: false,
    statuses: {},
    justCompletedFilter: false,
    suppressNextClick: false,
  };

  // DOM refs
  const dom = {
    deckTitle: document.getElementById('deck-title'),
    deckSubtitle: document.getElementById('deck-subtitle'),
    deckIconBadge: document.getElementById('deck-icon-badge'),
    deckStagingBadge: document.getElementById('deck-staging-badge'),
    countMastered: document.getElementById('count-mastered'),
    countReview: document.getElementById('count-review'),
    statusFilters: document.getElementById('status-filters'),
    categoryFilters: document.getElementById('category-filters'),
    cardTag: document.getElementById('card-tag'),
    cardStatusBadge: document.getElementById('card-status-badge'),
    shuffledBadge: document.getElementById('shuffled-badge'),
    cardCounter: document.getElementById('card-counter'),
    deckMasteryLabel: document.getElementById('deck-mastery-label'),
    deckProgressBar: document.getElementById('deck-progress-bar'),
    progressSegMastered: document.getElementById('progress-seg-mastered'),
    progressSegReview: document.getElementById('progress-seg-review'),
    stageWrapper: document.getElementById('fc-stage-wrapper'),
    stage: document.getElementById('fc-stage'),
    cardInner: document.getElementById('card-inner'),
    frontText: document.getElementById('card-front-text'),
    backText: document.getElementById('card-back-text'),
    hintDrawer: document.getElementById('card-hint-drawer'),
    hintText: document.getElementById('card-hint'),
    hintToggleBtn: document.getElementById('hint-toggle-btn'),
    hintBtnLabel: document.getElementById('hint-btn-label'),
    btnStatusReview: document.getElementById('btn-status-review'),
    btnStatusMastered: document.getElementById('btn-status-mastered'),
    btnPrev: document.getElementById('btn-prev'),
    btnNext: document.getElementById('btn-next'),
    btnShuffle: document.getElementById('btn-shuffle'),
    btnReset: document.getElementById('btn-reset'),
    btnShortcuts: document.getElementById('btn-shortcuts'),
    shortcutsPanel: document.getElementById('shortcuts-panel'),
    controlsBar: document.getElementById('fc-controls-bar'),
    completeCard: document.getElementById('fc-complete-card'),
    completeEmoji: document.getElementById('complete-emoji'),
    completeTitle: document.getElementById('complete-title'),
    completeDesc: document.getElementById('complete-desc'),
    completeActions: document.getElementById('complete-actions'),
    swipeHintPrev: document.getElementById('swipe-hint-prev'),
    swipeHintNext: document.getElementById('swipe-hint-next'),
    resetModal: document.getElementById('reset-modal'),
    resetCancelBtn: document.getElementById('reset-cancel-btn'),
    resetConfirmBtn: document.getElementById('reset-confirm-btn'),
    toast: document.getElementById('fc-toast'),
  };

  // Serialized MathJax typesetting queue
  let mathQueue = Promise.resolve();
  function typesetElements(elements) {
    const valid = elements.filter((el) => el && el.isConnected);
    if (!valid.length) return;
    if (!window.MathJax || typeof window.MathJax.typesetPromise !== 'function') return;

    mathQueue = mathQueue
      .then(() => {
        if (typeof window.MathJax.typesetClear === 'function') {
          window.MathJax.typesetClear(valid);
        }
        return window.MathJax.typesetPromise(valid);
      })
      .catch((err) => console.error('MathJax typeset error:', err));
  }

  function typesetActiveCard() {
    typesetElements([dom.frontText, dom.backText, dom.hintText, dom.cardTag]);
  }

  function typesetAll() {
    typesetElements([dom.categoryFilters, dom.frontText, dom.backText, dom.hintText, dom.cardTag]);
  }

  window.addEventListener('mathjax-ready', typesetAll);

  // Toast helper
  let toastTimer = null;
  function showToast(msg) {
    if (!dom.toast) return;
    dom.toast.textContent = msg;
    dom.toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.toast.classList.remove('is-visible');
    }, 1800);
  }

  // Deck-wide counts & progress bar
  function getCardStatus(card) {
    const val = state.statuses[card.id];
    if (val === 'mastered' || val === 'review') return val;
    return 'unseen';
  }

  function updateGlobalDeckMetrics() {
    const total = state.allCards.length;
    let mastered = 0;
    let review = 0;
    for (const c of state.allCards) {
      const s = getCardStatus(c);
      if (s === 'mastered') mastered++;
      else if (s === 'review') review++;
    }

    dom.countMastered.textContent = String(mastered);
    dom.countReview.textContent = String(review);

    const masteryPct = total > 0 ? Math.round((mastered / total) * 100) : 0;
    const reviewPct = total > 0 ? Math.min(100 - masteryPct, Math.round((review / total) * 100)) : 0;

    dom.deckMasteryLabel.textContent = `${masteryPct} % maîtrisé`;
    dom.progressSegMastered.style.width = `${masteryPct}%`;
    dom.progressSegReview.style.width = `${reviewPct}%`;
    dom.deckProgressBar.setAttribute('aria-valuenow', String(masteryPct));

    // Update status filter pill counts scoped to current category
    const inCat = state.currentCategory === 'all'
      ? state.allCards
      : state.allCards.filter((c) => c.cat === state.currentCategory);

    let catMastered = 0;
    let catReview = 0;
    let catUnseen = 0;
    for (const c of inCat) {
      const s = getCardStatus(c);
      if (s === 'mastered') catMastered++;
      else if (s === 'review') catReview++;
      else catUnseen++;
    }

    const setCount = (id, n) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(n);
    };
    setCount('status-count-all', inCat.length);
    setCount('status-count-review', catReview);
    setCount('status-count-unseen', catUnseen);
    setCount('status-count-mastered', catMastered);
  }

  function buildCategoryFilters() {
    const catMap = new Map();
    const catCounts = new Map();
    for (const card of state.allCards) {
      if (!card.cat) continue;
      if (!catMap.has(card.cat)) {
        catMap.set(card.cat, card.tag || card.cat);
      }
      catCounts.set(card.cat, (catCounts.get(card.cat) || 0) + 1);
    }

    let html = `
      <span class="fc-filter-label">Thème</span>
      <button type="button" class="fc-pill${state.currentCategory === 'all' ? ' is-active' : ''}" data-cat="all">
        Toutes <span class="fc-pill-count">${state.allCards.length}</span>
      </button>
    `;

    catMap.forEach((tag, cat) => {
      const activeClass = state.currentCategory === cat ? ' is-active' : '';
      html += `
        <button type="button" class="fc-pill${activeClass}" data-cat="${escapeHtml(cat)}">
          ${escapeHtml(tag)} <span class="fc-pill-count">${catCounts.get(cat) || 0}</span>
        </button>
      `;
    });

    dom.categoryFilters.innerHTML = html;
    typesetElements([dom.categoryFilters]);
  }

  function syncFilterPillsUI() {
    dom.statusFilters.querySelectorAll('[data-status]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.status === state.currentStatusFilter);
    });
    dom.categoryFilters.querySelectorAll('[data-cat]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.cat === state.currentCategory);
    });
    dom.btnShuffle.classList.toggle('is-active', state.isShuffled);
    dom.btnShuffle.setAttribute('aria-pressed', String(state.isShuffled));
    dom.shuffledBadge.hidden = !state.isShuffled;
  }

  function syncUrlParams() {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('deck', state.deckId);
      if (state.currentStatusFilter !== 'all') {
        url.searchParams.set('filter', state.currentStatusFilter);
      } else {
        url.searchParams.delete('filter');
      }
      if (state.currentCategory !== 'all') {
        url.searchParams.set('cat', state.currentCategory);
      } else {
        url.searchParams.delete('cat');
      }
      window.history.replaceState(null, '', url.toString());
    } catch {
      // Ignore if file:// or restricted history API
    }
  }

  function applyFilters({ preserveIndex = false, keepOrderIfShuffled = false } = {}) {
    const prevCardId = preserveIndex && state.filteredCards[state.currentIndex]
      ? state.filteredCards[state.currentIndex].id
      : null;

    const matching = state.allCards.filter((card) => {
      if (state.currentCategory !== 'all' && card.cat !== state.currentCategory) return false;
      const st = getCardStatus(card);
      if (state.currentStatusFilter !== 'all' && st !== state.currentStatusFilter) return false;
      return true;
    });

    if (state.isShuffled) {
      if (keepOrderIfShuffled && state.filteredCards.length > 0) {
        const matchSet = new Set(matching.map((c) => c.id));
        const kept = state.filteredCards.filter((c) => matchSet.has(c.id));
        const keptIds = new Set(kept.map((c) => c.id));
        const added = matching.filter((c) => !keptIds.has(c.id));
        state.filteredCards = [...kept, ...added];
      } else {
        state.filteredCards = fisherYatesShuffle(matching);
      }
    } else {
      state.filteredCards = matching;
    }

    if (preserveIndex && prevCardId !== null) {
      const foundIdx = state.filteredCards.findIndex((c) => c.id === prevCardId);
      if (foundIdx >= 0) {
        state.currentIndex = foundIdx;
      } else {
        state.currentIndex = Math.min(state.currentIndex, Math.max(0, state.filteredCards.length - 1));
      }
    } else {
      state.currentIndex = 0;
    }

    syncFilterPillsUI();
    updateGlobalDeckMetrics();
    syncUrlParams();
  }

  function checkAllInActiveScopeMastered() {
    const scopeCards = state.currentCategory === 'all'
      ? state.allCards
      : state.allCards.filter((c) => c.cat === state.currentCategory);
    return scopeCards.length > 0 && scopeCards.every((c) => getCardStatus(c) === 'mastered');
  }

  function showCompletionState(mode) {
    dom.stageWrapper.hidden = true;
    dom.controlsBar.hidden = true;
    dom.completeCard.hidden = false;
    dom.cardCounter.textContent = '0 / 0';
    dom.cardStatusBadge.hidden = true;

    const totalInCat = (state.currentCategory === 'all'
      ? state.allCards
      : state.allCards.filter((c) => c.cat === state.currentCategory)).length;

    const reviewRemainingInDeck = state.allCards.filter((c) => getCardStatus(c) === 'review').length;

    if (mode === 'all-mastered') {
      dom.completeEmoji.textContent = '🎉';
      dom.completeTitle.textContent = state.currentCategory === 'all'
        ? 'Félicitations ! Série entièrement maîtrisée !'
        : 'Thème entièrement maîtrisé !';
      dom.completeDesc.textContent = `Vous maîtrisez les ${totalInCat} cartes de cette sélection. Vous pouvez relancer une session mélangée pour consolider votre mémoire ou explorer une autre série.`;
    } else if (mode === 'review-cleared') {
      dom.completeEmoji.textContent = '✅';
      dom.completeTitle.textContent = 'Toutes les cartes à revoir ont été traitées !';
      dom.completeDesc.textContent = 'Plus aucune carte marquée « À revoir » dans cette sélection. Beau travail de révision !';
    } else if (mode === 'unseen-cleared') {
      dom.completeEmoji.textContent = '👏';
      dom.completeTitle.textContent = 'Vous avez parcouru toutes les nouvelles cartes !';
      dom.completeDesc.textContent = reviewRemainingInDeck > 0
        ? `Il reste ${reviewRemainingInDeck} carte(s) marquée(s) « À revoir » dans cette série.`
        : 'Toutes les cartes de cette sélection ont été évaluées.';
    } else {
      dom.completeEmoji.textContent = '🔍';
      dom.completeTitle.textContent = 'Aucune carte dans ce filtre';
      dom.completeDesc.textContent = 'Aucune carte ne correspond à la combinaison de filtres sélectionnée pour le moment.';
    }

    const actions = [];
    actions.push(`<button type="button" class="fc-btn-primary" data-complete-action="show-all">Voir toutes les cartes</button>`);
    if (reviewRemainingInDeck > 0 && state.currentStatusFilter !== 'review') {
      actions.push(`<button type="button" class="fc-btn-review-shortcut" data-complete-action="show-review">Réviser les ${reviewRemainingInDeck} à revoir</button>`);
    }
    actions.push(`<button type="button" class="fc-btn-secondary" data-complete-action="shuffle-all">Mélanger &amp; réviser</button>`);
    actions.push(`<a href="index.html" class="fc-btn-secondary">← Toutes les séries</a>`);
    dom.completeActions.innerHTML = actions.join('');
  }

  function renderCard(animDirection = null) {
    updateGlobalDeckMetrics();

    if (state.justCompletedFilter && checkAllInActiveScopeMastered() && state.currentStatusFilter !== 'mastered') {
      state.justCompletedFilter = false;
      showCompletionState('all-mastered');
      return;
    }

    if (!state.filteredCards.length) {
      if (state.justCompletedFilter) {
        state.justCompletedFilter = false;
        if (checkAllInActiveScopeMastered()) {
          showCompletionState('all-mastered');
        } else if (state.currentStatusFilter === 'review') {
          showCompletionState('review-cleared');
        } else if (state.currentStatusFilter === 'unseen') {
          showCompletionState('unseen-cleared');
        } else {
          showCompletionState('empty');
        }
      } else {
        showCompletionState('empty');
      }
      return;
    }

    state.justCompletedFilter = false;
    dom.completeCard.hidden = true;
    dom.stageWrapper.hidden = false;
    dom.controlsBar.hidden = false;

    if (state.currentIndex >= state.filteredCards.length) {
      state.currentIndex = 0;
    }
    if (state.currentIndex < 0) {
      state.currentIndex = state.filteredCards.length - 1;
    }

    const card = state.filteredCards[state.currentIndex];

    // Reset flip & hint state
    state.isFlipped = false;
    state.hintVisible = false;
    dom.cardInner.classList.remove('is-flipped');
    dom.hintDrawer.hidden = true;
    dom.hintToggleBtn.setAttribute('aria-expanded', 'false');
    dom.hintBtnLabel.textContent = 'Indice';

    // Reset scroll positions of card faces
    dom.stage.querySelectorAll('.fc-face-body').forEach((body) => {
      body.scrollTop = 0;
    });

    // Optional slide animation
    dom.stage.classList.remove('anim-next', 'anim-prev');
    if (animDirection === 'next' || animDirection === 'prev') {
      void dom.stage.offsetWidth;
      dom.stage.classList.add(animDirection === 'next' ? 'anim-next' : 'anim-prev');
    }

    // Clear existing MathJax items cleanly before mutating DOM nodes
    if (window.MathJax && typeof window.MathJax.typesetClear === 'function') {
      window.MathJax.typesetClear([dom.frontText, dom.backText, dom.hintText, dom.cardTag]);
    }

    // Populate content
    dom.frontText.innerHTML = card.question || card.front || '';
    dom.backText.innerHTML = card.reponse || card.back || '';
    dom.cardTag.textContent = card.tag || 'Flashcard';
    dom.cardCounter.textContent = `${state.currentIndex + 1} / ${state.filteredCards.length}`;

    const hintStr = card.indice || card.hint || '';
    if (hintStr.trim()) {
      dom.hintText.innerHTML = hintStr;
      dom.hintToggleBtn.hidden = false;
    } else {
      dom.hintText.innerHTML = '';
      dom.hintToggleBtn.hidden = true;
    }

    // Card status badge & rating button selection state
    const status = getCardStatus(card);
    dom.btnStatusReview.classList.toggle('is-selected', status === 'review');
    dom.btnStatusMastered.classList.toggle('is-selected', status === 'mastered');

    if (status === 'mastered') {
      dom.cardStatusBadge.hidden = false;
      dom.cardStatusBadge.className = 'fc-status-chip fc-status-chip--mastered';
      dom.cardStatusBadge.textContent = '✓ Maîtrisée';
    } else if (status === 'review') {
      dom.cardStatusBadge.hidden = false;
      dom.cardStatusBadge.className = 'fc-status-chip fc-status-chip--review';
      dom.cardStatusBadge.textContent = '↻ À revoir';
    } else {
      dom.cardStatusBadge.hidden = true;
      dom.cardStatusBadge.textContent = '';
    }

    typesetActiveCard();
  }

  function toggleFlip() {
    if (!state.filteredCards.length || dom.stageWrapper.hidden) return;
    state.isFlipped = !state.isFlipped;
    dom.cardInner.classList.toggle('is-flipped', state.isFlipped);
  }

  function toggleHint() {
    if (!state.filteredCards.length || dom.hintToggleBtn.hidden) return;
    state.hintVisible = !state.hintVisible;
    dom.hintDrawer.hidden = !state.hintVisible;
    dom.hintToggleBtn.setAttribute('aria-expanded', String(state.hintVisible));
    dom.hintBtnLabel.textContent = state.hintVisible ? 'Masquer l’indice' : 'Indice';
    if (state.hintVisible) {
      typesetElements([dom.hintText]);
    }
  }

  function nextCard() {
    if (!state.filteredCards.length) return;
    state.currentIndex = (state.currentIndex + 1) % state.filteredCards.length;
    renderCard('next');
  }

  function prevCard() {
    if (!state.filteredCards.length) return;
    state.currentIndex = (state.currentIndex - 1 + state.filteredCards.length) % state.filteredCards.length;
    renderCard('prev');
  }

  function toggleShuffle() {
    state.isShuffled = !state.isShuffled;
    applyFilters({ preserveIndex: false, keepOrderIfShuffled: false });
    renderCard();
    showToast(state.isShuffled ? 'Cartes mélangées' : 'Ordre original rétabli');
  }

  function markStatus(newStatus) {
    if (!state.filteredCards.length || dom.stageWrapper.hidden) return;
    const card = state.filteredCards[state.currentIndex];
    const prevWasAllMastered = checkAllInActiveScopeMastered();

    state.statuses[card.id] = newStatus;
    writeDeckStatuses(state.deckId, state.statuses);

    const btn = newStatus === 'mastered' ? dom.btnStatusMastered : dom.btnStatusReview;
    btn.classList.add('is-pressed');

    const nowAllMastered = checkAllInActiveScopeMastered();
    const removedFromFilter = state.currentStatusFilter !== 'all' && state.currentStatusFilter !== newStatus;

    setTimeout(() => {
      btn.classList.remove('is-pressed');

      if (!prevWasAllMastered && nowAllMastered) {
        state.justCompletedFilter = true;
        applyFilters({ preserveIndex: true, keepOrderIfShuffled: true });
        renderCard();
        return;
      }

      if (removedFromFilter) {
        state.justCompletedFilter = true;
        const keepIdx = state.currentIndex;
        applyFilters({ preserveIndex: false, keepOrderIfShuffled: true });
        state.currentIndex = Math.min(keepIdx, Math.max(0, state.filteredCards.length - 1));
        renderCard('next');
      } else {
        updateGlobalDeckMetrics();
        nextCard();
      }
    }, 150);
  }

  function openResetModal() {
    dom.resetModal.hidden = false;
    dom.resetConfirmBtn.focus();
  }

  function closeResetModal() {
    dom.resetModal.hidden = true;
    dom.btnReset.focus();
  }

  function confirmReset() {
    state.statuses = {};
    removeDeckStatuses(state.deckId);
    dom.resetModal.hidden = true;
    if (state.currentStatusFilter === 'mastered' || state.currentStatusFilter === 'review') {
      state.currentStatusFilter = 'all';
    }
    applyFilters({ preserveIndex: false, keepOrderIfShuffled: true });
    renderCard();
    showToast('Progression réinitialisée');
  }

  function toggleShortcutsLegend() {
    const isHidden = dom.shortcutsPanel.hidden;
    dom.shortcutsPanel.hidden = !isHidden;
    dom.btnShortcuts.setAttribute('aria-expanded', String(isHidden));
    dom.btnShortcuts.classList.toggle('is-active', isHidden);
  }

  // Event bindings
  dom.stage.addEventListener('click', (e) => {
    if (state.suppressNextClick) {
      state.suppressNextClick = false;
      return;
    }
    if (e.target.closest('button, a')) return;
    const sel = window.getSelection ? window.getSelection().toString() : '';
    if (sel && sel.trim().length > 0) return;
    toggleFlip();
  });

  dom.hintToggleBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleHint();
  });

  dom.btnStatusReview.addEventListener('click', (e) => {
    e.stopPropagation();
    markStatus('review');
  });

  dom.btnStatusMastered.addEventListener('click', (e) => {
    e.stopPropagation();
    markStatus('mastered');
  });

  dom.btnPrev.addEventListener('click', prevCard);
  dom.btnNext.addEventListener('click', nextCard);
  dom.btnShuffle.addEventListener('click', toggleShuffle);
  dom.btnReset.addEventListener('click', openResetModal);
  dom.btnShortcuts.addEventListener('click', toggleShortcutsLegend);

  dom.resetCancelBtn.addEventListener('click', closeResetModal);
  dom.resetConfirmBtn.addEventListener('click', confirmReset);
  dom.resetModal.addEventListener('click', (e) => {
    if (e.target === dom.resetModal) closeResetModal();
  });

  // Status filter clicks
  dom.statusFilters.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-status]');
    if (!btn) return;
    state.currentStatusFilter = btn.dataset.status;
    applyFilters({ preserveIndex: false, keepOrderIfShuffled: true });
    renderCard();
  });

  // Quick status pills in deck bar
  document.querySelectorAll('[data-quick-status]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.quickStatus;
      state.currentStatusFilter = state.currentStatusFilter === target ? 'all' : target;
      applyFilters({ preserveIndex: false, keepOrderIfShuffled: true });
      renderCard();
    });
  });

  // Category filter clicks
  dom.categoryFilters.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cat]');
    if (!btn) return;
    state.currentCategory = btn.dataset.cat;
    applyFilters({ preserveIndex: false, keepOrderIfShuffled: false });
    renderCard();
  });

  // Completion card CTA buttons
  dom.completeActions.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-complete-action]');
    if (!btn) return;
    const action = btn.dataset.completeAction;
    if (action === 'show-all') {
      state.currentStatusFilter = 'all';
      state.currentCategory = 'all';
      applyFilters({ preserveIndex: false, keepOrderIfShuffled: false });
      renderCard();
    } else if (action === 'show-review') {
      state.currentStatusFilter = 'review';
      state.currentCategory = 'all';
      applyFilters({ preserveIndex: false, keepOrderIfShuffled: false });
      renderCard();
    } else if (action === 'shuffle-all') {
      state.currentStatusFilter = 'all';
      state.isShuffled = true;
      applyFilters({ preserveIndex: false, keepOrderIfShuffled: false });
      renderCard();
      showToast('Nouvelle session mélangée');
    }
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
    if (['input', 'textarea', 'select'].includes(tag)) return;

    if (!dom.resetModal.hidden) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeResetModal();
      }
      return;
    }

    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.code === 'Space') {
      e.preventDefault();
      toggleFlip();
    } else if (e.code === 'ArrowRight') {
      e.preventDefault();
      nextCard();
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      prevCard();
    } else if (e.key === '1' || e.key === '&' || e.code === 'Digit1' || e.code === 'Numpad1') {
      e.preventDefault();
      markStatus('review');
    } else if (e.key === '2' || e.key === 'é' || e.key === '~' || e.code === 'Digit2' || e.code === 'Numpad2') {
      e.preventDefault();
      markStatus('mastered');
    } else if (e.key.toLowerCase() === 'h') {
      e.preventDefault();
      toggleHint();
    } else if (e.key.toLowerCase() === 's') {
      e.preventDefault();
      toggleShuffle();
    } else if (e.key === '?') {
      e.preventDefault();
      toggleShortcutsLegend();
    } else if (e.key === 'Escape' && !dom.shortcutsPanel.hidden) {
      toggleShortcutsLegend();
    }
  });

  // Mobile Touch Swipe Gestures (never blocks vertical scroll or wide equation scroll)
  let touchState = null;

  dom.stage.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    // Do not hijack horizontal scrolling inside a wide display MathJax block
    const mathBlock = e.target.closest('mjx-container[display="true"]');
    if (mathBlock && mathBlock.scrollWidth > mathBlock.clientWidth + 4) return;

    const t = e.touches[0];
    touchState = {
      startX: t.clientX,
      startY: t.clientY,
      startTime: Date.now(),
      dx: 0,
      locked: null, // 'horizontal' | 'vertical' | null
    };
  }, { passive: true });

  dom.stage.addEventListener('touchmove', (e) => {
    if (!touchState || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - touchState.startX;
    const dy = t.clientY - touchState.startY;

    if (touchState.locked === null) {
      if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.4) {
        touchState.locked = 'horizontal';
        dom.cardInner.classList.add('is-dragging');
      } else {
        touchState.locked = 'vertical';
        return;
      }
    }

    if (touchState.locked === 'horizontal') {
      touchState.dx = dx;
      const baseRot = state.isFlipped ? ' rotateY(180deg)' : '';
      const clampedX = Math.max(-120, Math.min(120, dx * 0.45));
      const tilt = clampedX * 0.04;
      dom.cardInner.style.transform = `translateX(${clampedX}px) rotate(${tilt}deg)${baseRot}`;

      const progress = Math.min(1, Math.abs(dx) / 85);
      dom.swipeHintNext.style.opacity = dx < -18 ? String(progress) : '0';
      dom.swipeHintPrev.style.opacity = dx > 18 ? String(progress) : '0';
    }
  }, { passive: true });

  function resetSwipeVisuals() {
    dom.cardInner.classList.remove('is-dragging');
    dom.cardInner.style.transform = '';
    dom.swipeHintNext.style.opacity = '0';
    dom.swipeHintPrev.style.opacity = '0';
  }

  dom.stage.addEventListener('touchend', () => {
    if (!touchState) return;
    const { locked, dx, startTime } = touchState;
    touchState = null;

    if (locked === 'horizontal') {
      const dt = Date.now() - startTime;
      resetSwipeVisuals();

      if (Math.abs(dx) >= 65 || (Math.abs(dx) >= 35 && dt < 260)) {
        state.suppressNextClick = true;
        if (dx < 0) nextCard();
        else prevCard();
      }
    }
  }, { passive: true });

  dom.stage.addEventListener('touchcancel', () => {
    touchState = null;
    resetSwipeVisuals();
  }, { passive: true });

  // Bootstrap deck data
  async function loadDeck() {
    const params = new URLSearchParams(window.location.search);
    const requestedId = params.get('deck') || '';
    const requestedFilter = params.get('filter') || 'all';
    const requestedCat = params.get('cat') || 'all';

    if (['all', 'review', 'unseen', 'mastered'].includes(requestedFilter)) {
      state.currentStatusFilter = requestedFilter;
    }

    const [activeDecksRaw, stagingDecksRaw] = await Promise.all([
      fetchJsonSafe('decks.json'),
      fetchJsonSafe('en_attente.json'),
    ]);

    const activeDecks = Array.isArray(activeDecksRaw) ? activeDecksRaw : [];
    const stagingDecks = Array.isArray(stagingDecksRaw) ? stagingDecksRaw : [];

    let found = activeDecks.find((d) => d.id === requestedId);
    let isStaging = false;

    if (!found && requestedId) {
      found = stagingDecks.find((d) => d.id === requestedId);
      if (found) isStaging = true;
    }

    if (!found && !requestedId && activeDecks.length > 0) {
      found = activeDecks[0];
    }

    state.deckMeta = found || null;
    state.isStaging = isStaging;
    state.deckId = found ? found.id : (requestedId || 'electromagnetisme_bobine');
    state.statuses = readDeckStatuses(state.deckId);

    if (found) {
      dom.deckTitle.textContent = found.title;
      dom.deckSubtitle.textContent = found.description || '';
      dom.deckIconBadge.textContent = found.icon || '⚡';
      dom.deckStagingBadge.hidden = !isStaging;
      document.title = `${found.title} — Flashcards`;
    } else {
      dom.deckTitle.textContent = state.deckId;
      dom.deckSubtitle.textContent = 'Série de flashcards';
      document.title = `Flashcards — ${state.deckId}`;
    }

    const dataFilePath = (found && found.dataFile)
      ? found.dataFile.replace(/^flashcards\//, '')
      : `data/${state.deckId}.json`;

    const cards = await fetchJsonSafe(dataFilePath);
    if (!Array.isArray(cards) || cards.length === 0) {
      dom.frontText.innerHTML = `
        <div style="color: var(--danger); font-size: 0.95rem; font-weight: 500;">
          Impossible de charger les cartes depuis <code>${escapeHtml(dataFilePath)}</code>.<br>
          Vérifiez que le fichier JSON existe dans <code>flashcards/data/</code>.
        </div>
      `;
      dom.backText.innerHTML = '';
      dom.cardCounter.textContent = '0 / 0';
      return;
    }

    state.allCards = cards;

    // Validate requested category against loaded deck
    if (requestedCat !== 'all' && cards.some((c) => c.cat === requestedCat)) {
      state.currentCategory = requestedCat;
    }

    buildCategoryFilters();
    applyFilters({ preserveIndex: false, keepOrderIfShuffled: false });
    renderCard();
  }

  loadDeck();
}

// Entrypoint
document.addEventListener('DOMContentLoaded', () => {
  initHub();
  initViewer();
});
