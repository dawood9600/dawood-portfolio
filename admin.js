(function () {
  const loginView = document.getElementById('login-view');
  const adminShell = document.getElementById('admin-shell');
  const loginForm = document.getElementById('login-form');
  const loginError = document.getElementById('login-error');
  const statusBanner = document.getElementById('backend-status-banner');
  const connectionPill = document.getElementById('connection-pill');
  const staticModeNote = document.getElementById('static-mode-note');

  const panelTitle = document.getElementById('panel-title');
  const dirtyBadge = document.getElementById('dirty-badge');
  const toastEl = document.getElementById('admin-toast');
  const wpSidebar = document.getElementById('wp-sidebar');

  let hasBackend = false;
  let portfolio = null;
  let isDirty = false;

  const TAB_TITLES = {
    overview: 'Dashboard Overview',
    hero: 'Hero & Delivery Card',
    services: 'Services (DK IT SOLUTION)',
    experience: 'Work Experience',
    stack: 'Technical Matrix',
    credentials: 'Certifications & Education',
    about: 'About & Profile',
    contact: 'Contact & Footer',
    cv: 'Original CV (PDF)',
    messages: 'Inbox Messages',
    settings: 'Appearance & Security',
  };

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => {
      toastEl.hidden = true;
    }, 2600);
  }

  function markDirty(state = true) {
    isDirty = state;
    if (dirtyBadge) dirtyBadge.hidden = !state;
  }

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => {
      if (k === 'className') node.className = v;
      else if (k === 'textContent') node.textContent = v;
      else node.setAttribute(k, v);
    });
    children.forEach((c) => node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
    return node;
  }

  function makeField(labelText, value, onChange, type = 'input') {
    const wrap = el('div', { className: 'field' });
    wrap.appendChild(el('label', { textContent: labelText }));
    const input =
      type === 'textarea'
        ? el('textarea', { rows: '3' })
        : el('input', { type: 'text' });
    input.value = value ?? '';
    input.addEventListener('input', () => {
      onChange(input.value);
      markDirty(true);
    });
    wrap.appendChild(input);
    return wrap;
  }

  async function init() {
    try {
      const health = await fetch('/api/health');
      hasBackend = health.ok;
    } catch {
      hasBackend = false;
    }

    if (hasBackend) {
      const authRes = await fetch('/api/auth/status');
      const authData = await authRes.json();
      if (authData.authenticated) {
        await enterDashboard();
      } else {
        loginView.hidden = false;
      }
    } else {
      statusBanner.hidden = false;
      statusBanner.innerHTML =
        '<strong>Static / Local File Mode:</strong> Node.js server is not running. Click <strong>Enter Preview Editor</strong> below (no password needed locally) or start <code>node server.js</code> for live backend publishing.';
      const passInput = document.getElementById('admin-password');
      passInput.removeAttribute('required');
      document.getElementById('login-submit').textContent = 'Enter Preview Editor →';
      loginView.hidden = false;
    }
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      loginError.textContent = '';

      if (!hasBackend) {
        await enterDashboard();
        return;
      }

      const password = document.getElementById('admin-password').value;
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        loginError.textContent = err.error || 'Login failed';
        return;
      }

      await enterDashboard();
    });
  }

  async function loadPortfolioData() {
    if (hasBackend) {
      const res = await fetch('/api/portfolio');
      if (res.ok) return res.json();
    }
    const localDraft = localStorage.getItem('dk-cms-preview');
    if (localDraft) {
      try {
        return JSON.parse(localDraft);
      } catch {
        // ignore invalid draft
      }
    }
    const staticRes = await fetch('data/portfolio.json');
    return staticRes.json();
  }

  async function enterDashboard() {
    portfolio = await loadPortfolioData();
    loginView.hidden = true;
    adminShell.hidden = false;

    if (!hasBackend) {
      connectionPill.textContent = 'Static Preview Mode';
      staticModeNote.hidden = false;
    } else {
      connectionPill.textContent = 'Backend Connected';
      staticModeNote.hidden = true;
      await loadMessages();
    }

    bindAllFields();
    renderRepeaters();
    updateOverviewStats();
    markDirty(false);
  }

  function switchTab(tab) {
    document.querySelectorAll('.wp-nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    document.querySelectorAll('.panel').forEach((p) => {
      p.classList.toggle('active', p.dataset.panel === tab);
    });
    if (panelTitle) panelTitle.textContent = TAB_TITLES[tab] || 'Dashboard';
    if (wpSidebar) wpSidebar.classList.remove('open');
  }

  document.querySelectorAll('.wp-nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
  document.querySelectorAll('[data-jump]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.jump));
  });

  const sidebarOpen = document.getElementById('sidebar-open');
  const sidebarClose = document.getElementById('sidebar-close');
  if (sidebarOpen) sidebarOpen.addEventListener('click', () => wpSidebar.classList.add('open'));
  if (sidebarClose) sidebarClose.addEventListener('click', () => wpSidebar.classList.remove('open'));

  function bindInput(id, getter, setter) {
    const input = document.getElementById(id);
    if (!input) return;
    input.value = getter() ?? '';
    const evt = input.tagName === 'SELECT' ? 'change' : 'input';
    input.addEventListener(evt, () => {
      setter(input.value);
      markDirty(true);
    });
  }

  function bindAllFields() {
    bindInput('site-brandLetter', () => portfolio.site.brandLetter, (v) => (portfolio.site.brandLetter = v));
    bindInput('site-wordmark', () => portfolio.site.wordmark, (v) => (portfolio.site.wordmark = v));
    bindInput('site-footerBio', () => portfolio.site.footerBio, (v) => (portfolio.site.footerBio = v));
    bindInput('site-copyright', () => portfolio.site.copyright, (v) => (portfolio.site.copyright = v));
    bindInput('site-defaultTheme', () => portfolio.site.defaultTheme, (v) => (portfolio.site.defaultTheme = v));
    bindInput('site-accentDark', () => portfolio.site.accentDark, (v) => (portfolio.site.accentDark = v));
    bindInput('site-accentLight', () => portfolio.site.accentLight, (v) => (portfolio.site.accentLight = v));

    bindInput('hero-statusPill', () => portfolio.hero.statusPill, (v) => (portfolio.hero.statusPill = v));
    bindInput('hero-eyebrow', () => portfolio.hero.eyebrow, (v) => (portfolio.hero.eyebrow = v));
    bindInput('hero-headlineTop', () => portfolio.hero.headlineTop, (v) => (portfolio.hero.headlineTop = v));
    bindInput('hero-headlineAccent', () => portfolio.hero.headlineAccent, (v) => (portfolio.hero.headlineAccent = v));
    bindInput('hero-subtitle', () => portfolio.hero.subtitle, (v) => (portfolio.hero.subtitle = v));
    bindInput('hero-primaryCta', () => portfolio.hero.primaryCta, (v) => (portfolio.hero.primaryCta = v));
    bindInput('hero-secondaryCta', () => portfolio.hero.secondaryCta, (v) => (portfolio.hero.secondaryCta = v));
    bindInput('hero-cvCta', () => portfolio.hero.cvCta, (v) => (portfolio.hero.cvCta = v));

    bindInput('arch-title', () => portfolio.hero.archCard.title, (v) => (portfolio.hero.archCard.title = v));
    bindInput('arch-badge', () => portfolio.hero.archCard.badge, (v) => (portfolio.hero.archCard.badge = v));
    bindInput('arch-coreTitle', () => portfolio.hero.archCard.coreTitle, (v) => (portfolio.hero.archCard.coreTitle = v));
    bindInput('arch-coreSub', () => portfolio.hero.archCard.coreSub, (v) => (portfolio.hero.archCard.coreSub = v));
    bindInput('arch-footerLeft', () => portfolio.hero.archCard.footerLeft, (v) => (portfolio.hero.archCard.footerLeft = v));
    bindInput('arch-footerRight', () => portfolio.hero.archCard.footerRight, (v) => (portfolio.hero.archCard.footerRight = v));

    bindInput('services-eyebrow', () => portfolio.services.eyebrow, (v) => (portfolio.services.eyebrow = v));
    bindInput('services-title', () => portfolio.services.title, (v) => (portfolio.services.title = v));
    bindInput('services-lead', () => portfolio.services.lead, (v) => (portfolio.services.lead = v));

    bindInput('exp-eyebrow', () => portfolio.experience.eyebrow, (v) => (portfolio.experience.eyebrow = v));
    bindInput('exp-title', () => portfolio.experience.title, (v) => (portfolio.experience.title = v));
    bindInput('exp-feat-eyebrow', () => portfolio.experience.featured.eyebrow, (v) => (portfolio.experience.featured.eyebrow = v));
    bindInput('exp-feat-title', () => portfolio.experience.featured.title, (v) => (portfolio.experience.featured.title = v));
    bindInput('exp-feat-desc', () => portfolio.experience.featured.description, (v) => (portfolio.experience.featured.description = v));
    bindInput('exp-feat-stack', () => portfolio.experience.featured.stack, (v) => (portfolio.experience.featured.stack = v));

    bindInput('stack-title', () => portfolio.stack.title, (v) => (portfolio.stack.title = v));
    bindInput('stack-mutedTitle', () => portfolio.stack.mutedTitle, (v) => (portfolio.stack.mutedTitle = v));
    bindInput('stack-lead', () => portfolio.stack.lead, (v) => (portfolio.stack.lead = v));

    bindInput('about-initials', () => portfolio.about.initials, (v) => (portfolio.about.initials = v));
    bindInput('about-name', () => portfolio.about.name, (v) => (portfolio.about.name = v));
    bindInput('about-location', () => portfolio.about.location, (v) => (portfolio.about.location = v));
    bindInput('about-role', () => portfolio.about.role, (v) => (portfolio.about.role = v));
    bindInput('about-lead', () => portfolio.about.lead, (v) => (portfolio.about.lead = v));
    bindInput('about-text', () => portfolio.about.text, (v) => (portfolio.about.text = v));
    bindInput('about-languages', () => portfolio.about.languages.join(', '), (v) => {
      portfolio.about.languages = v.split(',').map((s) => s.trim()).filter(Boolean);
    });
    bindInput('about-focusText', () => portfolio.about.focusText, (v) => (portfolio.about.focusText = v));
    bindInput('about-dob', () => portfolio.about.dob, (v) => (portfolio.about.dob = v));
    bindInput('about-nationality', () => portfolio.about.nationality, (v) => (portfolio.about.nationality = v));

    bindInput('contact-titleTop', () => portfolio.contact.titleTop, (v) => (portfolio.contact.titleTop = v));
    bindInput('contact-titleAccent', () => portfolio.contact.titleAccent, (v) => (portfolio.contact.titleAccent = v));
    bindInput('contact-lead', () => portfolio.contact.lead, (v) => (portfolio.contact.lead = v));
    bindInput('contact-email', () => portfolio.contact.email, (v) => (portfolio.contact.email = v));
    bindInput('contact-phone', () => portfolio.contact.phone, (v) => {
      portfolio.contact.phone = v;
      portfolio.contact.phoneRaw = v.replace(/[^\d+]/g, '');
    });
    bindInput('contact-address', () => portfolio.contact.address, (v) => (portfolio.contact.address = v));
  }

  function renderRepeaters() {
    // Hero stats
    const statsRoot = document.getElementById('hero-stats-list');
    statsRoot.innerHTML = '';
    portfolio.hero.stats.forEach((st, idx) => {
      const box = el('div', { className: 'repeat-item' });
      const row = el('div', { className: 'form-grid-2' });
      row.appendChild(makeField(`STAT ${idx + 1} VALUE`, st.value, (v) => (st.value = v)));
      row.appendChild(makeField(`STAT ${idx + 1} LABEL`, st.label, (v) => (st.label = v)));
      box.appendChild(row);
      statsRoot.appendChild(box);
    });

    // Services
    const svcRoot = document.getElementById('services-list');
    svcRoot.innerHTML = '';
    portfolio.services.items.forEach((svc, idx) => {
      const box = el('div', { className: 'repeat-item' });
      const head = el('div', { className: 'repeat-item-head' });
      head.appendChild(el('strong', { textContent: `SERVICE ${svc.index || idx + 1}` }));
      const delBtn = el('button', { type: 'button', className: 'btn btn-danger btn-sm', textContent: 'Remove' });
      delBtn.addEventListener('click', () => {
        portfolio.services.items.splice(idx, 1);
        markDirty(true);
        renderRepeaters();
        updateOverviewStats();
      });
      head.appendChild(delBtn);
      box.appendChild(head);

      const g2 = el('div', { className: 'form-grid-2' });
      g2.appendChild(makeField('INDEX', svc.index, (v) => (svc.index = v)));
      g2.appendChild(makeField('TITLE', svc.title, (v) => (svc.title = v)));
      box.appendChild(g2);
      box.appendChild(makeField('DESCRIPTION', svc.description, (v) => (svc.description = v), 'textarea'));
      const g2b = el('div', { className: 'form-grid-2' });
      g2b.appendChild(makeField('BEST FOR', svc.bestFor, (v) => (svc.bestFor = v)));
      g2b.appendChild(makeField('TAGS (COMMA SEPARATED)', (svc.tags || []).join(', '), (v) => {
        svc.tags = v.split(',').map((t) => t.trim()).filter(Boolean);
      }));
      box.appendChild(g2b);
      svcRoot.appendChild(box);
    });

    // Roles
    const rolesRoot = document.getElementById('roles-list');
    rolesRoot.innerHTML = '';
    portfolio.experience.roles.forEach((role, idx) => {
      const box = el('div', { className: 'repeat-item' });
      const head = el('div', { className: 'repeat-item-head' });
      head.appendChild(el('strong', { textContent: `ROLE #${idx + 1}` }));
      const delBtn = el('button', { type: 'button', className: 'btn btn-danger btn-sm', textContent: 'Remove' });
      delBtn.addEventListener('click', () => {
        portfolio.experience.roles.splice(idx, 1);
        markDirty(true);
        renderRepeaters();
        updateOverviewStats();
      });
      head.appendChild(delBtn);
      box.appendChild(head);

      const g2 = el('div', { className: 'form-grid-2' });
      g2.appendChild(makeField('PERIOD & LOCATION', role.period, (v) => (role.period = v)));
      g2.appendChild(makeField('COMPANY & ROLE TITLE', role.title, (v) => (role.title = v)));
      box.appendChild(g2);
      box.appendChild(makeField('ROLE SUBTITLE', role.role, (v) => (role.role = v)));
      box.appendChild(makeField('SUMMARY', role.summary, (v) => (role.summary = v), 'textarea'));
      box.appendChild(makeField('BULLETS (ONE PER LINE)', (role.bullets || []).join('\n'), (v) => {
        role.bullets = v.split('\n').map((l) => l.trim()).filter(Boolean);
      }, 'textarea'));
      box.appendChild(makeField('FOOTER TAGS', role.footerTags, (v) => (role.footerTags = v)));
      rolesRoot.appendChild(box);
    });

    // Stack rows
    const stackRoot = document.getElementById('stack-list');
    stackRoot.innerHTML = '';
    portfolio.stack.rows.forEach((row, idx) => {
      const box = el('div', { className: 'repeat-item' });
      const head = el('div', { className: 'repeat-item-head' });
      head.appendChild(el('strong', { textContent: `CATEGORY #${idx + 1}` }));
      const delBtn = el('button', { type: 'button', className: 'btn btn-danger btn-sm', textContent: 'Remove' });
      delBtn.addEventListener('click', () => {
        portfolio.stack.rows.splice(idx, 1);
        markDirty(true);
        renderRepeaters();
      });
      head.appendChild(delBtn);
      box.appendChild(head);

      const g2 = el('div', { className: 'form-grid-2' });
      g2.appendChild(makeField('CATEGORY NAME', row.category, (v) => (row.category = v)));
      g2.appendChild(makeField('SKILLS (COMMA SEPARATED)', (row.items || []).join(', '), (v) => {
        row.items = v.split(',').map((s) => s.trim()).filter(Boolean);
      }));
      box.appendChild(g2);
      stackRoot.appendChild(box);
    });

    // Certifications
    const certsRoot = document.getElementById('certs-list');
    certsRoot.innerHTML = '';
    portfolio.certifications.items.forEach((cert, idx) => {
      const box = el('div', { className: 'repeat-item' });
      const head = el('div', { className: 'repeat-item-head' });
      head.appendChild(el('strong', { textContent: `CERT #${idx + 1}` }));
      const delBtn = el('button', { type: 'button', className: 'btn btn-danger btn-sm', textContent: 'Remove' });
      delBtn.addEventListener('click', () => {
        portfolio.certifications.items.splice(idx, 1);
        markDirty(true);
        renderRepeaters();
        updateOverviewStats();
      });
      head.appendChild(delBtn);
      box.appendChild(head);

      const g3 = el('div', { className: 'form-grid-3' });
      g3.appendChild(makeField('BADGE', cert.badge, (v) => (cert.badge = v)));
      g3.appendChild(makeField('DATE', cert.date, (v) => (cert.date = v)));
      g3.appendChild(makeField('ISSUER', cert.issuer, (v) => (cert.issuer = v)));
      box.appendChild(g3);
      box.appendChild(makeField('CERTIFICATION TITLE', cert.title, (v) => (cert.title = v)));
      box.appendChild(makeField('DESCRIPTION', cert.description, (v) => (cert.description = v), 'textarea'));
      box.appendChild(makeField('TERMINAL CODE LINE', cert.code, (v) => (cert.code = v)));
      certsRoot.appendChild(box);
    });

    // Education
    const eduRoot = document.getElementById('edu-list');
    eduRoot.innerHTML = '';
    portfolio.education.items.forEach((edu, idx) => {
      const box = el('div', { className: 'repeat-item' });
      const head = el('div', { className: 'repeat-item-head' });
      head.appendChild(el('strong', { textContent: `EDUCATION #${idx + 1}` }));
      const delBtn = el('button', { type: 'button', className: 'btn btn-danger btn-sm', textContent: 'Remove' });
      delBtn.addEventListener('click', () => {
        portfolio.education.items.splice(idx, 1);
        markDirty(true);
        renderRepeaters();
      });
      head.appendChild(delBtn);
      box.appendChild(head);

      const g2 = el('div', { className: 'form-grid-2' });
      g2.appendChild(makeField('PERIOD', edu.period, (v) => (edu.period = v)));
      g2.appendChild(makeField('DEGREE & INSTITUTION', edu.title, (v) => (edu.title = v)));
      g2.appendChild(makeField('ADDRESS / SUBTEXT', edu.sub, (v) => (edu.sub = v)));
      g2.appendChild(makeField('RIGHT META / LABEL', edu.meta, (v) => (edu.meta = v)));
      box.appendChild(g2);
      box.appendChild(makeField('OPTIONAL URL', edu.url, (v) => (edu.url = v)));
      eduRoot.appendChild(box);
    });
  }

  // Add item buttons
  document.getElementById('add-service-btn').addEventListener('click', () => {
    const nextIdx = String(portfolio.services.items.length + 1).padStart(2, '0');
    portfolio.services.items.push({
      index: nextIdx,
      title: 'New IT Service',
      description: 'Describe what this service delivers.',
      bestFor: 'Clients needing this capability',
      tags: ['Tag 1', 'Tag 2'],
    });
    markDirty(true);
    renderRepeaters();
    updateOverviewStats();
  });

  document.getElementById('add-role-btn').addEventListener('click', () => {
    portfolio.experience.roles.push({
      period: '2024 — 2025 · Pakistan',
      title: 'Company — Role Title',
      role: 'Key Focus',
      summary: 'Role summary.',
      bullets: ['Key achievement or responsibility'],
      footerTags: 'Leadership · IT',
    });
    markDirty(true);
    renderRepeaters();
    updateOverviewStats();
  });

  document.getElementById('add-stack-btn').addEventListener('click', () => {
    portfolio.stack.rows.push({ category: 'NEW CATEGORY', items: ['Skill 1', 'Skill 2'] });
    markDirty(true);
    renderRepeaters();
  });

  document.getElementById('add-cert-btn').addEventListener('click', () => {
    portfolio.certifications.items.push({
      badge: 'CERT',
      date: '2026',
      title: 'New Certification',
      issuer: 'Issuing Organization',
      description: 'Training summary.',
      code: 'issuer: ORG · date: 2026',
      copyValue: 'New Certification',
    });
    markDirty(true);
    renderRepeaters();
    updateOverviewStats();
  });

  document.getElementById('add-edu-btn').addEventListener('click', () => {
    portfolio.education.items.push({
      period: '2024 — 2026',
      title: 'Program — Institution',
      sub: 'Location',
      meta: 'Degree',
      url: '',
    });
    markDirty(true);
    renderRepeaters();
  });

  function updateOverviewStats() {
    document.getElementById('stat-services').textContent = String(portfolio.services.items.length);
    document.getElementById('stat-roles').textContent = String(1 + portfolio.experience.roles.length);
    document.getElementById('stat-certs').textContent = String(portfolio.certifications.items.length);
  }

  // Save & Publish
  async function savePortfolio() {
    localStorage.setItem('dk-cms-preview', JSON.stringify(portfolio));

    if (!hasBackend) {
      markDirty(false);
      showToast('Saved locally! Use Export JSON for static hosting.');
      return;
    }

    const res = await fetch('/api/portfolio', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(portfolio),
    });

    if (res.status === 401) {
      showToast('Session expired. Please log in again.');
      location.reload();
      return;
    }
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      showToast(err.error || 'Failed to save changes');
      return;
    }
    markDirty(false);
    showToast('Published! Live website updated.');
  }

  document.getElementById('save-publish-btn').addEventListener('click', savePortfolio);
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (!adminShell.hidden) savePortfolio();
    }
  });

  // Color presets
  document.querySelectorAll('.preset-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      portfolio.site.accentDark = chip.dataset.dark;
      portfolio.site.accentLight = chip.dataset.light;
      document.getElementById('site-accentDark').value = chip.dataset.dark;
      document.getElementById('site-accentLight').value = chip.dataset.light;
      markDirty(true);
      showToast(`Applied preset: ${chip.textContent}`);
    });
  });

  // Upload CV PDF
  document.getElementById('upload-cv-btn').addEventListener('click', async () => {
    const fileInput = document.getElementById('cv-file-input');
    const statusEl = document.getElementById('cv-upload-status');
    const file = fileInput.files[0];

    if (!file) {
      statusEl.textContent = 'Please select a PDF file first.';
      return;
    }
    if (!hasBackend) {
      statusEl.textContent = 'Live PDF upload requires running the Node.js server (node server.js). For static hosting, replace assets/Muhammad-Dawood-Khan-CV.pdf directly.';
      return;
    }

    statusEl.textContent = 'Uploading PDF...';
    const reader = new FileReader();
    reader.onload = async () => {
      const res = await fetch('/api/upload-cv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: file.name, dataBase64: reader.result }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        statusEl.textContent = data.error || 'Upload failed.';
        return;
      }
      statusEl.textContent = `Uploaded successfully (${Math.round(data.bytes / 1024)} KB).`;
      showToast('Original CV PDF replaced on server!');
      const iframe = document.querySelector('.admin-pdf-preview iframe');
      if (iframe) iframe.src = `assets/Muhammad-Dawood-Khan-CV.pdf?t=${Date.now()}`;
    };
    reader.readAsDataURL(file);
  });

  // Inbox Messages
  async function loadMessages() {
    const listRoot = document.getElementById('messages-list');
    const countEl = document.getElementById('inbox-count');
    const statEl = document.getElementById('stat-messages');

    if (!hasBackend) {
      listRoot.innerHTML = '<p class="card-desc">Inbox requires the Node.js backend (<code>node server.js</code>).</p>';
      return;
    }

    const res = await fetch('/api/messages');
    if (!res.ok) return;
    const { messages } = await res.json();
    countEl.textContent = String(messages.length);
    statEl.textContent = String(messages.length);

    listRoot.innerHTML = '';
    if (messages.length === 0) {
      listRoot.appendChild(el('p', { className: 'card-desc', textContent: 'No contact form submissions yet.' }));
      return;
    }

    messages.forEach((m) => {
      const item = el('div', { className: 'message-item' });
      const meta = el('div', { className: 'message-meta' });
      meta.appendChild(el('span', { textContent: `${m.name} (${m.email})` }));
      meta.appendChild(el('span', { textContent: new Date(m.createdAt).toLocaleString() }));
      item.appendChild(meta);
      item.appendChild(el('p', { textContent: m.message }));

      const delBtn = el('button', { type: 'button', className: 'btn btn-danger btn-sm', textContent: 'Delete' });
      delBtn.style.justifySelf = 'start';
      delBtn.addEventListener('click', async () => {
        await fetch(`/api/messages?id=${encodeURIComponent(m.id)}`, { method: 'DELETE' });
        await loadMessages();
        showToast('Message deleted');
      });
      item.appendChild(delBtn);
      listRoot.appendChild(item);
    });
  }

  document.getElementById('refresh-messages-btn').addEventListener('click', loadMessages);

  // Change password
  document.getElementById('change-password-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const statusEl = document.getElementById('pass-status');
    if (!hasBackend) {
      statusEl.textContent = 'Password change is only available when running the Node.js backend.';
      return;
    }
    const currentPassword = document.getElementById('curr-pass').value;
    const newPassword = document.getElementById('new-pass').value;
    const res = await fetch('/api/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      statusEl.textContent = data.error || 'Could not update password';
      return;
    }
    e.target.reset();
    statusEl.textContent = 'Admin password updated!';
    showToast('Password updated');
  });

  // Export & Import JSON
  function downloadJson() {
    const blob = new Blob([JSON.stringify(portfolio, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'portfolio.json';
    a.click();
    URL.revokeObjectURL(url);
  }
  document.getElementById('export-json-btn').addEventListener('click', downloadJson);
  document.getElementById('export-json-btn-2').addEventListener('click', downloadJson);

  document.getElementById('import-json-input').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed.site || !parsed.hero || !parsed.contact) {
          showToast('Invalid portfolio.json structure');
          return;
        }
        portfolio = parsed;
        bindAllFields();
        renderRepeaters();
        updateOverviewStats();
        markDirty(true);
        showToast('Imported JSON! Click Save & Publish to apply.');
      } catch {
        showToast('Could not parse JSON file');
      }
    };
    reader.readAsText(file);
  });

  // Logout
  document.getElementById('logout-btn').addEventListener('click', async () => {
    if (hasBackend) {
      await fetch('/api/auth/logout', { method: 'POST' });
    }
    location.reload();
  });

  init();
})();
