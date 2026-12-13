/* Portfolio - switch potret hero.
   Animasi "liquid reveal" ala rinlayheang.me:
   - transisi noise/burn antara dua foto
   - jejak kursor ikut membalik ke foto satunya
   - fallback silang-ganti biasa kalau WebGL tidak tersedia */

(() => {
  'use strict';

  const VERT_SHADER = `
    attribute vec2 aPos;
    attribute vec2 aUv;
    varying vec2 vUv;
    void main() {
      vUv = aUv;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const FRAG_SHADER = `
    precision highp float;

    uniform sampler2D uPhoto;
    uniform sampler2D uAlt;
    uniform sampler2D uTrail;
    uniform float uProgress;
    uniform vec3 uGlow;
    uniform vec2 uUvScale;
    uniform vec2 uUvOffset;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p *= 2.0;
        a *= 0.5;
      }
      return v;
    }

    void main() {
      vec2 uv = uUvOffset + vUv * uUvScale;
      vec4 photo = texture2D(uPhoto, uv);
      vec4 alt = texture2D(uAlt, uv);

      // Tepi api/noise yang menyapu dari foto utama ke versi teal.
      float n = fbm(vUv * vec2(4.2, 4.0) + 1.7);
      float edge = 0.07;
      float threshold = uProgress * (1.0 + edge * 2.0) - edge;
      float revealed = 1.0 - smoothstep(
        threshold - edge * 0.35,
        threshold + edge * 0.35,
        n
      );
      float burnGlow = 1.0 - smoothstep(0.0, edge, abs(n - threshold));

      // Jejak kursor: bagian lain dari foto ikut tersingkap.
      // Pakai alpha supaya rgb tetap putih saat goresan memudar.
      float trail = texture2D(uTrail, vUv).a + (n - 0.5) * 0.35;
      float trailMask = smoothstep(0.28, 0.55, trail);
      float trailGlow = pow(4.0 * trailMask * (1.0 - trailMask), 4.0) * 0.8;

      float coverage = mix(photo.a, alt.a, revealed);
      float showPhoto = mix(revealed, 1.0 - revealed, trailMask * coverage);

      vec4 color = mix(
        vec4(alt.rgb * alt.a, alt.a),
        vec4(photo.rgb * photo.a, photo.a),
        showPhoto
      );
      float glow = clamp(burnGlow + trailGlow, 0.0, 1.0) * max(photo.a, alt.a);

      color.rgb += uGlow * glow;
      color.a = max(color.a, glow);
      gl_FragColor = color;
    }
  `;

  const TRAIL_WIDTH = 240;
  const TRAIL_RADIUS = 90; // px CSS
  const SWITCH_SECONDS = 1.3;

  let activeController = null;

  function boot() {
    const portrait = document.querySelector('.hero-portrait');
    const button = document.querySelector('.hero-switch');
    if (!portrait || !button) return;

    const photo = portrait.querySelector('.layer-photo');
    const alt = portrait.querySelector('.layer-alt');
    const canvas = portrait.querySelector('canvas');
    const title = button.querySelector('.hero-switch-title');

    const reduceMotion =
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const labels = {
      photo: 'Tampilkan foto 2',
      alt: 'Tampilkan foto 1',
    };

    let layer = portrait.getAttribute('data-layer') === 'alt' ? 'alt' : 'photo';
    let webglReady = false;

    function syncButton() {
      button.setAttribute('aria-pressed', String(layer === 'alt'));
      button.setAttribute('aria-label', labels[layer]);
      if (title) title.textContent = labels[layer];
    }

    function setLayer(next) {
      layer = next;
      portrait.setAttribute('data-layer', layer);
      syncButton();

      if (activeController) {
        activeController.show(layer);
      }
      // Tanpa WebGL, CSS `.is-static[data-layer]` yang menyilang-gantikan foto.
    }

    button.addEventListener('click', () => {
      if (portrait.getAttribute('data-photo-mode') === 'single') return;
      setLayer(layer === 'photo' ? 'alt' : 'photo');
    });

    syncButton();

    if (!photo || !alt || !canvas) {
      portrait.classList.add('is-static');
      return;
    }

    function waitForContent() {
      return window.__portfolioContentReady || Promise.resolve();
    }

    function waitForImage(img) {
      if (img.complete) {
        return img.naturalWidth
          ? Promise.resolve()
          : Promise.reject(new Error('Gambar gagal dimuat'));
      }
      return new Promise((resolve, reject) => {
        img.addEventListener('load', resolve, { once: true });
        img.addEventListener('error', reject, { once: true });
      });
    }

    function init() {
      if (webglReady) return;

      Promise.resolve()
        .then(waitForContent)
        .then(() => Promise.all([waitForImage(photo), waitForImage(alt)]))
        .then(() => {
          if (photo.decode) {
            return Promise.all([
              photo.decode().catch(() => {}),
              alt.decode().catch(() => {}),
            ]);
          }
          return null;
        })
        .then(() => {
          if (portrait.getAttribute('data-photo-mode') === 'single') {
            portrait.classList.add('is-static');
            portrait.classList.remove('is-webgl');
            return;
          }
          if (activeController) return;
          activeController = mountPortraitReveal(canvas, photo, alt, {
            reducedMotion: reduceMotion,
            initial: layer,
          });
          webglReady = true;
          portrait.classList.remove('is-static');
          portrait.classList.add('is-webgl');
          activeController.show(layer);
        })
        .catch(() => {
          // WebGL/gambar gagal: tetap tampil dengan transisi opacity biasa.
          portrait.classList.add('is-static');
          portrait.classList.remove('is-webgl');
        });
    }

    init();
  }

  function compileShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error('Shader gagal dikompilasi: ' + info);
    }
    return shader;
  }

  function buildProgram(gl) {
    const vert = compileShader(gl, gl.VERTEX_SHADER, VERT_SHADER);
    const frag = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SHADER);
    const program = gl.createProgram();
    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.linkProgram(program);
    gl.deleteShader(vert);
    gl.deleteShader(frag);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const info = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw new Error('Program WebGL gagal dibuat: ' + info);
    }
    return program;
  }

  function makeTexture(gl, source) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      source
    );
    return texture;
  }

  function mountPortraitReveal(canvas, photoImg, altImg, options) {
    const opts = options || {};
    const reducedMotion = !!opts.reducedMotion;
    const initial = opts.initial === 'alt' ? 'alt' : 'photo';

    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      premultipliedAlpha: true,
      powerPreference: 'low-power',
    });

    if (!gl) throw new Error('WebGL tidak tersedia');

    const program = buildProgram(gl);
    gl.useProgram(program);

    const aPos = gl.getAttribLocation(program, 'aPos');
    const aUv = gl.getAttribLocation(program, 'aUv');
    const uPhoto = gl.getUniformLocation(program, 'uPhoto');
    const uAlt = gl.getUniformLocation(program, 'uAlt');
    const uTrail = gl.getUniformLocation(program, 'uTrail');
    const uProgress = gl.getUniformLocation(program, 'uProgress');
    const uGlow = gl.getUniformLocation(program, 'uGlow');
    const uUvScale = gl.getUniformLocation(program, 'uUvScale');
    const uUvOffset = gl.getUniformLocation(program, 'uUvOffset');

    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([
        -1, -1, 0, 0,
        1, -1, 1, 0,
        -1, 1, 0, 1,
        1, 1, 1, 1,
      ]),
      gl.STATIC_DRAW
    );
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(aUv);
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 16, 8);

    const photoTexture = makeTexture(gl, photoImg);
    const altTexture = makeTexture(gl, altImg);

    const trail = document.createElement('canvas');
    trail.width = TRAIL_WIDTH;
    trail.height = TRAIL_WIDTH;
    const trailCtx = trail.getContext('2d');
    const trailTexture = makeTexture(gl, trail);

    gl.useProgram(program);
    gl.uniform1i(uPhoto, 0);
    gl.uniform1i(uAlt, 1);
    gl.uniform1i(uTrail, 2);
    gl.uniform3f(uGlow, 1.0, 0.831, 0.231); // #ffd43b
    gl.clearColor(0, 0, 0, 0);

    let target = initial === 'alt' ? 0 : 1;
    let progress = target;
    let duration = SWITCH_SECONDS;
    let uvScaleX = 1;
    let uvScaleY = 1;
    let uvOffsetX = 0;
    let uvOffsetY = 0;
    let trailLife = 0;
    let pendingPointer = null;
    let lastPointer = null;
    let running = false;
    let rafId = 0;
    let visible = true;
    let lastTime = performance.now();

    function draw() {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uProgress, progress);
      gl.uniform2f(uUvScale, uvScaleX, uvScaleY);
      gl.uniform2f(uUvOffset, uvOffsetX, uvOffsetY);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, photoTexture);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, altTexture);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, trailTexture);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function uploadTrail() {
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, trailTexture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        trail
      );
    }

    function fit() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(rect.width * dpr));
      const height = Math.max(1, Math.round(rect.height * dpr));

      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);

      // Hitung crop "object-fit: cover" supaya gambar tidak gepeng.
      const canvasAspect = width / height;
      const imageAspect =
        (photoImg.naturalWidth || photoImg.width) /
        (photoImg.naturalHeight || photoImg.height || 1);

      uvScaleX = 1;
      uvScaleY = 1;
      uvOffsetX = 0;
      uvOffsetY = 0;

      if (imageAspect > canvasAspect) {
        uvScaleX = canvasAspect / imageAspect;
        uvOffsetX = (1 - uvScaleX) * 0.5;
      } else if (imageAspect < canvasAspect) {
        uvScaleY = imageAspect / canvasAspect;
        uvOffsetY = (1 - uvScaleY) * 0.82; // object-position: center 18%
      }

      // Kanvas jejak mengikuti rasio potret agar goresan tetap bulat.
      const trailHeight = Math.max(
        1,
        Math.round(TRAIL_WIDTH * (rect.height / Math.max(1, rect.width)))
      );
      if (trail.height !== trailHeight) {
        trail.height = trailHeight;
      }
    }

    function paintTrail(dt) {
      const ctx = trailCtx;
      const width = trail.width;
      const height = trail.height;

      // Pudarkan goresan lama sedikit demi sedikit.
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.045)';
      ctx.fillRect(0, 0, width, height);

      const pointer = pendingPointer;
      pendingPointer = null;

      if (!pointer) {
        lastPointer = null;
        trailLife = Math.max(0, trailLife - dt);
        return;
      }

      ctx.globalCompositeOperation = 'lighter';
      const radius = (TRAIL_RADIUS / Math.max(1, rectWidth())) * width;
      const from = lastPointer || pointer;
      const distance = Math.hypot(
        (pointer.x - from.x) * width,
        (pointer.y - from.y) * height
      );
      const steps = Math.max(1, Math.ceil(distance / Math.max(1, radius * 0.35)));

      for (let i = 1; i <= steps; i++) {
        const x = (from.x + (pointer.x - from.x) * (i / steps)) * width;
        const y = (from.y + (pointer.y - from.y) * (i / steps)) * height;
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      }

      lastPointer = pointer;
      trailLife = 2.4;
    }

    function rectWidth() {
      return canvas.getBoundingClientRect().width || 1;
    }

    function frame(now) {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (Math.abs(target - progress) > 0.0001) {
        const step = (dt / duration) * (target > progress ? 1 : -1);
        const diff = target - progress;
        if (Math.abs(diff) <= Math.abs(step)) {
          progress = target;
        } else {
          progress += step;
        }
      } else {
        progress = target;
      }

      paintTrail(dt);
      uploadTrail();
      draw();

      if (Math.abs(target - progress) > 0.0001 || trailLife > 0) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        running = false;
        rafId = 0;
      }
    }

    function start() {
      if (running || !visible || document.hidden) return;
      running = true;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(frame);
    }

    function onPointerMove(event) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;

      if (x < -0.1 || x > 1.1 || y < -0.1 || y > 1.1) {
        pendingPointer = null;
        lastPointer = null;
        return;
      }

      pendingPointer = { x: x, y: y };
      start();
    }

    function onVisibility() {
      if (document.hidden) {
        window.cancelAnimationFrame(rafId);
        running = false;
        rafId = 0;
      } else {
        start();
      }
    }

    const resizeObserver =
      'ResizeObserver' in window
        ? new ResizeObserver(() => {
            fit();
            draw();
          })
        : null;

    const intersectionObserver =
      'IntersectionObserver' in window
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              visible = !!entry && entry.isIntersecting;
              if (visible) {
                start();
              } else {
                window.cancelAnimationFrame(rafId);
                running = false;
                rafId = 0;
              }
            },
            { threshold: 0 }
          )
        : null;

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    if (resizeObserver) {
      resizeObserver.observe(canvas);
    } else {
      window.addEventListener('resize', fit);
    }
    if (intersectionObserver) {
      intersectionObserver.observe(canvas);
    }

    fit();
    uploadTrail();
    draw();

    return {
      show(nextLayer) {
        target = nextLayer === 'alt' ? 0 : 1;
        if (reducedMotion) {
          progress = target;
          draw();
          return;
        }
        duration = SWITCH_SECONDS;
        start();
      },
      destroy() {
        window.cancelAnimationFrame(rafId);
        running = false;
        window.removeEventListener('pointermove', onPointerMove);
        document.removeEventListener('visibilitychange', onVisibility);
        if (resizeObserver) resizeObserver.disconnect();
        if (intersectionObserver) intersectionObserver.disconnect();
        gl.deleteTexture(photoTexture);
        gl.deleteTexture(altTexture);
        gl.deleteTexture(trailTexture);
        gl.deleteBuffer(quad);
        gl.deleteProgram(program);
        const lose = gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
      },
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
