/*
 * CHAIN BLAST — Canvas 2D renderer (v0.1)
 * Dark neon board, pre-rendered block sprites (glow baked in for 60fps),
 * tray, drag ghost, particles, shockwave rings, score popups, screen shake,
 * hit flash, golden FEVER border.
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

  function drawBlockTile(g, x, y, size, pal, alpha) {
    var m = size * 0.055;
    var x0 = x + m, y0 = y + m, w = size - m * 2, h = w;
    var r = size * 0.21;
    var a = alpha == null ? 1 : alpha;
    g.save();
    g.globalAlpha = a;
    g.shadowColor = pal.glow || pal.base;
    g.shadowBlur = size * 0.30;
    roundRectPath(g, x0, y0, w, h, r);
    var grd = g.createLinearGradient(x0, y0, x0 + w, y0 + h);
    grd.addColorStop(0, pal.light || pal.base);
    grd.addColorStop(0.42, pal.base);
    grd.addColorStop(1, pal.dark || pal.base);
    g.fillStyle = grd;
    g.fill();
    g.restore();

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

  function makeSprite(cssSize, pal, dpr, kind) {
    var s = Math.max(6, Math.round(cssSize));
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(s * dpr));
    c.height = c.width;
    var g = c.getContext('2d');
    g.scale(c.width / s, c.width / s);
    if (kind === 'bomb') drawBombTile(g, 0, 0, s, 1);
    else drawBlockTile(g, 0, 0, s, pal, 1);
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
      fx: { particles: [], rings: [], popups: [] },
      sprites: { board: [], tray: [], bombBoard: null, bombTray: null }
    };

    function theme() { return (self.season && self.season.theme) || DEFAULT_SEASON.theme; }
    function palette() { return theme().palette || DEFAULT_SEASON.theme.palette; }

    self.setSeason = function (s) {
      if (s && s.theme) self.season = s;
      rebuildSprites();
    };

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
      var boardSize = w - pad * 2;
      var cell = boardSize / 8;
      var trayTop = pad + boardSize + 10;
      var trayH = h - trayTop - pad;
      if (trayH < 56) trayH = 56;
      var gap = 8;
      var slotW = (boardSize - gap * 2) / 3;
      var slots = [];
      for (var i = 0; i < 3; i++) slots.push({ x: pad + i * (slotW + gap), y: trayTop, w: slotW, h: trayH });
      var trayCell = Math.min((slotW - 14) / 4.4, (trayH - 14) / 4.4);
      self.layout = {
        w: w, h: h, dpr: dpr, pad: pad,
        boardX: pad, boardY: pad, boardSize: boardSize, cell: cell,
        tray: { x: pad, y: trayTop, w: boardSize, h: trayH, gap: gap, slotW: slotW, slots: slots, cell: trayCell }
      };
      rebuildSprites();
    };

    function rebuildSprites() {
      if (!self.layout) return;
      var dpr = self.layout.dpr;
      var pal = palette();
      var b = [], t = [];
      for (var i = 0; i < 4; i++) {
        b.push(makeSprite(self.layout.cell, pal[i], dpr));
        t.push(makeSprite(self.layout.tray.cell, pal[i], dpr));
      }
      self.sprites.board = b;
      self.sprites.tray = t;
      self.sprites.bombBoard = makeSprite(self.layout.cell, GOLD, dpr, 'bomb');
      self.sprites.bombTray = makeSprite(self.layout.tray.cell, GOLD, dpr, 'bomb');
    }

    self.cellAt = function (x, y) {
      var L = self.layout;
      if (!L) return null;
      var c = Math.floor((x - L.boardX) / L.cell);
      var r = Math.floor((y - L.boardY) / L.cell);
      if (r < 0 || c < 0 || r >= 8 || c >= 8) return null;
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
      bg.addColorStop(0, '#0c1330');
      bg.addColorStop(0.5, th.boardBg);
      bg.addColorStop(1, '#070c1e');
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.restore();

      ctx.save();
      roundRectPath(ctx, bx - 5, by - 5, bs + 10, bs + 10, 20);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(90,130,230,0.35)';
      ctx.stroke();
      ctx.restore();

      // cell wells
      var inset = cell * 0.045;
      var size = cell - inset * 2;
      var rad = cell * 0.2;
      for (var r = 0; r < 8; r++) {
        for (var c = 0; c < 8; c++) {
          var x = bx + c * cell + inset;
          var y = by + r * cell + inset;
          roundRectPath(ctx, x, y, size, size, rad);
          ctx.fillStyle = th.cellBg;
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = 'rgba(70,100,190,0.18)';
          ctx.stroke();
        }
      }
    }

    function drawGhost(scene, L) {
      var g = scene.ghost;
      if (!g || !g.piece) return;
      var cell = L.cell;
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
        if (r < 0 || c < 0 || r >= 8 || c >= 8) continue;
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
      for (var r = 0; r < 8; r++) {
        for (var c = 0; c < 8; c++) {
          var v = board[r][c];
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
      }
    }

    function drawDragPiece(scene, L) {
      var d = scene.drag;
      if (!d || !d.piece) return;
      var cell = L.cell;
      ctx.save();
      ctx.globalAlpha = 0.96;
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

    self.draw = function (scene) {
      var L = self.layout;
      if (!L) return;
      var th = theme();
      ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
      ctx.clearRect(0, 0, L.w, L.h);

      var off = spawnShakeOffset(scene);
      ctx.save();
      ctx.translate(off.x, off.y);

      drawBoardBase(scene, L, th);
      drawGhost(scene, L);
      drawBoardBlocks(scene, L);
      drawTray(scene, L);
      drawDragPiece(scene, L);

      ctx.restore();

      drawFx(scene);
      drawFeverBorder(scene, L);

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
