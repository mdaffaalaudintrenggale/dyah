/* Panel admin portfolio — login, edit semua bagian, tambah/hapus item, upload foto. */

(() => {
  'use strict';

  const TOKEN_KEY = 'portfolioAdminToken';
  const loginView = document.getElementById('login');
  const appView = document.getElementById('app');
  const loginForm = document.getElementById('loginForm');
  const loginBtn = document.getElementById('loginBtn');
  const loginError = document.getElementById('loginError');
  const passwordInput = document.getElementById('password');
  const passwordForm = document.getElementById('passwordForm');
  const currentPasswordInput = document.getElementById('currentPassword');
  const newPasswordInput = document.getElementById('newPassword');
  const confirmPasswordInput = document.getElementById('confirmPassword');
  const passwordBtn = document.getElementById('passwordBtn');
  const saveBtn = document.getElementById('saveBtn');
  const logoutBtn = document.getElementById('logoutBtn');
  const toastEl = document.getElementById('toast');
  const brandPreviews = Array.prototype.slice.call(document.querySelectorAll('[data-edit-brand]'));

  // Kontrol tampilan navbar (warna, transparansi, blur).
  const navbarColorInput = document.getElementById('navbarColor');
  const navbarTransparencyInput = document.getElementById('navbarTransparency');
  const navbarBlurInput = document.getElementById('navbarBlur');
  const navbarPreview = document.getElementById('navbarPreview');
  const navbarTransparencyOut = document.getElementById('navbarTransparencyOut');
  const navbarBlurOut = document.getElementById('navbarBlurOut');

  // Kontrol tampilan global (ikon tab, nama brand, warna).
  const brandNameInput = document.getElementById('brandName');
  const textColorInput = document.getElementById('textColor');
  const accentColorInput = document.getElementById('accentColor');
  const backgroundColorInput = document.getElementById('backgroundColor');
  const themePreview = document.getElementById('themePreview');
  const faviconPreview = document.querySelector('[data-preview-key="appearance.favicon"]');

  const ICON_OPTIONS = [
    { value: 'i-layers', label: 'Layers' },
    { value: 'i-pen', label: 'Pen' },
    { value: 'i-mic', label: 'Mic' },
    { value: 'i-spark', label: 'Spark' },
    { value: 'i-award', label: 'Award' },
    { value: 'i-calendar', label: 'Kalender' },
  ];

  const LIST_CONFIG = {
    organizations: {
      path: 'organizations',
      label: 'Organisasi',
      titleField: 'name',
      fields: [
        { field: 'year', label: 'Tahun', type: 'text' },
        { field: 'role', label: 'Peran', type: 'text' },
        { field: 'name', label: 'Nama organisasi', type: 'text' },
        { field: 'desc', label: 'Deskripsi', type: 'textarea' },
        { field: 'tags', label: 'Tag (pisahkan dengan koma)', type: 'tags' },
        { field: 'photo', label: 'Foto', type: 'image' },
      ],
      blank: () => ({ year: '2026', role: '', name: 'Organisasi baru', desc: '', tags: [], photo: '' }),
    },
    gallery: {
      path: 'gallery',
      label: 'Foto galeri',
      titleField: 'alt',
      fields: [
        { field: 'photo', label: 'Foto', type: 'image' },
        { field: 'alt', label: 'Keterangan / teks alternatif', type: 'text' },
      ],
      blank: () => ({ photo: '', alt: 'Dokumentasi kegiatan' }),
    },
    skills: {
      path: 'skills',
      label: 'Skill',
      titleField: 'title',
      fields: [
        { field: 'title', label: 'Judul skill', type: 'text' },
        { field: 'icon', label: 'Ikon', type: 'select', options: ICON_OPTIONS },
        { field: 'desc', label: 'Deskripsi', type: 'textarea' },
        { field: 'tags', label: 'Tools / tag (pisahkan dengan koma)', type: 'tags' },
      ],
      blank: () => ({ icon: 'i-layers', title: 'Skill baru', desc: '', tags: [] }),
    },
    certificates: {
      path: 'certificates',
      label: 'Sertifikat',
      titleField: 'title',
      fields: [
        { field: 'title', label: 'Judul / nama sertifikat', type: 'text' },
        { field: 'photo', label: 'Foto sertifikat', type: 'image' },
      ],
      blank: () => ({ title: 'Sertifikat baru', photo: '' }),
    },
    documents: {
      path: 'documents',
      label: 'Dokumen',
      titleField: 'title',
      fields: [
        { field: 'title', label: 'Judul dokumen', type: 'text' },
        { field: 'year', label: 'Tahun / keterangan', type: 'text' },
        { field: 'desc', label: 'Deskripsi', type: 'textarea' },
        { field: 'file', label: 'Berkas (PDF atau gambar, maks 8 MB)', type: 'file' },
      ],
      blank: () => ({ title: '', year: '', desc: '', file: '' }),
    },
    projects: {
      path: 'projects',
      label: 'Karya',
      titleField: 'title',
      fields: [
        { field: 'title', label: 'Judul karya', type: 'text' },
        { field: 'category', label: 'Kategori', type: 'text' },
        { field: 'year', label: 'Tahun', type: 'text' },
        { field: 'desc', label: 'Deskripsi', type: 'textarea' },
        { field: 'photo', label: 'Foto karya', type: 'image' },
        { field: 'tags', label: 'Tag (pisahkan dengan koma)', type: 'tags' },
        { field: 'link', label: 'Tautan (URL atau #kontak)', type: 'text' },
      ],
      blank: () => ({ title: 'Karya baru', category: '', year: '2026', desc: '', photo: '', tags: [], link: '#kontak' }),
    },
    aboutFacts: {
      path: 'about.facts',
      label: 'Fakta',
      titleField: 'label',
      compact: true,
      fields: [
        { field: 'label', label: 'Label', type: 'text' },
        { field: 'value', label: 'Isi', type: 'text' },
      ],
      blank: () => ({ label: 'Label', value: '' }),
    },
    certificateFacts: {
      path: 'certificateInfo.facts',
      label: 'Fakta',
      titleField: 'label',
      compact: true,
      fields: [
        { field: 'label', label: 'Label', type: 'text' },
        { field: 'value', label: 'Isi', type: 'text' },
      ],
      blank: () => ({ label: 'Label', value: '' }),
    },
    navbarLinks: {
      path: 'navbar.links',
      label: 'Tautan navbar',
      titleField: 'label',
      compact: true,
      fields: [
        { field: 'label', label: 'Label menu', type: 'text' },
        { field: 'href', label: 'Tautan (#tentang atau URL)', type: 'text' },
      ],
      blank: () => ({ label: 'Menu baru', href: '#tentang' }),
    },
  };

  let content = {};
  let toastTimer = null;
  let saving = false;

  const MAX_UPLOAD_SIZE = 8 * 1024 * 1024;
  const pendingUploads = new Map();

  function readAsDataURL(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () {
        resolve(reader.result);
      };
      reader.onerror = function () {
        reject(new Error('Gagal membaca berkas.'));
      };
      reader.readAsDataURL(file);
    });
  }

  function isPdfFile(file) {
    return file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  }

  function validateUpload(file, allowPdf) {
    if (!file) return 'Berkas tidak ditemukan.';
    if (file.size > MAX_UPLOAD_SIZE) return 'Ukuran berkas terlalu besar (maks 8 MB).';

    const type = String(file.type || '').toLowerCase();
    const name = String(file.name || '').toLowerCase();
    const byType = /^image\/(png|jpeg|webp|gif|avif)$/.test(type) ||
      (allowPdf && type === 'application/pdf');
    const byName = /\.(png|jpe?g|webp|gif|avif)$/.test(name) ||
      (allowPdf && /\.pdf$/.test(name));

    if (!byType && !byName) {
      return allowPdf
        ? 'Format tidak didukung. Gunakan gambar atau PDF.'
        : 'Format tidak didukung. Gunakan JPG, PNG, WebP, GIF, atau AVIF.';
    }
    return '';
  }

  function queueUpload(input, file, apply) {
    pendingUploads.set(input, { file: file, apply: apply });
  }

  function validateAndQueue(input, file, allowPdf, apply) {
    const error = validateUpload(file, allowPdf);
    if (error) {
      toast(error, true);
      input.value = '';
      return false;
    }
    queueUpload(input, file, apply);
    return true;
  }

  const getToken = () => sessionStorage.getItem(TOKEN_KEY) || '';

  function api(path, options = {}) {
    const headers = Object.assign({}, options.headers);
    const token = getToken();
    if (token) headers.Authorization = 'Bearer ' + token;
    if (options.body) headers['Content-Type'] = 'application/json';

    return fetch(path, Object.assign({}, options, { headers })).then(async (res) => {
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err = new Error(data.error || 'Permintaan gagal.');
        err.status = res.status;
        throw err;
      }
      return data;
    });
  }

  function toast(message, isError) {
    toastEl.textContent = message;
    toastEl.classList.toggle('is-error', Boolean(isError));
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 3200);
  }

  function getValue(obj, path) {
    return path.split('.').reduce((acc, key) => (acc == null ? acc : acc[key]), obj);
  }

  function setValue(obj, path, value) {
    const keys = path.split('.');
    let node = obj;
    keys.forEach((key, i) => {
      if (i === keys.length - 1) {
        node[key] = value;
      } else {
        if (!node[key] || typeof node[key] !== 'object') node[key] = {};
        node = node[key];
      }
    });
  }

  function ensureArray(path) {
    let arr = getValue(content, path);
    if (!Array.isArray(arr)) {
      arr = [];
      setValue(content, path, arr);
    }
    return arr;
  }

  function clampNumber(value, min, max, fallback) {
    const num = parseFloat(value);
    if (!isFinite(num)) return fallback;
    return Math.min(Math.max(num, min), max);
  }

  function hexToRgb(hex) {
    let raw = String(hex || '').trim().replace(/^#/, '');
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

  function updateNavbarPreview() {
    if (!navbarPreview) return;

    const color = navbarColorInput ? navbarColorInput.value : '#ffffff';
    const transparency = navbarTransparencyInput
      ? clampNumber(navbarTransparencyInput.value, 0, 100, 100)
      : 100;
    const blur = navbarBlurInput ? clampNumber(navbarBlurInput.value, 0, 60, 28) : 28;
    const rgb = hexToRgb(color);
    const alpha = 1 - transparency / 100;

    navbarPreview.style.setProperty(
      '--preview-bg',
      'rgba(' + rgb.r + ', ' + rgb.g + ', ' + rgb.b + ', ' + alpha.toFixed(3) + ')'
    );
    navbarPreview.style.setProperty('--preview-blur', blur + 'px');

    if (navbarTransparencyOut) navbarTransparencyOut.textContent = transparency + '%';
    if (navbarBlurOut) navbarBlurOut.textContent = blur + 'px';
  }

  function updateAppearancePreview() {
    if (brandNameInput) {
      brandPreviews.forEach(function (el) {
        el.textContent = brandNameInput.value.trim() || 'Dyah';
      });
    }

    const brand = themePreview ? themePreview.querySelector('.theme-preview-brand') : null;
    if (brand && brandNameInput) {
      brand.innerHTML = '';
      brand.appendChild(document.createTextNode(brandNameInput.value.trim() || 'Dyah'));
      const dot = document.createElement('span');
      dot.textContent = '.';
      brand.appendChild(dot);
    }

    const heroPreview = document.getElementById('heroNamePreview');
    if (heroPreview) {
      const firstInput = document.getElementById('firstName');
      const lastInput = document.getElementById('lastName');
      const fullName = [firstInput ? firstInput.value.trim() : '', lastInput ? lastInput.value.trim() : '']
        .filter(Boolean)
        .join(' ');
      heroPreview.textContent = fullName || 'Nama Kamu';
    }

    if (themePreview) {
      if (textColorInput) themePreview.style.setProperty('--preview-text', textColorInput.value);
      if (accentColorInput) themePreview.style.setProperty('--preview-accent', accentColorInput.value);
      if (backgroundColorInput) themePreview.style.setProperty('--preview-bg', backgroundColorInput.value);
    }
  }

  // ---------- Isi form statis ----------
  function fillStatic() {
    document.querySelectorAll('[data-key]').forEach((input) => {
      const value = getValue(content, input.getAttribute('data-key'));
      if (typeof value === 'string' || typeof value === 'number') {
        input.value = String(value);
      }
    });

    document.querySelectorAll('[data-preview-key]').forEach((img) => {
      const value = getValue(content, img.getAttribute('data-preview-key'));
      if (typeof value === 'string' && value.trim()) img.src = value;
    });

    if (brandPreviews.length) {
      const brand = getValue(content, 'appearance.brandName') || getValue(content, 'hero.firstName') || '';
      brandPreviews.forEach(function (el) {
        el.textContent = brand;
      });
    }

    updateAppearancePreview();
    updateNavbarPreview();
  }

  // ---------- Editor daftar ----------
  function fieldInput(cfgKey, index, field, value) {
    const wrap = document.createElement('div');
    wrap.className = field.type === 'textarea' || field.type === 'image' || field.type === 'file' ? 'col-12' : 'col-md-6';

    const label = document.createElement('label');
    label.className = 'form-label';
    label.textContent = field.label;
    wrap.appendChild(label);

    if (field.type === 'textarea') {
      const input = document.createElement('textarea');
      input.className = 'form-control';
      input.rows = 3;
      input.value = value == null ? '' : String(value);
      bindListInput(input, cfgKey, index, field);
      wrap.appendChild(input);
      return wrap;
    }

    if (field.type === 'tags') {
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'form-control';
      input.placeholder = 'Tag 1, Tag 2';
      input.value = Array.isArray(value) ? value.join(', ') : '';
      bindListInput(input, cfgKey, index, field);
      wrap.appendChild(input);
      return wrap;
    }

    if (field.type === 'select') {
      const select = document.createElement('select');
      select.className = 'form-select';
      (field.options || []).forEach((opt) => {
        const option = document.createElement('option');
        option.value = opt.value;
        option.textContent = opt.label;
        select.appendChild(option);
      });
      select.value = value || (field.options && field.options[0] && field.options[0].value) || '';
      bindListInput(select, cfgKey, index, field);
      wrap.appendChild(select);
      return wrap;
    }

    if (field.type === 'image' || field.type === 'file') {
      const allowPdf = field.type === 'file';
      const row = document.createElement('div');
      row.className = 'photo-row';

      const img = document.createElement('img');
      img.className = 'admin-thumb';
      img.alt = 'Pratinjau berkas';

      const badge = document.createElement('span');
      badge.className = 'admin-file-badge';
      badge.hidden = true;
      badge.textContent = 'PDF';

      const showPreview = function (path) {
        if (img.dataset.previewUrl) {
          URL.revokeObjectURL(img.dataset.previewUrl);
          delete img.dataset.previewUrl;
        }
        if (typeof path === 'string' && /\.pdf(\?|$)/i.test(path)) {
          img.hidden = true;
          badge.hidden = false;
          badge.textContent = 'PDF';
        } else if (typeof path === 'string' && path.trim()) {
          img.hidden = false;
          badge.hidden = true;
          img.src = path;
        } else {
          img.hidden = false;
          badge.hidden = true;
          img.removeAttribute('src');
        }
      };
      showPreview(value);

      const box = document.createElement('div');
      box.className = 'flex-grow-1';
      const file = document.createElement('input');
      file.type = 'file';
      file.className = 'form-control form-control-sm';
      file.accept = allowPdf
        ? 'application/pdf,image/png,image/jpeg,image/webp,image/gif,image/avif'
        : 'image/png,image/jpeg,image/webp,image/gif,image/avif';
      file.dataset.list = cfgKey;
      file.dataset.index = String(index);
      file.dataset.field = field.field;

      const hint = document.createElement('div');
      hint.className = 'form-text';
      hint.textContent = allowPdf
        ? 'PDF/JPG/PNG/WebP, maks 8 MB. Diunggah saat klik Simpan.'
        : 'JPG/PNG/WebP, maks 8 MB. Diunggah saat klik Simpan.';

      file.addEventListener('change', function () {
        const chosen = file.files && file.files[0];
        if (!chosen) return;

        const apply = function (path) {
          const item = ensureArray(LIST_CONFIG[cfgKey].path)[index];
          if (item) item[field.field] = path;
          showPreview(path);
        };

        if (!validateAndQueue(file, chosen, allowPdf, apply)) return;

        if (img.dataset.previewUrl) URL.revokeObjectURL(img.dataset.previewUrl);
        const previewUrl = URL.createObjectURL(chosen);
        img.dataset.previewUrl = previewUrl;

        if (isPdfFile(chosen)) {
          img.hidden = true;
          badge.hidden = false;
          badge.textContent = 'PDF · ' + chosen.name;
        } else {
          img.hidden = false;
          badge.hidden = true;
          img.src = previewUrl;
        }
        toast('Berkas siap. Klik Simpan untuk mengunggah.');
      });

      box.appendChild(file);
      box.appendChild(hint);
      row.appendChild(img);
      row.appendChild(badge);
      row.appendChild(box);
      wrap.appendChild(row);
      return wrap;
    }

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'form-control';
    input.value = value == null ? '' : String(value);
    bindListInput(input, cfgKey, index, field);
    wrap.appendChild(input);
    return wrap;
  }

  function bindListInput(input, cfgKey, index, field) {
    input.dataset.list = cfgKey;
    input.dataset.index = String(index);
    input.dataset.field = field.field;
    input.addEventListener('input', function () {
      const item = ensureArray(LIST_CONFIG[cfgKey].path)[index];
      if (!item) return;
      if (field.type === 'tags') {
        item[field.field] = input.value
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean);
      } else {
        item[field.field] = input.value;
      }
    });
  }

  function renderEditor(cfgKey) {
    const cfg = LIST_CONFIG[cfgKey];
    const container = document.querySelector('[data-list-editor="' + cfgKey + '"]');
    if (!cfg || !container) return;

    const list = ensureArray(cfg.path);
    container.innerHTML = '';

    const toolbar = document.createElement('div');
    toolbar.className = 'd-flex align-items-center justify-content-between gap-2 mb-3';

    const count = document.createElement('span');
    count.className = 'text-muted fs-13';
    count.textContent = list.length + ' item';

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'btn btn-sm btn-success';
    addBtn.textContent = '+ Tambah ' + cfg.label;
    addBtn.addEventListener('click', function () {
      ensureArray(cfg.path).push(cfg.blank());
      renderEditor(cfgKey);
    });

    toolbar.appendChild(count);
    toolbar.appendChild(addBtn);
    container.appendChild(toolbar);

    list.forEach(function (item, index) {
      const card = document.createElement('div');
      card.className = 'list-item' + (cfg.compact ? ' is-compact' : '');

      const head = document.createElement('div');
      head.className = 'list-item-head';

      const title = document.createElement('strong');
      const label = item && item[cfg.titleField] ? item[cfg.titleField] : cfg.label + ' ' + (index + 1);
      title.textContent = label;
      head.appendChild(title);

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn btn-sm btn-soft-danger';
      del.textContent = 'Hapus';
      del.addEventListener('click', function () {
        if (!window.confirm('Hapus "' + label + '"?')) return;
        ensureArray(cfg.path).splice(index, 1);
        renderEditor(cfgKey);
      });
      head.appendChild(del);
      card.appendChild(head);

      const grid = document.createElement('div');
      grid.className = 'row g-3';
      cfg.fields.forEach(function (field) {
        grid.appendChild(fieldInput(cfgKey, index, field, item ? item[field.field] : ''));
      });
      card.appendChild(grid);
      container.appendChild(card);
    });

    if (!list.length) {
      const empty = document.createElement('p');
      empty.className = 'text-muted fs-13 mb-0';
      empty.textContent = 'Belum ada item. Klik tombol tambah di atas.';
      container.appendChild(empty);
    }
  }

  function renderAllEditors() {
    Object.keys(LIST_CONFIG).forEach(renderEditor);
  }

  // ---------- Upload foto statis (hero, tentang, dll) ----------
  function bindStaticUploads() {
    document.querySelectorAll('[data-upload-key]').forEach(function (file) {
      file.addEventListener('change', function () {
        const chosen = file.files && file.files[0];
        if (!chosen) return;

        const key = file.getAttribute('data-upload-key');
        const preview = document.querySelector('[data-preview-key="' + key + '"]');
        const hidden = document.querySelector('[data-key="' + key + '"]');

        const apply = function (path) {
          setValue(content, key, path);
          if (hidden) hidden.value = path;
          if (preview) {
            if (preview.dataset.previewUrl) {
              URL.revokeObjectURL(preview.dataset.previewUrl);
              delete preview.dataset.previewUrl;
            }
            preview.src = path;
          }
        };

        if (!validateAndQueue(file, chosen, false, apply)) return;

        if (preview) {
          if (preview.dataset.previewUrl) URL.revokeObjectURL(preview.dataset.previewUrl);
          const previewUrl = URL.createObjectURL(chosen);
          preview.dataset.previewUrl = previewUrl;
          preview.src = previewUrl;
        }
        toast('Foto siap. Klik Simpan untuk mengunggah.');
      });
    });
  }

  // ---------- Muat / simpan ----------
  async function loadContent() {
    try {
      content = await api('api/content');

      if (!content.navbar || typeof content.navbar !== 'object') content.navbar = {};
      const nav = content.navbar;
      if (typeof nav.color !== 'string' || !nav.color.trim()) nav.color = '#ffffff';
      if (!isFinite(parseFloat(nav.transparency))) nav.transparency = 100;
      if (!isFinite(parseFloat(nav.blur))) nav.blur = 28;
      if (typeof nav.ctaLabel !== 'string') nav.ctaLabel = 'Kontak';
      if (typeof nav.ctaHref !== 'string') nav.ctaHref = '#kontak';
      const appearance = content.appearance || (content.appearance = {});
      if (typeof appearance.favicon !== 'string' || !appearance.favicon.trim()) appearance.favicon = 'assets/favicon.svg';
      if (typeof appearance.brandName !== 'string' || !appearance.brandName.trim()) appearance.brandName = getValue(content, 'hero.firstName') || 'Dyah';
      if (typeof appearance.textColor !== 'string' || !appearance.textColor.trim()) appearance.textColor = '#0b1026';
      if (typeof appearance.accentColor !== 'string' || !appearance.accentColor.trim()) appearance.accentColor = '#0a7a8c';
      if (typeof appearance.backgroundColor !== 'string' || !appearance.backgroundColor.trim()) appearance.backgroundColor = '#eef3f4';

      if (!Array.isArray(nav.links) || !nav.links.length) {
        nav.links = [
          { label: 'Tentang', href: '#tentang' },
          { label: 'Organisasi', href: '#organisasi' },
          { label: 'Skill', href: '#skill' },
          { label: 'Sertifikat', href: '#sertifikat' },
          { label: 'Karya', href: '#karya' },
          { label: 'Dokumen', href: '#dokumen' },
        ];
      }

      fillStatic();
      renderAllEditors();
    } catch (err) {
      toast(err.message, true);
    }
  }

  function collectStatic() {
    document.querySelectorAll('[data-key]').forEach((input) => {
      const key = input.getAttribute('data-key');
      let value = input.value;

      // Navbar: simpan angka sebagai number, jaga slider tetap dalam batas.
      if (key === 'navbar.transparency') {
        value = Math.round(clampNumber(value, 0, 100, 100));
      } else if (key === 'navbar.blur') {
        value = Math.round(clampNumber(value, 0, 60, 28));
      } else {
        value = typeof value === 'string' ? value.trim() : value;
      }

      setValue(content, key, value);
    });

    if (content.navbar) {
      content.navbar.color = content.navbar.color || '#ffffff';
      content.navbar.ctaLabel = content.navbar.ctaLabel || 'Kontak';
      content.navbar.ctaHref = content.navbar.ctaHref || '#kontak';
    }
  }

  async function uploadPendingFiles() {
    // Buang entri yang formulirnya sudah tidak ada (mis. item dihapus).
    Array.from(pendingUploads.keys()).forEach(function (input) {
      if (!input.isConnected) pendingUploads.delete(input);
    });

    const entries = Array.from(pendingUploads.entries());
    let done = 0;

    for (const entry of entries) {
      const input = entry[0];
      const pending = entry[1];
      done += 1;

      toast('Mengunggah ' + done + '/' + entries.length + ': ' + pending.file.name + '…');

      const dataUrl = await readAsDataURL(pending.file);
      const data = await api('api/upload', {
        method: 'POST',
        body: JSON.stringify({ filename: pending.file.name, dataUrl: dataUrl }),
      }).catch(function (err) {
        err.message = pending.file.name + ': ' + err.message;
        throw err;
      });

      pending.apply(data.path);
      pendingUploads.delete(input);
    }

    if (done > 0) toast('Berkas terunggah. Menyimpan konten…');
  }

  async function save() {
    if (saving) return;
    collectStatic();

    saving = true;
    saveBtn.disabled = true;
    try {
      // Foto/berkas baru baru benar-benar diunggah di sini, setelah klik Simpan.
      await uploadPendingFiles();
      await api('api/content', { method: 'PUT', body: JSON.stringify(content) });
      toast('Perubahan tersimpan. Situs sudah diperbarui.');
      fillStatic();
      renderAllEditors();
    } catch (err) {
      toast(err.message, true);
      if (err.status === 401) {
        sessionStorage.removeItem(TOKEN_KEY);
        showLogin();
      }
    } finally {
      saving = false;
      saveBtn.disabled = false;
    }
  }

  function showApp() {
    loginView.hidden = true;
    appView.hidden = false;
    loadContent();
  }

  function showLogin() {
    appView.hidden = true;
    loginView.hidden = false;
    passwordInput.focus();
  }

  loginForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    loginError.textContent = '';
    loginBtn.disabled = true;
    try {
      const data = await api('api/login', {
        method: 'POST',
        body: JSON.stringify({ password: passwordInput.value }),
      });
      sessionStorage.setItem(TOKEN_KEY, data.token);
      passwordInput.value = '';
      showApp();
    } catch (err) {
      loginError.textContent = err.message;
    } finally {
      loginBtn.disabled = false;
    }
  });

  logoutBtn.addEventListener('click', function () {
    sessionStorage.removeItem(TOKEN_KEY);
    showLogin();
  });

  saveBtn.addEventListener('click', save);

  if (passwordForm) {
    passwordForm.addEventListener('submit', async function (e) {
      e.preventDefault();

      const current = currentPasswordInput ? currentPasswordInput.value : '';
      const next = newPasswordInput ? newPasswordInput.value : '';
      const confirm = confirmPasswordInput ? confirmPasswordInput.value : '';

      if (next.length < 8) {
        toast('Sandi baru minimal 8 karakter.', true);
        return;
      }
      if (next !== confirm) {
        toast('Ulangi sandi baru dengan benar.', true);
        return;
      }

      passwordBtn.disabled = true;
      try {
        await api('api/password', {
          method: 'PUT',
          body: JSON.stringify({ currentPassword: current, newPassword: next }),
        });
        toast('Sandi berhasil diubah.');
        passwordForm.reset();
      } catch (err) {
        toast(err.message, true);
        if (err.status === 401) {
          sessionStorage.removeItem(TOKEN_KEY);
          showLogin();
        }
      } finally {
        passwordBtn.disabled = false;
      }
    });
  }

  [navbarColorInput, navbarTransparencyInput, navbarBlurInput].forEach(function (input) {
    if (input) input.addEventListener('input', updateNavbarPreview);
  });

  [brandNameInput, textColorInput, accentColorInput, backgroundColorInput].forEach(function (input) {
    if (input) input.addEventListener('input', updateAppearancePreview);
  });

  ['firstName', 'lastName'].forEach(function (id) {
    const input = document.getElementById(id);
    if (input) input.addEventListener('input', updateAppearancePreview);
  });

  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && !appView.hidden) {
      e.preventDefault();
      save();
    }
  });

  // ---------- Sidebar Velzon ----------
  const hamburger = document.getElementById('topnav-hamburger-icon');
  const hamburgerIcon = document.querySelector('.hamburger-icon');
  const sidebarOverlay = document.querySelector('.vertical-overlay');

  function setSidebar(open) {
    document.body.classList.toggle('vertical-sidebar-enable', open);
    if (hamburgerIcon) hamburgerIcon.classList.toggle('open', open);
  }

  if (hamburger) {
    hamburger.addEventListener('click', function () {
      setSidebar(!document.body.classList.contains('vertical-sidebar-enable'));
    });
  }

  if (sidebarOverlay) {
    sidebarOverlay.addEventListener('click', function () {
      setSidebar(false);
    });
  }

  // Highlight bagian admin sesuai posisi scroll.
  const navLinks = Array.prototype.slice.call(
    document.querySelectorAll('#navbar-nav a[href^="#sec-"]')
  );
  const sections = navLinks
    .map((a) => document.querySelector(a.getAttribute('href')))
    .filter(Boolean);

  navLinks.forEach(function (link) {
    link.addEventListener('click', function () {
      navLinks.forEach((a) => a.classList.remove('active'));
      link.classList.add('active');
      if (window.innerWidth < 992) setSidebar(false);
    });
  });

  if ('IntersectionObserver' in window && sections.length) {
    const obs = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          navLinks.forEach(function (a) {
            a.classList.toggle('active', a.getAttribute('href') === '#' + entry.target.id);
          });
        });
      },
      { rootMargin: '-20% 0px -70% 0px' }
    );
    sections.forEach((section) => obs.observe(section));
  }

  const footerYear = document.getElementById('footerYear');
  if (footerYear) footerYear.textContent = String(new Date().getFullYear());

  bindStaticUploads();

  if (getToken()) showApp();
  else showLogin();
})();
