/**
 * Shared Site Shell — Sticky Glassmorphic Navigation, Applications Dropdown,
 * Mobile Drawer, Light/Dark Theme Toggle & Footer.
 *
 * Contract:
 *   <body data-root="." data-page="home|cv|publications|flashcards|apps|nutrition|flag|weekday">
 *     <div id="site-header"></div>
 *     <main class="page-main container">...</main>
 *     <div id="site-footer"></div>
 *   </body>
 */

const THEME_KEY = 'site_theme';

const APPS_ITEMS = [
  {
    id: 'nutrition',
    title: 'Journal Nutritionnel & Running',
    desc: 'Suivi kcal, macros, poids & objectifs course à pied',
    path: 'apps/nutrition/index.html',
  },
  {
    id: 'flag',
    title: 'Guess the Flag',
    desc: 'Quiz adaptatif des drapeaux du monde (FR / EN)',
    path: 'apps/guess-the-flag/index.html',
  },
  {
    id: 'weekday',
    title: 'Guess the Weekday',
    desc: 'Entraînement à l’algorithme Doomsday (1600–2100)',
    path: 'apps/guess-the-weekday/index.html',
  },
  {
    id: 'monitoring',
    title: 'Home Monitoring',
    desc: 'Capteurs température & humidité en temps réel',
    path: 'misc/home_monitoring/index.html',
  },
];

const APP_PAGE_IDS = new Set(['apps', 'nutrition', 'flag', 'weekday', 'monitoring']);

const ICONS = {
  sun: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`,
  moon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`,
  menu: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="18" y2="18"/></svg>`,
  close: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`,
  chevron: `<svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`,
};

function normalizeRoot(rawRoot) {
  const r = (rawRoot || '.').trim().replace(/\/+$/, '');
  return r === '' ? '.' : r;
}

function resolvePath(root, rel) {
  if (root === '.') return `./${rel}`;
  return `${root}/${rel}`;
}

export function getTheme() {
  const attr = document.documentElement.getAttribute('data-theme');
  if (attr === 'dark' || attr === 'light') return attr;
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === 'dark' || saved === 'light') return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function setTheme(theme) {
  const next = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    // Ignore storage restrictions
  }
  updateThemeButtons(next);
  document.dispatchEvent(
    new CustomEvent('themechange', {
      bubbles: true,
      detail: { theme: next },
    })
  );
}

function updateThemeButtons(theme) {
  document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
    const isDark = theme === 'dark';
    btn.innerHTML = isDark ? ICONS.sun : ICONS.moon;
    const label = isDark ? 'Activer le thème clair' : 'Activer le thème sombre';
    btn.setAttribute('aria-label', label);
    btn.setAttribute('title', label);
  });
}

export function showToast(message, type = 'info', duration = 3000) {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(6px)';
    toast.style.transition = 'opacity 180ms ease, transform 180ms ease';
    setTimeout(() => toast.remove(), 200);
  }, duration);
}

function buildHeaderHTML(root, page) {
  const href = (p) => resolvePath(root, p);
  const isAppsActive = APP_PAGE_IDS.has(page);

  const dropdownItemsHtml = APPS_ITEMS.map(
    (item) => `
      <a class="nav-dropdown-item${page === item.id ? ' active' : ''}" href="${href(item.path)}" role="menuitem">
        <span class="nav-dropdown-item-title">${item.title}</span>
        <span class="nav-dropdown-item-desc">${item.desc}</span>
      </a>`
  ).join('');

  return `
    <header class="site-header" role="banner">
      <div class="container site-header-inner">
        <a class="site-brand" href="${href('index.html')}" aria-label="Xavier Artusi — Accueil">
          <span class="site-brand-mark" aria-hidden="true">XA</span>
          <span>Xavier Artusi</span>
        </a>

        <nav class="site-nav" aria-label="Navigation principale">
          <a class="site-nav-link${page === 'home' ? ' active' : ''}" href="${href('index.html')}">Accueil</a>
          <a class="site-nav-link${page === 'cv' ? ' active' : ''}" href="${href('cv/index.html')}">CV</a>
          <a class="site-nav-link${page === 'publications' ? ' active' : ''}" href="${href('publications/index.html')}">Publications</a>
          <a class="site-nav-link${page === 'flashcards' ? ' active' : ''}" href="${href('flashcards/index.html')}">Flashcards</a>

          <div class="nav-dropdown" data-nav-dropdown>
            <button
              type="button"
              class="site-nav-link nav-dropdown-trigger${isAppsActive ? ' active' : ''}"
              aria-haspopup="true"
              aria-expanded="false"
              data-dropdown-trigger
            >
              Applications ${ICONS.chevron}
            </button>
            <div class="nav-dropdown-menu" role="menu" aria-label="Applications web">
              ${dropdownItemsHtml}
            </div>
          </div>
        </nav>

        <div class="site-header-actions">
          <button type="button" class="theme-toggle" data-theme-toggle aria-label="Changer de thème"></button>
          <button type="button" class="mobile-menu-btn" data-mobile-open aria-label="Ouvrir le menu" aria-expanded="false">
            ${ICONS.menu}
          </button>
        </div>
      </div>
    </header>

    <div class="mobile-drawer-backdrop" data-mobile-backdrop></div>
    <aside class="mobile-drawer" data-mobile-drawer aria-label="Menu mobile" aria-hidden="true">
      <div class="mobile-drawer-header">
        <a class="site-brand" href="${href('index.html')}">
          <span class="site-brand-mark" aria-hidden="true">XA</span>
          <span>Xavier Artusi</span>
        </a>
        <button type="button" class="theme-toggle" data-mobile-close aria-label="Fermer le menu">
          ${ICONS.close}
        </button>
      </div>
      <a class="mobile-nav-link${page === 'home' ? ' active' : ''}" href="${href('index.html')}">Accueil</a>
      <a class="mobile-nav-link${page === 'cv' ? ' active' : ''}" href="${href('cv/index.html')}">CV</a>
      <a class="mobile-nav-link${page === 'publications' ? ' active' : ''}" href="${href('publications/index.html')}">Publications</a>
      <a class="mobile-nav-link${page === 'flashcards' ? ' active' : ''}" href="${href('flashcards/index.html')}">Flashcards</a>

      <div class="mobile-nav-section-label">Applications</div>
      ${APPS_ITEMS.map(
        (item) =>
          `<a class="mobile-nav-link${page === item.id ? ' active' : ''}" href="${href(item.path)}">${item.title}</a>`
      ).join('')}
    </aside>
  `;
}

