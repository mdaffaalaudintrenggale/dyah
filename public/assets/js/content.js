/* Portfolio — memuat konten dari API Laravel Go (/api/content, dikelola lewat /admin)
   dan merender daftar: organisasi, galeri, skill, sertifikat, karya. */

(() => {
  'use strict';

  function getValue(obj, path) {
    return path.split('.').reduce(function (acc, key) {
      return acc && Object.prototype.hasOwnProperty.call(acc, key) ? acc[key] : undefined;
    }, obj);
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function hexToRgb(hex) {
    var raw = String(hex || '').trim().replace(/^#/, '');
    if (raw.length === 3) {
      raw = raw
        .split('')
        .map(function (c) {
          return c + c;
        })
        .join('');
    }
    if (!/^[0-9a-fA-F]{6}$/.test(raw)) return { r: 255, g: 255, b: 255 };
    return {
      r: parseInt(raw.slice(0, 2), 16),
      g: parseInt(raw.slice(2, 4), 16),
      b: parseInt(raw.slice(4, 6), 16),
    };
  }

  function buildNavLink(item, active) {
    const link = document.createElement('a');
    link.setAttribute('href', item.href);
    link.textContent = item.label;
    if (active) link.classList.add('is-active');
    return link;
  }

  // Susun ulang tautan navbar (desktop + seluler) dan tombol CTA dari admin.
  function applyNavbarContent(navbar, hasDocuments) {
    var settings = navbar && typeof navbar === 'object' ? navbar : {};
    var links = Array.isArray(settings.links)
      ? settings.links.filter(function (item) {
          return (
            item &&
            typeof item.label === 'string' &&
            item.label.trim() &&
            typeof item.href === 'string' &&
            item.href.trim()
          );
        })
      : [];

    // Tautan Dokumen hanya tampil bila memang ada berkas yang dibagikan.
    if (!hasDocuments) {
      links = links.filter(function (item) {
        return item.href !== '#dokumen';
      });
    }

    if (links.length) {
      var activeHref = window.location.hash;
      var desktop = document.querySelector('[data-nav-links]');
      if (desktop) {
        desktop.innerHTML = '';
        links.forEach(function (item) {
          var li = document.createElement('li');
          li.appendChild(buildNavLink(item, item.href === activeHref));
          desktop.appendChild(li);
        });
      }

      var mobile = document.querySelector('[data-nav-mobile-links]');
      if (mobile) {
        mobile.innerHTML = '';
        links.forEach(function (item) {
          mobile.appendChild(buildNavLink(item, false));
        });
      }
    }

    if (typeof settings.ctaLabel === 'string' && settings.ctaLabel.trim()) {
      document.querySelectorAll('[data-nav-cta-label]').forEach(function (el) {
        el.textContent = settings.ctaLabel.trim();
      });
    }
    if (typeof settings.ctaHref === 'string' && settings.ctaHref.trim()) {
      document.querySelectorAll('[data-nav-cta]').forEach(function (el) {
        el.setAttribute('href', settings.ctaHref.trim());
      });
    }
    document.querySelectorAll('[data-nav-menu-cta]').forEach(function (el) {
      if (typeof settings.ctaHref === 'string' && settings.ctaHref.trim()) {
        el.setAttribute('href', settings.ctaHref.trim());
      }
    });
    document.querySelectorAll('[data-nav-menu-cta-label]').forEach(function (el) {
      if (typeof settings.ctaLabel === 'string' && settings.ctaLabel.trim()) {
        el.textContent = settings.ctaLabel.trim();
      }
    });
  }

  // Terapkan pengaturan tampilan global: ikon tab, nama brand, dan warna.
  function applyAppearance(appearance) {
    var settings = appearance && typeof appearance === 'object' ? appearance : {};
    var root = document.documentElement;

    if (typeof settings.textColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(settings.textColor)) {
      root.style.setProperty('--ink', settings.textColor);
    }
    if (
      typeof settings.accentColor === 'string' &&
      /^#[0-9a-fA-F]{3,8}$/.test(settings.accentColor)
    ) {
      root.style.setProperty('--teal', settings.accentColor);
    }
    if (
      typeof settings.backgroundColor === 'string' &&
      /^#[0-9a-fA-F]{3,8}$/.test(settings.backgroundColor)
    ) {
      root.style.setProperty('--paper', settings.backgroundColor);
    }

    if (typeof settings.brandName === 'string' && settings.brandName.trim()) {
      document.querySelectorAll('[data-brand]').forEach(function (el) {
        el.textContent = settings.brandName.trim();
      });
    }

    if (typeof settings.favicon === 'string' && settings.favicon.trim()) {
      var icon = document.querySelector('link[rel="icon"]');
      if (icon) icon.setAttribute('href', settings.favicon.trim());
    }
  }

  // Terapkan pilihan 1 foto / 2 foto dari panel admin.
  function applyHeroMode(hero) {
    var settings = hero && typeof hero === 'object' ? hero : {};
    var mode = settings.photoMode === 'single' ? 'single' : 'dual';
    var heroEl = document.querySelector('.hero');
    var portrait = document.querySelector('.hero-portrait');

    if (heroEl) heroEl.classList.toggle('is-single', mode === 'single');
    if (portrait) {
      portrait.classList.toggle('is-single', mode === 'single');
      portrait.setAttribute('data-photo-mode', mode);
    }

    var button = document.querySelector('.hero-switch');
    if (button) {
      button.setAttribute('aria-pressed', 'false');
      button.hidden = mode === 'single';
    }
  }

  // Atur tampilan kaca navbar dari panel admin: warna, transparansi, blur.
  function applyNavbarSettings(navbar) {
    var settings = navbar && typeof navbar === 'object' ? navbar : {};
    var rgb = hexToRgb(settings.color || '#ffffff');

    var transparency = parseFloat(settings.transparency);
    if (!isFinite(transparency)) transparency = 100;
    transparency = clamp(transparency, 0, 100);
    var alpha = 1 - transparency / 100;

    var blur = parseFloat(settings.blur);
    if (!isFinite(blur)) blur = 28;
    blur = clamp(blur, 0, 60);

    var root = document.documentElement;
    root.style.setProperty(
      '--site-nav-bg',
      'rgba(' + rgb.r + ', ' + rgb.g + ', ' + rgb.b + ', ' + alpha.toFixed(3) + ')'
    );
    root.style.setProperty('--site-nav-blur', blur + 'px');
  }

  function make(tag, className) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    return node;
  }

  function setText(node, value) {
    if (typeof value === 'string') node.textContent = value;
  }

  function isList(value) {
    return Array.isArray(value);
  }

  function renderFacts(container, list) {
    if (!container || !isList(list)) return;
    container.innerHTML = '';
    list.forEach(function (item) {
      const row = make('div');
      const dt = make('dt');
      const dd = make('dd');
      setText(dt, item && item.label);
      setText(dd, item && item.value);
      row.appendChild(dt);
      row.appendChild(dd);
      container.appendChild(row);
    });
  }

  function renderTags(list) {
    const ul = make('ul', 'tags');
    (isList(list) ? list : []).forEach(function (tag) {
      const li = make('li');
      setText(li, tag);
      ul.appendChild(li);
    });
    return ul;
  }

  function populateImage(img, src, alt) {
    if (typeof src === 'string' && src.trim()) img.setAttribute('src', src);
    if (typeof alt === 'string') img.setAttribute('alt', alt);
    img.setAttribute('loading', 'lazy');
  }

  function renderOrganizations(container, list) {
    if (!container || !isList(list)) return;
    container.innerHTML = '';
    list.forEach(function (item, index) {
      const card = make('article', 'org-card');
      card.setAttribute('data-reveal', '');
      card.style.setProperty('--i', String((index % 3) + 1));

      const media = make('div', 'org-media');
      const img = make('img');
      populateImage(img, item.photo, 'Foto kegiatan ' + (item.name || 'organisasi'));
      const year = make('span', 'org-year');
      setText(year, item.year);
      media.appendChild(img);
      media.appendChild(year);

      const body = make('div', 'org-body');
      const role = make('p', 'org-role');
      const name = make('h3', 'org-name');
      const desc = make('p', 'org-desc');
      setText(role, item.role);
      setText(name, item.name);
      setText(desc, item.desc);

      body.appendChild(role);
      body.appendChild(name);
      body.appendChild(desc);
      body.appendChild(renderTags(item.tags));

      card.appendChild(media);
      card.appendChild(body);
      container.appendChild(card);
    });
  }

  function renderGallery(container, list) {
    if (!container || !isList(list)) return;
    container.innerHTML = '';
    list.forEach(function (item) {
      const fig = make('div', 'gallery-item');
      fig.setAttribute('role', 'listitem');
      const img = make('img');
      populateImage(img, item.photo, item.alt || 'Dokumentasi kegiatan');
      fig.appendChild(img);
      container.appendChild(fig);
    });
  }

  function renderSkills(container, list) {
    if (!container || !isList(list)) return;
    container.innerHTML = '';
    list.forEach(function (item, index) {
      const card = make('article', 'skill-card');
      card.setAttribute('data-reveal', '');
      card.style.setProperty('--i', String((index % 3) + 1));

      const top = make('div', 'skill-top');
      const num = make('span', 'skill-num');
      setText(num, String(index + 1).padStart(2, '0'));
      top.appendChild(num);

      if (item.icon) {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'icon skill-icon');
        svg.setAttribute('aria-hidden', 'true');
        const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
        use.setAttribute('href', '#' + item.icon);
        svg.appendChild(use);
        top.appendChild(svg);
      }

      const title = make('h3');
      const desc = make('p', 'skill-desc');
      setText(title, item.title);
      setText(desc, item.desc);

      card.appendChild(top);
      card.appendChild(title);
      card.appendChild(desc);
      card.appendChild(renderTags(item.tags));
      container.appendChild(card);
    });
  }

  function renderProjects(container, list) {
    if (!container || !isList(list)) return;
    container.innerHTML = '';
    list.forEach(function (item, index) {
      const card = make('article', 'project');
      card.setAttribute('data-reveal', '');
      if (index % 2 === 1) card.style.setProperty('--i', '1');

      const link = typeof item.link === 'string' && item.link.trim() ? item.link : '#kontak';

      const media = make('a', 'project-media burn');
      media.setAttribute('href', link);
      media.setAttribute('aria-label', 'Lihat ' + (item.title || 'karya'));
      const img = make('img');
      populateImage(img, item.photo, item.title || 'Karya');
      const cat = make('span', 'project-cat');
      setText(cat, item.category);
      media.appendChild(img);
      media.appendChild(cat);

      const row = make('div', 'project-row');
      const meta = make('span', 'project-meta');
      setText(meta, [item.category, item.year].filter(Boolean).join(' · '));
      row.appendChild(meta);

      const title = make('h3');
      const desc = make('p', 'project-desc');
      setText(title, item.title);
      setText(desc, item.desc);

      const actions = make('div', 'project-actions');
      const action = make('a', 'cut-btn');
      action.setAttribute('href', link);
      setText(action, 'Studi kasus ');
      const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      arrow.setAttribute('class', 'icon');
      arrow.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', '#i-arrow');
      arrow.appendChild(use);
      action.appendChild(arrow);
      actions.appendChild(action);

      card.appendChild(media);
      card.appendChild(row);
      card.appendChild(title);
      card.appendChild(desc);
      card.appendChild(renderTags(item.tags));
      card.appendChild(actions);
      container.appendChild(card);
    });
  }

  function renderDocuments(container, list) {
    const section = document.getElementById('dokumen');
    if (!container) return;

    const items = (isList(list) ? list : []).filter(function (item) {
      return item && (typeof item.file === 'string' && item.file.trim());
    });

    container.innerHTML = '';

    if (!items.length) {
      if (section) section.hidden = true;
      return;
    }

    if (section) section.hidden = false;

    items.forEach(function (item, index) {
      const file = item.file.trim();
      const name = file.split('?')[0].toLowerCase();
      const isPdf = /\.pdf$/.test(name);
      const isImage = /\.(png|jpe?g|webp|gif|avif)$/.test(name);

      const card = make('a', 'doc-card');
      card.href = file;
      card.target = '_blank';
      card.rel = 'noopener';
      card.setAttribute('data-reveal', '');
      card.style.setProperty('--i', String(index % 3));

      const badge = make('span', 'doc-type');
      badge.textContent = isPdf ? 'PDF' : isImage ? 'IMG' : 'FILE';

      const body = make('div', 'doc-body');

      if (typeof item.year === 'string' && item.year.trim()) {
        const meta = make('span', 'doc-meta');
        setText(meta, item.year.trim());
        body.appendChild(meta);
      }

      const title = make('strong', 'doc-title');
      setText(title, typeof item.title === 'string' && item.title.trim() ? item.title : 'Dokumen');
      body.appendChild(title);

      if (typeof item.desc === 'string' && item.desc.trim()) {
        const desc = make('p', 'doc-desc');
        setText(desc, item.desc.trim());
        body.appendChild(desc);
      }

      const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      arrow.setAttribute('class', 'icon');
      arrow.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', '#i-arrow');
      arrow.appendChild(use);

      card.appendChild(badge);
      card.appendChild(body);
      card.appendChild(arrow);
      container.appendChild(card);
    });
  }

  function renderCertificates(list) {
    const carousel = document.getElementById('certCarousel');
    if (!carousel || !isList(list) || !list.length) return;

    const ui = carousel.querySelector('.carousel-ui');
    const dotsBox = carousel.querySelector('.carousel-dots');
    if (!ui || !dotsBox) return;

    Array.prototype.slice.call(carousel.querySelectorAll('img')).forEach(function (img) {
      img.remove();
    });
    dotsBox.innerHTML = '';

    list.forEach(function (item, index) {
      const img = make('img');
      populateImage(img, item.photo, item.title || 'Sertifikat ' + (index + 1));
      if (index === 0) {
        img.classList.add('is-current');
        img.removeAttribute('loading');
      }
      carousel.insertBefore(img, ui);

      const dot = make('button');
      dot.type = 'button';
      dot.setAttribute('aria-label', item.title || 'Sertifikat ' + (index + 1));
      dot.setAttribute('aria-selected', index === 0 ? 'true' : 'false');
      if (index === 0) dot.classList.add('is-current');
      dotsBox.appendChild(dot);
    });
  }

  function applyContent(content) {
    if (!content) return;

    applyAppearance(content.appearance);
    applyNavbarSettings(content.navbar);
    applyNavbarContent(
      content.navbar,
      Array.isArray(content.documents) &&
        content.documents.some(function (item) {
          return item && typeof item.file === 'string' && item.file.trim();
        })
    );
    applyHeroMode(content.hero);

    document.querySelectorAll('[data-edit]').forEach(function (el) {
      const value = getValue(content, el.getAttribute('data-edit'));
      if (typeof value === 'string') el.textContent = value;
    });

    document.querySelectorAll('[data-edit-img]').forEach(function (el) {
      const value = getValue(content, el.getAttribute('data-edit-img'));
      if (typeof value === 'string' && value.trim()) el.setAttribute('src', value);
    });

    document.querySelectorAll('[data-edit-href]').forEach(function (el) {
      const key = el.getAttribute('data-edit-href');
      const value = getValue(content, key);
      if (typeof value !== 'string' || !value.trim()) return;
      const isEmail = key === 'contact.email';
      el.setAttribute('href', isEmail ? 'mailto:' + value : value);
    });

    renderFacts(document.querySelector('[data-list="heroStats"]'), getValue(content, 'heroPanels.stats'));
    renderFacts(document.querySelector('[data-list="aboutFacts"]'), getValue(content, 'about.facts'));
    renderFacts(document.querySelector('[data-list="certificateFacts"]'), getValue(content, 'certificateInfo.facts'));
    renderOrganizations(document.querySelector('[data-list="organizations"]'), content.organizations);
    renderGallery(document.querySelector('[data-list="gallery"]'), content.gallery);
    renderSkills(document.querySelector('[data-list="skills"]'), content.skills);
    renderProjects(document.querySelector('[data-list="projects"]'), content.projects);
    renderDocuments(document.querySelector('[data-list="documents"]'), content.documents);
    renderCertificates(content.certificates);

    if (content.site && content.site.title) {
      document.title = content.site.title;
    }
  }

  // file:// tidak bisa fetch; biarkan konten statis bawaan tetap tampil.
  if (window.location.protocol === 'file:') {
    window.__portfolioContentReady = Promise.resolve(false);
    return;
  }

  window.__portfolioContentReady = fetch('api/content', { cache: 'no-store' })
    .then(function (res) {
      if (!res.ok) throw new Error('no content');
      return res.json();
    })
    .then(function (content) {
      applyContent(content);
      return true;
    })
    .catch(function () {
      /* diamkan: fallback ke konten default di HTML */
      return false;
    });
})();
