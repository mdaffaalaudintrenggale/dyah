/* Portfolio — parallax saat menggulir.
   Lapisan hero, judul bagian, dan foto di dalam bingkai bergerak dengan
   kecepatan berbeda sehingga gulir terasa lebih berlapis, bukan datar.
   Hanya translate/scale yang diubah (tanpa menggeser layout), dan seluruh
   gerakan dimatikan bila pengunjung memilih "prefers-reduced-motion". */

(() => {
  'use strict';

  const reduceMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reduceMotion) return;

  const clamp = function (value, min, max) {
    return Math.min(Math.max(value, min), max);
  };

  const items = [];
  let rafId = 0;
  // Di layar sempit gerakan dikurangi agar tidak terasa berlebihan.
  let strength = 1;
  let narrow = false;

  function syncStrength() {
    narrow = window.innerWidth < 900;
    strength = window.innerWidth < 760 ? 0.68 : 1;
  }

  /* ref adalah elemen pengukur yang tidak ikut digeser. Dengan begitu nilai
     parallax tidak memengaruhi posisi yang diukur (tidak ada umpan balik). */
  function add(el, speed, ref, max, fromTop) {
    if (!el) return;
    items.push({
      el: el,
      ref: ref || el.parentElement || el,
      speed: speed,
      max: max || 0,
      // Mode hero: progres dihitung dari jarak gulir, mulai tepat 0 di atas.
      fromTop: !!fromTop,
    });
  }

  function registerMotion() {
    const hero = document.querySelector('.hero');

    if (hero) {
      add(hero.querySelector('.hero-bg'), 0.2, hero, 170, true);
      add(hero.querySelector('.hero-contours'), 0.28, hero, 210, true);
      add(hero.querySelector('.hero-portrait'), 0.11, hero, 90, true);
      add(hero.querySelector('.hero-intro'), 0.06, hero, 52, true);
      if (!narrow) add(hero.querySelector('.hero-panels'), 0.15, hero, 120, true);
    }

    // Judul bagian mengambang tipis saat melewati layar.
    document.querySelectorAll('.sec-title').forEach(function (el) {
      add(el, 0.035, el.parentElement, 30);
    });

    const contactTitle = document.querySelector('.contact-title');
    if (contactTitle) add(contactTitle, 0.03, contactTitle.parentElement, 28);

    // Foto di dalam bingkai: bergeser pelan di balik crop (efek jendela).
    // Bingkai sedikit diperbesar agar tepinya tidak pernah terlihat.
    // Di layar sempit dilewati agar gulir tetap ringan.
    if (!narrow) {
      const media = document.querySelectorAll(
        '.about-photo img, .org-media img, .project-media img, .gallery-item img, .carousel img'
      );

      media.forEach(function (img) {
        img.setAttribute('data-parallax-media', '');
        img.style.setProperty('--pl-scale', '1.16');
        add(img, 0.045, img.parentElement, 16);
      });
    }
  }

  function render() {
    rafId = 0;

    const vh = Math.max(1, window.innerHeight);
    const half = vh / 2;
    const count = items.length;
    const rects = new Array(count);

    // Baca semua posisi lebih dulu, baru tulis gaya: menghindari layout
    // berulang (layout thrashing) saat menggulir.
    for (let i = 0; i < count; i += 1) {
      rects[i] = items[i].ref.getBoundingClientRect();
    }

    for (let i = 0; i < count; i += 1) {
      const item = items[i];
      const rect = rects[i];
      let progress;

      if (item.fromTop) {
        // Lapisan hero bergerak sejak gulir pertama dan tepat nol di puncak.
        progress = clamp(-rect.top / Math.max(1, rect.height), 0, 1);
      } else {
        const center = rect.top + rect.height / 2;
        progress = clamp((half - center) / vh, -1, 1);
      }

      let shift = progress * item.speed * strength * vh;
      const limit = item.max * strength;

      if (limit) shift = clamp(shift, -limit, limit);

      item.el.style.setProperty('--pl-y', shift.toFixed(2) + 'px');
    }
  }

  function schedule() {
    if (rafId) return;
    rafId = window.requestAnimationFrame(render);
  }

  function onResize() {
    syncStrength();
    schedule();
  }

  function init() {
    registerMotion();
    syncStrength();
    schedule();

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('load', schedule);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(schedule);
    }

    if ('ResizeObserver' in window) {
      new ResizeObserver(schedule).observe(document.documentElement);
    }
  }

  const ready = window.__portfolioContentReady;
  if (ready && typeof ready.then === 'function') {
    ready.then(init, init);
  } else {
    init();
  }
})();
