/* Portfolio — interaksi: navbar, menu seluler, scrollspy, reveal, carousel */

(() => {
  'use strict';

  function boot() {

  // ---------- Tinggi viewport nyata ----------
  // Dipakai CSS agar footer & area kontak selalu menutup dasar layar, termasuk
  // saat address bar ponsel disembunyikan/dimunculkan (svh bisa tertinggal).
  function syncViewportHeight() {
    const h =
      (window.visualViewport && window.visualViewport.height) || window.innerHeight;
    // Hanya tulis bila benar-benar berubah; event visualViewport ikut
    // berdenyut saat menggulir dan bisa membuat halaman terasa tersendat.
    if (!h || Math.abs(h - lastViewportHeight) < 1) return;
    lastViewportHeight = h;
    document.documentElement.style.setProperty('--vh', h + 'px');
  }
  let lastViewportHeight = 0;
  syncViewportHeight();
  window.addEventListener('resize', syncViewportHeight);
  window.addEventListener('orientationchange', syncViewportHeight);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncViewportHeight);
    window.visualViewport.addEventListener('scroll', syncViewportHeight);
  }

  // ---------- Tahun di footer ----------
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // ---------- Navbar: versi fixed selalu terlihat; mode lama bisa sembunyi ----------
  const nav = document.getElementById('nav');
  const NAV_FIXED = document.body.getAttribute('data-nav-fixed') === 'true';
  // Di layar ponsel navbar ikut menyelinap saat menggulir ke bawah agar
  // tidak menutupi tombol/konten, lalu muncul lagi saat digulir ke atas.
  const NAV_MOBILE =
    window.matchMedia ? window.matchMedia('(max-width: 900px)') : null;
  let lastY = window.scrollY;

  const navReduceMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let navWidthAnim = null;

  // Animasi memisah/menyatu: lebar diukur sebelum & sesudah state berubah,
  // lalu dianimasikan dengan Web Animations API. Ini menghindari lompatan
  // karena width: fit-content tidak bisa ditransisikan ke calc().
  function setNavSplit(scrolled) {
    if (!nav) return;
    if (nav.classList.contains('is-scrolled') === scrolled) return;

    if (navWidthAnim) {
      navWidthAnim.cancel();
      navWidthAnim = null;
    }

    const from = nav.getBoundingClientRect().width;
    nav.classList.toggle('is-scrolled', scrolled);
    const to = nav.getBoundingClientRect().width;

    if (navReduceMotion || typeof nav.animate !== 'function') return;
    if (!from || !to || Math.abs(from - to) < 1) return;

    navWidthAnim = nav.animate(
      [{ width: from + 'px' }, { width: to + 'px' }],
      { duration: 560, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
    );
    navWidthAnim.onfinish = function () {
      navWidthAnim = null;
    };
    navWidthAnim.oncancel = function () {
      navWidthAnim = null;
    };
  }

  function onScrollNav() {
    if (!nav) return;
    const y = window.scrollY;

    // Setelah mulai scroll: nav melebar, brand ke kiri, CTA ke kanan.
    setNavSplit(y > 40);

    // Mode fixed: navbar tidak pernah disembunyikan agar tampilan mengunci.
    // Pengecualian di ponsel: sembunyikan saat menggulir turun, tampilkan
    // saat menggulir naik supaya ruang baca terasa lega.
    const canAutoHide = !NAV_FIXED || !!(NAV_MOBILE && NAV_MOBILE.matches);
    const menuOpen = document.body.classList.contains('menu-open');

    if (canAutoHide && !menuOpen) {
      if (y > 150 && y > lastY + 10) {
        nav.classList.add('is-hidden');
      } else if (y < lastY - 10 || y <= 150) {
        nav.classList.remove('is-hidden');
      }
    } else {
      nav.classList.remove('is-hidden');
    }
    lastY = y;
  }

  if (nav) {
    window.addEventListener('scroll', onScrollNav, { passive: true });
    window.addEventListener('resize', onScrollNav);
    if (NAV_MOBILE) {
      const onMobileChange = function () {
        nav.classList.remove('is-hidden');
        onScrollNav();
      };
      if (NAV_MOBILE.addEventListener) NAV_MOBILE.addEventListener('change', onMobileChange);
      else if (NAV_MOBILE.addListener) NAV_MOBILE.addListener(onMobileChange);
    }
    onScrollNav();
  }

  // ---------- Menu seluler ----------
  const menuBtn = document.getElementById('menuBtn');
  const mobileMenu = document.getElementById('mobileMenu');
  const menuIcon = document.getElementById('menuIcon');

  function setMenu(open) {
    mobileMenu.classList.toggle('is-open', open);
    nav.classList.toggle('is-open', open);
    if (open) nav.classList.remove('is-hidden');
    document.body.classList.toggle('menu-open', open);
    if (menuBtn) {
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? 'Tutup menu' : 'Buka menu');
    }
    if (menuIcon) {
      menuIcon.setAttribute('href', open ? '#i-x' : '#i-menu');
    }
    if (open) {
      keepNavAwake();
    } else {
      scheduleIdleNav();
    }
  }

  if (menuBtn) {
    menuBtn.addEventListener('click', function () {
      setMenu(!mobileMenu.classList.contains('is-open'));
    });
  }

  if (mobileMenu) {
    mobileMenu.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        setMenu(false);
      });
    });
  }

  // Tombol CTA di menu seluler
  const menuCta = mobileMenu ? mobileMenu.querySelector('.nav-menu-cta') : null;
  if (menuCta) {
    menuCta.addEventListener('click', function () {
      setMenu(false);
    });
  }

  // ---------- Navbar idle: menghilang saat tidak dipakai ----------
  // Matikan dengan menambahkan atribut data-nav-idle="off" pada <body>.
  const NAV_IDLE_ENABLED = document.body.getAttribute('data-nav-idle') !== 'off';
  const NAV_IDLE_MS = 2800;
  const reduceMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let idleTimer = null;
  let navHovered = false;
  let lastWakeAt = 0;

  function navIsBusy() {
    return (
      navHovered ||
      (nav && nav.contains(document.activeElement)) ||
      (mobileMenu && mobileMenu.classList.contains('is-open'))
    );
  }

  function hideIdleNav() {
    if (!nav || !NAV_IDLE_ENABLED || reduceMotion) return;
    if (navIsBusy() || document.hidden) return;
    // Jangan sembunyikan saat masih di bagian paling atas halaman.
    if (window.scrollY < 80) return;
    nav.classList.add('is-idle');
  }

  function scheduleIdleNav() {
    if (!nav || !NAV_IDLE_ENABLED || reduceMotion) return;
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(hideIdleNav, NAV_IDLE_MS);
  }

  // Tampilkan lagi navbar dan mulai ulang hitungan idle.
  function wakeNav() {
    if (!nav) return;
    nav.classList.remove('is-idle');
    const now = Date.now();
    if (now - lastWakeAt < 160) return;
    lastWakeAt = now;
    scheduleIdleNav();
  }

  // Tetap tampil selama menu seluler terbuka / kursor di atas navbar.
  function keepNavAwake() {
    if (idleTimer) clearTimeout(idleTimer);
    if (nav) nav.classList.remove('is-idle');
  }

  if (nav && NAV_IDLE_ENABLED && !reduceMotion) {
    window.addEventListener('scroll', wakeNav, { passive: true });
    window.addEventListener('pointermove', wakeNav, { passive: true });
    window.addEventListener('pointerdown', wakeNav, { passive: true });
    window.addEventListener('touchstart', wakeNav, { passive: true });
    window.addEventListener('keydown', wakeNav);

    nav.addEventListener('mouseenter', function () {
      navHovered = true;
      keepNavAwake();
    });
    nav.addEventListener('mouseleave', function () {
      navHovered = false;
      scheduleIdleNav();
    });
    nav.addEventListener('focusin', function () {
      keepNavAwake();
    });
    nav.addEventListener('focusout', function () {
      scheduleIdleNav();
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        keepNavAwake();
      } else {
        wakeNav();
      }
    });

    scheduleIdleNav();
  }

  // ---------- Scrollspy ----------
  const sections = ['beranda', 'tentang', 'organisasi', 'skill', 'sertifikat', 'karya', 'kontak'];

  const navLinkEls = nav ? nav.querySelectorAll('.nav-links a') : [];
  const mobileLinks = mobileMenu ? mobileMenu.querySelectorAll('nav a') : [];

  function setActive(id) {
    navLinkEls.forEach(function (a) {
      a.classList.toggle('is-active', a.getAttribute('href') === '#' + id);
    });
    mobileLinks.forEach(function (a) {
      a.classList.toggle('is-active', a.getAttribute('href') === '#' + id);
    });
  }

  function observeActive() {
    if (!sections.length) return;
    const obs = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) setActive(e.target.id);
        });
      },
      { rootMargin: '-45% 0px -50% 0px' }
    );
    sections.forEach(function (id) {
      const el = document.getElementById(id);
      if (el) obs.observe(el);
    });
  }

  // ---------- Reveal on scroll ----------
  const revealEls = document.querySelectorAll('[data-reveal]');

  if ('IntersectionObserver' in window && revealEls.length) {
    const ro = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            ro.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15, rootMargin: '0px 0px -8% 0px' }
    );
    revealEls.forEach(function (el) {
      ro.observe(el);
    });

    // Jaring pengaman: kalau observer tidak sempat jalan, tampilkan elemen
    // yang sudah berada di layar agar konten tidak pernah "hilang".
    window.setTimeout(function () {
      revealEls.forEach(function (el) {
        if (el.getBoundingClientRect().top < window.innerHeight * 1.1) {
          el.classList.add('is-visible');
        }
      });
    }, 1400);
  } else {
    revealEls.forEach(function (el) {
      el.classList.add('is-visible');
    });
  }

  // ---------- Carousel sertifikat ----------
  const carousel = document.getElementById('certCarousel');
  if (carousel) {
    const slides = Array.prototype.slice.call(carousel.querySelectorAll('img'));
    const dots = Array.prototype.slice.call(
      carousel.querySelectorAll('.carousel-dots button')
    );
    if (slides.length) {
      let index = 0;
      let timer = null;
      const AUTO_MS = 6000;

      function show(i) {
        const n = slides.length;
        let j = ((i % n) + n) % n;
        slides.forEach(function (s, k) {
          s.classList.toggle('is-current', k === j);
        });
        dots.forEach(function (d, k) {
          d.classList.toggle('is-current', k === j);
          d.setAttribute('aria-selected', k === j ? 'true' : 'false');
        });
        index = j;
      }

      function go(delta) {
        show(index + delta);
      }

      function restart() {
        if (timer) clearInterval(timer);
        timer = setInterval(function () {
          go(1);
        }, AUTO_MS);
      }

      function restartOnActivity() {
        if (timer) clearInterval(timer);
        restart();
      }

      carousel.querySelector('[data-prev]').addEventListener('click', function () {
        go(-1);
        restartOnActivity();
      });
      carousel.querySelector('[data-next]').addEventListener('click', function () {
        go(1);
        restartOnActivity();
      });

      dots.forEach(function (d, i) {
        d.addEventListener('click', function () {
          show(i);
          restartOnActivity();
        });
      });

      carousel.addEventListener('mouseenter', function () {
        if (timer) clearInterval(timer);
      });
      carousel.addEventListener('mouseleave', function () {
        restart();
      });
      carousel.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') {
          go(1);
          restartOnActivity();
        } else if (e.key === 'ArrowLeft') {
          go(-1);
          restartOnActivity();
        }
      });

      show(0);
      restart();
    }
  }

  observeActive();

  // ---------- Smooth scroll untuk anchor ----------
  if (window.scrollTo) {
    document.querySelectorAll('a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        const id = a.getAttribute('href');
        if (!id || id.length < 2) return;
        const el = document.querySelector(id);
        if (!el) return;
        e.preventDefault();
        const y = el.getBoundingClientRect().top + window.scrollY - 84;
        window.scrollTo({ top: y, behavior: 'smooth' });
      });
    });
  }

  } // akhir boot

  const ready = window.__portfolioContentReady;
  if (ready && typeof ready.then === 'function') {
    ready.then(function () {
      boot();
    });
  } else {
    boot();
  }
})();