function buildFooterHTML(root) {
  const href = (p) => resolvePath(root, p);
  const year = new Date().getFullYear();

  return `
    <footer class="site-footer" role="contentinfo">
      <div class="container site-footer-inner">
        <div class="site-footer-meta">
          <span class="site-footer-name">Xavier Artusi</span>
          <span>Ingénieur-Chercheur · CEA-List (LSME / DISC) · © ${year}</span>
        </div>
        <nav class="site-footer-links" aria-label="Liens de pied de page">
          <a href="${href('cv/index.html')}">CV</a>
          <a href="${href('publications/index.html')}">Publications</a>
          <a href="${href('flashcards/index.html')}">Flashcards</a>
          <a href="https://github.com/xavArtley" target="_blank" rel="noopener noreferrer">GitHub</a>
          <a href="https://hal.science/search/index/?q=authLastName_s:Artusi+AND+authFirstName_s:Xavier" target="_blank" rel="noopener noreferrer">HAL</a>
          <a href="mailto:xavier.artusi@cea.fr">Contact</a>
        </nav>
      </div>
    </footer>
  `;
}

function wireInteractions() {
  // Theme toggle
  const currentTheme = getTheme();
  document.documentElement.setAttribute('data-theme', currentTheme);
  updateThemeButtons(currentTheme);

  document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setTheme(getTheme() === 'dark' ? 'light' : 'dark');
    });
  });

  // Dropdown menu
  const dropdown = document.querySelector('[data-nav-dropdown]');
  const trigger = document.querySelector('[data-dropdown-trigger]');
  if (dropdown && trigger) {
    const closeDropdown = () => {
      dropdown.classList.remove('open');
      trigger.setAttribute('aria-expanded', 'false');
    };
    const toggleDropdown = () => {
      const next = !dropdown.classList.contains('open');
      dropdown.classList.toggle('open', next);
      trigger.setAttribute('aria-expanded', String(next));
    };

    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleDropdown();
    });

    document.addEventListener('click', (e) => {
      if (!dropdown.contains(e.target)) closeDropdown();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeDropdown();
    });
  }

  // Mobile drawer
  const openBtn = document.querySelector('[data-mobile-open]');
  const closeBtn = document.querySelector('[data-mobile-close]');
  const backdrop = document.querySelector('[data-mobile-backdrop]');
  const drawer = document.querySelector('[data-mobile-drawer]');

  if (openBtn && drawer && backdrop) {
    const setDrawer = (isOpen) => {
      drawer.classList.toggle('open', isOpen);
      backdrop.classList.toggle('open', isOpen);
      drawer.setAttribute('aria-hidden', String(!isOpen));
      openBtn.setAttribute('aria-expanded', String(isOpen));
      document.body.style.overflow = isOpen ? 'hidden' : '';
    };

    openBtn.addEventListener('click', () => setDrawer(true));
    if (closeBtn) closeBtn.addEventListener('click', () => setDrawer(false));
    backdrop.addEventListener('click', () => setDrawer(false));
    drawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setDrawer(false));
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawer.classList.contains('open')) setDrawer(false);
    });
  }
}

function initLayout() {
  const root = normalizeRoot(document.body.dataset.root);
  const page = (document.body.dataset.page || '').trim().toLowerCase();

  let headerMount = document.getElementById('site-header');
  if (!headerMount) {
    headerMount = document.createElement('div');
    headerMount.id = 'site-header';
    document.body.prepend(headerMount);
  }
  headerMount.innerHTML = buildHeaderHTML(root, page);

  let footerMount = document.getElementById('site-footer');
  if (!footerMount) {
    footerMount = document.createElement('div');
    footerMount.id = 'site-footer';
    document.body.append(footerMount);
  }
  footerMount.innerHTML = buildFooterHTML(root);

  wireInteractions();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initLayout);
} else {
  initLayout();
}
