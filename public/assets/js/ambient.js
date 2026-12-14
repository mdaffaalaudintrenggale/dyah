/* Portfolio - latar bergerak.
   - Hero: partikel + parallax pointer di atas aurora CSS.
   - Seluruh halaman (kecuali hero): partikel tetap di belakang section
     yang tembus pandang, sehingga latar terasa hidup saat menggulir.
   Menghormati prefers-reduced-motion dan berhenti saat tidak terlihat. */

(() => {
  'use strict';

  const hero = document.querySelector('.hero');
  const heroCanvas = hero && hero.querySelector('.hero-particles');
  const siteCanvas = document.querySelector('.site-ambient');
  if (!heroCanvas && !siteCanvas) return;

  const reduceMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const TAU = Math.PI * 2;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  // ---------- Pointer: parallax hero + partikel ----------
  if (!reduceMotion) {
    let queued = false;

    const apply = () => {
      queued = false;
      if (hero) {
        hero.style.setProperty('--px', pointer.tx.toFixed(3));
        hero.style.setProperty('--py', pointer.ty.toFixed(3));
      }
      const root = document.documentElement;
      root.style.setProperty('--sx', pointer.tx.toFixed(3));
      root.style.setProperty('--sy', pointer.ty.toFixed(3));
    };

    window.addEventListener(
      'pointermove',
      (event) => {
        if (event.pointerType === 'touch') return;
        pointer.tx = (event.clientX / window.innerWidth - 0.5) * 2;
        pointer.ty = (event.clientY / window.innerHeight - 0.5) * 2;
        if (!queued) {
          queued = true;
          requestAnimationFrame(apply);
        }
      },
      { passive: true }
    );
  }

  // ---------- Partikel ----------
  const palette = [
    [10, 122, 140], // teal
    [255, 200, 50], // kuning
    [11, 16, 38], // tinta
    [110, 150, 235], // biru lembut
  ];

  function createField(canvas, options) {
    if (!canvas) return null;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      canvas.hidden = true;
      return null;
    }

    const settings = options || {};
    const getSize = settings.getSize;
    const parallax = settings.parallax == null ? 14 : settings.parallax;
    const rise = settings.rise == null ? 1 : settings.rise;
    const drift = settings.drift == null ? 0.14 : settings.drift;

    let width = 0;
    let height = 0;
    let particles = [];
    let frame = 0;
    let running = false;
    let visible = !settings.observeVisibility;
    let lastTime = 0;
    let clock = Math.random() * 20;

    function spawn(fromBottom) {
      const color = palette[Math.floor(Math.random() * palette.length)];
      const radius = 0.8 + Math.random() * (settings.maxRadius || 2.8);
      return {
        x: Math.random() * width,
        y: fromBottom ? height + 12 : Math.random() * height,
        r: radius,
        vx: (Math.random() - 0.5) * drift,
        vy: rise ? -0.05 - Math.random() * 0.2 : (Math.random() - 0.5) * 0.1,
        base: (settings.minAlpha || 0.16) + Math.random() * (settings.alphaRange || 0.46),
        phase: Math.random() * TAU,
        speed: 0.35 + Math.random() * 1,
        glow: radius > (settings.glowRadius || 2.15),
        color: color,
      };
    }

    function build() {
      const density = settings.density || 24000;
      const count = Math.round(
        Math.min(settings.maxCount || 66, Math.max(settings.minCount || 18, (width * height) / density))
      );
      particles = [];
      for (let i = 0; i < count; i += 1) particles.push(spawn(false));
    }

    function resize() {
      const size = getSize ? getSize() : { width: window.innerWidth, height: window.innerHeight };
      width = Math.max(1, Math.round(size.width));
      height = Math.max(1, Math.round(size.height));

      const dprCap = settings.dprCap || 1.75;
      const dpr = Math.min(window.devicePixelRatio || 1, width < 768 ? Math.min(dprCap, 1.5) : dprCap);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      build();
      if (reduceMotion || !running) paint();
    }

    function paint() {
      ctx.clearRect(0, 0, width, height);
      const offsetX = pointer.x * parallax;
      const offsetY = pointer.y * parallax * 0.7;

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        const twinkle = 0.55 + 0.45 * Math.sin(clock * p.speed + p.phase);
        const alpha = p.base * twinkle;
        if (alpha <= 0.012) continue;

        const c = p.color;
        ctx.beginPath();
        ctx.fillStyle =
          'rgba(' + c[0] + ', ' + c[1] + ', ' + c[2] + ', ' + alpha.toFixed(3) + ')';
        if (p.glow) {
          ctx.shadowColor = 'rgba(' + c[0] + ', ' + c[1] + ', ' + c[2] + ', 0.5)';
          ctx.shadowBlur = 12;
        } else {
          ctx.shadowBlur = 0;
        }
        ctx.arc(
          p.x + offsetX * (0.35 + p.r * 0.1),
          p.y + offsetY * (0.35 + p.r * 0.1),
          p.r,
          0,
          TAU
        );
        ctx.fill();
      }

      ctx.shadowBlur = 0;
    }

    function tick(now) {
      frame = 0;
      if (!running) return;

      const previous = lastTime || now;
      const delta = Math.min(48, now - previous) / 16.667;
      lastTime = now;
      clock += delta / 60;

      pointer.x += (pointer.tx - pointer.x) * 0.055;
      pointer.y += (pointer.ty - pointer.y) * 0.055;

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.x += p.vx * delta;
        p.y += p.vy * delta;

        if (p.y < -14) {
          particles[i] = spawn(true);
          continue;
        }
        if (p.y > height + 14) p.y = -14;
        if (p.x < -14) p.x = width + 14;
        else if (p.x > width + 14) p.x = -14;
      }

      paint();
      frame = requestAnimationFrame(tick);
    }

    function start() {
      if (running || reduceMotion || !visible || document.hidden) return;
      running = true;
      lastTime = 0;
      frame = requestAnimationFrame(tick);
    }

    function stop() {
      running = false;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    }

    function setVisible(next) {
      visible = next;
      if (visible) start();
      else stop();
    }

    resize();

    return {
      resize: resize,
      start: start,
      stop: stop,
      setVisible: setVisible,
    };
  }

  const fields = [];

  // Partikel hero
  if (hero && heroCanvas) {
    const heroField = createField(heroCanvas, {
      getSize: () => {
        const rect = hero.getBoundingClientRect();
        return { width: rect.width, height: rect.height };
      },
      observeVisibility: true,
      density: 24000,
      parallax: 16,
      rise: 1,
    });
    if (heroField) fields.push(heroField);

    if ('ResizeObserver' in window) {
      let resizeFrame = 0;
      new ResizeObserver(() => {
        if (resizeFrame) cancelAnimationFrame(resizeFrame);
        resizeFrame = requestAnimationFrame(() => {
          resizeFrame = 0;
          heroField && heroField.resize();
        });
      }).observe(hero);
    } else {
      window.addEventListener('resize', () => heroField && heroField.resize());
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(
        (entries) => {
          if (!heroField) return;
          heroField.setVisible(entries.some((entry) => entry.isIntersecting));
        },
        { threshold: 0 }
      ).observe(hero);
    } else if (heroField) {
      heroField.setVisible(true);
    }
  }

  // Partikel seluruh halaman (di belakang section selain hero)
  if (siteCanvas) {
    // Ponsel: partikel lebih sedikit, tanpa glow, dan resolusi kanvas
    // diturunkan supaya gulir tidak tersendat.
    const siteMobile = window.innerWidth < 768;
    const siteField = createField(siteCanvas, {
      getSize: () => ({ width: window.innerWidth, height: window.innerHeight }),
      density: siteMobile ? 32000 : 24000,
      maxCount: siteMobile ? 34 : 62,
      minCount: siteMobile ? 14 : 22,
      parallax: 12,
      rise: 1,
      drift: 0.11,
      minAlpha: 0.22,
      alphaRange: 0.5,
      maxRadius: 3.2,
      glowRadius: siteMobile ? 99 : 2.4,
      dprCap: siteMobile ? 1.25 : 1.75,
    });

    if (siteField) {
      fields.push(siteField);
      window.addEventListener('resize', () => siteField.resize());

      // Hentikan animasi selama jari menggulir, lanjutkan saat berhenti.
      // Ini membuat gerakan gulir terasa jauh lebih ringan di ponsel.
      let resumeTimer = 0;
      window.addEventListener(
        'scroll',
        () => {
          siteField.stop();
          clearTimeout(resumeTimer);
          resumeTimer = window.setTimeout(function () {
            if (!document.hidden) siteField.start();
          }, 180);
        },
        { passive: true }
      );

      if (hero && !reduceMotion) {
        let scrollQueued = false;
        const sync = () => {
          scrollQueued = false;
          const showFrom = hero.offsetTop + hero.offsetHeight - window.innerHeight * 0.55;
          siteField.setVisible(window.scrollY > showFrom);
        };
        window.addEventListener(
          'scroll',
          () => {
            if (!scrollQueued) {
              scrollQueued = true;
              requestAnimationFrame(sync);
            }
          },
          { passive: true }
        );
        sync();
      } else if (!reduceMotion) {
        siteField.setVisible(true);
      }
    }
  }

  document.addEventListener('visibilitychange', () => {
    fields.forEach((field) => {
      if (document.hidden) field.stop();
      else field.start();
    });
  });
})();
