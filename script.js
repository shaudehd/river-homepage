/* ==========================================================================
   RIVER — interactions + offline Canvas 2D 3D skyline hero
   Vanilla JS, no external dependencies.
   ========================================================================== */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;

  root.classList.remove('no-js');
  root.classList.add('js');

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------------- header */
  var header = doc.getElementById('siteHeader');
  var hero = doc.getElementById('top');
  var scrollP = 0;

  function onScroll() {
    var y = window.scrollY || window.pageYOffset || 0;
    if (header) header.classList.toggle('scrolled', y > 24);
    if (hero) {
      var hh = hero.offsetHeight || window.innerHeight;
      scrollP = Math.min(Math.max(y / (hh * 0.85), 0), 1);
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------------------------------------------------------------- drawer */
  var drawer = doc.getElementById('mobileDrawer');
  var toggle = doc.getElementById('navToggle');
  var closeBtn = doc.getElementById('drawerClose');
  var lastFocused = null;

  function openDrawer() {
    if (!drawer || !toggle) return;
    lastFocused = doc.activeElement;
    drawer.classList.add('open');
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', '메뉴 닫기');
    doc.body.style.overflow = 'hidden';
    var first = drawer.querySelector('a, button');
    if (first) first.focus({ preventScroll: true });
  }

  function closeDrawer(restoreFocus) {
    if (!drawer || !toggle) return;
    drawer.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', '메뉴 열기');
    doc.body.style.overflow = '';
    if (restoreFocus && lastFocused && lastFocused.focus) {
      lastFocused.focus({ preventScroll: true });
    }
  }

  if (toggle) {
    toggle.addEventListener('click', function () {
      if (drawer.classList.contains('open')) closeDrawer(true);
      else openDrawer();
    });
  }
  if (closeBtn) closeBtn.addEventListener('click', function () { closeDrawer(true); });
  if (drawer) {
    drawer.addEventListener('click', function (e) {
      if (e.target === drawer) closeDrawer(true);
      var link = e.target.closest ? e.target.closest('a') : null;
      if (link) closeDrawer(false);
    });
  }
  doc.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && drawer && drawer.classList.contains('open')) closeDrawer(true);
    if (e.key === 'Tab' && drawer && drawer.classList.contains('open')) {
      var nodes = drawer.querySelectorAll('a[href], button');
      if (!nodes.length) return;
      var first = nodes[0];
      var last = nodes[nodes.length - 1];
      if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ---------------------------------------------------------------- reveal */
  var revealItems = Array.prototype.slice.call(doc.querySelectorAll('.reveal'));
  revealItems.forEach(function (el) {
    var d = el.getAttribute('data-delay');
    if (d) el.style.setProperty('--d', d + 'ms');
  });

  if (!('IntersectionObserver' in window) || reduceMotion) {
    revealItems.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });
    revealItems.forEach(function (el) { io.observe(el); });
  }

  /* ---------------------------------------------------------------- smooth anchors */
  doc.querySelectorAll('a[href^="#"]').forEach(function (link) {
    link.addEventListener('click', function (e) {
      var id = link.getAttribute('href');
      if (!id || id === '#') return;
      var target = doc.querySelector(id);
      if (!target) return;
      e.preventDefault();
      var top = target.getBoundingClientRect().top + (window.scrollY || 0) - (header ? header.offsetHeight + 4 : 0);
      if (target.id === 'top') top = 0;
      window.scrollTo({ top: Math.max(0, top), behavior: reduceMotion ? 'auto' : 'smooth' });
      if (history.replaceState) history.replaceState(null, '', id);
    });
  });

  /* ---------------------------------------------------------------- inquiry form */
  var form = doc.getElementById('inquiryForm');
  var status = doc.getElementById('formStatus');
  var EMAIL = 'river.teolove@gmail.com';

  function setError(input, message) {
    if (!input) return;
    var wrap = input.closest('.field');
    if (!wrap) return;
    var err = wrap.querySelector('.err');
    if (message) {
      wrap.classList.add('invalid');
      input.setAttribute('aria-invalid', 'true');
      if (err) err.textContent = message;
    } else {
      wrap.classList.remove('invalid');
      input.removeAttribute('aria-invalid');
      if (err) err.textContent = '';
    }
  }

  if (form) {
    var nameEl = doc.getElementById('f-name');
    var phoneEl = doc.getElementById('f-phone');
    var siteEl = doc.getElementById('f-site');
    var msgEl = doc.getElementById('f-msg');

    [nameEl, phoneEl, msgEl].forEach(function (el) {
      if (!el) return;
      el.addEventListener('input', function () {
        if (el.value.trim()) setError(el, '');
      });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = true;
      setError(nameEl, ''); setError(phoneEl, ''); setError(msgEl, '');

      if (!nameEl.value.trim()) { setError(nameEl, '성함을 입력해 주세요.'); ok = false; }
      if (!phoneEl.value.trim()) { setError(phoneEl, '연락 받으실 번호를 입력해 주세요.'); ok = false; }
      else if (phoneEl.value.replace(/[^0-9]/g, '').length < 8) {
        setError(phoneEl, '번호를 다시 확인해 주세요.'); ok = false;
      }
      if (!msgEl.value.trim()) { setError(msgEl, '문의 내용을 입력해 주세요.'); ok = false; }

      if (!ok) {
        if (status) status.textContent = '입력하지 않은 항목이 있습니다.';
        var firstInvalid = form.querySelector('.field.invalid input, .field.invalid textarea');
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      var site = siteEl && siteEl.value.trim() ? siteEl.value.trim() : '(미기재)';
      var subject = '[리버 홈페이지 문의] ' + nameEl.value.trim() + ' / ' + site;
      var body = [
        '성함: ' + nameEl.value.trim(),
        '연락처: ' + phoneEl.value.trim(),
        '현장/회사: ' + site,
        '',
        '문의 내용',
        msgEl.value.trim(),
        '',
        '— 리버(RIVER) 홈페이지 문의 폼에서 보냄'
      ].join('\n');

      var href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
      if (status) status.textContent = '메일 앱을 여는 중입니다. 내용을 확인하고 보내주세요.';
      window.location.href = href;
    });
  }

  /* ==========================================================================
     HERO — Canvas 2D 3D architectural skyline (offline, no WebGL, no CDN)
     ========================================================================== */
  initHeroScene();

  function initHeroScene() {
    var canvas = doc.getElementById('heroCanvas');
    var heroEl = doc.getElementById('top');
    if (!canvas || !heroEl || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var W = 0, H = 0, DPR = 1;
    var mobile = false;
    var focal = 900, ox = 0, oy = 0;
    var baseX = 4, baseY = 14, baseZ = -40, basePitch = 0.058;

    var cam = { x: 4, y: 14, z: -40, yaw: 0, pitch: 0.058 };
    var ptr = { x: 0, y: 0 };
    var ptrS = { x: 0, y: 0 };
    var scrollS = 0;
    var time = 0;
    var running = false;
    var rafId = 0;
    var lastTs = 0;
    var heroVisible = true;

    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function hash(n) {
      var s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return s - Math.floor(s);
    }

    /* ---------- world: towers ---------- */
    var towerDefs = [
      { id: 1,  x: 34,  z: 64,  w: 11, d: 11, h: 62, c: 0.62 },
      { id: 2,  x: 18,  z: 50,  w: 9,  d: 9,  h: 44, c: 0.58 },
      { id: 3,  x: 52,  z: 60,  w: 10, d: 10, h: 54, c: 0.6  },
      { id: 4,  x: 4,   z: 74,  w: 9,  d: 9,  h: 38, c: 0.56 },
      { id: 5,  x: 26,  z: 88,  w: 10, d: 10, h: 50, c: 0.6  },
      { id: 6,  x: -10, z: 60,  w: 8,  d: 8,  h: 28, c: 0.55 },
      { id: 7,  x: 66,  z: 84,  w: 11, d: 11, h: 42, c: 0.6  },
      { id: 8,  x: -28, z: 92,  w: 9,  d: 9,  h: 24, c: 0.55 },
      { id: 9,  x: 42,  z: 108, w: 11, d: 11, h: 46, c: 0.58 },
      { id: 10, x: 10,  z: 118, w: 10, d: 10, h: 32, c: 0.56 },
      { id: 11, x: -46, z: 120, w: 10, d: 10, h: 22, c: 0.55 },
      { id: 12, x: 82,  z: 104, w: 10, d: 10, h: 34, c: 0.55 },
      { id: 13, x: 46,  z: 40,  w: 7,  d: 7,  h: 24, c: 0.55 },
      { id: 14, x: -70, z: 176, w: 12, d: 12, h: 34, c: 0.55 },
      { id: 15, x: -18, z: 192, w: 12, d: 12, h: 44, c: 0.58 },
      { id: 16, x: 60,  z: 180, w: 12, d: 12, h: 52, c: 0.58 },
      { id: 17, x: 112, z: 190, w: 12, d: 12, h: 40, c: 0.55 },
      { id: 18, x: 6,   z: 204, w: 12, d: 12, h: 30, c: 0.55 }
    ];

    /* ---------- face definitions (static) ---------- */
    var faces = [];
    var beacons = [];

    (function buildFaces() {
      for (var ti = 0; ti < towerDefs.length; ti++) {
        var t = towerDefs[ti];
        var blocks = [
          { y0: 0, y1: t.h * 0.8, w: t.w, d: t.d },
          { y0: t.h * 0.8, y1: t.h, w: t.w * t.c, d: t.d * t.c }
        ];
        for (var bi = 0; bi < blocks.length; bi++) {
          var b = blocks[bi];
          var hw = b.w / 2, hd = b.d / 2;
          var x0 = t.x - hw, x1 = t.x + hw, z0 = t.z - hd, z1 = t.z + hd;
          var bh = b.y1 - b.y0, mid = (b.y0 + b.y1) / 2;

          pushFace(t, bi, 0,
            [[x0, b.y0, z0], [x1, b.y0, z0], [x1, b.y1, z0], [x0, b.y1, z0]],
            [0, 0, -1], [t.x, mid, z0], b.w, bh);
          pushFace(t, bi, 1,
            [[x1, b.y0, z0], [x1, b.y0, z1], [x1, b.y1, z1], [x1, b.y1, z0]],
            [1, 0, 0], [x1, mid, t.z], b.d, bh);
          pushFace(t, bi, 2,
            [[x1, b.y0, z1], [x0, b.y0, z1], [x0, b.y1, z1], [x1, b.y1, z1]],
            [0, 0, 1], [t.x, mid, z1], b.w, bh);
          pushFace(t, bi, 3,
            [[x0, b.y0, z1], [x0, b.y0, z0], [x0, b.y1, z0], [x0, b.y1, z1]],
            [-1, 0, 0], [x0, mid, t.z], b.d, bh);
        }
        if (t.h >= 38) {
          beacons.push({ x: t.x, y: t.h + 1.4, z: t.z, ph: t.id * 1.7 });
        }
      }
    })();

    function pushFace(t, bi, fi, verts, n, c, fw, fh) {
      var key = t.id * 10 + bi * 4 + fi;
      var win = [];
      var cols = Math.max(1, Math.round(fw / 1.55));
      var rows = Math.max(2, Math.round(fh / 1.7));
      for (var cc = 0; cc < cols; cc++) {
        for (var rr = 0; rr < rows; rr++) {
          var rnd = hash(key * 7.13 + cc * 3.7 + rr * 11.3);
          if (rnd < 0.31) {
            var rnd2 = hash(key * 3.1 + cc * 17.3 + rr * 29.7);
            win.push({
              u: (cc + 0.5) / cols,
              v: (rr + 0.5) / rows,
              w: 0.36 / cols,
              h: 0.28 / rows,
              a: 0.2 + rnd2 * 0.64,
              gold: rnd2 < 0.76,
              tw: 0.5 + rnd2 * 1.9,
              ph: rnd * 6.283
            });
          }
        }
      }
      faces.push({
        v: verts, n: n, c: c, w: fw, h: fh, win: win,
        sx: [0, 0, 0, 0], sy: [0, 0, 0, 0], depth: 0
      });
    }

    /* ---------- glow sprites ---------- */
    function makeGlow(r, g, b) {
      var c = doc.createElement('canvas');
      c.width = c.height = 64;
      var x = c.getContext('2d');
      var grd = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      grd.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',1)');
      grd.addColorStop(0.28, 'rgba(' + r + ',' + g + ',' + b + ',0.5)');
      grd.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
      x.fillStyle = grd;
      x.fillRect(0, 0, 64, 64);
      return c;
    }
    var goldSprite = makeGlow(236, 208, 152);
    var coolSprite = makeGlow(168, 198, 245);

    /* ---------- particles ---------- */
    var particles = [];
    function initParticles() {
      particles.length = 0;
      var n = mobile ? 40 : 84;
      for (var i = 0; i < n; i++) {
        particles.push({
          x: -70 + Math.random() * 200,
          y: Math.random() * 76,
          z: 14 + Math.random() * 150,
          sp: 0.5 + Math.random() * 1.3,
          ph: Math.random() * 6.283,
          amp: 0.5 + Math.random() * 1.4,
          size: 0.8 + Math.random() * 1.8,
          gold: Math.random() < 0.78,
          a: 0.22 + Math.random() * 0.5
        });
      }
    }

    /* ---------- view / projection ---------- */
    function setViewport() {
      W = heroEl.clientWidth || window.innerWidth;
      H = heroEl.clientHeight || window.innerHeight;
      mobile = W < 760;
      DPR = Math.min(window.devicePixelRatio || 1, mobile ? 1.75 : 2);
      canvas.width = Math.max(1, Math.round(W * DPR));
      canvas.height = Math.max(1, Math.round(H * DPR));
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

      if (mobile) {
        focal = Math.max(430, W * 1.46);
        ox = W * 0.6;
        oy = H * 0.6;
        baseX = 20; baseY = 13; baseZ = -34; basePitch = 0.072;
      } else {
        focal = Math.min(H * 1.02, W * 0.63);
        ox = W * 0.63;
        oy = H * 0.54;
        baseX = 4; baseY = 14; baseZ = -40; basePitch = 0.058;
      }
    }

    var V = { x: 0, y: 0, z: 0 };
    var P = { x: 0, y: 0, s: 0 };

    function viewPoint(x, y, z, out) {
      var dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
      var cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
      var rx = dx * cy - dz * sy;
      var rz = dx * sy + dz * cy;
      var cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
      var ry = dy * cp - rz * sp;
      var rz2 = dy * sp + rz * cp;
      out.x = rx; out.y = ry; out.z = rz2;
      return out;
    }
    function project(v, out) {
      var s = focal / v.z;
      out.x = ox + v.x * s;
      out.y = oy - v.y * s;
      out.s = s;
      return out;
    }

    /* ---------- drawing ---------- */
    function drawHorizon() {
      var horizonY = oy + Math.sin(cam.pitch) * focal;
      // soft gold / steel glow blending the skyline into the night background
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var gr = ctx.createRadialGradient(ox, horizonY - 10, 0, ox, horizonY - 10, Math.max(W, H) * 0.56);
      gr.addColorStop(0, 'rgba(198,166,103,0.13)');
      gr.addColorStop(0.34, 'rgba(96,128,184,0.07)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();

      // horizon hairline
      var lg = ctx.createLinearGradient(0, 0, W, 0);
      lg.addColorStop(0, 'rgba(225,199,148,0)');
      lg.addColorStop(0.5, 'rgba(225,199,148,0.22)');
      lg.addColorStop(1, 'rgba(225,199,148,0)');
      ctx.strokeStyle = lg;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, Math.round(horizonY) + 0.5);
      ctx.lineTo(W, Math.round(horizonY) + 0.5);
      ctx.stroke();
    }

    function drawGround() {
      var v1 = { x: 0, y: 0, z: 0 }, p1 = { x: 0, y: 0, s: 0 };
      var first = true;
      var x, z, k;

      ctx.lineWidth = 1;
      // lines running into the distance (constant x)
      for (x = -120; x <= 180; x += 10) {
        ctx.beginPath();
        first = true;
        for (z = 16; z <= 240; z += 12) {
          viewPoint(x, 0, z, v1);
          if (v1.z <= 2.5) { first = true; continue; }
          project(v1, p1);
          if (first) { ctx.moveTo(p1.x, p1.y); first = false; }
          else ctx.lineTo(p1.x, p1.y);
        }
        var near = clamp(1 - Math.abs(x - 24) / 170, 0.15, 1);
        ctx.strokeStyle = 'rgba(150,175,215,' + (0.1 * near).toFixed(3) + ')';
        ctx.stroke();
      }
      // cross lines (constant z), fading with distance
      for (z = 16; z <= 240; z += 12) {
        var fade = clamp(1 - (z - 16) / 224, 0, 1);
        ctx.beginPath();
        first = true;
        for (x = -150; x <= 200; x += 14) {
          viewPoint(x, 0, z, v1);
          if (v1.z <= 2.5) { first = true; continue; }
          project(v1, p1);
          if (first) { ctx.moveTo(p1.x, p1.y); first = false; }
          else ctx.lineTo(p1.x, p1.y);
        }
        ctx.strokeStyle = 'rgba(150,175,215,' + (0.04 + 0.13 * fade).toFixed(3) + ')';
        ctx.stroke();
      }
    }

    var vTmp = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }];
    var pTmp = [{ x: 0, y: 0, s: 0 }, { x: 0, y: 0, s: 0 }, { x: 0, y: 0, s: 0 }, { x: 0, y: 0, s: 0 }];
    var cV = { x: 0, y: 0, z: 0 }, nV = { x: 0, y: 0, z: 0 };

    var LIGHT = (function () {
      var lx = 0.55, ly = 0.45, lz = -0.7;
      var len = Math.sqrt(lx * lx + ly * ly + lz * lz);
      return { x: lx / len, y: ly / len, z: lz / len };
    })();

    function drawFaces() {
      var list = [];
      var i, j;

      for (i = 0; i < faces.length; i++) {
        var f = faces[i];
        var ok = true;
        for (j = 0; j < 4; j++) {
          viewPoint(f.v[j][0], f.v[j][1], f.v[j][2], vTmp[j]);
          if (vTmp[j].z <= 1.5) { ok = false; break; }
          project(vTmp[j], pTmp[j]);
          f.sx[j] = pTmp[j].x;
          f.sy[j] = pTmp[j].y;
        }
        if (!ok) continue;

        viewPoint(f.c[0], f.c[1], f.c[2], cV);
        viewPoint(f.c[0] + f.n[0], f.c[1] + f.n[1], f.c[2] + f.n[2], nV);
        var nx = nV.x - cV.x, ny = nV.y - cV.y, nz = nV.z - cV.z;
        var facing = nx * cV.x + ny * cV.y + nz * cV.z;
        if (facing >= 0) continue; // back-face cull (camera at view-space origin)

        f.depth = (vTmp[0].z + vTmp[1].z + vTmp[2].z + vTmp[3].z) * 0.25;
        f.fade = clamp(1.18 - f.depth / 270, 0.42, 1);
        list.push(f);
      }

      list.sort(function (a, b) { return b.depth - a.depth; });

      for (i = 0; i < list.length; i++) {
        f = list[i];
        var s0x = f.sx[0], s0y = f.sy[0], s1x = f.sx[1], s1y = f.sy[1];
        var s2x = f.sx[2], s2y = f.sy[2], s3x = f.sx[3], s3y = f.sy[3];

        // quick off-screen check
        if ((s0x < -W && s1x < -W && s2x < -W && s3x < -W) ||
            (s0x > W * 2 && s1x > W * 2 && s2x > W * 2 && s3x > W * 2)) continue;
        if (s0y > H * 2 && s1y > H * 2 && s2y > H * 2 && s3y > H * 2) continue;

        var shade = clamp((f.n[0] * LIGHT.x + f.n[1] * LIGHT.y + f.n[2] * LIGHT.z) * 0.5 + 0.5, 0.2, 1);

        var minY = Math.min(s0y, s1y, s2y, s3y);
        var maxY = Math.max(s0y, s1y, s2y, s3y);

        var rt = Math.round(16 + 26 * shade), gt = Math.round(30 + 40 * shade), bt = Math.round(52 + 52 * shade);
        var rb = Math.round(7 + 10 * shade), gb = Math.round(13 + 16 * shade), bb = Math.round(24 + 24 * shade);

        var fa = f.fade || 1;
        var grad = ctx.createLinearGradient(0, minY, 0, maxY);
        grad.addColorStop(0, 'rgba(' + rt + ',' + gt + ',' + bt + ',' + (0.92 * fa).toFixed(3) + ')');
        grad.addColorStop(1, 'rgba(' + rb + ',' + gb + ',' + bb + ',' + (0.97 * fa).toFixed(3) + ')');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(s0x, s0y); ctx.lineTo(s1x, s1y); ctx.lineTo(s2x, s2y); ctx.lineTo(s3x, s3y);
        ctx.closePath();
        ctx.fill();

        // wireframe edges
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(176,196,226,' + ((0.07 + 0.1 * shade) * fa).toFixed(3) + ')';
        ctx.beginPath();
        ctx.moveTo(s0x, s0y); ctx.lineTo(s1x, s1y); ctx.lineTo(s2x, s2y); ctx.lineTo(s3x, s3y);
        ctx.closePath();
        ctx.stroke();

        // lit top edge (gold)
        ctx.strokeStyle = 'rgba(225,199,148,' + ((0.26 + 0.3 * shade) * fa).toFixed(3) + ')';
        ctx.beginPath();
        ctx.moveTo(s3x, s3y); ctx.lineTo(s2x, s2y);
        ctx.stroke();

        // windows
        var faceH = Math.abs((s3y - s0y + s2y - s1y) * 0.5);
        if (f.win.length && faceH > 24) {
          var Ux = ((s1x - s0x) + (s2x - s3x)) * 0.5;
          var Uy = ((s1y - s0y) + (s2y - s3y)) * 0.5;
          var Vx = ((s3x - s0x) + (s2x - s1x)) * 0.5;
          var Vy = ((s3y - s0y) + (s2y - s1y)) * 0.5;
          var uLen = Math.sqrt(Ux * Ux + Uy * Uy);
          if (uLen > 10) {
            var skip = mobile && uLen < 34;
            if (!skip) {
              var wn = f.win;
              for (var wi = 0; wi < wn.length; wi++) {
                var wd = wn[wi];
                var wx = s0x + Ux * wd.u + Vx * wd.v;
                var wy = s0y + Uy * wd.u + Vy * wd.v;
                if (wx < -4 || wx > W + 4 || wy < -4 || wy > H + 4) continue;
                var ww = Math.abs(Ux) * wd.w; if (ww < 1) ww = 1;
                var wh = Math.abs(Vy) * wd.h; if (wh < 1) wh = 1;
                var flick = 0.82 + 0.18 * Math.sin(time * wd.tw + wd.ph);
                ctx.globalAlpha = wd.a * flick;
                ctx.fillStyle = wd.gold ? 'rgb(236,208,152)' : 'rgb(190,212,240)';
                ctx.fillRect(wx - ww * 0.5, wy - wh * 0.5, ww, wh);
              }
              ctx.globalAlpha = 1;
            }
          }
        }
      }
    }

    function drawBeacons() {
      if (!beacons.length) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < beacons.length; i++) {
        var b = beacons[i];
        viewPoint(b.x, b.y, b.z, V);
        if (V.z <= 2) continue;
        project(V, P);
        if (P.x < -40 || P.x > W + 40 || P.y < -40 || P.y > H + 40) continue;
        var pulse = 0.55 + 0.45 * Math.sin(time * 1.8 + b.ph);
        var size = clamp(P.s * 5.5, 8, 34);
        ctx.globalAlpha = 0.5 * pulse;
        ctx.drawImage(goldSprite, P.x - size * 0.5, P.y - size * 0.5, size, size);
      }
      ctx.restore();
    }

    function drawParticles(dt) {
      if (!particles.length) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < particles.length; i++) {
        var pt = particles[i];
        pt.y += pt.sp * dt * 2.2;
        if (pt.y > 78) pt.y = -2;
        pt.x += Math.sin(time * 0.4 + pt.ph) * dt * pt.amp;
        viewPoint(pt.x, pt.y, pt.z, V);
        if (V.z <= 3) continue;
        project(V, P);
        if (P.x < -60 || P.x > W + 60 || P.y < -60 || P.y > H + 60) continue;
        var depthFade = clamp(1 - (pt.z - 14) / 175, 0.22, 1);
        var size = clamp(pt.size * P.s * 1.5, 3, 30);
        ctx.globalAlpha = pt.a * depthFade * (0.72 + 0.28 * Math.sin(time * 1.2 + pt.ph));
        ctx.drawImage(pt.gold ? goldSprite : coolSprite, P.x - size * 0.5, P.y - size * 0.5, size, size);
      }
      ctx.restore();
    }

    function drawScene(dt) {
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, W, H);
      drawHorizon();
      drawGround();
      drawFaces();
      drawBeacons();
      drawParticles(dt || 0);
    }

    /* ---------- camera motion ---------- */
    function updateCamera(dt) {
      if (dt > 0) {
        var k = 1 - Math.pow(0.0016, dt);
        ptrS.x += (ptr.x - ptrS.x) * k;
        ptrS.y += (ptr.y - ptrS.y) * k;
        scrollS += (scrollP - scrollS) * (1 - Math.pow(0.004, dt));
      }
      var idleYaw = Math.sin(time * 0.16) * 0.045;
      var idlePitch = Math.sin(time * 0.11 + 1.2) * 0.007;
      cam.yaw = ptrS.x * 0.2 + idleYaw + scrollS * 0.05;
      cam.pitch = basePitch - ptrS.y * 0.042 + idlePitch - scrollS * 0.03;
      cam.x = baseX + ptrS.x * 4.5;
      cam.y = baseY - ptrS.y * 2.4 + scrollS * 20 + Math.sin(time * 0.3) * 0.35;
      cam.z = baseZ + scrollS * 16;
    }

    /* ---------- loop ---------- */
    function frame(ts) {
      if (!running) return;
      if (!lastTs) lastTs = ts;
      var dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      time += dt;
      updateCamera(dt);
      drawScene(dt);
      rafId = window.requestAnimationFrame(frame);
    }
    function start() {
      if (running || reduceMotion || doc.hidden) return;
      running = true;
      lastTs = 0;
      rafId = window.requestAnimationFrame(frame);
    }
    function stop() {
      running = false;
      window.cancelAnimationFrame(rafId);
    }

    /* ---------- input ---------- */
    function ptrFromEvent(e) {
      var r = heroEl.getBoundingClientRect();
      if (!r.width || !r.height) return;
      ptr.x = clamp(((e.clientX - r.left) / r.width - 0.5) * 2, -1, 1);
      ptr.y = clamp(((e.clientY - r.top) / r.height - 0.5) * 2, -1, 1);
    }
    function resetPtr() { ptr.x = 0; ptr.y = 0; }

    heroEl.addEventListener('pointermove', ptrFromEvent, { passive: true });
    heroEl.addEventListener('pointerdown', ptrFromEvent, { passive: true });
    heroEl.addEventListener('pointerleave', resetPtr, { passive: true });
    heroEl.addEventListener('pointerup', resetPtr, { passive: true });
    heroEl.addEventListener('pointercancel', resetPtr, { passive: true });

    /* ---------- resize / visibility ---------- */
    var resizeTimer = 0;
    function handleResize() {
      setViewport();
      initParticles();
      if (reduceMotion) {
        updateCamera(0);
        drawScene(0);
      }
    }
    window.addEventListener('resize', function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(handleResize, 120);
    }, { passive: true });

    if ('IntersectionObserver' in window) {
      var heroIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          heroVisible = en.isIntersecting;
          if (heroVisible) start(); else stop();
        });
      }, { threshold: 0.01 });
      heroIO.observe(heroEl);
    }

    doc.addEventListener('visibilitychange', function () {
      if (doc.hidden) stop();
      else if (heroVisible) start();
    });

    /* ---------- init ---------- */
    setViewport();
    initParticles();
    updateCamera(0);
    drawScene(0);
    if (!reduceMotion) {
      if (!('IntersectionObserver' in window)) start();
      else start(); // observer will stop it if hero is out of view
    }
  }
})();
