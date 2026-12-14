(function () {
  const root = document.documentElement;
  const themeToggle = document.getElementById('theme-toggle');
  const menuToggle = document.getElementById('menu-toggle');
  const mobileNav = document.getElementById('mobile-nav');
  const toastEl = document.getElementById('toast');
  const contactForm = document.getElementById('contact-form');
  const formStatus = document.getElementById('form-status');
  const yearEl = document.getElementById('current-year');

  const cmdTrigger = document.getElementById('cmd-trigger');
  const cmdModal = document.getElementById('cmd-modal');
  const cmdInput = document.getElementById('cmd-input');
  const cmdClose = document.getElementById('cmd-close');
  const cmdItems = Array.from(document.querySelectorAll('.cmd-item'));
  const fabContact = document.getElementById('fab-contact');

  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  // Theme management (html.dark)
  const savedTheme = localStorage.getItem('dk-theme');
  if (savedTheme === 'light') {
    root.classList.remove('dark');
  } else if (savedTheme === 'dark') {
    root.classList.add('dark');
  }

  function syncThemeButton() {
    if (themeToggle) {
      themeToggle.setAttribute('aria-pressed', String(root.classList.contains('dark')));
    }
  }
  syncThemeButton();

  let latestSiteConfig = null;

  function toggleTheme() {
    root.classList.toggle('dark');
    localStorage.setItem('dk-theme', root.classList.contains('dark') ? 'dark' : 'light');
    syncThemeButton();
    if (latestSiteConfig) {
      const chosen = root.classList.contains('dark') ? latestSiteConfig.accentDark : latestSiteConfig.accentLight;
      if (chosen) root.style.setProperty('--ax-primary', chosen);
    }
  }

  if (themeToggle) {
    themeToggle.addEventListener('click', toggleTheme);
  }

  // Mobile navigation
  if (menuToggle && mobileNav) {
    menuToggle.addEventListener('click', () => {
      const isHidden = mobileNav.hasAttribute('hidden');
      if (isHidden) {
        mobileNav.removeAttribute('hidden');
        menuToggle.setAttribute('aria-expanded', 'true');
      } else {
        mobileNav.setAttribute('hidden', '');
        menuToggle.setAttribute('aria-expanded', 'false');
      }
    });

    mobileNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        mobileNav.setAttribute('hidden', '');
        menuToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Toast helper
  let toastTimer;
  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2500);
  }

  // Clipboard copy buttons
  async function copyText(value) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const helper = document.createElement('textarea');
        helper.value = value;
        helper.setAttribute('readonly', '');
        helper.style.position = 'absolute';
        helper.style.left = '-9999px';
        document.body.appendChild(helper);
        helper.select();
        document.execCommand('copy');
        document.body.removeChild(helper);
      }
      showToast(`Copied: ${value}`);
    } catch {
      showToast(`Value: ${value}`);
    }
  }

  document.querySelectorAll('.copy-inline').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.copy;
      if (val) copyText(val);
    });
  });

  // Original CV PDF Viewer & Print
  const cvPdfPath = 'assets/Muhammad-Dawood-Khan-CV.pdf';
  const cvModal = document.getElementById('cv-modal');
  const cvFrame = document.getElementById('cv-pdf-frame');
  const cvClose = document.getElementById('cv-close');
  const cvPrintAction = document.getElementById('cv-print-action');

  function openCvModal() {
    if (!cvModal) {
      window.open(cvPdfPath, '_blank', 'noopener,noreferrer');
      return;
    }
    if (cvFrame && !cvFrame.getAttribute('src')) {
      cvFrame.setAttribute('src', cvPdfPath);
    }
    cvModal.hidden = false;
  }

  function closeCvModal() {
    if (!cvModal) return;
    cvModal.hidden = true;
  }

  function printOriginalCv() {
    try {
      if (cvFrame && cvFrame.contentWindow) {
        cvFrame.contentWindow.focus();
        cvFrame.contentWindow.print();
        return;
      }
    } catch {
      // Fallback below if browser blocks direct iframe print on file://
    }
    window.open(cvPdfPath, '_blank', 'noopener,noreferrer');
    showToast('Opened original PDF in a new tab for printing');
  }

  ['print-cv-btn', 'print-cv-mobile', 'print-cv-about', 'view-cv-hero'].forEach((id) => {
    const btn = document.getElementById(id);
    if (btn) {
      btn.addEventListener('click', () => {
        if (mobileNav && !mobileNav.hasAttribute('hidden')) {
          mobileNav.setAttribute('hidden', '');
          if (menuToggle) menuToggle.setAttribute('aria-expanded', 'false');
        }
        openCvModal();
      });
    }
  });

  if (cvClose) {
    cvClose.addEventListener('click', closeCvModal);
  }
  if (cvModal) {
    cvModal.addEventListener('click', (e) => {
      if (e.target === cvModal) closeCvModal();
    });
  }
  if (cvPrintAction) {
    cvPrintAction.addEventListener('click', printOriginalCv);
  }

  // Floating Contact FAB
  if (fabContact) {
    fabContact.addEventListener('click', () => {
      const contactEl = document.getElementById('contact');
      const nameInput = document.getElementById('sender-name');
      if (contactEl) {
        contactEl.scrollIntoView({ behavior: 'smooth' });
      }
      if (nameInput) {
        setTimeout(() => nameInput.focus(), 420);
      }
    });
  }

  // Command Palette (⌘K / Ctrl+K)
  function openCmd() {
    if (!cmdModal) return;
    cmdModal.hidden = false;
    if (cmdInput) {
      cmdInput.value = '';
      filterCmd('');
      setTimeout(() => cmdInput.focus(), 30);
    }
  }

  function closeCmd() {
    if (!cmdModal) return;
    cmdModal.hidden = true;
  }

  function filterCmd(query) {
    const q = query.trim().toLowerCase();
    cmdItems.forEach((item) => {
      const text = item.textContent.toLowerCase();
      item.style.display = text.includes(q) ? 'flex' : 'none';
    });
  }

  if (cmdTrigger) {
    cmdTrigger.addEventListener('click', openCmd);
  }
  if (cmdClose) {
    cmdClose.addEventListener('click', closeCmd);
  }
  if (cmdModal) {
    cmdModal.addEventListener('click', (e) => {
      if (e.target === cmdModal) closeCmd();
    });
  }
  if (cmdInput) {
    cmdInput.addEventListener('input', (e) => filterCmd(e.target.value));
  }

  cmdItems.forEach((item) => {
    item.addEventListener('click', () => {
      const href = item.dataset.href;
      const action = item.dataset.action;
      closeCmd();

      if (href) {
        const target = document.querySelector(href);
        if (target) target.scrollIntoView({ behavior: 'smooth' });
      } else if (action === 'copy-email') {
        copyText('dawoodofficial1810@gmail.com');
      } else if (action === 'toggle-theme') {
        toggleTheme();
      } else if (action === 'print') {
        openCvModal();
      } else if (action === 'admin') {
        window.location.href = 'admin.html';
      }
    });
  });

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (cmdModal && cmdModal.hidden) {
        openCmd();
      } else {
        closeCmd();
      }
    } else if (e.key === 'Escape') {
      if (cvModal && !cvModal.hidden) closeCvModal();
      if (cmdModal && !cmdModal.hidden) closeCmd();
    }
  });

  // Contact form -> Node API with mailto fallback
  let activeContactEmail = 'dawoodofficial1810@gmail.com';
  if (contactForm) {
    contactForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const name = document.getElementById('sender-name').value.trim();
      const email = document.getElementById('sender-email').value.trim();
      const message = document.getElementById('message').value.trim();

      if (!name || !email || !message) {
        if (formStatus) {
          formStatus.textContent = 'Please complete name, email, and message.';
        }
        return;
      }

      try {
        const res = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, message }),
        });
        if (res.ok) {
          contactForm.reset();
          if (formStatus) {
            formStatus.textContent = 'Message sent and saved to dashboard inbox.';
          }
          showToast('Message delivered!');
          return;
        }
      } catch {
        // Fallback to mailto when hosted statically
      }

      const subject = `Portfolio Inquiry from ${name}`;
      const body = `Name: ${name}\nEmail: ${email}\n\n${message}`;
      const mailtoUrl =
        `mailto:${activeContactEmail}` +
        `?subject=${encodeURIComponent(subject)}` +
        `&body=${encodeURIComponent(body)}`;

      if (formStatus) {
        formStatus.textContent = 'Opening your email client...';
      }
      showToast(`Drafting email to ${activeContactEmail}`);
      window.location.href = mailtoUrl;
    });
  }

  // Hydrate portfolio from CMS (/api/portfolio -> data/portfolio.json -> localStorage preview)
  function applyAccentVariables(site) {
    if (!site) return;
    latestSiteConfig = site;
    if (!localStorage.getItem('dk-theme') && site.defaultTheme) {
      root.classList.toggle('dark', site.defaultTheme === 'dark');
      syncThemeButton();
    }
    const isDark = root.classList.contains('dark');
    const chosen = isDark ? site.accentDark : site.accentLight;
    if (chosen) {
      root.style.setProperty('--ax-primary', chosen);
    }
  }

  function setText(selector, value) {
    if (value === undefined || value === null) return;
    const node = document.querySelector(selector);
    if (node) node.textContent = value;
  }

  function renderCmsData(data) {
    if (!data || typeof data !== 'object') return;
    applyAccentVariables(data.site);

    if (data.site) {
      document.querySelectorAll('.brand-mark').forEach((n) => (n.textContent = data.site.brandLetter || 'd'));
      document.querySelectorAll('.brand-wordmark').forEach((n) => {
        n.innerHTML = '';
        n.appendChild(document.createTextNode(data.site.wordmark || 'dawoodk'));
        const dot = document.createElement('span');
        dot.className = 'dot';
        dot.textContent = '.';
        n.appendChild(dot);
      });
      setText('.footer-bio', data.site.footerBio);
      const copyLine = document.querySelector('.footer-bottom p');
      if (copyLine && data.site.copyright) {
        copyLine.textContent = `© ${new Date().getFullYear()} ${data.site.copyright}`;
      }
    }

    if (data.hero) {
      setText('.hero .status-pill span:last-child', data.hero.statusPill);
      setText('.hero-content .mono-eyebrow', data.hero.eyebrow);
      const h1 = document.querySelector('.hero-title');
      if (h1 && data.hero.headlineTop && data.hero.headlineAccent) {
        h1.innerHTML = '';
        h1.appendChild(document.createTextNode(data.hero.headlineTop));
        h1.appendChild(document.createElement('br'));
        const accentSpan = document.createElement('span');
        accentSpan.className = 'accent-text';
        accentSpan.textContent = data.hero.headlineAccent;
        const pDot = document.createElement('span');
        pDot.className = 'plain-dot';
        pDot.textContent = '.';
        accentSpan.appendChild(pDot);
        h1.appendChild(accentSpan);
      }
      setText('.hero-subtitle', data.hero.subtitle);
      setText('.hero-cta .btn-primary span', data.hero.primaryCta);
      const outlineBtns = document.querySelectorAll('.hero-cta .btn-outline');
      if (outlineBtns[0] && data.hero.secondaryCta) outlineBtns[0].textContent = data.hero.secondaryCta;
      if (outlineBtns[1] && data.hero.cvCta) outlineBtns[1].textContent = data.hero.cvCta;

      const statRow = document.querySelector('.hero-stat-row');
      if (statRow && Array.isArray(data.hero.stats)) {
        statRow.innerHTML = '';
        data.hero.stats.forEach((st) => {
          const item = document.createElement('div');
          item.className = 'hero-stat';
          const strong = document.createElement('strong');
          strong.textContent = st.value;
          const span = document.createElement('span');
          span.textContent = st.label;
          item.append(strong, span);
          statRow.appendChild(item);
        });
      }

      if (data.hero.archCard) {
        const ac = data.hero.archCard;
        const archTitle = document.querySelector('.arch-title');
        if (archTitle) {
          archTitle.innerHTML = '';
          const dot = document.createElement('span');
          dot.className = 'arch-dot';
          dot.setAttribute('aria-hidden', 'true');
          archTitle.append(dot, document.createTextNode(' ' + ac.title));
        }
        setText('.arch-badge', ac.badge);
        setText('.arch-node-highlight strong', ac.coreTitle);
        setText('.arch-node-highlight span', ac.coreSub);
        const archFooter = document.querySelectorAll('.arch-card-footer span');
        if (archFooter[0]) archFooter[0].textContent = ac.footerLeft;
        if (archFooter[1]) archFooter[1].textContent = ac.footerRight;
      }
    }

    if (data.services) {
      setText('#services .mono-eyebrow', data.services.eyebrow);
      const svcTitle = document.querySelector('#services .section-title');
      if (svcTitle && data.services.title) {
        svcTitle.innerHTML = '';
        svcTitle.appendChild(document.createTextNode(data.services.title));
        const d = document.createElement('span');
        d.className = 'dot';
        d.textContent = '.';
        svcTitle.appendChild(d);
      }
      setText('#services .section-lead', data.services.lead);

      const grid = document.querySelector('.bento-services');
      if (grid && Array.isArray(data.services.items)) {
        grid.innerHTML = '';
        data.services.items.forEach((svc, idx) => {
          const card = document.createElement('article');
          const isWide = data.services.items.length === 5 && idx >= 3;
          card.className = `bento-card${isWide ? (idx === 3 ? ' bento-wide-left' : ' bento-wide-right') : ''}`;

          const top = document.createElement('div');
          top.className = 'bento-card-top';
          const num = document.createElement('span');
          num.className = 'card-index';
          num.textContent = svc.index || String(idx + 1).padStart(2, '0');
          top.appendChild(num);

          const h3 = document.createElement('h3');
          h3.textContent = svc.title;
          const p = document.createElement('p');
          p.textContent = svc.description;
          const div = document.createElement('div');
          div.className = 'bento-divider';

          const best = document.createElement('p');
          best.className = 'best-for';
          const lbl = document.createElement('span');
          lbl.className = 'mono-label';
          lbl.textContent = 'BEST FOR: ';
          best.append(lbl, document.createTextNode(svc.bestFor || ''));

          const tags = document.createElement('div');
          tags.className = 'tag-list';
          (svc.tags || []).forEach((t) => {
            const sp = document.createElement('span');
            sp.className = 'tag';
            sp.textContent = t;
            tags.appendChild(sp);
          });

          card.append(top, h3, p, div, best, tags);
          grid.appendChild(card);
        });
      }
    }

    if (data.experience) {
      setText('#experience .mono-eyebrow', data.experience.eyebrow);
      setText('#experience .featured-main .mono-eyebrow', data.experience.featured?.eyebrow);
      setText('#experience .featured-main h3', data.experience.featured?.title);
      setText('#experience .featured-main > p:nth-of-type(2)', data.experience.featured?.description);
      setText('#experience .mono-stack', data.experience.featured?.stack);

      const secGrid = document.querySelector('#experience .secondary-grid');
      if (secGrid && Array.isArray(data.experience.roles)) {
        secGrid.innerHTML = '';
        data.experience.roles.forEach((role) => {
          const art = document.createElement('article');
          art.className = 'work-card work-card-full';
          const top = document.createElement('div');
          top.className = 'work-card-top';
          const dt = document.createElement('span');
          dt.className = 'mono-date';
          dt.textContent = role.period;
          const arr = document.createElement('span');
          arr.className = 'arrow-icon';
          arr.textContent = '↗';
          top.append(dt, arr);

          const h3 = document.createElement('h3');
          h3.textContent = role.title;
          const sub = document.createElement('p');
          sub.className = 'work-role';
          sub.textContent = role.role;
          const sum = document.createElement('p');
          sum.textContent = role.summary;

          const ul = document.createElement('ul');
          ul.className = 'bullet-list';
          (role.bullets || []).forEach((b) => {
            const li = document.createElement('li');
            li.textContent = b;
            ul.appendChild(li);
          });

          const ft = document.createElement('div');
          ft.className = 'work-card-footer';
          const fsp = document.createElement('span');
          fsp.textContent = role.footerTags || '';
          ft.appendChild(fsp);

          art.append(top, h3, sub, sum, ul, ft);
          secGrid.appendChild(art);
        });
      }
    }

    if (data.stack && Array.isArray(data.stack.rows)) {
      const table = document.querySelector('.spec-table');
      if (table) {
        table.innerHTML = '';
        data.stack.rows.forEach((row) => {
          const r = document.createElement('div');
          r.className = 'spec-row';
          const cat = document.createElement('div');
          cat.className = 'spec-cat';
          const catSpan = document.createElement('span');
          catSpan.textContent = row.category;
          cat.appendChild(catSpan);

          const items = document.createElement('div');
          items.className = 'spec-items';
          (row.items || []).forEach((it, i) => {
            if (i > 0) {
              const sep = document.createElement('span');
              sep.className = 'sep';
              sep.textContent = '·';
              items.appendChild(sep);
            }
            items.appendChild(document.createTextNode(` ${it} `));
          });

          r.append(cat, items);
          table.appendChild(r);
        });
      }
    }

    if (data.certifications && Array.isArray(data.certifications.items)) {
      const certsGrid = document.querySelector('.certs-grid');
      if (certsGrid) {
        certsGrid.innerHTML = '';
        data.certifications.items.forEach((c) => {
          const card = document.createElement('article');
          card.className = 'cert-card';
          const top = document.createElement('div');
          top.className = 'cert-card-top';
          const badge = document.createElement('span');
          badge.className = 'lang-badge';
          badge.textContent = c.badge;
          const dt = document.createElement('span');
          dt.className = 'mono-date';
          dt.textContent = c.date;
          top.append(badge, dt);

          const h3 = document.createElement('h3');
          h3.textContent = c.title;
          const iss = document.createElement('p');
          iss.className = 'cert-issuer';
          iss.textContent = c.issuer;
          const desc = document.createElement('p');
          desc.className = 'cert-desc';
          desc.textContent = c.description;

          const term = document.createElement('div');
          term.className = 'terminal-box';
          const head = document.createElement('div');
          head.className = 'terminal-head';
          const lbl = document.createElement('span');
          lbl.textContent = '>_ Credential';
          const cpy = document.createElement('button');
          cpy.type = 'button';
          cpy.className = 'copy-inline';
          cpy.textContent = 'Copy';
          cpy.addEventListener('click', () => copyText(c.copyValue || c.title));
          head.append(lbl, cpy);
          const code = document.createElement('code');
          code.textContent = c.code;
          term.append(head, code);

          card.append(top, h3, iss, desc, term);
          certsGrid.appendChild(card);
        });
      }
    }

    if (data.education && Array.isArray(data.education.items)) {
      const eduList = document.querySelector('.editorial-list');
      if (eduList) {
        eduList.innerHTML = '';
        data.education.items.forEach((edu) => {
          const row = document.createElement('div');
          row.className = 'editorial-row';
          const dt = document.createElement('span');
          dt.className = 'editorial-date';
          dt.textContent = edu.period;

          const main = document.createElement('div');
          main.className = 'editorial-main';
          const st = document.createElement('strong');
          st.textContent = edu.title;
          const sub = document.createElement('span');
          sub.className = 'editorial-sub';
          sub.textContent = edu.sub;
          main.append(st, sub);

          let meta;
          if (edu.url) {
            meta = document.createElement('a');
            meta.href = edu.url;
            meta.target = '_blank';
            meta.rel = 'noopener noreferrer';
          } else {
            meta = document.createElement('span');
          }
          meta.className = 'editorial-meta';
          meta.textContent = edu.meta;

          row.append(dt, main, meta);
          eduList.appendChild(row);
        });
      }
    }

    if (data.about) {
      setText('.portrait-box span', data.about.initials);
      setText('.about-role', data.about.role);
      setText('.about-lead', data.about.lead);
      setText('.about-text', data.about.text);
      setText('.target-bar span:last-child', data.about.focusText);
      const langs = document.querySelector('.lang-section .tag-list');
      if (langs && Array.isArray(data.about.languages)) {
        langs.innerHTML = '';
        data.about.languages.forEach((l) => {
          const sp = document.createElement('span');
          sp.className = 'tag';
          sp.textContent = l;
          langs.appendChild(sp);
        });
      }
    }

    if (data.contact) {
      activeContactEmail = data.contact.email || activeContactEmail;
      setText('#contact .contact-lead', data.contact.lead);
      const directBtns = document.querySelectorAll('#contact .direct-row');
      if (directBtns[0]) {
        directBtns[0].dataset.copy = data.contact.email;
        const sp = directBtns[0].querySelector('span');
        if (sp) sp.textContent = data.contact.email;
      }
      if (directBtns[1]) {
        directBtns[1].setAttribute('href', `tel:${data.contact.phoneRaw || data.contact.phone}`);
        const sp = directBtns[1].querySelector('span');
        if (sp) sp.textContent = data.contact.phone;
      }
      if (directBtns[2]) {
        const sp = directBtns[2].querySelector('span');
        if (sp) sp.textContent = data.contact.address;
      }
      const footerPill = document.querySelector('.footer-pill');
      if (footerPill) {
        footerPill.dataset.copy = data.contact.email;
        footerPill.textContent = data.contact.email;
      }
    }
  }

  async function initCmsHydration() {
    let loaded = null;
    try {
      const apiRes = await fetch('/api/portfolio');
      if (apiRes.ok) loaded = await apiRes.json();
    } catch {
      // ignore when running statically
    }
    if (!loaded) {
      const localDraft = localStorage.getItem('dk-cms-preview');
      if (localDraft) {
        try {
          loaded = JSON.parse(localDraft);
        } catch {
          // ignore
        }
      }
    }
    if (!loaded) {
      try {
        const staticRes = await fetch('data/portfolio.json');
        if (staticRes.ok) loaded = await staticRes.json();
      } catch {
        // file:// fetch may be blocked; static HTML fallback stays intact
      }
    }
    if (loaded) renderCmsData(loaded);
  }

  initCmsHydration();

  // Active nav highlight
  const sections = document.querySelectorAll('main section[id]');
  const navLinks = document.querySelectorAll('.nav-desktop a');

  function updateActiveNav() {
    const scrollPos = window.scrollY + 120;
    let currentId = '';

    sections.forEach((sec) => {
      if (sec.offsetTop <= scrollPos) {
        currentId = sec.id;
      }
    });

    navLinks.forEach((link) => {
      link.classList.toggle('active', link.getAttribute('href') === `#${currentId}`);
    });
  }

  window.addEventListener('scroll', updateActiveNav, { passive: true });
  updateActiveNav();
})();
