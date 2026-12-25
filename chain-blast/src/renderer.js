/*
 * CHAIN BLAST — Canvas 2D renderer (v0.5)
 * Dark neon board, pre-rendered block sprites (glow baked in for 60fps),
 * tray, drag ghost, particles, shockwave rings, score popups, screen shake,
 * hit flash, golden FEVER border.
 * v0.2: predictive placement preview (pulsing full-line glow + ENERGY CHAIN
 * spark rings / connector lines) and the first-game animated finger guide.
 * v0.3: skin themes — setTheme() swaps board/background/palette live and
 * surface-aware block art (neon / metal / ice / candy).
 * v0.4: variable board size (8x8 / 10x10 / 12x12 via setBoardSize), ice
 * obstacle layer (crystal with cracks), locked sky rows + gold expand sweep,
 * booster targeting reticle (hammer / bomb 3x3).
 * v0.5: low-MOVES heartbeat tension border (red/gold glow pulse) and a micro
 * board zoom pulse for big combo / 2+ chain hits.
 */
(function (root) {
  'use strict';

  var GOLD = { base: '#ffd43b', light: '#fff6bf', dark: '#8a6400', glow: '#ffd43b' };

  function roundRectPath(g, x, y, w, h, r) {
    var rr = Math.max(0, Math.min(r, w / 2, h / 2));
    g.beginPath();
    g.moveTo(x + rr, y);
    g.lineTo(x + w - rr, y);
    g.arcTo(x + w, y, x + w, y + rr, rr);
    g.lineTo(x + w, y + h - rr);
    g.arcTo(x + w, y + h, x + w - rr, y + h, rr);
    g.lineTo(x + rr, y + h);
    g.arcTo(x, y + h, x, y + h - rr, rr);
    g.lineTo(x, y + rr);
    g.arcTo(x, y, x + rr, y, rr);
    g.closePath();
  }

  function drawBlockTile(g, x, y, size, pal, alpha, surface) {
    var m = size * 0.055;
    var x0 = x + m, y0 = y + m, w = size - m * 2, h = w;
    var r = size * 0.21;
    if (surface === 'metal') r = size * 0.15;
    else if (surface === 'ice') r = size * 0.16;
    else if (surface === 'candy') r = size * 0.30;
    var a = alpha == null ? 1 : alpha;
    g.save();
    g.globalAlpha = a;
    g.shadowColor = pal.glow || pal.base;
    g.shadowBlur = size * (surface === 'candy' ? 0.24 : 0.30);
    roundRectPath(g, x0, y0, w, h, r);
    var grd = g.createLinearGradient(x0, y0, x0 + w, y0 + h);
    if (surface === 'metal') {
      grd.addColorStop(0, pal.light || pal.base);
      grd.addColorStop(0.28, pal.base);
      grd.addColorStop(0.60, pal.dark || pal.base);
      grd.addColorStop(0.78, pal.base);
      grd.addColorStop(1, pal.dark || pal.base);
    } else if (surface === 'ice') {
      grd.addColorStop(0, '#ffffff');
      grd.addColorStop(0.22, pal.light || pal.base);
      grd.addColorStop(0.6, pal.base);
      grd.addColorStop(1, pal.dark || pal.base);
    } else if (surface === 'candy') {
      grd.addColorStop(0, pal.light || pal.base);
      grd.addColorStop(0.48, pal.base);
      grd.addColorStop(1, pal.base);
    } else {
      grd.addColorStop(0, pal.light || pal.base);
      grd.addColorStop(0.42, pal.base);
      grd.addColorStop(1, pal.dark || pal.base);
    }
    g.fillStyle = grd;
    g.fill();
    g.restore();

    if (surface === 'metal') {
      g.save();
      g.globalAlpha = a * 0.95;
      roundRectPath(g, x0, y0, w, h, r);
      g.clip();
      g.translate(x0 + w * 0.5, y0 + h * 0.5);
      g.rotate(-Math.PI / 4);
      var band = g.createLinearGradient(0, -w, 0, w);
      band.addColorStop(0, 'rgba(255,255,255,0)');
      band.addColorStop(0.40, 'rgba(255,255,255,0.04)');
      band.addColorStop(0.48, 'rgba(255,255,255,0.45)');
      band.addColorStop(0.54, 'rgba(255,255,255,0.08)');
      band.addColorStop(0.64, 'rgba(255,255,255,0.22)');
      band.addColorStop(0.70, 'rgba(255,255,255,0)');
      band.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = band;
      g.fillRect(-w, -w, w * 2, w * 2);
      g.restore();
      g.save();
      g.globalAlpha = a * 0.6;
      roundRectPath(g, x0 + size * 0.03, y0 + size * 0.03, w - size * 0.06, h - size * 0.06, r * 0.9);
      g.lineWidth = Math.max(1, size * 0.035);
      g.strokeStyle = 'rgba(0,0,0,0.5)';
      g.stroke();
      g.restore();
      g.save();
      g.globalAlpha = a;
      roundRectPath(g, x0 + size * 0.025, y0 + size * 0.025, w - size * 0.05, h - size * 0.05, r * 0.9);
      g.lineWidth = Math.max(1, size * 0.03);
      g.strokeStyle = 'rgba(255,255,255,0.6)';
      g.stroke();
      g.restore();
      return;
    }

    if (surface === 'ice') {
      g.save();
      g.globalAlpha = a * 0.85;
      roundRectPath(g, x0, y0, w, h, r);
      g.clip();
      g.fillStyle = 'rgba(255,255,255,0.30)';
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x0 + w * 0.62, y0);
      g.lineTo(x0 + w * 0.18, y0 + h * 0.62);
      g.lineTo(x0, y0 + h * 0.45);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.15)';
      g.beginPath();
      g.moveTo(x0 + w, y0 + h * 0.55);
      g.lineTo(x0 + w, y0 + h);
      g.lineTo(x0 + w * 0.42, y0 + h);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.45)';
      g.lineWidth = Math.max(0.8, size * 0.022);
      g.beginPath();
      g.moveTo(x0 + w * 0.18, y0);
      g.lineTo(x0 + w * 0.50, y0 + h * 0.52);
      g.lineTo(x0 + w * 0.42, y0 + h);
      g.moveTo(x0 + w * 0.50, y0 + h * 0.52);
      g.lineTo(x0 + w, y0 + h * 0.55);
      g.stroke();
      g.restore();
      g.save();
      g.globalAlpha = a * 0.9;
      roundRectPath(g, x0 + size * 0.02, y0 + size * 0.02, w - size * 0.04, h - size * 0.04, r * 0.94);
      g.lineWidth = Math.max(1, size * 0.035);
      g.strokeStyle = 'rgba(255,255,255,0.68)';
      g.stroke();
      g.restore();
      return;
    }

    if (surface === 'candy') {
      g.save();
      g.globalAlpha = a * 0.9;
      g.fillStyle = 'rgba(255,255,255,0.60)';
      g.beginPath();
      g.ellipse(x0 + w * 0.34, y0 + h * 0.24, w * 0.24, h * 0.12, -0.5, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = a * 0.75;
      g.beginPath();
      g.arc(x0 + w * 0.77, y0 + h * 0.75, w * 0.058, 0, Math.PI * 2);
      g.fill();
      g.restore();
      g.save();
      g.globalAlpha = a * 0.8;
      roundRectPath(g, x0 + size * 0.025, y0 + size * 0.025, w - size * 0.05, h - size * 0.05, r * 0.92);
      g.lineWidth = Math.max(1, size * 0.04);
      g.strokeStyle = 'rgba(255,255,255,0.72)';
      g.stroke();
      g.restore();
      return;
    }

    g.save();
    g.globalAlpha = a * 0.85;
    roundRectPath(g, x0 + w * 0.13, y0 + h * 0.10, w * 0.74, h * 0.24, r * 0.45);
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.fill();
    g.restore();

    g.save();
    g.globalAlpha = a * 0.8;
    roundRectPath(g, x0 + size * 0.02, y0 + size * 0.02, w - size * 0.04, h - size * 0.04, r * 0.94);
    g.lineWidth = Math.max(1, size * 0.032);
    g.strokeStyle = 'rgba(255,255,255,0.24)';
    g.stroke();
    g.restore();
  }

  function drawBombTile(g, x, y, size, alpha) {
    drawBlockTile(g, x, y, size, GOLD, alpha);
    var a = alpha == null ? 1 : alpha;
    var cx = x + size / 2, cy = y + size / 2;
    var R = size * 0.24;
    g.save();
    g.globalAlpha = a;
    // burst rays
    g.strokeStyle = 'rgba(30,18,0,0.85)';
    g.lineWidth = Math.max(1.2, size * 0.06);
    g.lineCap = 'round';
    for (var i = 0; i < 8; i++) {
      var ang = (Math.PI * 2 * i) / 8 + Math.PI / 8;
      var r0 = R * 0.55, r1 = R * 1.35;
      g.beginPath();
      g.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
      g.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      g.stroke();
    }
    var rg = g.createRadialGradient(cx, cy, R * 0.1, cx, cy, R);
    rg.addColorStop(0, '#fffbe0');
    rg.addColorStop(0.55, '#ffb300');
    rg.addColorStop(1, '#5c3300');
    g.beginPath();
    g.arc(cx, cy, R, 0, Math.PI * 2);
    g.fillStyle = rg;
    g.fill();
    g.lineWidth = Math.max(1, size * 0.04);
    g.strokeStyle = 'rgba(255,250,220,0.9)';
    g.stroke();
    g.restore();
  }

  function makeSprite(cssSize, pal, dpr, kind, surface) {
    var s = Math.max(6, Math.round(cssSize));
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(s * dpr));
    c.height = c.width;
    var g = c.getContext('2d');
    g.scale(c.width / s, c.width / s);
    if (kind === 'bomb') drawBombTile(g, 0, 0, s, 1);
    else drawBlockTile(g, 0, 0, s, pal, 1, surface || 'neon');
    return c;
  }

  var DEFAULT_SEASON = {
    theme: {
      background: '#050816', backgroundGlow: '#0f1b3d', boardBg: '#0a1024',
      cellBg: '#0e1630', cellStroke: '#1b2a55', text: '#e8f4ff', textDim: '#7d92c4',
      accent: '#00e5ff', fever: '#ffd43b', danger: '#ff3b6b',
      palette: [
        { base: '#00e5ff', light: '#b5f8ff', dark: '#006b7d', glow: '#00e5ff' },
        { base: '#ff2bd6', light: '#ffb3f1', dark: '#7a0f65', glow: '#ff2bd6' },
        { base: '#ffb300', light: '#ffe08a', dark: '#7a5200', glow: '#ffb300' },
        { base: '#00e08a', light: '#a8ffd9', dark: '#00663e', glow: '#00e08a' }
      ]
    }
  };

  function createRenderer(canvas, season) {
    var ctx = canvas.getContext('2d');
    var self = {
      canvas: canvas,
      ctx: ctx,
      season: season || DEFAULT_SEASON,
      layout: null,
      boardSize: 8,
      fx: { particles: [], rings: [], popups: [] },
      sprites: { board: [], tray: [], bombBoard: null, bombTray: null }
    };

    function theme() { return self.themeOverride || ((self.season && self.season.theme) || DEFAULT_SEASON.theme); }
    function palette() { return theme().palette || DEFAULT_SEASON.theme.palette; }

    self.setSeason = function (s) {
      if (s && s.theme) self.season = s;
      rebuildSprites();
    };

    // v0.4: board grid size (n x n). Recomputes layout + sprites.
    self.setBoardSize = function (n) {
      var v = Math.max(4, Math.min(14, Math.floor(Number(n) || 8)));
      if (v === self.boardSize) return;
      self.boardSize = v;
      if (self.layout) self.resize();
    };
    self.getBoardSize = function () { return self.boardSize; };

    // v0.3 skins: a skin theme overrides the season theme until cleared.
    self.setTheme = function (t) {
      self.themeOverride = t || null;
      rebuildSprites();
    };
    self.getTheme = function () { return theme(); };

    function cellColorHex(colorIdx) {
      if (colorIdx === 9) return GOLD.base;
      var p = palette()[colorIdx - 1];
      return p ? p.base : '#ffffff';
    }
    self.cellColorHex = cellColorHex;

    self.resize = function () {
      var rect = canvas.getBoundingClientRect();
      var w = Math.max(160, Math.round(rect.width));
      var h = Math.max(160, Math.round(rect.height));
      var dpr = Math.min(root.devicePixelRatio || 1, 2.5);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      var pad = 10;
      var n = self.boardSize || 8;
      var boardSize = w - pad * 2;
      var cell = boardSize / n;
      var trayTop = pad + boardSize + 10;
      var trayH = h - trayTop - pad;
      if (trayH < 56) trayH = 56;
      var gap = 8;
      var slotW = (boardSize - gap * 2) / 3;
      var slots = [];
      for (var i = 0; i < 3; i++) slots.push({ x: pad + i * (slotW + gap), y: trayTop, w: slotW, h: trayH });
      var trayCell = Math.min((slotW - 14) / 4.4, (trayH - 14) / 4.4);
      self.layout = {
        w: w, h: h, dpr: dpr, pad: pad, n: n,
        boardX: pad, boardY: pad, boardSize: boardSize, cell: cell,
        tray: { x: pad, y: trayTop, w: boardSize, h: trayH, gap: gap, slotW: slotW, slots: slots, cell: trayCell }
      };
      rebuildSprites();
    };

    function rebuildSprites() {
      if (!self.layout) return;
      var dpr = self.layout.dpr;
      var pal = palette();
      var surface = theme().surface || 'neon';
      var b = [], t = [];
      for (var i = 0; i < 4; i++) {
        b.push(makeSprite(self.layout.cell, pal[i], dpr, null, surface));
        t.push(makeSprite(self.layout.tray.cell, pal[i], dpr, null, surface));
      }
      self.sprites.board = b;
      self.sprites.tray = t;
      self.sprites.bombBoard = makeSprite(self.layout.cell, GOLD, dpr, 'bomb');
      self.sprites.bombTray = makeSprite(self.layout.tray.cell, GOLD, dpr, 'bomb');
    }

    self.cellAt = function (x, y) {
      var L = self.layout;
      if (!L) return null;
      var n = L.n || 8;
      var c = Math.floor((x - L.boardX) / L.cell);
      var r = Math.floor((y - L.boardY) / L.cell);
      if (r < 0 || c < 0 || r >= n || c >= n) return null;
      return { r: r, c: c };
    };

    self.slotAt = function (x, y) {
      var L = self.layout;
      if (!L) return -1;
      for (var i = 0; i < L.tray.slots.length; i++) {
        var s = L.tray.slots[i];
        if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) return i;
      }
      return -1;
    };

    self.cellCenter = function (r, c) {
      var L = self.layout;
      return { x: L.boardX + (c + 0.5) * L.cell, y: L.boardY + (r + 0.5) * L.cell };
    };

    /* ------------------------- FX primitives ------------------------- */

    self.ringAt = function (px, py, opts) {
      opts = opts || {};
      self.fx.rings.push({
        x: px, y: py,
        from: opts.from || 4,
        to: opts.to || 120,
        life: opts.life || 0.38, maxLife: opts.life || 0.38,
        color: opts.color || '#ffffff',
        width: opts.width || 3
      });
    };

    self.burstAt = function (px, py, colorHex, count, opts) {
      opts = opts || {};
      var fx = self.fx;
      count = count || 10;
      for (var i = 0; i < count; i++) {
        var ang = Math.random() * Math.PI * 2;
        var spd = (opts.speed || 160) * (0.35 + Math.random() * 0.9);
        var life = (opts.life || 0.55) * (0.6 + Math.random() * 0.7);
        fx.particles.push({
          x: px + (Math.random() - 0.5) * (opts.spread || 10),
          y: py + (Math.random() - 0.5) * (opts.spread || 10),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - (opts.up || 40),
          grav: opts.grav == null ? 380 : opts.grav,
          drag: 1.6,
          life: life, maxLife: life,
          size: (opts.size || 5) * (0.55 + Math.random() * 0.9),
          color: colorHex,
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 12
        });
      }
      // hard cap for steady 60fps
      if (fx.particles.length > 650) fx.particles.splice(0, fx.particles.length - 650);
    };

    self.popupAt = function (px, py, text, opts) {
      opts = opts || {};
      self.fx.popups.push({
        x: px, y: py,
        text: String(text),
        color: opts.color || '#ffffff',
        size: opts.size || 22,
        life: opts.life || 0.75, maxLife: opts.life || 0.75,
        rise: opts.rise == null ? 46 : opts.rise,
        delay: opts.delay || 0
      });
    };

    self.clearFx = function () {
      self.fx.particles.length = 0;
      self.fx.rings.length = 0;
      self.fx.popups.length = 0;
    };

    self.updateFx = function (dt) {
      var fx = self.fx, i, p;
      for (i = fx.particles.length - 1; i >= 0; i--) {
        p = fx.particles[i];
        p.life -= dt;
        if (p.life <= 0) { fx.particles.splice(i, 1); continue; }
        p.vy += p.grav * dt;
        p.vx *= Math.max(0, 1 - p.drag * dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
      }
      for (i = fx.rings.length - 1; i >= 0; i--) {
        var rg = fx.rings[i];
        rg.life -= dt;
        if (rg.life <= 0) fx.rings.splice(i, 1);
      }
      for (i = fx.popups.length - 1; i >= 0; i--) {
        var pp = fx.popups[i];
        if (pp.delay > 0) { pp.delay -= dt; continue; }
        pp.life -= dt;
        if (pp.life <= 0) fx.popups.splice(i, 1);
      }
    };

    /* ----------------------------- Draw ----------------------------- */

    function spawnShakeOffset(scene) {
      if (!scene.shake || scene.shake.power <= 0) return { x: 0, y: 0 };
      var t = scene.time * 60;
      var mag = scene.shake.power;
      return {
        x: Math.sin(t * 1.9) * mag + Math.sin(t * 3.7) * mag * 0.5,
        y: Math.cos(t * 2.7) * mag + Math.cos(t * 4.3) * mag * 0.5
      };
    }

    function drawBoardBase(scene, L, th) {
      var bx = L.boardX, by = L.boardY, bs = L.boardSize, cell = L.cell;
      ctx.save();
      roundRectPath(ctx, bx - 5, by - 5, bs + 10, bs + 10, 20);
      ctx.shadowColor = th.accent;
      ctx.shadowBlur = 22;
      var bg = ctx.createLinearGradient(bx, by, bx + bs, by + bs);
      bg.addColorStop(0, th.boardTop || '#0c1330');
      bg.addColorStop(0.5, th.boardBg);
      bg.addColorStop(1, th.boardBottom || '#070c1e');
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.restore();

      ctx.save();
      roundRectPath(ctx, bx - 5, by - 5, bs + 10, bs + 10, 20);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = th.boardEdge || 'rgba(90,130,230,0.35)';
      ctx.stroke();
      ctx.restore();

      // v0.3 skin surface decoration behind the cell wells
      var surface = th.surface || 'neon';
      if (surface !== 'neon') {
        ctx.save();
        roundRectPath(ctx, bx - 5, by - 5, bs + 10, bs + 10, 20);
        ctx.clip();
        var i, fx, fy;
        if (surface === 'metal') {
          ctx.globalAlpha = 0.10;
          ctx.fillStyle = '#ffd24a';
          ctx.beginPath();
          ctx.moveTo(bx, by + bs * 0.14); ctx.lineTo(bx + bs * 0.40, by); ctx.lineTo(bx + bs * 0.54, by); ctx.lineTo(bx, by + bs * 0.32); ctx.closePath(); ctx.fill();
          ctx.beginPath();
          ctx.moveTo(bx + bs, by + bs * 0.60); ctx.lineTo(bx + bs, by + bs * 0.80); ctx.lineTo(bx + bs * 0.24, by + bs); ctx.lineTo(bx + bs * 0.10, by + bs); ctx.closePath(); ctx.fill();
        } else if (surface === 'ice') {
          for (i = 0; i < 16; i++) {
            fx = bx + (((i * 53 + 17) % 89) / 89) * bs;
            fy = by + (((i * 37 + 11) % 83) / 83) * bs;
            var tw = 0.5 + 0.5 * Math.sin(scene.time * 1.6 + i * 1.9);
            ctx.globalAlpha = 0.08 + 0.30 * tw;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(fx, fy, cell * (0.022 + 0.02 * tw), 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (surface === 'candy') {
          var cp = palette();
          for (i = 0; i < 22; i++) {
            fx = bx + (((i * 47 + 13) % 91) / 91) * bs;
            fy = by + (((i * 61 + 7) % 87) / 87) * bs;
            ctx.globalAlpha = 0.085;
            ctx.fillStyle = cp[i % cp.length].light || '#ffffff';
            ctx.beginPath();
            ctx.arc(fx, fy, cell * 0.15, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // cell wells (n x n, v0.4 variable board)
      var n = L.n || 8;
      var inset = cell * 0.045;
      var size = cell - inset * 2;
      var rad = cell * 0.2;
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          var x = bx + c * cell + inset;
          var y = by + r * cell + inset;
          roundRectPath(ctx, x, y, size, size, rad);
          ctx.fillStyle = th.cellBg;
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = th.wellStroke || 'rgba(70,100,190,0.18)';
          ctx.stroke();
        }
      }
    }

    /* ------------------- v0.4 locked sky rows + ice ------------------- */

    function drawLockedRows(scene, L, th) {
      var locked = Math.min(L.n || 8, Math.max(0, scene.lockedRows || 0));
      if (locked <= 0) return;
      var cell = L.cell;
      var bx = L.boardX, by = L.boardY, bs = L.boardSize;
      var bandH = locked * cell;
      ctx.save();
      roundRectPath(ctx, bx - 3, by - 3, bs + 6, bandH + 3, 16);
      var g = ctx.createLinearGradient(0, by, 0, by + bandH);
      g.addColorStop(0, 'rgba(10, 16, 38, 0.96)');
      g.addColorStop(1, 'rgba(6, 10, 26, 0.90)');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.save();
      roundRectPath(ctx, bx - 3, by - 3, bs + 6, bandH + 3, 16);
      ctx.clip();
      // diagonal hatch
      ctx.strokeStyle = 'rgba(140, 165, 240, 0.10)';
      ctx.lineWidth = Math.max(1, cell * 0.05);
      for (var dx = -bandH; dx < bs + bandH; dx += Math.max(8, cell * 0.42)) {
        ctx.beginPath();
        ctx.moveTo(bx + dx, by + bandH);
        ctx.lineTo(bx + dx + bandH, by);
        ctx.stroke();
      }
      // row seam lines between the locked rows
      ctx.strokeStyle = 'rgba(140, 165, 240, 0.16)';
      ctx.lineWidth = 1;
      for (var i = 1; i < locked; i++) {
        ctx.beginPath();
        ctx.moveTo(bx + 4, by + i * cell);
        ctx.lineTo(bx + bs - 4, by + i * cell);
        ctx.stroke();
      }
      ctx.restore();

      // glowing seam on the boundary line (locked rows will open upwards)
      var seamY = by + bandH;
      var pulse = 0.55 + 0.45 * Math.sin((scene.time || 0) * 3.4);
      ctx.save();
      ctx.strokeStyle = th.accent || '#00e5ff';
      ctx.shadowColor = th.accent || '#00e5ff';
      ctx.shadowBlur = 10 + 8 * pulse;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([cell * 0.28, cell * 0.22]);
      ctx.lineDashOffset = -(scene.time || 0) * 26;
      ctx.beginPath();
      ctx.moveTo(bx + 6, seamY);
      ctx.lineTo(bx + bs - 6, seamY);
      ctx.stroke();
      ctx.restore();

      // lock label pill in the middle of the band
      var fs = Math.max(10, Math.round(Math.min(cell * 0.42, 15)));
      ctx.save();
      ctx.font = '900 ' + fs + 'px "Arial Black", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var txt = '🔒 ' + locked + ' SKY ROWS · BREAK TO EXPAND';
      var tw = Math.min(bs - 20, ctx.measureText(txt).width + 22);
      var cxm = bx + bs / 2, cym = by + bandH / 2;
      roundRectPath(ctx, cxm - tw / 2, cym - fs * 0.85, tw, fs * 1.7, fs);
      ctx.fillStyle = 'rgba(5, 8, 22, 0.82)';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = th.accent || '#00e5ff';
      ctx.globalAlpha = 0.65 + 0.35 * pulse;
      ctx.stroke();
      ctx.fillStyle = '#cfe2ff';
      ctx.fillText(txt, cxm, cym + 1);
      ctx.restore();
      ctx.restore();
    }

    function drawIceTile(x, y, size, level) {
      // level 2 = intact crystal, level 1 = cracked (1 more hit breaks it)
      var m = size * 0.06;
      var s = size - m * 2;
      var r = size * 0.18;
      var cracked = level <= 1;
      ctx.save();
      roundRectPath(ctx, x + m, y + m, s, s, r);
      var g = ctx.createLinearGradient(x + m, y + m, x + m + s, y + m + s);
      if (cracked) {
        g.addColorStop(0, 'rgba(190, 235, 255, 0.55)');
        g.addColorStop(0.5, 'rgba(110, 190, 240, 0.42)');
        g.addColorStop(1, 'rgba(60, 130, 190, 0.50)');
      } else {
        g.addColorStop(0, 'rgba(235, 250, 255, 0.82)');
        g.addColorStop(0.45, 'rgba(130, 215, 255, 0.66)');
        g.addColorStop(1, 'rgba(55, 140, 215, 0.76)');
      }
      ctx.shadowColor = 'rgba(120, 220, 255, 0.7)';
      ctx.shadowBlur = size * 0.22;
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();

      ctx.save();
      roundRectPath(ctx, x + m, y + m, s, s, r);
      ctx.clip();
      // crystal facet highlight
      ctx.globalAlpha = cracked ? 0.35 : 0.65;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(x + m + s * 0.10, y + m + s * 0.10);
      ctx.lineTo(x + m + s * 0.55, y + m + s * 0.10);
      ctx.lineTo(x + m + s * 0.22, y + m + s * 0.55);
      ctx.closePath();
      ctx.fill();
      // crack lines (more on the cracked level)
      ctx.globalAlpha = cracked ? 0.95 : 0.45;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, size * 0.045);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + m + s * 0.18, y + m + s * 0.16);
      ctx.lineTo(x + m + s * 0.48, y + m + s * 0.52);
      ctx.lineTo(x + m + s * 0.40, y + m + s * 0.86);
      if (cracked) {
        ctx.moveTo(x + m + s * 0.48, y + m + s * 0.52);
        ctx.lineTo(x + m + s * 0.86, y + m + s * 0.46);
        ctx.moveTo(x + m + s * 0.48, y + m + s * 0.52);
        ctx.lineTo(x + m + s * 0.72, y + m + s * 0.88);
        ctx.moveTo(x + m + s * 0.18, y + m + s * 0.16);
        ctx.lineTo(x + m + s * 0.08, y + m + s * 0.58);
      }
      ctx.stroke();
      ctx.restore();

      // rim + hit pips (2 pips intact, 1 pip cracked)
      ctx.save();
      roundRectPath(ctx, x + m + size * 0.02, y + m + size * 0.02, s - size * 0.04, s - size * 0.04, r * 0.92);
      ctx.lineWidth = Math.max(1, size * 0.04);
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.stroke();
      var pip = Math.max(2, size * 0.075);
      var cx = x + size / 2, cy = y + size * 0.86;
      var pips = level;
      for (var i = 0; i < pips; i++) {
        ctx.beginPath();
        ctx.arc(cx + (i - (pips - 1) / 2) * pip * 2.4, cy, pip, 0, Math.PI * 2);
        ctx.fillStyle = '#eafcff';
        ctx.fill();
      }
      ctx.restore();
    }

    function drawIce(scene, L) {
      var ice = scene.ice;
      if (!ice) return;
      var n = L.n || 8;
      var lock = Math.max(0, scene.lockedRows || 0);
      var cell = L.cell;
      for (var r = lock; r < n; r++) {
        for (var c = 0; c < n; c++) {
          var lv = ice[r] ? ice[r][c] : 0;
          if (lv > 0) drawIceTile(L.boardX + c * cell, L.boardY + r * cell, cell, lv);
        }
      }
    }

    function drawExpandFx(scene, L, th) {
      var ex = scene.expand;
      if (!ex || !ex.rows || !ex.rows.length) return;
      var k = Math.max(0, Math.min(1, ex.k));
      var cell = L.cell;
      var gold = th.fever || '#ffd43b';
      for (var i = 0; i < ex.rows.length; i++) {
        var r = ex.rows[i];
        var y = L.boardY + r * cell;
        var lift = (1 - k) * cell * 0.5;
        ctx.save();
        roundRectPath(ctx, L.boardX + 1, y + lift + 1, L.boardSize - 2, cell - 2, cell * 0.2);
        var g = ctx.createLinearGradient(0, y, 0, y + cell);
        g.addColorStop(0, 'rgba(255, 243, 166, ' + (0.85 * (1 - k)).toFixed(3) + ')');
        g.addColorStop(0.5, 'rgba(255, 212, 59, ' + (0.55 * (1 - k)).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(255, 150, 0, 0)');
        ctx.fillStyle = g;
        ctx.shadowColor = gold;
        ctx.shadowBlur = 26 * (1 - k) + 6;
        ctx.fill();
        ctx.restore();
        // rising golden lines
        ctx.save();
        ctx.globalAlpha = 0.8 * (1 - k);
        ctx.strokeStyle = '#fff6bf';
        ctx.lineWidth = 2.5;
        roundRectPath(ctx, L.boardX + 2, y + lift + 2, L.boardSize - 4, cell - 4, cell * 0.22);
        ctx.stroke();
        ctx.restore();
      }
    }

    function drawBoosterTarget(scene, L, th) {
      var b = scene.booster;
      if (!b) return;
      var cell = L.cell;
      var n = L.n || 8;
      var lock = Math.max(0, scene.lockedRows || 0);
      var hov = b.hover;
      var gold = th.fever || '#ffd43b';
      var pulse = 0.5 + 0.5 * Math.sin((scene.time || 0) * 8);
      if (!hov) return;
      if (hov.r < lock || hov.r >= n || hov.c < 0 || hov.c >= n) return;
      if (b.id === 'bomb') {
        var r0 = Math.max(lock, hov.r - 1), r1 = Math.min(n - 1, hov.r + 1);
        var c0 = Math.max(0, hov.c - 1), c1 = Math.min(n - 1, hov.c + 1);
        var w = (c1 - c0 + 1) * cell, h = (r1 - r0 + 1) * cell;
        ctx.save();
        ctx.globalAlpha = 0.22 + 0.14 * pulse;
        ctx.fillStyle = gold;
        roundRectPath(ctx, L.boardX + c0 * cell + 2, L.boardY + r0 * cell + 2, w - 4, h - 4, cell * 0.24);
        ctx.fill();
        ctx.globalAlpha = 0.85 + 0.15 * pulse;
        ctx.strokeStyle = '#fff6bf';
        ctx.shadowColor = gold;
        ctx.shadowBlur = 16;
        ctx.lineWidth = Math.max(2, cell * 0.07);
        roundRectPath(ctx, L.boardX + c0 * cell + 2, L.boardY + r0 * cell + 2, w - 4, h - 4, cell * 0.24);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalAlpha = 0.22 + 0.16 * pulse;
        ctx.fillStyle = gold;
        roundRectPath(ctx, L.boardX + hov.c * cell + 2, L.boardY + hov.r * cell + 2, cell - 4, cell - 4, cell * 0.22);
        ctx.fill();
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = '#fff6bf';
        ctx.shadowColor = gold;
        ctx.shadowBlur = 14;
        ctx.lineWidth = Math.max(2, cell * 0.07);
        roundRectPath(ctx, L.boardX + hov.c * cell + 2, L.boardY + hov.r * cell + 2, cell - 4, cell - 4, cell * 0.22);
        ctx.stroke();
        var cx = L.boardX + (hov.c + 0.5) * cell, cy = L.boardY + (hov.r + 0.5) * cell;
        ctx.beginPath();
        ctx.moveTo(cx - cell * 0.22, cy); ctx.lineTo(cx + cell * 0.22, cy);
        ctx.moveTo(cx, cy - cell * 0.22); ctx.lineTo(cx, cy + cell * 0.22);
        ctx.lineWidth = Math.max(1.6, cell * 0.055);
        ctx.stroke();
        ctx.restore();
      }
    }

    /* ------------------- v0.2 predictive preview ------------------- */

    function overlayCell(L, r, c, hex, alpha, baseA) {
      var n = L.n || 8;
      if (r < 0 || c < 0 || r >= n || c >= n) return;
      var cell = L.cell;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha * baseA));
      ctx.fillStyle = hex;
      roundRectPath(ctx, L.boardX + c * cell + cell * 0.06, L.boardY + r * cell + cell * 0.06, cell * 0.88, cell * 0.88, cell * 0.2);
      ctx.fill();
      ctx.restore();
    }

    function drawLineGlow(L, row, col, t, pulse, baseA, th) {
      var cell = L.cell;
      var horiz = row >= 0;
      var x = horiz ? L.boardX + cell * 0.03 : L.boardX + col * cell + cell * 0.05;
      var y = horiz ? L.boardY + row * cell + cell * 0.05 : L.boardY + cell * 0.03;
      var w = horiz ? L.boardSize - cell * 0.06 : cell * 0.9;
      var h = horiz ? cell * 0.9 : L.boardSize - cell * 0.06;
      var r = cell * 0.22;
      ctx.save();
      ctx.globalAlpha = baseA * (0.22 + 0.26 * pulse);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = th.fever || '#ffd43b';
      ctx.shadowBlur = 22 + 10 * pulse;
      roundRectPath(ctx, x, y, w, h, r);
      ctx.fill();
      ctx.restore();

      // travelling shine sweep along the line
      ctx.save();
      roundRectPath(ctx, x, y, w, h, r);
      ctx.clip();
      var sweepPos = (t * 1.6) % 1;
      var sweepLen = 0.28;
      if (horiz) {
        var sx = x - w * sweepLen + (w + w * sweepLen) * sweepPos;
        var grd = ctx.createLinearGradient(sx, 0, sx + w * sweepLen, 0);
        grd.addColorStop(0, 'rgba(255,255,255,0)');
        grd.addColorStop(0.5, 'rgba(255,255,255,' + (0.55 * baseA) + ')');
        grd.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grd;
        ctx.fillRect(sx, y, w * sweepLen, h);
      } else {
        var sy = y - h * sweepLen + (h + h * sweepLen) * sweepPos;
        var grd2 = ctx.createLinearGradient(0, sy, 0, sy + h * sweepLen);
        grd2.addColorStop(0, 'rgba(255,255,255,0)');
        grd2.addColorStop(0.5, 'rgba(255,255,255,' + (0.55 * baseA) + ')');
        grd2.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grd2;
        ctx.fillRect(x, sy, w, h * sweepLen);
      }
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = baseA * (0.7 + 0.3 * pulse);
      ctx.lineWidth = Math.max(1.6, cell * 0.055);
      ctx.strokeStyle = '#fff6bf';
      ctx.shadowColor = th.fever || '#ffd43b';
      ctx.shadowBlur = 16;
      roundRectPath(ctx, x, y, w, h, r);
      ctx.stroke();
      ctx.restore();
    }

    function drawSparkRing(cx0, cy0, cell, hex, t, pulse, baseA, depth) {
      var radius = cell * (0.40 + 0.035 * pulse);
      ctx.save();
      ctx.globalAlpha = baseA * (0.10 + 0.12 * pulse);
      ctx.fillStyle = hex;
      ctx.beginPath();
      ctx.arc(cx0, cy0, cell * 0.44, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = baseA * (0.65 + 0.35 * pulse);
      ctx.translate(cx0, cy0);
      ctx.rotate(t * (1.6 + depth * 0.3) * (depth % 2 ? -1 : 1));
      ctx.strokeStyle = hex;
      ctx.lineWidth = Math.max(1.6, cell * 0.06);
      ctx.shadowColor = hex;
      ctx.shadowBlur = 14;
      ctx.setLineDash([cell * 0.28, cell * 0.17]);
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = baseA * (0.35 + 0.35 * pulse);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, cell * 0.035);
      ctx.beginPath();
      ctx.arc(cx0, cy0, cell * (0.50 + 0.05 * pulse), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    function drawLink(x1, y1, x2, y2, hex, t, pulse, baseA, cell, trigger) {
      ctx.save();
      var mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      var vx = x2 - x1, vy = y2 - y1;
      var len = Math.sqrt(vx * vx + vy * vy) || 1;
      var trim = cell * 0.30;
      var sx = x1 + (vx / len) * trim, sy = y1 + (vy / len) * trim;
      var ex = x2 - (vx / len) * trim, ey = y2 - (vy / len) * trim;
      ctx.lineCap = 'round';

      if (trigger) {
        ctx.globalAlpha = baseA * (0.55 + 0.45 * pulse);
        ctx.strokeStyle = hex;
        ctx.lineWidth = Math.max(1.6, cell * 0.06);
        ctx.setLineDash([cell * 0.14, cell * 0.16]);
        ctx.lineDashOffset = -t * 90;
        ctx.shadowColor = hex;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      } else {
        ctx.globalAlpha = baseA * (0.75 + 0.25 * pulse);
        ctx.strokeStyle = hex;
        ctx.lineWidth = Math.max(2, cell * 0.18);
        ctx.shadowColor = hex;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = Math.max(1, cell * 0.055);
        ctx.setLineDash([cell * 0.18, cell * 0.22]);
        ctx.lineDashOffset = -t * 70;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.globalAlpha = baseA * (0.5 + 0.5 * pulse);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(mx, my, Math.max(1.4, cell * 0.055), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawPreview(scene, L) {
      var pv = scene.preview;
      if (!pv || !pv.valid) return;
      var cell = L.cell;
      var th = theme();
      var soft = !!scene.previewSoft;
      var t = scene.time;
      var pulse = 0.5 + 0.5 * Math.sin(t * 7.5);
      var baseA = soft ? 0.62 : 1;

      // 1) where the piece would land
      if (pv.bombArea) {
        // v0.6.1: 3x3 bomb 9-cell explosion forecast — per-cell glow + strong
        // gold/orange dashed border around all 9 cells (matches tray '3×3 폭탄').
        var ba = pv.bombArea;
        var bx0 = L.boardX + ba.col * cell;
        var by0 = L.boardY + ba.row * cell;
        var bw = ba.w * cell, bh = ba.h * cell;
        var gold = th.fever || '#ffd43b';
        var orange = '#ff9d2e';
        var br, bc;
        for (br = 0; br < ba.h; br++) {
          for (bc = 0; bc < ba.w; bc++) {
            overlayCell(L, ba.row + br, ba.col + bc, gold, 0.32 + 0.18 * pulse, baseA);
          }
        }
        // soft outer glow filling the whole 3x3 block
        ctx.save();
        ctx.globalAlpha = baseA * (0.18 + 0.12 * pulse);
        ctx.shadowColor = orange;
        ctx.shadowBlur = 30;
        ctx.fillStyle = gold;
        roundRectPath(ctx, bx0 + 2, by0 + 2, bw - 4, bh - 4, cell * 0.24);
        ctx.fill();
        ctx.restore();
      } else if (pv.placedCells) {
        for (var k = 0; k < pv.placedCells.length; k++) {
          var pc0 = pv.placedCells[k];
          var spr = self.sprites.board[(pc0.color || 1) - 1];
          if (spr) {
            ctx.save();
            ctx.globalAlpha = baseA * (soft ? 0.55 : 0.74) * (0.82 + 0.18 * pulse);
            ctx.drawImage(spr, L.boardX + pc0.c * cell, L.boardY + pc0.r * cell, cell, cell);
            ctx.restore();
          }
        }
      }

      // 2) completed lines glow + pulse as full bars
      var lines = pv.lines || { rows: [], cols: [] };
      var i;
      for (i = 0; i < lines.rows.length; i++) drawLineGlow(L, lines.rows[i], -1, t, pulse, baseA, th);
      for (i = 0; i < lines.cols.length; i++) drawLineGlow(L, -1, lines.cols[i], t, pulse, baseA, th);

      // 3) ENERGY CHAIN prediction: spark rings + connector lines
      if (pv.chainDepth > 0 && pv.waves && pv.waves.length > 1) {
        var prevCells = pv.waves[0].cells;
        for (var d = 1; d < pv.waves.length; d++) {
          var wave = pv.waves[d];
          var cells = wave.cells;
          if (!cells || !cells.length) continue;
          var inWave = {};
          var hex = GOLD.base;
          var nbN = L.n || 8;
          var minRow = nbN, minCol = nbN, maxCol = 0;
          for (var c1 = 0; c1 < cells.length; c1++) {
            var cc = cells[c1];
            inWave[cc.r * nbN + cc.c] = true;
            if (cc.r < minRow) minRow = cc.r;
            if (cc.c < minCol) minCol = cc.c;
            if (cc.c > maxCol) maxCol = cc.c;
            var colIdx = pv.preClearBoard ? pv.preClearBoard[cc.r][cc.c] : 0;
            if (colIdx >= 1 && colIdx <= 4) hex = palette()[colIdx - 1].base;
          }
          for (var a = 0; a < cells.length; a++) {
            var ca = cells[a];
            var ax = L.boardX + (ca.c + 0.5) * cell, ay = L.boardY + (ca.r + 0.5) * cell;
            drawSparkRing(ax, ay, cell, hex, t, pulse, baseA, d);
            var nb = [[0, 1], [1, 0]];
            for (var n = 0; n < 2; n++) {
              var nr = ca.r + nb[n][0], nc = ca.c + nb[n][1];
              if (inWave[nr * nbN + nc]) {
                drawLink(ax, ay, L.boardX + (nc + 0.5) * cell, L.boardY + (nr + 0.5) * cell, hex, t, pulse, baseA, cell, false);
              }
            }
            for (var q = 0; q < prevCells.length; q++) {
              var pq = prevCells[q];
              if (Math.abs(pq.r - ca.r) + Math.abs(pq.c - ca.c) === 1) {
                drawLink(L.boardX + (pq.c + 0.5) * cell, L.boardY + (pq.r + 0.5) * cell, ax, ay, hex, t, pulse, baseA, cell, true);
              }
            }
          }
          // wave depth tag above the topmost cluster cell
          var tag = 'CHAIN \u00d7' + d;
          var tagX = L.boardX + ((minCol + maxCol) / 2 + 0.5) * cell;
          var tagY = L.boardY + minRow * cell - cell * 0.10;
          if (tagY < L.boardY + 14) tagY = L.boardY + minRow * cell + cell * 0.22;
          ctx.save();
          ctx.globalAlpha = baseA * (0.7 + 0.3 * pulse);
          ctx.font = '900 ' + Math.max(10, Math.round(cell * 0.25)) + 'px "Arial Black", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          var tw = ctx.measureText(tag).width + 14;
          roundRectPath(ctx, tagX - tw / 2, tagY - 9, tw, 18, 9);
          ctx.fillStyle = 'rgba(5,8,22,0.85)';
          ctx.fill();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = hex;
          ctx.stroke();
          ctx.fillStyle = hex;
          ctx.fillText(tag, tagX, tagY + 1);
          ctx.restore();
          prevCells = cells;
        }
      }
    }

    // v0.6.1: strong gold/orange dashed border + glow around the 3x3 blast zone.
    // Drawn above the dragged bomb piece so the 9-cell outline always stays visible.
    function drawBombAreaOutline(scene, L) {
      var pv = scene.preview;
      if (!pv || !pv.valid || !pv.bombArea) return;
      var ba = pv.bombArea;
      var cell = L.cell;
      var th = theme();
      var soft = !!scene.previewSoft;
      var t = scene.time;
      var pulse = 0.5 + 0.5 * Math.sin(t * 7.5);
      var baseA = soft ? 0.62 : 1;
      var gold = th.fever || '#ffd43b';
      var orange = '#ff9d2e';
      var bx0 = L.boardX + ba.col * cell;
      var by0 = L.boardY + ba.row * cell;
      var bw = ba.w * cell, bh = ba.h * cell;
      ctx.save();
      // 9 individual cell frames so the whole 3x3 zone reads as nine highlighted cells
      ctx.globalAlpha = baseA * (0.62 + 0.30 * pulse);
      ctx.strokeStyle = gold;
      ctx.shadowColor = orange;
      ctx.shadowBlur = 8;
      ctx.lineWidth = Math.max(1.2, cell * 0.042);
      for (var rr = 0; rr < ba.h; rr++) {
        for (var cc = 0; cc < ba.w; cc++) {
          roundRectPath(ctx, bx0 + cc * cell + cell * 0.09, by0 + rr * cell + cell * 0.09, cell * 0.82, cell * 0.82, cell * 0.17);
          ctx.stroke();
        }
      }
      // thick orange glow stroke just outside the 3x3 block
      ctx.globalAlpha = baseA * (0.62 + 0.30 * pulse);
      ctx.strokeStyle = orange;
      ctx.shadowColor = orange;
      ctx.shadowBlur = 24 + 10 * pulse;
      ctx.lineWidth = Math.max(3, cell * 0.11);
      roundRectPath(ctx, bx0 - 3, by0 - 3, bw + 6, bh + 6, cell * 0.26);
      ctx.stroke();
      // animated bright-gold dashed border (marching ants)
      ctx.globalAlpha = baseA * 0.98;
      ctx.strokeStyle = '#fff6bf';
      ctx.shadowColor = gold;
      ctx.shadowBlur = 18;
      ctx.lineWidth = Math.max(2.4, cell * 0.075);
      ctx.setLineDash([cell * 0.36, cell * 0.22]);
      ctx.lineDashOffset = -t * cell * 1.7;
      roundRectPath(ctx, bx0 - 1.5, by0 - 1.5, bw + 3, bh + 3, cell * 0.23);
      ctx.stroke();
      // second inner orange dashed line (opposite direction) for a two-tone dashed edge
      ctx.globalAlpha = baseA * 0.92;
      ctx.strokeStyle = orange;
      ctx.shadowColor = orange;
      ctx.shadowBlur = 10;
      ctx.lineWidth = Math.max(1.5, cell * 0.045);
      ctx.setLineDash([cell * 0.18, cell * 0.30]);
      ctx.lineDashOffset = t * cell * 1.25;
      roundRectPath(ctx, bx0 + cell * 0.05, by0 + cell * 0.05, bw - cell * 0.10, bh - cell * 0.10, cell * 0.20);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // v0.6.1: forecast pill above/below the 3x3 blast zone: "3×3 · 9칸 폭발!"
    // (+ ice cell count when the blast touches ice; + points / chain when it clears).
    function drawBombPreviewLabel(scene, L) {
      var pv = scene.preview;
      if (!pv || !pv.valid || !pv.bombArea) return;
      var ba = pv.bombArea;
      var cell = L.cell;
      var soft = !!scene.previewSoft;
      var pulse = 0.5 + 0.5 * Math.sin(scene.time * 7.5);
      var iceN = (pv.iceHits && pv.iceHits.length) || 0;
      var label = '3\u00d73 \u00b7 9\uce78 \ud3ed\ubc1c!';
      if (iceN > 0) label += ' \u00b7 \uc5bc\uc74c ' + iceN + '\uce78';
      if (pv.willClear) {
        label += '  +' + Number(pv.scoreGained || 0).toLocaleString('en-US');
        if (pv.chainDepth > 0) label += '  CHAIN \u00d7' + pv.chainDepth;
      }
      var maxW = L.boardSize - 8;
      var fs = Math.max(11, Math.round(cell * 0.30));
      var font = '900 ' + fs + 'px "Arial Black", system-ui, sans-serif';
      ctx.save();
      ctx.font = font;
      var tw = ctx.measureText(label).width + 20;
      if (tw > maxW) {
        fs = Math.max(8, Math.floor(fs * (maxW - 20) / (tw - 20)));
        font = '900 ' + fs + 'px "Arial Black", system-ui, sans-serif';
        ctx.font = font;
        tw = ctx.measureText(label).width + 20;
      }
      var ph = fs + 9;
      var bx0 = L.boardX + ba.col * cell;
      var by0 = L.boardY + ba.row * cell;
      var bw = ba.w * cell, bh = ba.h * cell;
      var cx = bx0 + bw / 2;
      cx = Math.max(L.boardX + tw / 2 + 1, Math.min(L.boardX + L.boardSize - tw / 2 - 1, cx));
      var cy;
      if (by0 - L.boardY >= ph + 6) cy = by0 - ph / 2 - 4;                          // above the 3x3
      else if (L.boardY + L.boardSize - (by0 + bh) >= ph + 6) cy = by0 + bh + ph / 2 + 4; // below
      else cy = by0 + bh - ph / 2 - 4;                                               // inside, bottom edge
      ctx.globalAlpha = (soft ? 0.78 : 1) * (0.9 + 0.1 * pulse);
      roundRectPath(ctx, cx - tw / 2, cy - ph / 2, tw, ph, ph / 2);
      var grd = ctx.createLinearGradient(0, cy - ph / 2, 0, cy + ph / 2);
      grd.addColorStop(0, '#ffe680');
      grd.addColorStop(1, '#ff9d2e');
      ctx.fillStyle = grd;
      ctx.shadowColor = '#ffd43b';
      ctx.shadowBlur = 14 + 6 * pulse;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#fff6bf';
      ctx.stroke();
      ctx.fillStyle = '#1a0e00';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, cy + 1);
      ctx.restore();
    }

    function drawPreviewChips(scene, L) {
      var pv = scene.preview;
      if (!pv || !pv.valid || !pv.willClear) return;
      if (pv.bombArea) return; // v0.6.1: the bomb forecast pill carries points/chain
      var cell = L.cell;
      var th = theme();
      var soft = !!scene.previewSoft;
      var pulse = 0.5 + 0.5 * Math.sin(scene.time * 7.5);
      var anchorRow = pv.bombArea ? pv.bombArea.row : pv.row;
      var anchorCol = pv.bombArea ? pv.bombArea.col : pv.col;
      var x = L.boardX + (anchorCol + 0.5) * cell;
      var y = L.boardY + anchorRow * cell - cell * 0.16;
      if (y < L.boardY + 14) y = L.boardY + anchorRow * cell + cell * 1.30;
      var label = '+' + Number(pv.scoreGained || 0).toLocaleString('en-US');
      if (pv.chainDepth > 0) label += '  CHAIN \u00d7' + pv.chainDepth;
      ctx.save();
      ctx.globalAlpha = (soft ? 0.72 : 0.96) * (0.82 + 0.18 * pulse);
      ctx.font = '900 ' + Math.max(12, Math.round(cell * 0.30)) + 'px "Arial Black", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var tw = ctx.measureText(label).width + 20;
      var px = Math.max(L.boardX + tw / 2 + 2, Math.min(L.boardX + L.boardSize - tw / 2 - 2, x));
      roundRectPath(ctx, px - tw / 2, y - 12, tw, 24, 12);
      ctx.fillStyle = 'rgba(5,8,22,0.88)';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = th.fever || '#ffd43b';
      ctx.shadowColor = th.fever || '#ffd43b';
      ctx.shadowBlur = 12;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = pv.chainDepth > 0 ? (th.fever || '#ffd43b') : '#ffffff';
      ctx.fillText(label, px, y + 1);
      ctx.restore();
    }

    /* ------------------- v0.2 tutorial finger guide ------------------- */

    function drawGuideFinger(x, y, cell, alpha, press) {
      if (alpha <= 0) return;
      var s = cell * 0.9;
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = alpha;
      var grd = ctx.createRadialGradient(0, -s * 0.1, 0, 0, -s * 0.1, s * 1.3);
      grd.addColorStop(0, 'rgba(255,255,255,0.55)');
      grd.addColorStop(0.5, 'rgba(0,229,255,0.28)');
      grd.addColorStop(1, 'rgba(0,229,255,0)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(0, -s * 0.1, s * 1.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 3;
      var skin = '#ffffff';
      var line = '#0b1636';
      ctx.lineWidth = Math.max(2, s * 0.07);
      ctx.strokeStyle = line;
      // palm
      roundRectPath(ctx, -s * 0.22, s * 0.02, s * 0.66, s * 0.58, s * 0.20);
      ctx.fillStyle = skin; ctx.fill(); ctx.stroke();
      // thumb
      ctx.save();
      ctx.translate(-s * 0.20, s * 0.10);
      ctx.rotate(-0.55);
      roundRectPath(ctx, -s * 0.13, -s * 0.28, s * 0.26, s * 0.56, s * 0.13);
      ctx.fillStyle = skin; ctx.fill(); ctx.stroke();
      ctx.restore();
      // curled fingers
      roundRectPath(ctx, s * 0.12, -s * 0.16, s * 0.30, s * 0.36, s * 0.14);
      ctx.fillStyle = skin; ctx.fill(); ctx.stroke();
      roundRectPath(ctx, s * 0.34, -s * 0.06, s * 0.24, s * 0.34, s * 0.12);
      ctx.fillStyle = skin; ctx.fill(); ctx.stroke();
      // index finger (tip at top, pointing at the target)
      roundRectPath(ctx, -s * 0.16, -s * 0.62, s * 0.32, s * 0.86, s * 0.16);
      ctx.fillStyle = skin; ctx.fill(); ctx.stroke();
      // fingertip highlight
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(0,229,255,0.95)';
      ctx.lineWidth = Math.max(1.6, s * 0.06);
      ctx.beginPath();
      ctx.arc(0, -s * 0.56, s * 0.10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    function drawHintPill(cx, cy, text, color, cell, t) {
      ctx.save();
      var fs = Math.max(11, Math.round(cell * 0.34));
      ctx.font = '800 ' + fs + 'px system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
      var tw = ctx.measureText(text).width + 28;
      var hh = fs + 14;
      var pulse = 0.5 + 0.5 * Math.sin(t * 4.5);
      ctx.globalAlpha = 0.94;
      roundRectPath(ctx, cx - tw / 2, cy - hh / 2, tw, hh, hh / 2);
      ctx.fillStyle = 'rgba(5,8,22,0.85)';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 10 + 6 * pulse;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, cx, cy + 1);
      ctx.restore();
    }

    function drawTutorial(scene, L) {
      var tu = scene.tutorial;
      if (!tu || !tu.active) return;
      var cell = L.cell;
      var th = theme();
      var acc = th.accent || '#00e5ff';
      var gold = th.fever || '#ffd43b';
      var t = scene.time;
      var tx = L.boardX + (tu.targetCol + 0.5) * cell;
      var ty = L.boardY + (tu.targetRow + 0.5) * cell;
      var pulse = 0.5 + 0.5 * Math.sin(t * 6.5);
      var nudge = tu.nudgeAt != null ? Math.max(0, 1 - (t - tu.nudgeAt) / 0.6) : 0;

      // pulsing target ring (always, even while dragging)
      ctx.save();
      ctx.globalAlpha = 0.8 + 0.2 * pulse;
      ctx.strokeStyle = nudge > 0 ? '#ff8a8a' : gold;
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 16;
      ctx.lineWidth = Math.max(2.4, cell * 0.075) + nudge * 3;
      var rr = cell * (0.44 + 0.04 * pulse);
      roundRectPath(ctx, tx - rr, ty - rr, rr * 2, rr * 2, cell * 0.22);
      ctx.stroke();
      ctx.restore();

      // while the player drags, the live preview takes over -> hide the finger
      if (scene.ghost || scene.drag) return;

      var T = 2.6;
      var k = (((t - (tu.startAt || 0)) % T) + T) % T / T;
      var Lslot = L.tray.slots[tu.slotIndex || 0];
      var sxp = Lslot.x + Lslot.w / 2, syp = Lslot.y + Lslot.h / 2;
      var cx0 = (sxp + tx) / 2 + cell * 1.1;
      var cy0 = (syp + ty) / 2 + cell * 0.6;
      function bez(u) {
        var iu = 1 - u;
        return {
          x: iu * iu * sxp + 2 * iu * u * cx0 + u * u * tx,
          y: iu * iu * syp + 2 * iu * u * cy0 + u * u * ty
        };
      }

      // sparkles flowing along the guide path
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var s = 0; s < 9; s++) {
        var ph = (t * 0.55 + s / 9) % 1;
        var pt = bez(ph);
        var a = Math.sin(ph * Math.PI) * (0.45 + 0.4 * Math.sin(t * 9 + s * 1.7));
        if (a <= 0) continue;
        ctx.globalAlpha = a * 0.9;
        ctx.fillStyle = s % 2 ? gold : acc;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, cell * (0.05 + 0.035 * Math.abs(Math.sin(t * 7 + s))), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // dashed curved path
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = acc;
      ctx.lineWidth = Math.max(1.4, cell * 0.045);
      ctx.setLineDash([cell * 0.16, cell * 0.18]);
      ctx.lineDashOffset = -t * 50;
      ctx.beginPath();
      ctx.moveTo(sxp, syp);
      ctx.quadraticCurveTo(cx0, cy0, tx, ty);
      ctx.stroke();
      ctx.restore();

      var fingerU, fade;
      if (k < 0.48) {
        var g = k / 0.48;
        fingerU = 1 - Math.pow(1 - g, 2.2);
        fade = g < 0.12 ? g / 0.12 : 1;
      } else if (k < 0.64) {
        fingerU = 1;
        fade = 1;
      } else {
        fingerU = 1;
        fade = Math.max(0, 1 - (k - 0.64) / 0.30);
      }
      var fp = fingerU >= 1 ? { x: tx, y: ty } : bez(fingerU);
      var press = (k >= 0.48 && k < 0.64) ? Math.sin(((k - 0.48) / 0.16) * Math.PI) : 0;

      if (press > 0) {
        ctx.save();
        ctx.globalAlpha = press * 0.8;
        ctx.strokeStyle = gold;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(tx, ty, cell * (0.35 + 0.5 * (1 - press)), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      drawGuideFinger(fp.x, fp.y - cell * 0.30 * (1 - 0.25 * press), cell, fade, press);
      drawHintPill(L.boardX + L.boardSize / 2, L.boardY + cell * 1.05, '끌어서 여기에 놓아보세요!', gold, cell, t);
    }

    function drawGhost(scene, L) {
      var g = scene.ghost;
      if (!g || !g.piece) return;
      if (g.piece.bomb && g.valid) return; // v0.6.1: the 9-cell gold bomb forecast replaces the cyan ghost
      var cell = L.cell;
      var n = L.n || 8;
      var lock = Math.max(0, scene.lockedRows || 0);
      var th = theme();
      var stroke = g.valid ? th.accent : th.danger;
      var fill = g.valid ? 'rgba(0,229,255,0.20)' : 'rgba(255,59,107,0.20)';
      ctx.save();
      ctx.lineWidth = Math.max(1.5, cell * 0.05);
      ctx.strokeStyle = stroke;
      ctx.fillStyle = fill;
      for (var i = 0; i < g.piece.cells.length; i++) {
        var r = g.row + g.piece.cells[i][0];
        var c = g.col + g.piece.cells[i][1];
        if (r < 0 || c < 0 || r >= n || c >= n || r < lock) continue;
        var x = L.boardX + c * cell + cell * 0.06;
        var y = L.boardY + r * cell + cell * 0.06;
        roundRectPath(ctx, x, y, cell * 0.88, cell * 0.88, cell * 0.2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawBoardBlocks(scene, L) {
      var cell = L.cell;
      var bx = L.boardX, by = L.boardY;
      var board = scene.board;
      if (!board) return;
      var n = L.n || board.length || 8;
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          var v = board[r] ? board[r][c] : 0;
          if (v >= 1 && v <= 4) {
            var spr = self.sprites.board[v - 1];
            if (spr) ctx.drawImage(spr, bx + c * cell, by + r * cell, cell, cell);
          }
        }
      }
    }

    function drawTray(scene, L) {
      var th = theme();
      var t = L.tray;
      for (var i = 0; i < 3; i++) {
        var s = t.slots[i];
        var piece = scene.tray ? scene.tray[i] : null;
        var selected = scene.selectedSlot === i;
        ctx.save();
        roundRectPath(ctx, s.x, s.y, s.w, s.h, 14);
        ctx.fillStyle = selected ? 'rgba(0,229,255,0.10)' : 'rgba(255,255,255,0.035)';
        ctx.fill();
        if (selected) {
          ctx.shadowColor = th.accent;
          ctx.shadowBlur = 16;
          ctx.lineWidth = 2;
          ctx.strokeStyle = th.accent;
        } else {
          ctx.lineWidth = 1;
          ctx.strokeStyle = 'rgba(110,140,220,0.28)';
        }
        ctx.stroke();
        ctx.restore();

        if (!piece) continue;
        var dim = scene.draggingSlot === i;
        var tc = t.cell;
        var pw = piece.w * tc, ph = piece.h * tc;
        var ox = s.x + (s.w - pw) / 2;
        var oy = s.y + (s.h - ph) / 2;
        ctx.save();
        ctx.globalAlpha = dim ? 0.22 : 1;
        for (var k = 0; k < piece.cells.length; k++) {
          var dr = piece.cells[k][0], dc = piece.cells[k][1];
          var px = ox + dc * tc, py = oy + dr * tc;
          if (piece.bomb) {
            if (self.sprites.bombTray) ctx.drawImage(self.sprites.bombTray, px, py, tc, tc);
          } else {
            var sprT = self.sprites.tray[piece.color - 1];
            if (sprT) ctx.drawImage(sprT, px, py, tc, tc);
          }
        }
        ctx.restore();
        if (piece.bomb) drawBombTrayBadge(s, piece, tc);
      }
    }

    // v0.6.1: high-contrast "3×3 폭탄" badge on the 3x3 BONUS/MEGA BOMB tray slot
    function drawBombTrayBadge(s, piece, tc) {
      var text = '3\u00d73 \ud3ed\ud0c4';
      var fs = Math.max(10, Math.round(tc * 0.50));
      var font = '900 ' + fs + 'px "Arial Black", system-ui, sans-serif';
      ctx.save();
      ctx.font = font;
      var tw = ctx.measureText(text).width;
      var ph = fs + 6;
      var pw = tw + 14;
      var maxW = s.w - 6;
      if (pw > maxW) {
        fs = Math.max(7, Math.floor(fs * (maxW - 14) / tw));
        font = '900 ' + fs + 'px "Arial Black", system-ui, sans-serif';
        ctx.font = font;
        tw = ctx.measureText(text).width;
        ph = fs + 6;
        pw = tw + 14;
      }
      var px = s.x + (s.w - pw) / 2;
      // keep the badge inside the slot, just above the 3x3 block (or below / overlapping top if tight)
      var pieceH = piece.h * tc;
      var oy = s.y + (s.h - pieceH) / 2;
      var py;
      if (oy - s.y >= ph + 2) py = oy - ph - 2;
      else if (s.y + s.h - (oy + pieceH) >= ph + 2) py = oy + pieceH + 2;
      else py = Math.max(s.y + 1, oy + 1 - ph * 0.5);
      roundRectPath(ctx, px, py, pw, ph, ph / 2);
      var grd = ctx.createLinearGradient(0, py, 0, py + ph);
      grd.addColorStop(0, '#ffe680');
      grd.addColorStop(1, '#ff9d2e');
      ctx.fillStyle = grd;
      ctx.shadowColor = '#ffd43b';
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#fff6bf';
      ctx.stroke();
      ctx.fillStyle = '#1a0e00';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, s.x + s.w / 2, py + ph / 2 + 1);
      ctx.restore();
    }

    function drawDragPiece(scene, L) {
      var d = scene.drag;
      if (!d || !d.piece) return;
      var cell = L.cell;
      ctx.save();
      // v0.6.1: a dragged 3x3 bomb is drawn translucent so the gold 9-cell forecast glows through
      ctx.globalAlpha = d.piece.bomb ? 0.58 : 0.96;
      for (var k = 0; k < d.piece.cells.length; k++) {
        var dr = d.piece.cells[k][0], dc = d.piece.cells[k][1];
        var x = d.topX + dc * cell, y = d.topY + dr * cell;
        if (d.piece.bomb) {
          if (self.sprites.bombBoard) ctx.drawImage(self.sprites.bombBoard, x, y, cell, cell);
        } else {
          var spr = self.sprites.board[d.piece.color - 1];
          if (spr) ctx.drawImage(spr, x, y, cell, cell);
        }
      }
      ctx.restore();
    }

    function drawFx(scene) {
      var fx = self.fx, i;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // rings
      for (i = 0; i < fx.rings.length; i++) {
        var rg = fx.rings[i];
        var k = 1 - rg.life / rg.maxLife;
        var radius = rg.from + (rg.to - rg.from) * (1 - Math.pow(1 - k, 2));
        ctx.globalAlpha = Math.max(0, 1 - k) * 0.9;
        ctx.lineWidth = Math.max(0.5, rg.width * (1 - k * 0.7));
        ctx.strokeStyle = rg.color;
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      // particles
      for (i = 0; i < fx.particles.length; i++) {
        var p = fx.particles[i];
        var a = Math.max(0, p.life / p.maxLife);
        var sz = p.size * (0.35 + 0.65 * a);
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
        ctx.restore();
      }
      ctx.restore();

      // popups
      for (i = 0; i < fx.popups.length; i++) {
        var pp = fx.popups[i];
        if (pp.delay > 0) continue;
        var t = 1 - pp.life / pp.maxLife; // 0..1
        var alpha = t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3);
        var scale = t < 0.18 ? 0.6 + (t / 0.18) * 0.55 : 1.15 - Math.min(0.15, (t - 0.18) * 0.6);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(pp.x, pp.y - pp.rise * t);
        ctx.scale(scale, scale);
        ctx.font = '800 ' + pp.size + 'px "Arial Black", "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = Math.max(3, pp.size * 0.18);
        ctx.strokeStyle = 'rgba(4,8,22,0.85)';
        ctx.strokeText(pp.text, 0, 0);
        ctx.shadowColor = pp.color;
        ctx.shadowBlur = 14;
        ctx.fillStyle = pp.color;
        ctx.fillText(pp.text, 0, 0);
        ctx.restore();
      }
    }

    function drawFeverBorder(scene, L) {
      if (!scene.fever || !scene.fever.active) return;
      var th = theme();
      var pulse = 0.55 + 0.45 * Math.sin(scene.time * 6);
      ctx.save();
      ctx.strokeStyle = th.fever;
      ctx.shadowColor = th.fever;
      ctx.shadowBlur = 26;
      ctx.lineWidth = 3 + pulse * 2;
      ctx.globalAlpha = 0.55 + pulse * 0.45;
      roundRectPath(ctx, L.boardX - 8, L.boardY - 8, L.boardSize + 16, L.boardSize + 16, 22);
      ctx.stroke();
      // full screen edge pulse
      ctx.lineWidth = 5 + pulse * 3;
      ctx.globalAlpha = 0.28 + pulse * 0.3;
      roundRectPath(ctx, 5, 5, L.w - 10, L.h - 10, 20);
      ctx.stroke();
      ctx.restore();
    }

    // v0.5 — MOVES <= 4 heartbeat tension: lub-dub red/gold glow pulse
    function drawTensionBorder(scene, L, th) {
      var t = scene.tension;
      if (!t || !t.active) return;
      var time = scene.time || 0;
      var ph = (time * 1.12) % 1;
      var beat = Math.exp(-ph * 9) + 0.62 * Math.exp(-Math.abs(ph - 0.2) * 16);
      if (beat > 1) beat = 1;
      var hard = t.level >= 1 ? 1.2 : 1; // 1 MOVES left -> harder heartbeat
      var pulse = Math.min(1, beat * hard);
      var danger = th.danger || '#ff3b6b';
      var gold = th.fever || '#ffd43b';
      ctx.save();
      roundRectPath(ctx, L.boardX - 8, L.boardY - 8, L.boardSize + 16, L.boardSize + 16, 22);
      ctx.strokeStyle = danger;
      ctx.shadowColor = pulse > 0.45 ? danger : gold;
      ctx.shadowBlur = 10 + 26 * pulse;
      ctx.lineWidth = 2 + 3.5 * pulse;
      ctx.globalAlpha = 0.35 + 0.6 * pulse;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = gold;
      ctx.globalAlpha = 0.2 + 0.5 * pulse;
      ctx.lineWidth = 1.4;
      roundRectPath(ctx, L.boardX - 3, L.boardY - 3, L.boardSize + 6, L.boardSize + 6, 18);
      ctx.stroke();
      // full-screen edge pulse (subtle)
      ctx.strokeStyle = danger;
      ctx.shadowColor = danger;
      ctx.shadowBlur = 18 + 24 * pulse;
      ctx.lineWidth = 4 + 4 * pulse;
      ctx.globalAlpha = 0.14 + 0.32 * pulse;
      roundRectPath(ctx, 4, 4, L.w - 8, L.h - 8, 20);
      ctx.stroke();
      ctx.restore();
    }

    self.draw = function (scene) {
      var L = self.layout;
      if (!L) return;
      var th = theme();
      ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
      ctx.clearRect(0, 0, L.w, L.h);

      var off = spawnShakeOffset(scene);
      ctx.save();
      ctx.translate(off.x, off.y);

      // v0.5: micro board zoom pulse (big combo / 2+ chain / streak bomb drop)
      var zoom = (scene.zoom > 0) ? scene.zoom : 1;
      ctx.save();
      if (zoom !== 1) {
        var zcx = L.boardX + L.boardSize / 2;
        var zcy = L.boardY + L.boardSize / 2;
        ctx.translate(zcx, zcy);
        ctx.scale(zoom, zoom);
        ctx.translate(-zcx, -zcy);
      }
      drawBoardBase(scene, L, th);
      drawLockedRows(scene, L, th);
      drawGhost(scene, L);
      drawBoardBlocks(scene, L);
      drawIce(scene, L);
      if (scene.preview) drawPreview(scene, L);
      drawBoosterTarget(scene, L, th);
      drawExpandFx(scene, L, th);
      if (scene.preview) drawBombPreviewLabel(scene, L);
      if (scene.preview) drawPreviewChips(scene, L);
      ctx.restore();

      drawTray(scene, L);
      drawDragPiece(scene, L);
      if (scene.preview) drawBombAreaOutline(scene, L);
      if (scene.tutorial) drawTutorial(scene, L);

      ctx.restore();

      drawFx(scene);
      drawFeverBorder(scene, L);
      drawTensionBorder(scene, L, th);

      // full-screen flash (fever / bomb)
      if (scene.flash && scene.flash.alpha > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.85, scene.flash.alpha);
        ctx.fillStyle = scene.flash.color || '#ffffff';
        ctx.fillRect(0, 0, L.w, L.h);
        ctx.restore();
      }

      if (scene.mode === 'title') {
        // gentle vignette to push the backdrop behind the title overlay
        ctx.save();
        var vg = ctx.createRadialGradient(L.w / 2, L.h * 0.42, L.w * 0.15, L.w / 2, L.h * 0.42, L.w * 0.95);
        vg.addColorStop(0, 'rgba(5,8,22,0)');
        vg.addColorStop(1, 'rgba(5,8,22,0.75)');
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, L.w, L.h);
        ctx.restore();
      }
    };

    return self;
  }

  root.ChainBlastRenderer = { createRenderer: createRenderer, GOLD: GOLD };
})(typeof window !== 'undefined' ? window : globalThis);
