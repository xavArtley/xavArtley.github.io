import { showToast } from '../assets/js/layout.js';

const TYPE_META = {
  article: { label: 'Revue', badgeClass: 'badge-accent' },
  inproceedings: { label: 'Conférence', badgeClass: 'badge-teal' },
  phdthesis: { label: 'Thèse', badgeClass: 'badge-warning' },
  software: { label: 'Logiciel', badgeClass: 'badge-success' },
};

const state = {
  items: [],
  query: '',
  type: 'all',
  year: 'all',
  topic: 'all',
  openBibtex: new Set(),
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatAuthorShort(fullName) {
  const parts = fullName.split(',');
  if (parts.length < 2) return fullName;
  const last = parts[0].trim();
  const firstPart = parts[1].trim();
  const initials = firstPart
    .split(/(\s+|-)/)
    .map((tok) => {
      if (tok === '-' || /^\s+$/.test(tok)) return tok === '-' ? '-' : ' ';
      const clean = tok.trim();
      if (!clean) return '';
      return `${clean.charAt(0)}.`;
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
  return `${last}, ${initials}`;
}

function renderAuthors(authors) {
  return authors
    .map((raw) => {
      const formatted = formatAuthorShort(raw);
      const isSelf = /^Artusi,/i.test(raw.trim());
      return isSelf
        ? `<strong class="pub-author-self">${escapeHtml(formatted)}</strong>`
        : escapeHtml(formatted);
    })
    .join(', ');
}

function matchesFilters(item) {
  if (state.type !== 'all' && item.type !== state.type) return false;
  if (state.year !== 'all' && String(item.year) !== state.year) return false;
  if (state.topic !== 'all' && !(item.topics || []).includes(state.topic)) return false;

  if (state.query.trim()) {
    const q = state.query
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const haystack = [
      item.title,
      (item.authors || []).join(' '),
      item.venue,
      item.details,
      item.year,
      item.doi,
      item.key,
      (item.topics || []).join(' '),
    ]
      .join(' ')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    return q.split(/\s+/).every((word) => haystack.includes(word));
  }
  return true;
}

function populateYearSelect() {
  const select = document.getElementById('pub-year-select');
  if (!select) return;
  const years = [...new Set(state.items.map((i) => i.year))].sort((a, b) => b - a);
  select.innerHTML =
    `<option value="all">Toutes les années</option>` +
    years.map((y) => `<option value="${y}">${y}</option>`).join('');
}

function populateTopics() {
  const container = document.getElementById('pub-topics-list');
  if (!container) return;

  const freq = new Map();
  state.items.forEach((item) => {
    (item.topics || []).forEach((t) => freq.set(t, (freq.get(t) || 0) + 1));
  });
  const sorted = [...freq.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr'));

  container.innerHTML =
    `<span class="pub-topic-label">Thèmes :</span>` +
    `<button type="button" class="topic-chip${state.topic === 'all' ? ' active' : ''}" data-topic="all">Tous</button>` +
    sorted
      .map(
        ([topic, count]) =>
          `<button type="button" class="topic-chip${state.topic === topic ? ' active' : ''}" data-topic="${escapeHtml(topic)}">${escapeHtml(topic)} (${count})</button>`
      )
      .join('');
}

function updateTypeCounts() {
  const counts = {
    all: state.items.length,
    article: 0,
    inproceedings: 0,
    phdthesis: 0,
    software: 0,
  };
  state.items.forEach((item) => {
    if (counts[item.type] !== undefined) counts[item.type] += 1;
  });

  document.querySelectorAll('[data-type-pill]').forEach((btn) => {
    const type = btn.dataset.typePill;
    const countEl = btn.querySelector('.pub-count-pill');
    if (countEl && counts[type] !== undefined) {
      countEl.textContent = `(${counts[type]})`;
    }
    btn.classList.toggle('active', state.type === type);
    btn.setAttribute('aria-pressed', String(state.type === type));
  });
}

function renderCard(item) {
  const meta = TYPE_META[item.type] || { label: item.type, badgeClass: '' };
  const isOpen = state.openBibtex.has(item.key);
  const links = [];

  if (item.doi) {
    links.push(
      `<a class="btn btn-secondary btn-sm" href="https://doi.org/${encodeURIComponent(item.doi)}" target="_blank" rel="noopener noreferrer">DOI ↗</a>`
    );
  }
  if (item.hal) {
    links.push(
      `<a class="btn btn-secondary btn-sm" href="${escapeHtml(item.hal)}" target="_blank" rel="noopener noreferrer">HAL ↗</a>`
    );
  }
  if (item.pdf) {
    links.push(
      `<a class="btn btn-primary btn-sm" href="${escapeHtml(item.pdf)}" target="_blank" rel="noopener noreferrer">PDF ↗</a>`
    );
  }
  if (item.type === 'phdthesis' && item.url) {
    links.push(
      `<a class="btn btn-secondary btn-sm" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">Theses.fr ↗</a>`
    );
  }
  if (item.type === 'software' && item.url) {
    links.push(
      `<a class="btn btn-secondary btn-sm" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>`
    );
  }

  links.push(
    `<button type="button" class="btn btn-ghost btn-sm" data-toggle-bibtex="${escapeHtml(item.key)}" aria-expanded="${isOpen}">BibTeX ${isOpen ? '▴' : '▾'}</button>`
  );

  const topicBadges = (item.topics || [])
    .map(
      (t) =>
        `<button type="button" class="topic-chip${state.topic === t ? ' active' : ''}" data-topic="${escapeHtml(t)}">${escapeHtml(t)}</button>`
    )
    .join('');

  return `
    <article class="pub-card" id="pub-${escapeHtml(item.key)}">
      <div class="pub-card-top">
        <div class="pub-card-meta-left">
          <span class="badge ${meta.badgeClass}">${meta.label}</span>
          <span class="badge">${item.year}</span>
        </div>
        <span class="pub-card-key">${escapeHtml(item.key)}</span>
      </div>

      <h3 class="pub-card-title">${escapeHtml(item.title)}</h3>
      <p class="pub-card-authors">${renderAuthors(item.authors || [])}</p>
      <p class="pub-card-venue">
        <em>${escapeHtml(item.venue)}</em>${item.details ? ` · ${escapeHtml(item.details)}` : ''}
      </p>

      <div class="pub-card-bottom">
        <div class="pub-links">${links.join('')}</div>
        <div class="pub-card-topics">${topicBadges}</div>
      </div>

      <div class="pub-bibtex-panel" data-bibtex-panel="${escapeHtml(item.key)}" ${isOpen ? '' : 'hidden'}>
        <div class="pub-bibtex-bar">
          <span class="pub-bibtex-label">Citation BibTeX</span>
          <button type="button" class="btn btn-secondary btn-sm" data-copy-bibtex="${escapeHtml(item.key)}">
            Copier BibTeX
          </button>
        </div>
        <pre><code>${escapeHtml(item.bibtex)}</code></pre>
      </div>
    </article>
  `;
}

function renderList() {
  const listEl = document.getElementById('pub-list-root');
  const summaryEl = document.getElementById('pub-results-count');
  const resetBtn = document.getElementById('pub-reset-btn');
  if (!listEl) return;

  const filtered = state.items
    .filter(matchesFilters)
    .sort((a, b) => b.year - a.year || String(b.month || '').localeCompare(String(a.month || '')));

  const hasFilters =
    state.query.trim() !== '' || state.type !== 'all' || state.year !== 'all' || state.topic !== 'all';

  if (summaryEl) {
    summaryEl.textContent = `${filtered.length} référence${filtered.length > 1 ? 's' : ''} affichée${filtered.length > 1 ? 's' : ''} sur ${state.items.length}`;
  }
  if (resetBtn) {
    resetBtn.classList.toggle('hidden', !hasFilters);
  }

  updateTypeCounts();
  populateTopics();

  if (filtered.length === 0) {
    listEl.innerHTML = `
      <div class="pub-empty">
        <p style="font-weight: 600; color: var(--text); margin-bottom: 0.4rem;">Aucune publication ne correspond à ces critères.</p>
        <p style="font-size: 0.88rem; margin-bottom: 1rem;">Essayez d'élargir votre recherche ou de réinitialiser les filtres actifs.</p>
        <button type="button" class="btn btn-secondary btn-sm" data-reset-filters>Réinitialiser les filtres</button>
      </div>
    `;
    return;
  }

  // Group by year (newest first)
  const grouped = new Map();
  filtered.forEach((item) => {
    const key = item.type === 'software' ? 'Logiciel (Open Source)' : String(item.year);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(item);
  });

  // Put numeric years descending, Software section at bottom unless filtered specifically to software
  const groupKeys = [...grouped.keys()].sort((a, b) => {
    const aNum = Number(a);
    const bNum = Number(b);
    if (!Number.isNaN(aNum) && !Number.isNaN(bNum)) return bNum - aNum;
    if (Number.isNaN(aNum)) return 1;
    return -1;
  });

  listEl.innerHTML = groupKeys
    .map(
      (groupLabel) => `
      <section class="pub-year-group" aria-label="${escapeHtml(groupLabel)}">
        <div class="pub-year-heading">
          <h2 class="pub-year-label">${escapeHtml(groupLabel)}</h2>
          <span class="pub-year-line" aria-hidden="true"></span>
        </div>
        <div class="pub-list">
          ${grouped.get(groupLabel).map(renderCard).join('')}
        </div>
      </section>
    `
    )
    .join('');
}

function resetFilters() {
  state.query = '';
  state.type = 'all';
  state.year = 'all';
  state.topic = 'all';
  const searchInput = document.getElementById('pub-search');
  const yearSelect = document.getElementById('pub-year-select');
  if (searchInput) searchInput.value = '';
  if (yearSelect) yearSelect.value = 'all';
  renderList();
}

async function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  ta.remove();
}

function wireEvents() {
  const searchInput = document.getElementById('pub-search');
  const yearSelect = document.getElementById('pub-year-select');
  const resetBtn = document.getElementById('pub-reset-btn');

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.query = e.target.value;
      renderList();
    });
  }

  if (yearSelect) {
    yearSelect.addEventListener('change', (e) => {
      state.year = e.target.value;
      renderList();
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', resetFilters);
  }

  document.addEventListener('click', async (e) => {
    const typeBtn = e.target.closest('[data-type-pill]');
    if (typeBtn) {
      state.type = typeBtn.dataset.typePill;
      renderList();
      return;
    }

    const topicBtn = e.target.closest('[data-topic]');
    if (topicBtn) {
      const clicked = topicBtn.dataset.topic;
      state.topic = state.topic === clicked && clicked !== 'all' ? 'all' : clicked;
      renderList();
      return;
    }

    const resetInline = e.target.closest('[data-reset-filters]');
    if (resetInline) {
      resetFilters();
      return;
    }

    const bibToggle = e.target.closest('[data-toggle-bibtex]');
    if (bibToggle) {
      const key = bibToggle.dataset.toggleBibtex;
      if (state.openBibtex.has(key)) {
        state.openBibtex.delete(key);
      } else {
        state.openBibtex.add(key);
      }
      renderList();
      return;
    }

    const copyBtn = e.target.closest('[data-copy-bibtex]');
    if (copyBtn) {
      const key = copyBtn.dataset.copyBibtex;
      const item = state.items.find((i) => i.key === key);
      if (!item) return;
      try {
        await copyText(item.bibtex);
        const orig = copyBtn.textContent;
        copyBtn.textContent = 'Copié ✓';
        showToast(`Citation BibTeX (${key}) copiée`, 'success');
        setTimeout(() => {
          copyBtn.textContent = orig;
        }, 1600);
      } catch {
        showToast('Impossible de copier automatiquement le BibTeX.', 'error');
      }
    }
  });
}

async function init() {
  wireEvents();
  const listEl = document.getElementById('pub-list-root');
  try {
    const res = await fetch('./publications.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.items = await res.json();
    populateYearSelect();
    renderList();
  } catch (err) {
    if (listEl) {
      listEl.innerHTML = `
        <div class="pub-empty">
          <p style="font-weight: 600; color: var(--text);">Impossible de charger <code>publications.json</code>.</p>
          <p style="font-size: 0.86rem;">Servez le site via un serveur HTTP local ou téléchargez directement le fichier <a href="../about/publications.bib">publications.bib</a>.</p>
        </div>
      `;
    }
    console.error('Publications load error:', err);
  }
}

init();
