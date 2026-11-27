(() => {
  'use strict';

  const STATS_KEY = 'weekdayGameStats';
  const LANG_KEY = 'weekdayGameLang';

  const MONTH_ANCHORS = {
    1: 3, 2: 28, 3: 14, 4: 4, 5: 9, 6: 6,
    7: 11, 8: 8, 9: 5, 10: 10, 11: 7, 12: 12
  };

  // --- INTERNATIONALISATION (FR / EN) ---
  const I18N = {
    fr: {
      locale: 'fr-FR',
      speechLang: 'fr-FR',
      days: ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'],
      daysShort: ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'],
      eyebrow: 'Mini-jeu · Algorithme Doomsday',
      title: 'Quel jour de la semaine ?',
      subtitle: 'Calculez mentalement le jour d’une date aléatoire grâce à la méthode Doomsday de Conway, en mode texte ou audio.',
      tabGame: 'Entraînement',
      tabStats: 'Statistiques',
      modeLabel: 'Mode',
      modeText: 'Texte',
      modeAudio: 'Audio',
      rangeLabel: 'Plage',
      rangeClassic: 'Classique (1600–2100)',
      rangeModern: 'Moderne (1900–2099)',
      promptCaption: 'Quel jour tombe le…',
      audioReady: 'Écoutez la date puis choisissez le jour',
      audioSpeaking: 'Lecture en cours… le chrono démarrera à la fin',
      audioListening: 'À vous ! Chrono en cours',
      audioUnsupported: 'Synthèse vocale non supportée par ce navigateur.',
      replayBtn: 'Réécouter',
      hintsBtn: 'Indice Doomsday',
      newDateBtn: 'Nouvelle date',
      shortcutsText: 'Raccourcis : 0–6 (ou 7 = Dim) pour répondre · H pour les indices · Entrée pour la date suivante · R pour réécouter',
      correctHeadline: 'Correct !',
      correctDetail: (day, time) => `${day} — trouvé en ${time}.`,
      wrongHeadline: 'Incorrect',
      wrongDetail: (chosen, real, time) => `Vous avez choisi ${chosen}. La bonne réponse était ${real} (${time}).`,
      hintDisabledHeadline: 'Indices affichés',
      hintDisabledDetail: 'La réponse est désactivée pour cette date afin de ne pas fausser vos statistiques.',
      kpiTotal: 'Total tentatives',
      kpiAccuracy: 'Précision',
      kpiAvgTime: 'Temps moyen (justes)',
      kpiBestTime: 'Meilleur temps',
      kpiBestStreak: 'Meilleure série',
      chartTitle: 'Évolution récente',
      chartSubtitle: 'Temps de réponse (s) et précision glissante sur les 30 dernières tentatives.',
      chartEmpty: 'Jouez au moins 2 tentatives pour afficher la courbe de progression.',
      chartHoverHint: 'Survolez un point pour voir le détail.',
      legendOk: 'Juste',
      legendErr: 'Erreur',
      legendAcc: 'Précision (%)',
      historyTitle: 'Historique des tentatives',
      historyCount: (shown, total) => `${shown} affichée${shown > 1 ? 's' : ''} sur ${total}`,
      filterAll: 'Toutes',
      filterCorrect: 'Justes',
      filterWrong: 'Erreurs',
      noStats: 'Aucune tentative enregistrée pour ce filtre.',
      colDate: 'Date',
      colDay: 'Jour exact',
      colResult: 'Résultat',
      colTime: 'Temps',
      statusOk: 'Juste',
      statusErr: 'Erreur',
      showAllBtn: (n) => `Afficher toutes les tentatives (${n})`,
      resetTitle: 'Réinitialiser les statistiques',
      resetDesc: 'Efface l’historique local (weekdayGameStats).',
      resetBtn: 'Effacer les statistiques',
      resetConfirmPrompt: 'Confirmer la suppression ?',
      resetConfirmYes: 'Oui, effacer',
      resetConfirmNo: 'Annuler',
      hint: {
        datePrefix: 'Date',
        step1Title: 'Ancre séculaire',
        step1Line1: (c, k) => `Siècle <code>c = ${c}</code> ; on calcule <code>k = c mod 4 = ${k}</code>.`,
        step1Line2: (k, raw, anchor, name) => `Formule d'ancre : <code>(2 + 5×k) mod 7 = (2 + 5×${k}) mod 7 = ${raw} mod 7 → ${anchor} (${name})</code>.`,
        step2Title: 'Décalage annuel dans le siècle',
        conwayTitle: '2A. Méthode originale de Conway',
        odd11Title: '2B. Méthode Odd+11',
        oddStart: (y, isOdd, s1) =>
          `Départ <code>y = ${y}</code> (${isOdd ? 'impair' : 'pair'})${isOdd ? ` → +11 → <code>${s1}</code>` : ''}`,
        oddHalf: (s1, h1, isOdd, s2) =>
          `Moitié → <code>${s1}/2 = ${h1}</code> (${isOdd ? 'impair' : 'pair'})${isOdd ? ` → +11 → <code>${s2}</code>` : ''}`,
        oddMod: (s2, r, diff, comp) =>
          `Modulo 7 : <code>${s2} mod 7 = ${r}</code> ; complément à 7 : <code>7 − ${r} = ${diff} → ${comp}</code>`,
        step3Title: 'Décalage depuis l’ancre mensuelle',
        step3Base: (m, before, isJF) => `Ancre de base du mois ${m} = <code>${before}</code>${isJF ? ' (Jan/Fév)' : ''}.`,
        step3Leap: (leap, shifted, ma) =>
          `${leap ? 'Année bissextile détectée' : 'Année commune'} → ${
            shifted
              ? `ajout de 1 → <code>${ma}</code> (4 janv. / 29 févr. en année bissextile).`
              : `aucun décalage → <code>${ma}</code>.`
          }`,
        step3Delta: (day, ma, delta) => `Écart : <code>Δ = jour − ancre = ${day} − ${ma} = ${delta}</code>.`,
        step3Mod: (delta, deltaMod) => `Normalisation modulo 7 : <code>Δ mod 7 = ${delta} mod 7 = ${deltaMod}</code>.`,
        step4Title: 'Déduction du jour de la semaine',
        step4Line: (a, off, dMod, sum, wd, name) =>
          `<code>(${a} + ${off} + ${dMod}) mod 7 = ${sum} mod 7 = ${wd} → ${name}</code>`
      }
    },
    en: {
      locale: 'en-US',
      speechLang: 'en-US',
      days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      daysShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      eyebrow: 'Mini-game · Doomsday Trainer',
      title: 'What day of the week is it?',
      subtitle: 'Practice John Conway’s Doomsday algorithm mentally on random dates in Text or Audio mode.',
      tabGame: 'Trainer',
      tabStats: 'Statistics',
      modeLabel: 'Mode',
      modeText: 'Text',
      modeAudio: 'Audio',
      rangeLabel: 'Range',
      rangeClassic: 'Classic (1600–2100)',
      rangeModern: 'Modern (1900–2099)',
      promptCaption: 'What weekday is…',
      audioReady: 'Listen to the date, then pick the weekday',
      audioSpeaking: 'Speaking… timer starts when finished',
      audioListening: 'Your turn! Timer running',
      audioUnsupported: 'Speech synthesis is not supported by this browser.',
      replayBtn: 'Replay',
      hintsBtn: 'Doomsday Hints',
      newDateBtn: 'New Date',
      shortcutsText: 'Shortcuts: 0–6 (or 7 = Sun) to answer · H for hints · Enter for next date · R to replay audio',
      correctHeadline: 'Correct!',
      correctDetail: (day, time) => `${day} — solved in ${time}.`,
      wrongHeadline: 'Incorrect',
      wrongDetail: (chosen, real, time) => `You picked ${chosen}. The answer was ${real} (${time}).`,
      hintDisabledHeadline: 'Hints opened',
      hintDisabledDetail: 'Answering is disabled for this date so your statistics remain accurate.',
      kpiTotal: 'Total attempts',
      kpiAccuracy: 'Accuracy',
      kpiAvgTime: 'Avg time (correct)',
      kpiBestTime: 'Best time',
      kpiBestStreak: 'Best streak',
      chartTitle: 'Recent Trend',
      chartSubtitle: 'Response time (s) and rolling accuracy across the last 30 attempts.',
      chartEmpty: 'Complete at least 2 attempts to render the trend chart.',
      chartHoverHint: 'Hover a point to inspect details.',
      legendOk: 'Correct',
      legendErr: 'Wrong',
      legendAcc: 'Accuracy (%)',
      historyTitle: 'Recent Attempts',
      historyCount: (shown, total) => `Showing ${shown} of ${total}`,
      filterAll: 'All',
      filterCorrect: 'Correct',
      filterWrong: 'Wrong',
      noStats: 'No attempts recorded for this filter.',
      colDate: 'Date',
      colDay: 'Correct Day',
      colResult: 'Result',
      colTime: 'Time',
      statusOk: 'Correct',
      statusErr: 'Wrong',
      showAllBtn: (n) => `Show all attempts (${n})`,
      resetTitle: 'Reset Statistics',
      resetDesc: 'Clears local history (weekdayGameStats).',
      resetBtn: 'Clear Statistics',
      resetConfirmPrompt: 'Confirm deletion?',
      resetConfirmYes: 'Yes, clear',
      resetConfirmNo: 'Cancel',
      hint: {
        datePrefix: 'Date',
        step1Title: 'Century Anchor',
        step1Line1: (c, k) => `Century <code>c = ${c}</code>; compute <code>k = c mod 4 = ${k}</code>.`,
        step1Line2: (k, raw, anchor, name) => `Anchor formula: <code>(2 + 5×k) mod 7 = (2 + 5×${k}) mod 7 = ${raw} mod 7 → ${anchor} (${name})</code>.`,
        step2Title: 'Year Offset Inside the Century',
        conwayTitle: '2A. Conway’s Original Method',
        odd11Title: '2B. Odd+11 Method',
        oddStart: (y, isOdd, s1) =>
          `Start <code>y = ${y}</code> (${isOdd ? 'odd' : 'even'})${isOdd ? ` → add 11 → <code>${s1}</code>` : ''}`,
        oddHalf: (s1, h1, isOdd, s2) =>
          `Halve → <code>${s1}/2 = ${h1}</code> (${isOdd ? 'odd' : 'even'})${isOdd ? ` → add 11 → <code>${s2}</code>` : ''}`,
        oddMod: (s2, r, diff, comp) =>
          `Reduce mod 7: <code>${s2} mod 7 = ${r}</code>; 7’s complement: <code>7 − ${r} = ${diff} → ${comp}</code>`,
        step3Title: 'Days Offset from Monthly Anchor',
        step3Base: (m, before, isJF) => `Base anchor for month ${m} = <code>${before}</code>${isJF ? ' (Jan/Feb)' : ''}.`,
        step3Leap: (leap, shifted, ma) =>
          `${leap ? 'Leap year detected' : 'Common year'} → ${
            shifted
              ? `add 1 → <code>${ma}</code> (Jan 4 / Feb 29 in leap years).`
              : `no shift → <code>${ma}</code>.`
          }`,
        step3Delta: (day, ma, delta) => `Difference: <code>Δ = day − monthAnchor = ${day} − ${ma} = ${delta}</code>.`,
        step3Mod: (delta, deltaMod) => `Normalize mod 7: <code>Δ mod 7 = ${delta} mod 7 = ${deltaMod}</code>.`,
        step4Title: 'Deduce Weekday from Previous Steps',
        step4Line: (a, off, dMod, sum, wd, name) =>
          `<code>(${a} + ${off} + ${dMod}) mod 7 = ${sum} mod 7 = ${wd} → ${name}</code>`
      }
    }
  };

  // --- ÉTAT ---
  let lang = localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'fr';
  let activeTab = 'game'; // 'game' | 'stats'
  let mode = 'text'; // 'text' | 'audio'
  let dateRange = 'classic'; // 'classic' (1600-2100) | 'modern' (1900-2099)
  let statsFilter = 'all'; // 'all' | 'correct' | 'wrong'
  let showAllRows = false;

  let currentDate = null;
  let tic = 0;
  let roundLocked = false;
  let hintsOpened = false;

  // --- DOM ---
  const dom = {
    langButtons: document.querySelectorAll('.lang-btn'),
    tabGame: document.getElementById('tab-game'),
    tabStats: document.getElementById('tab-stats'),
    panelGame: document.getElementById('panel-game'),
    panelStats: document.getElementById('panel-stats'),

    modePills: document.querySelectorAll('[data-mode]'),
    rangePills: document.querySelectorAll('[data-range]'),
    filterPills: document.querySelectorAll('[data-filter]'),

    textPrompt: document.getElementById('text-prompt'),
    dateDisplay: document.getElementById('date-display'),
    audioPrompt: document.getElementById('audio-prompt'),
    audioStatus: document.getElementById('audio-status'),
    replayAudio: document.getElementById('replay-audio'),
    audioRevealedDate: document.getElementById('audio-revealed-date'),

    weekdayGrid: document.getElementById('weekday-grid'),
    btnHints: document.getElementById('btn-hints'),
    btnNewDate: document.getElementById('btn-new-date'),

    resultBanner: document.getElementById('result-banner'),
    resultIcon: document.getElementById('result-icon'),
    resultHeadline: document.getElementById('result-headline'),
    resultDetail: document.getElementById('result-detail'),
    shortcutsStrip: document.getElementById('shortcuts-strip'),
    hintsView: document.getElementById('hints-view'),

    // Stats
    kpiTotal: document.getElementById('kpi-total'),
    kpiAccuracy: document.getElementById('kpi-accuracy'),
    kpiAvgTime: document.getElementById('kpi-avg-time'),
    kpiBestTime: document.getElementById('kpi-best-time'),
    kpiBestStreak: document.getElementById('kpi-best-streak'),
    chartContainer: document.getElementById('chart-container'),
    chartTooltip: document.getElementById('chart-tooltip'),
    historyCountLabel: document.getElementById('history-count-label'),
    tableEmpty: document.getElementById('table-empty'),
    tableWrap: document.getElementById('table-wrap'),
    statsTableBody: document.getElementById('stats-table-body'),
    showMoreWrap: document.getElementById('show-more-wrap'),
    btnShowMore: document.getElementById('btn-show-more'),

    resetTrigger: document.getElementById('reset-trigger'),
    resetConfirmBar: document.getElementById('reset-confirm-bar'),
    resetConfirm: document.getElementById('reset-confirm'),
    resetCancel: document.getElementById('reset-cancel')
  };

  const t = () => I18N[lang];

  // --- MATHÉMATIQUES DOOMSDAY (CONWAY + ODD+11) ---

  const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const mod7 = (n) => ((n % 7) + 7) % 7;

  function centuryAnchorFor(year) {
    const c = Math.floor(year / 100);
    const k = c % 4;
    const anchor = mod7(2 + 5 * k);
    return { c, k, anchor, anchorName: t().days[anchor] };
  }

  function conwayYearOffset(y) {
    const a = Math.floor(y / 12);
    const b = y % 12;
    const c = Math.floor(b / 4);
    const d = mod7(a + b + c);
    return { a, b, c, d };
  }

  function odd11YearOffset(y) {
    const start = y;
    const step1Odd = start % 2 !== 0;
    const s1 = step1Odd ? start + 11 : start;
    const h1 = s1 / 2;
    const step2Odd = h1 % 2 !== 0;
    const s2 = step2Odd ? h1 + 11 : h1;
    const r = mod7(s2);
    const comp = mod7(7 - r);
    return { start, step1Odd, s1, h1, step2Odd, s2, r, comp };
  }

  // --- FORMATAGE ---

  function formatDateLong(date) {
    return date.toLocaleDateString(t().locale, {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }

  function formatDateShort(date) {
    return date.toLocaleDateString(t().locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  function formatElapsedTime(ms) {
    if (!Number.isFinite(ms) || ms < 0) return '0.0s';
    if (ms < 60000) {
      return `${(ms / 1000).toFixed(1)}s`;
    }
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const hPart = hours > 0 ? `${hours}h ` : '';
    const mPart = minutes > 0 ? `${minutes}m ` : '';
    return `${hPart}${mPart}${seconds.toString().padStart(2, '0')}s`;
  }

  // --- PERSISTANCE (localStorage["weekdayGameStats"] FORMAT EXACT) ---

  function loadStats() {
    try {
      const raw = localStorage.getItem(STATS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveStat(time, correct) {
    const stats = loadStats();
    stats.push({
      recordDate: Date.now(),
      date: currentDate.toISOString(),
      correct: Boolean(correct),
      time: Math.max(0, Math.round(time))
    });
    try {
      localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    } catch (e) {
      console.warn('Impossible de sauvegarder weekdayGameStats :', e);
    }
  }

  // --- TRADUCTION UI ---

  function renderWeekdayButtons(preserveState = false) {
    const dict = t();
    const existing = dom.weekdayGrid.querySelectorAll('.day-btn');
    if (preserveState && existing.length === 7) {
      existing.forEach((btn, idx) => {
        const labelEl = btn.querySelector('.day-label');
        if (labelEl) labelEl.textContent = dict.days[idx];
      });
      return;
    }

    dom.weekdayGrid.innerHTML = '';
    dict.days.forEach((dayName, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'day-btn';
      btn.dataset.day = String(idx);
      btn.disabled = roundLocked;
      btn.innerHTML = `<span class="day-num">${idx}</span><span class="day-label">${dayName}</span>`;
      btn.addEventListener('click', () => handleAnswer(idx));
      dom.weekdayGrid.appendChild(btn);
    });
  }

  function applyTranslations() {
    const dict = t();
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (dict[key] && typeof dict[key] === 'string') {
        el.textContent = dict[key];
      }
    });

    dom.shortcutsStrip.textContent = dict.shortcutsText;
    dom.langButtons.forEach((b) => b.classList.toggle('active', b.dataset.lang === lang));

    renderWeekdayButtons(true);

    if (currentDate) {
      const formatted = formatDateLong(currentDate);
      dom.dateDisplay.textContent = formatted;
      if (!dom.audioRevealedDate.hidden) {
        dom.audioRevealedDate.textContent = formatted;
      }
      if (hintsOpened) {
        renderHintsMarkup();
      }
    }

    if (activeTab === 'stats') {
      renderStats();
    }
  }

  // --- SYNTHÈSE VOCALE (MODE AUDIO) ---

  function stopSpeech() {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    dom.replayAudio.classList.remove('speaking');
  }

  function sayDate() {
    if (!currentDate) return;
    if (!('speechSynthesis' in window)) {
      dom.audioStatus.textContent = t().audioUnsupported;
      dom.audioRevealedDate.textContent = formatDateLong(currentDate);
      dom.audioRevealedDate.hidden = false;
      tic = Date.now();
      return;
    }

    stopSpeech();
    const utterance = new SpeechSynthesisUtterance(formatDateLong(currentDate));
    utterance.lang = t().speechLang;

    utterance.onstart = () => {
      dom.replayAudio.classList.add('speaking');
      dom.audioStatus.textContent = t().audioSpeaking;
    };
    utterance.onend = () => {
      dom.replayAudio.classList.remove('speaking');
      dom.audioStatus.textContent = t().audioListening;
      if (!roundLocked) {
        tic = Date.now();
      }
    };
    utterance.onerror = () => {
      dom.replayAudio.classList.remove('speaking');
      dom.audioStatus.textContent = t().audioReady;
      if (!tic) tic = Date.now();
    };

    // Fallback tic in case user answers before speech completes
    if (!tic) tic = Date.now();
    window.speechSynthesis.speak(utterance);
  }

  // --- LOGIQUE DE JEU ---

  function generateRandomDate() {
    const year =
      dateRange === 'modern'
        ? 1900 + Math.floor(Math.random() * 200) // 1900..2099
        : 1600 + Math.floor(Math.random() * 501); // 1600..2100
    const month = Math.floor(Math.random() * 12);
    const maxDay = new Date(year, month + 1, 0).getDate();
    const day = Math.floor(Math.random() * maxDay) + 1;
    return new Date(year, month, day);
  }

  function newDate(shouldSpeak = true) {
    stopSpeech();
    currentDate = generateRandomDate();
    roundLocked = false;
    hintsOpened = false;
    tic = 0;

    dom.resultBanner.hidden = true;
    dom.resultBanner.className = 'result-banner';
    dom.hintsView.hidden = true;
    dom.hintsView.innerHTML = '';

    renderWeekdayButtons();

    if (mode === 'text') {
      dom.textPrompt.hidden = false;
      dom.audioPrompt.hidden = true;
      dom.dateDisplay.textContent = formatDateLong(currentDate);
      tic = Date.now();
    } else {
      dom.textPrompt.hidden = true;
      dom.audioPrompt.hidden = false;
      dom.audioRevealedDate.hidden = true;
      dom.audioRevealedDate.textContent = '';
      dom.audioStatus.textContent = t().audioReady;
      tic = Date.now();
      if (shouldSpeak) {
        sayDate();
      }
    }
  }

  function setDayButtonsDisabled(disabled) {
    dom.weekdayGrid.querySelectorAll('.day-btn').forEach((btn) => {
      btn.disabled = disabled;
    });
  }

  function handleAnswer(selectedDay) {
    if (roundLocked || !currentDate) return;
    roundLocked = true;
    stopSpeech();

    const toc = Date.now();
    const elapsedTime = Math.max(0, toc - (tic || toc));
    const realDay = currentDate.getDay();
    const isCorrect = selectedDay === realDay;
    const dict = t();

    setDayButtonsDisabled(true);

    const chosenBtn = dom.weekdayGrid.querySelector(`[data-day="${selectedDay}"]`);
    const trueBtn = dom.weekdayGrid.querySelector(`[data-day="${realDay}"]`);

    if (isCorrect) {
      if (chosenBtn) chosenBtn.classList.add('is-correct');
      dom.resultBanner.className = 'result-banner is-success';
      dom.resultIcon.textContent = '✓';
      dom.resultHeadline.textContent = dict.correctHeadline;
      dom.resultDetail.textContent = dict.correctDetail(dict.days[realDay], formatElapsedTime(elapsedTime));
    } else {
      if (chosenBtn) chosenBtn.classList.add('is-wrong');
      if (trueBtn) trueBtn.classList.add('is-reveal-true');
      dom.resultBanner.className = 'result-banner is-error';
      dom.resultIcon.textContent = '✕';
      dom.resultHeadline.textContent = dict.wrongHeadline;
      dom.resultDetail.textContent = dict.wrongDetail(
        dict.days[selectedDay],
        dict.days[realDay],
        formatElapsedTime(elapsedTime)
      );
    }

    if (mode === 'audio') {
      dom.audioRevealedDate.textContent = formatDateLong(currentDate);
      dom.audioRevealedDate.hidden = false;
    }

    dom.resultBanner.hidden = false;
    saveStat(elapsedTime, isCorrect);
  }

  // --- INDICES DOOMSDAY (4 ÉTAPES COMPLÈTES) ---

  function renderHintsMarkup() {
    if (!currentDate) return;
    const dict = t();
    const h = dict.hint;

    const day = currentDate.getDate();
    const month = currentDate.getMonth() + 1;
    const year = currentDate.getFullYear();

    // 1. Century Anchor
    const { c, k, anchor, anchorName } = centuryAnchorFor(year);

    // 2. Year Offset (Conway & Odd+11)
    const y = year % 100;
    const con = conwayYearOffset(y);
    const odd = odd11YearOffset(y);
    console.assert(con.d === odd.comp, 'Conway and Odd+11 year offsets mismatch');
    const yearOffset = con.d;

    // 3. Monthly Anchor & Delta
    const before = MONTH_ANCHORS[month];
    const leap = isLeap(year);
    const isJanFeb = month === 1 || month === 2;
    const shifted = leap && isJanFeb;
    const monthAnchor = shifted ? before + 1 : before;
    const delta = day - monthAnchor;
    const deltaMod = mod7(delta);

    // 4. Final Weekday
    const sum = anchor + yearOffset + deltaMod;
    const weekday = mod7(sum);
    const weekdayName = dict.days[weekday];

    dom.hintsView.innerHTML = `
      <div class="hint-container">
        <h3 class="hint-header-date">${h.datePrefix} : ${formatDateLong(currentDate)}</h3>

        <div class="hint-step">
          <h4><span class="step-number">1</span>${h.step1Title} → ${anchor} (${anchorName})</h4>
          <div class="step-content">
            <p>${h.step1Line1(c, k)}</p>
            <p>${h.step1Line2(k, 2 + 5 * k, anchor, anchorName)}</p>
          </div>
        </div>

        <div class="hint-step">
          <h4><span class="step-number">2</span>${h.step2Title} → ${yearOffset}</h4>
          <div class="step-content">
            <div class="methods-comparison">
              <div class="method-box">
                <h5>${h.conwayTitle}</h5>
                <p><code>a = ⌊y/12⌋ = ⌊${y}/12⌋ = ${con.a}</code></p>
                <p><code>b = y mod 12 = ${y} mod 12 = ${con.b}</code></p>
                <p><code>c = ⌊b/4⌋ = ⌊${con.b}/4⌋ = ${con.c}</code></p>
                <p><code>d = (a + b + c) mod 7 = (${con.a} + ${con.b} + ${con.c}) mod 7 = ${con.a + con.b + con.c} mod 7 → ${con.d}</code></p>
              </div>
              <div class="method-box">
                <h5>${h.odd11Title}</h5>
                <p>${h.oddStart(odd.start, odd.step1Odd, odd.s1)}</p>
                <p>${h.oddHalf(odd.s1, odd.h1, odd.step2Odd, odd.s2)}</p>
                <p>${h.oddMod(odd.s2, odd.r, 7 - odd.r, odd.comp)}</p>
              </div>
            </div>
          </div>
        </div>

        <div class="hint-step">
          <h4><span class="step-number">3</span>${h.step3Title} → ${deltaMod}</h4>
          <div class="step-content">
            <p>${h.step3Base(month, before, isJanFeb)}</p>
            <p>${h.step3Leap(leap, shifted, monthAnchor)}</p>
            <p>${h.step3Delta(day, monthAnchor, delta)}</p>
            <p>${h.step3Mod(delta, deltaMod)}</p>
          </div>
        </div>

        <div class="hint-step">
          <h4><span class="step-number">4</span>${h.step4Title} → ${weekdayName}</h4>
          <div class="step-content">
            <div class="final-result-box">
              ${h.step4Line(anchor, yearOffset, deltaMod, sum, weekday, weekdayName)}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function showHints() {
    if (!currentDate) return;
    const wasUnlocked = !roundLocked;
    roundLocked = true;
    hintsOpened = true;
    stopSpeech();
    setDayButtonsDisabled(true);

    if (mode === 'audio') {
      dom.audioRevealedDate.textContent = formatDateLong(currentDate);
      dom.audioRevealedDate.hidden = false;
    }

    if (wasUnlocked) {
      dom.resultBanner.className = 'result-banner is-hint';
      dom.resultIcon.textContent = '💡';
      dom.resultHeadline.textContent = t().hintDisabledHeadline;
      dom.resultDetail.textContent = t().hintDisabledDetail;
      dom.resultBanner.hidden = false;
    }

    renderHintsMarkup();
    dom.hintsView.hidden = false;
    dom.hintsView.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // --- STATISTIQUES & GRAPHIQUE SVG ---

  function computeKpis(stats) {
    const total = stats.length;
    const correctItems = stats.filter((s) => s.correct);
    const accuracy = total > 0 ? Math.round((correctItems.length / total) * 100) : null;

    const validCorrectTimes = correctItems
      .map((s) => s.time)
      .filter((ms) => Number.isFinite(ms) && ms >= 0);

    const avgTime =
      validCorrectTimes.length > 0
        ? validCorrectTimes.reduce((a, b) => a + b, 0) / validCorrectTimes.length
        : null;

    const bestTime =
      validCorrectTimes.length > 0 ? Math.min(...validCorrectTimes) : null;

    let bestStreak = 0;
    let run = 0;
    for (const s of stats) {
      if (s.correct) {
        run += 1;
        if (run > bestStreak) bestStreak = run;
      } else {
        run = 0;
      }
    }

    return { total, accuracy, avgTime, bestTime, bestStreak };
  }

  function renderTrendChart(stats) {
    const dict = t();
    dom.chartTooltip.textContent = '';

    if (stats.length < 2) {
      dom.chartContainer.innerHTML = `<div class="empty-state">${dict.chartEmpty}</div>`;
      return;
    }

    const recent = stats.slice(-30);
    const W = 760;
    const H = 220;
    const pad = { top: 18, right: 44, bottom: 28, left: 46 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    const timesSec = recent.map((s) => Math.max(0.1, (Number(s.time) || 0) / 1000));
    const maxSec = Math.max(5, Math.ceil(Math.max(...timesSec) * 1.15));

    // Rolling accuracy over last 5 attempts
    const rollingAcc = recent.map((_, idx) => {
      const start = Math.max(0, idx - 4);
      const slice = recent.slice(start, idx + 1);
      const ok = slice.filter((x) => x.correct).length;
      return (ok / slice.length) * 100;
    });

    const xFor = (i) =>
      recent.length === 1
        ? pad.left + plotW / 2
        : pad.left + (i / (recent.length - 1)) * plotW;
    const yTime = (sec) => pad.top + plotH - (sec / maxSec) * plotH;
    const yAcc = (pct) => pad.top + plotH - (pct / 100) * plotH;

    const timePath = timesSec
      .map((sec, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yTime(sec).toFixed(1)}`)
      .join(' ');

    const areaPath =
      `${timePath} L ${xFor(recent.length - 1).toFixed(1)} ${(pad.top + plotH).toFixed(1)} L ${xFor(0).toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`;

    const accPath = rollingAcc
      .map((pct, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yAcc(pct).toFixed(1)}`)
      .join(' ');

    // Horizontal grid ticks (4 steps)
    let gridSvg = '';
    for (let g = 0; g <= 4; g++) {
      const ratio = g / 4;
      const y = (pad.top + plotH * (1 - ratio)).toFixed(1);
      const secVal = Math.round(maxSec * ratio);
      const pctVal = Math.round(100 * ratio);
      gridSvg += `
        <line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="var(--border, #e2e8f0)" stroke-width="1" />
        <text x="${pad.left - 8}" y="${Number(y) + 4}" text-anchor="end" font-size="11" fill="var(--text-muted, #64748b)" font-family="var(--font-mono, monospace)">${secVal}s</text>
        <text x="${W - pad.right + 8}" y="${Number(y) + 4}" text-anchor="start" font-size="11" fill="var(--teal, #0d9488)" font-family="var(--font-mono, monospace)">${pctVal}%</text>
      `;
    }

    const pointsSvg = recent
      .map((item, i) => {
        const cx = xFor(i).toFixed(1);
        const cy = yTime(timesSec[i]).toFixed(1);
        const fill = item.correct ? 'var(--success, #16a34a)' : 'var(--danger, #dc2626)';
        const dt = new Date(item.date);
        const label = `${formatDateShort(dt)} · ${dict.days[dt.getDay()]} · ${item.correct ? dict.statusOk : dict.statusErr} · ${formatElapsedTime(item.time)}`;
        return `<circle class="chart-dot" data-info="${label.replace(/"/g, '&quot;')}" cx="${cx}" cy="${cy}" r="5" fill="${fill}" stroke="var(--bg-elevated, #ffffff)" stroke-width="2" style="cursor:pointer"><title>${label}</title></circle>`;
      })
      .join('');

    dom.chartContainer.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${dict.chartTitle}">
        <defs>
          <linearGradient id="timeAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--accent, #2563eb)" stop-opacity="0.22" />
            <stop offset="100%" stop-color="var(--accent, #2563eb)" stop-opacity="0.01" />
          </linearGradient>
        </defs>
        ${gridSvg}
        <path d="${areaPath}" fill="url(#timeAreaGrad)" />
        <path d="${timePath}" fill="none" stroke="var(--accent, #2563eb)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" />
        <path d="${accPath}" fill="none" stroke="var(--teal, #0d9488)" stroke-width="2" stroke-dasharray="5 4" stroke-linejoin="round" />
        ${pointsSvg}
      </svg>
    `;

    dom.chartTooltip.textContent = dict.chartHoverHint;
    dom.chartContainer.querySelectorAll('.chart-dot').forEach((dot) => {
      dot.addEventListener('mouseenter', () => {
        dom.chartTooltip.textContent = dot.getAttribute('data-info') || '';
      });
      dot.addEventListener('focus', () => {
        dom.chartTooltip.textContent = dot.getAttribute('data-info') || '';
      });
    });
  }

  function renderStats() {
    const stats = loadStats();
    const dict = t();
    const kpi = computeKpis(stats);

    dom.kpiTotal.textContent = String(kpi.total);
    dom.kpiAccuracy.textContent = kpi.accuracy === null ? '—' : `${kpi.accuracy} %`;
    dom.kpiAvgTime.textContent = kpi.avgTime === null ? '—' : formatElapsedTime(kpi.avgTime);
    dom.kpiBestTime.textContent = kpi.bestTime === null ? '—' : formatElapsedTime(kpi.bestTime);
    dom.kpiBestStreak.textContent = String(kpi.bestStreak);

    renderTrendChart(stats);

    // Filter & sort newest first
    let filtered = stats.slice().reverse();
    if (statsFilter === 'correct') {
      filtered = filtered.filter((s) => s.correct);
    } else if (statsFilter === 'wrong') {
      filtered = filtered.filter((s) => !s.correct);
    }

    if (filtered.length === 0) {
      dom.tableEmpty.hidden = false;
      dom.tableWrap.hidden = true;
      dom.showMoreWrap.hidden = true;
      dom.historyCountLabel.textContent = '';
      dom.statsTableBody.innerHTML = '';
      return;
    }

    dom.tableEmpty.hidden = true;
    dom.tableWrap.hidden = false;

    const limit = showAllRows ? filtered.length : 40;
    const visible = filtered.slice(0, limit);
    dom.historyCountLabel.textContent = dict.historyCount(visible.length, filtered.length);

    if (filtered.length > limit) {
      dom.showMoreWrap.hidden = false;
      dom.btnShowMore.textContent = dict.showAllBtn(filtered.length);
    } else {
      dom.showMoreWrap.hidden = true;
    }

    const fragment = document.createDocumentFragment();
    visible.forEach((stat) => {
      const tr = document.createElement('tr');
      const d = new Date(stat.date);

      const tdDate = document.createElement('td');
      tdDate.textContent = formatDateLong(d);

      const tdDay = document.createElement('td');
      tdDay.textContent = dict.days[d.getDay()];

      const tdRes = document.createElement('td');
      const pill = document.createElement('span');
      pill.className = `status-pill ${stat.correct ? 'ok' : 'err'}`;
      pill.textContent = stat.correct ? `✓ ${dict.statusOk}` : `✕ ${dict.statusErr}`;
      tdRes.appendChild(pill);

      const tdTime = document.createElement('td');
      tdTime.className = 'num';
      tdTime.textContent = formatElapsedTime(stat.time);

      tr.append(tdDate, tdDay, tdRes, tdTime);
      fragment.appendChild(tr);
    });

    dom.statsTableBody.innerHTML = '';
    dom.statsTableBody.appendChild(fragment);
  }

  // --- NAVIGATION & ÉVÉNEMENTS ---

  function switchTab(tab) {
    activeTab = tab;
    const isGame = tab === 'game';

    dom.tabGame.classList.toggle('active', isGame);
    dom.tabGame.setAttribute('aria-selected', String(isGame));
    dom.tabStats.classList.toggle('active', !isGame);
    dom.tabStats.setAttribute('aria-selected', String(!isGame));

    dom.panelGame.hidden = !isGame;
    dom.panelGame.classList.toggle('active', isGame);
    dom.panelStats.hidden = isGame;
    dom.panelStats.classList.toggle('active', !isGame);

    if (!isGame) {
      stopSpeech();
      dom.resetConfirmBar.hidden = true;
      dom.resetTrigger.hidden = false;
      renderStats();
    }
  }

  function bindEvents() {
    dom.langButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextLang = btn.dataset.lang;
        if (nextLang === lang) return;
        lang = nextLang;
        try {
          localStorage.setItem(LANG_KEY, lang);
        } catch {
          // ignore
        }
        applyTranslations();
      });
    });

    dom.tabGame.addEventListener('click', () => switchTab('game'));
    dom.tabStats.addEventListener('click', () => switchTab('stats'));

    dom.modePills.forEach((pill) => {
      pill.addEventListener('click', () => {
        if (mode === pill.dataset.mode) return;
        mode = pill.dataset.mode;
        dom.modePills.forEach((p) => p.classList.toggle('active', p === pill));
        newDate(true);
      });
    });

    dom.rangePills.forEach((pill) => {
      pill.addEventListener('click', () => {
        if (dateRange === pill.dataset.range) return;
        dateRange = pill.dataset.range;
        dom.rangePills.forEach((p) => p.classList.toggle('active', p === pill));
        newDate(true);
      });
    });

    dom.filterPills.forEach((pill) => {
      pill.addEventListener('click', () => {
        statsFilter = pill.dataset.filter;
        showAllRows = false;
        dom.filterPills.forEach((p) => p.classList.toggle('active', p === pill));
        renderStats();
      });
    });

    dom.replayAudio.addEventListener('click', sayDate);
    dom.btnHints.addEventListener('click', showHints);
    dom.btnNewDate.addEventListener('click', () => newDate(true));

    dom.btnShowMore.addEventListener('click', () => {
      showAllRows = true;
      renderStats();
    });

    dom.resetTrigger.addEventListener('click', () => {
      dom.resetTrigger.hidden = true;
      dom.resetConfirmBar.hidden = false;
    });

    dom.resetCancel.addEventListener('click', () => {
      dom.resetConfirmBar.hidden = true;
      dom.resetTrigger.hidden = false;
    });

    dom.resetConfirm.addEventListener('click', () => {
      localStorage.removeItem(STATS_KEY);
      dom.resetConfirmBar.hidden = true;
      dom.resetTrigger.hidden = false;
      renderStats();
    });

    // Keyboard shortcuts: 0-6 (and 7 = Sunday), Enter = new date, H = hints, R = replay audio
    document.addEventListener('keydown', (e) => {
      if (activeTab !== 'game') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key >= '0' && e.key <= '6') {
        e.preventDefault();
        handleAnswer(Number(e.key));
      } else if (e.key === '7') {
        e.preventDefault();
        handleAnswer(0);
      } else if (e.key === 'Enter') {
        if (document.activeElement !== dom.btnNewDate) {
          e.preventDefault();
          newDate(true);
        }
      } else if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        showHints();
      } else if ((e.key === 'r' || e.key === 'R') && mode === 'audio') {
        e.preventDefault();
        sayDate();
      }
    });
  }

  // --- INITIALISATION ---
  bindEvents();
  applyTranslations();
  newDate(false);
})();
