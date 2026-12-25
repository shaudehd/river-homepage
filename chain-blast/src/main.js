/*
 * CHAIN BLAST — Main state machine + input + animation timeline (v0.2)
 * Modes: title -> play -> over (revive / retry)
 * v0.2: drag predictive preview, first-game interactive finger tutorial,
 * STAGE goal bar + celebration, always-on rule badges + help popup.
 */
(function () {
  'use strict';

  var Core = window.ChainBlastCore;
  var Audio = window.ChainBlastAudio;
  var RendererNS = window.ChainBlastRenderer;

  var BEST_KEY = 'chain-blast:best';
  var TUTORIAL_KEY = 'chain-blast:tutorial-done';
  var SEASON_URL = 'data/seasons/s01-neon-tokyo.json';

  var canvas, appEl, scoreEl, bestEl, comboBadge, feverFill, feverTurnsEl, muteBtn;
  var stageRow, stageLabel, stageFill, stageTargetEl;
  var titleScreen, playBtn, titleBestEl, gameOverScreen, finalScoreEl, finalBestEl, newBestEl, reviveBtn, retryBtn;
  var finalStageEl, finalStagePctEl, titleHelpBtn;
  var helpBtn, helpScreen, helpCloseBtn, helpTutorialBtn;

  var renderer = null;
  var season = null;
  var state = null;
  var best = 0;
  var isNewBest = false;
  var tutorialDone = false;
  var forceTutorial = false;
  var helpOpen = false;
  var tutorial = { active: false, startAt: 0, targetRow: 7, targetCol: 7, slotIndex: 0, nudgeAt: -1 };
  var tutorialPreview = null;
  var pendingTutorialClear = false;
  var stageFlashTimer = 0;

  var mode = 'title'; // 'title' | 'play' | 'over'
  var viewBoard = null;
  var backdropBoard = null;
  var backdropTray = [null, null, null];

  var clock = 0;
  var lastTs = 0;
  var timeScale = 1;
  var hitstopUntil = 0;

  var resolving = false;
  var anim = null;
  var pendingGameOverAt = 0;

  var selectedSlot = null;
  var pointer = null;
  var drag = null;
  var ghost = null;

  var shake = { time: 0, dur: 0, mag: 0 };
  var flash = { alpha: 0, color: '#ffffff', decay: 3 };

  /* ------------------------------------------------------------------ */
  /* Storage                                                             */
  /* ------------------------------------------------------------------ */

  function loadBest() {
    try {
      var v = parseInt(window.localStorage.getItem(BEST_KEY), 10);
      return isFinite(v) && v > 0 ? v : 0;
    } catch (e) { return 0; }
  }
  function saveBest(v) {
    try { window.localStorage.setItem(BEST_KEY, String(v)); } catch (e) {}
  }

  function loadTutorialDone() {
    try { return window.localStorage.getItem(TUTORIAL_KEY) === '1'; }
    catch (e) { return false; }
  }
  function saveTutorialDone() {
    try { window.localStorage.setItem(TUTORIAL_KEY, '1'); } catch (e) {}
  }
  function readForceTutorial() {
    try {
      var q = String(window.location.search || '');
      return /[?&]tutorial=1(?:&|$)/.test(q);
    } catch (e) { return false; }
  }

  function formatScore(n) {
    try { return Number(n || 0).toLocaleString('en-US'); }
    catch (e) { return String(n || 0); }
  }

  /* ------------------------------------------------------------------ */
  /* Season loading (offline embedded first, live JSON override on http) */
  /* ------------------------------------------------------------------ */

  function loadSeason() {
    var embedded = null;
    var list = window.CHAIN_BLAST_SEASONS;
    if (list && list.id) embedded = list;
    if (!embedded && Array.isArray(window.CHAIN_BLAST_SEASONS) && window.CHAIN_BLAST_SEASONS.length) embedded = window.CHAIN_BLAST_SEASONS[0];
    if (embedded) season = embedded;
    if (typeof fetch !== 'function') return Promise.resolve(season);
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return Promise.resolve(season);
    return fetch(SEASON_URL, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('season fetch ' + r.status); return r.json(); })
      .then(function (json) {
        if (json && json.theme && json.rules) {
          season = json;
          if (renderer) renderer.setSeason(season);
        }
        return season;
      })
      .catch(function () { return season; });
  }

  /* ------------------------------------------------------------------ */
  /* HUD                                                                 */
  /* ------------------------------------------------------------------ */

  function updateHud() {
    var rules = (season && season.rules) || Core.DEFAULT_RULES;
    scoreEl.textContent = formatScore(state && mode !== 'title' ? state.score : 0);
    bestEl.textContent = formatScore(best);
    if (titleBestEl) titleBestEl.textContent = formatScore(best);

    var step = state ? state.comboStep : 0;
    var mult = Core.comboMultiplierFor(step, rules);
    comboBadge.textContent = 'COMBO \u00d7' + mult;
    comboBadge.classList.toggle('hot', step >= 2);
    comboBadge.classList.toggle('max', step >= 5);

    var feverActive = !!(state && state.feverTurns > 0);
    var gauge = state ? state.feverGauge : 0;
    feverFill.style.width = (feverActive ? 100 : Math.max(0, Math.min(100, gauge))) + '%';
    feverFill.classList.toggle('active', feverActive);
    feverTurnsEl.textContent = feverActive ? ('\u00d7' + rules.feverMultiplier + ' \u00b7 ' + state.feverTurns + 'T') : '';
    appEl.classList.toggle('fever', feverActive && mode === 'play');

    // STAGE goal bar
    var sp = Core.stageProgress(state || { score: 0, stage: 1, stageFloor: 0 }, rules);
    stageLabel.textContent = 'STAGE ' + sp.stage;
    stageFill.style.width = sp.pct.toFixed(1) + '%';
    stageTargetEl.textContent = formatScore(Math.min(sp.score, sp.target)) + ' / ' + formatScore(sp.target);
  }

  function updateMuteButton() {
    var muted = Audio.isMuted();
    muteBtn.classList.toggle('muted', muted);
    muteBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
  }

  /* ------------------------------------------------------------------ */
  /* Screens                                                             */
  /* ------------------------------------------------------------------ */

  function buildBackdrop() {
    var rng = Core.mulberry32(20261225);
    var b = Core.emptyBoard();
    var cols = [1, 2, 3, 4];
    var target = 24;
    var guard = 0;
    while (target > 0 && guard < 400) {
      guard++;
      var r = Math.floor(rng() * 8), c = Math.floor(rng() * 8);
      if (b[r][c] !== 0) continue;
      var col = cols[Math.floor(rng() * 4)];
      b[r][c] = col;
      var lines = Core.detectFullLines(b);
      if (lines.rows.length || lines.cols.length) { b[r][c] = 0; continue; }
      target--;
    }
    backdropBoard = b;
    backdropTray = [Core.makePiece('sq2', 1), Core.makePiece('h3', 2), Core.makePiece('l3a', 4)];
  }

  function showTitle() {
    mode = 'title';
    resolving = false;
    anim = null;
    pendingGameOverAt = 0;
    selectedSlot = null;
    drag = null;
    ghost = null;
    pointer = null;
    tutorial.active = false;
    tutorialPreview = null;
    viewBoard = backdropBoard;
    titleScreen.classList.remove('hidden');
    gameOverScreen.classList.add('hidden');
    closeHelp();
    updateHud();
  }

  function startGame(opts) {
    opts = opts || {};
    renderer.clearFx();
    state = Core.createState({ rules: season.rules, best: best });
    best = Math.max(best, 0);
    isNewBest = false;
    mode = 'play';
    resolving = false;
    anim = null;
    pendingGameOverAt = 0;
    selectedSlot = null;
    pointer = null;
    drag = null;
    ghost = null;
    hitstopUntil = 0;
    shake.time = shake.dur = shake.mag = 0;
    flash.alpha = 0;

    // ---- v0.2 tutorial: first play (or ?tutorial=1 / "다시 보기") ----------
    var wantTutorial = !!opts.tutorial || forceTutorial || (!tutorialDone && !opts.skipTutorial);
    tutorial.active = false;
    tutorialPreview = null;
    pendingTutorialClear = false;
    if (wantTutorial) {
      Core.applyTutorialSetup(state);
      tutorial.active = true;
      tutorial.startAt = clock;
      tutorial.targetRow = Core.TUTORIAL_MOVE.row;
      tutorial.targetCol = Core.TUTORIAL_MOVE.col;
      tutorial.slotIndex = Core.TUTORIAL_MOVE.slot;
      tutorial.nudgeAt = -1;
      tutorialPreview = Core.previewPlacement(state, state.tray[tutorial.slotIndex], tutorial.targetRow, tutorial.targetCol);
    }

    viewBoard = state.board;
    titleScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    closeHelp();
    updateHud();
    window.__cb && (window.__cb.lastStartAt = Date.now());
  }

  function showGameOver() {
    mode = 'over';
    resolving = false;
    anim = null;
    selectedSlot = null;
    drag = null;
    ghost = null;
    pointer = null;
    finalScoreEl.textContent = formatScore(state.score);
    finalBestEl.textContent = formatScore(best);
    var sp = Core.stageProgress(state, (season && season.rules) || Core.DEFAULT_RULES);
    if (finalStageEl) finalStageEl.textContent = String(sp.stage);
    if (finalStagePctEl) finalStagePctEl.textContent = Math.round(sp.pct) + '%';
    newBestEl.classList.toggle('hidden', !isNewBest);
    reviveBtn.classList.toggle('hidden', state.reviveUsed);
    reviveBtn.disabled = state.reviveUsed;
    gameOverScreen.classList.remove('hidden');
    Audio.gameOver();
    Audio.vibrate([0, 30, 60, 30]);
  }

  function doRevive() {
    if (!state || mode !== 'over' || state.reviveUsed) return;
    var res = Core.revive(state);
    if (!res.valid) return;
    renderer.clearFx();
    mode = 'play';
    resolving = false;
    anim = null;
    pendingGameOverAt = 0;
    selectedSlot = null;
    drag = null;
    ghost = null;
    viewBoard = state.board;
    gameOverScreen.classList.add('hidden');
    // FX
    var L = renderer.layout;
    for (var i = 0; i < res.cleared.length; i++) {
      var cell = res.cleared[i];
      var pt = renderer.cellCenter(cell.r, cell.c);
      renderer.burstAt(pt.x, pt.y, renderer.cellColorHex(cell.color), 10, { speed: 170, size: L.cell * 0.11 });
    }
    var center = renderer.cellCenter(res.area.row + 1, res.area.col + 1);
    renderer.ringAt(center.x, center.y, { from: L.cell * 0.5, to: L.cell * 3.4, life: 0.5, color: (season.theme && season.theme.fever) || '#ffd43b', width: 5 });
    renderer.popupAt(center.x, center.y - L.cell, 'REVIVE!', { color: (season.theme && season.theme.fever) || '#ffd43b', size: 34, life: 0.9 });
    Audio.revive();
    Audio.vibrate([0, 20, 40, 20]);
    updateHud();
  }

  /* ------------------------------------------------------------------ */
  /* v0.2: help popup (3-picture summary) + stage / tutorial feedback   */
  /* ------------------------------------------------------------------ */

  function openHelp() {
    if (!helpScreen) return;
    helpOpen = true;
    selectedSlot = null;
    ghost = null;
    drag = null;
    pointer = null;
    helpScreen.classList.remove('hidden');
  }

  function closeHelp() {
    helpOpen = false;
    if (helpScreen) helpScreen.classList.add('hidden');
  }

  function flashStageRow() {
    if (!stageRow) return;
    stageRow.classList.remove('cleared');
    void stageRow.offsetWidth;
    stageRow.classList.add('cleared');
    if (stageFlashTimer) window.clearTimeout(stageFlashTimer);
    stageFlashTimer = window.setTimeout(function () {
      stageRow.classList.remove('cleared');
      stageFlashTimer = 0;
    }, 1400);
  }

  function celebrateStage(res) {
    var th = season.theme || {};
    var gold = th.fever || '#ffd43b';
    var L = renderer.layout;
    var pal = th.palette || [];
    var cx = L.boardX + L.boardSize / 2;
    var cy = L.boardY + L.boardSize * 0.42;
    Audio.stageClear();
    Audio.vibrate([0, 30, 40, 70]);
    flash.color = gold;
    flash.alpha = Math.max(flash.alpha, 0.30);
    flash.decay = 2.4;
    addShake(6, 0.22);
    hitstopUntil = Math.max(hitstopUntil, clock + 0.05);
    renderer.ringAt(cx, cy, { from: L.cell * 0.6, to: L.boardSize * 0.82, life: 0.55, color: gold, width: 5 });
    // bonus explosion: golden confetti across the board
    for (var i = 0; i < 16; i++) {
      var col = i % 2 === 0 ? gold : ((pal[i % (pal.length || 1)] || {}).base || '#ffffff');
      var bx = L.boardX + Math.random() * L.boardSize;
      var by = L.boardY + Math.random() * L.boardSize * 0.75;
      renderer.burstAt(bx, by, col, 12, { speed: 260, size: L.cell * 0.13, life: 0.85, up: 90, spread: L.cell * 0.6 });
    }
    var list = res.stagesCleared || [];
    for (var s = 0; s < list.length; s++) {
      var sc = list[s];
      renderer.popupAt(cx, cy - L.cell * 1.2, 'STAGE ' + (sc.stage + 1) + ' CLEAR!', {
        color: gold, size: 34, life: 1.35, rise: 18, delay: s * 0.16
      });
      renderer.popupAt(cx, cy - L.cell * 0.35, 'BONUS +' + formatScore(sc.bonus), {
        color: '#ffffff', size: 24, life: 1.2, rise: 22, delay: 0.1 + s * 0.16
      });
    }
    if (list.length) {
      var nextStage = state.stage;
      renderer.popupAt(cx, cy + L.cell * 0.7, 'STAGE ' + nextStage + ' START!', {
        color: th.accent || '#00e5ff', size: 22, life: 1.25, rise: 14, delay: 0.32
      });
    }
    flashStageRow();
    updateHud();
  }

  function completeTutorial() {
    tutorial.active = false;
    tutorialPreview = null;
    tutorialDone = true;
    saveTutorialDone();
    var th = season.theme || {};
    var gold = th.fever || '#ffd43b';
    var acc = th.accent || '#00e5ff';
    var pal = th.palette || [];
    var L = renderer.layout;
    var cx = L.boardX + L.boardSize / 2;
    var cy = L.boardY + L.boardSize * 0.42;
    Audio.awesome();
    Audio.vibrate([0, 25, 35, 35, 35, 45]);
    flash.color = gold;
    flash.alpha = Math.max(flash.alpha, 0.22);
    flash.decay = 2.8;
    addShake(4, 0.18);
    renderer.ringAt(cx, cy, { from: L.cell * 0.5, to: L.boardSize * 0.8, life: 0.55, color: gold, width: 5 });
    renderer.popupAt(cx, cy - L.cell * 0.5, 'AWESOME! CHAIN!', {
      color: gold, size: 40, life: 1.7, rise: 18
    });
    renderer.popupAt(cx, cy + L.cell * 0.55, '이제 자유롭게 플레이!', {
      color: acc, size: 20, life: 1.7, rise: 12, delay: 0.22
    });
    for (var i = 0; i < 14; i++) {
      var pc = pal[i % (pal.length || 1)] || { base: gold };
      renderer.burstAt(L.boardX + Math.random() * L.boardSize, L.boardY + Math.random() * L.boardSize * 0.6,
        i % 3 === 0 ? gold : pc.base, 14, { speed: 280, size: L.cell * 0.13, life: 0.95, up: 110, spread: L.cell * 0.8 });
    }
    updateHud();
  }

  /* ------------------------------------------------------------------ */
  /* Placement + resolution animation                                    */
  /* ------------------------------------------------------------------ */

  function findTapAnchor(piece, r, c) {
    // Pick the valid placement whose anchor is closest to "piece centred on the
    // tapped cell". Candidates: the centred bounding box (even when its centre
    // cell is empty, e.g. a 3x3 corner piece), every piece-cell alignment, and
    // the tapped cell as the anchor's top-left.
    var wantR = r - Math.floor(piece.h / 2);
    var wantC = c - Math.floor(piece.w / 2);
    var bestAnchor = null;
    var bestDist = Infinity;
    function consider(ar, ac) {
      if (!Core.canPlace(state.board, piece, ar, ac)) return;
      var d = Math.abs(ar - wantR) + Math.abs(ac - wantC);
      if (d < bestDist) { bestDist = d; bestAnchor = { row: ar, col: ac }; }
    }
    consider(wantR, wantC);
    consider(r, c);
    for (var i = 0; i < piece.cells.length; i++) {
      consider(r - piece.cells[i][0], c - piece.cells[i][1]);
    }
    return bestAnchor;
  }

  function attemptPlace(slotIndex, row, col) {
    if (mode !== 'play' || resolving || !state || state.gameOver) return false;
    if (slotIndex < 0 || slotIndex > 2) return false;
    var piece = state.tray[slotIndex];
    if (!piece) return false;
    if (!Core.canPlace(state.board, piece, row, col)) return false;

    // v0.2 tutorial: only the guided line-clearing move is accepted; anything
    // else gently bounces back so the board stays tutorial-ready.
    if (tutorial.active) {
      var tpv = Core.previewPlacement(state, piece, row, col);
      if (!tpv || tpv.linesCleared < 1) {
        Audio.error();
        addShake(2, 0.1);
        tutorial.nudgeAt = clock;
        var tgt = renderer.cellCenter(tutorial.targetRow, tutorial.targetCol);
        var Ln = renderer.layout;
        var npx = Math.max(Ln.boardX + Ln.cell * 2.4, Math.min(Ln.boardX + Ln.boardSize - Ln.cell * 2.4, tgt.x));
        var npy = Math.max(Ln.boardY + Ln.cell * 1.9, tgt.y - Ln.cell * 0.8);
        renderer.popupAt(npx, npy, '여기에 놓아보세요!', {
          color: (season.theme && season.theme.fever) || '#ffd43b', size: 20, life: 0.95, rise: 10
        });
        return false;
      }
    }

    var res = Core.placeBlock(state, slotIndex, row, col);
    if (!res.valid) return false;
    selectedSlot = null;
    drag = null;
    ghost = null;
    pointer = null;
    startResolution(res);
    return true;
  }

  function addShake(mag, dur) {
    var remaining = shake.time < shake.dur ? shake.mag * (1 - shake.time / shake.dur) : 0;
    if (mag >= remaining) { shake.time = 0; shake.dur = dur; shake.mag = mag; }
  }

  function startResolution(res) {
    resolving = true;
    viewBoard = Core.cloneBoard(res.preClearBoard);
    var scoreBefore = res.scoreBefore != null ? res.scoreBefore : (res.totalScore - res.scoreGained);
    anim = { waves: res.waves, index: -1, nextAt: clock, endAt: 0, result: res, displayScore: scoreBefore, stageCelebrated: false };
    pendingTutorialClear = !!(tutorial.active && res.linesCleared > 0);
    Audio.tick();
    Audio.vibrate(10);

    if (res.feverActivated) {
      var th = season.theme || {};
      var L = renderer.layout;
      var cx = L.boardX + L.boardSize / 2, cy = L.boardY + L.boardSize / 2;
      Audio.fever();
      Audio.vibrate([0, 40, 40, 40]);
      flash.color = th.fever || '#ffd43b';
      flash.alpha = 0.55;
      flash.decay = 2.2;
      addShake(9, 0.25);
      hitstopUntil = Math.max(hitstopUntil, clock + 0.09);
      renderer.ringAt(cx, cy, { from: 12, to: L.boardSize * 0.72, life: 0.5, color: th.fever || '#ffd43b', width: 6 });
      renderer.popupAt(cx, cy - L.cell * 0.4, 'FEVER!', { color: th.fever || '#ffd43b', size: 46, life: 0.95, rise: 24 });
    }
    updateHud();
  }

  function detonateWave(a, k) {
    var wave = a.waves[k];
    var res = a.result;
    var L = renderer.layout;
    var th = season.theme || {};
    var gold = th.fever || '#ffd43b';
    var sumX = 0, sumY = 0, n = 0;

    for (var i = 0; i < wave.cells.length; i++) {
      var cell = wave.cells[i];
      var colIdx = viewBoard[cell.r][cell.c];
      var hex;
      if (wave.kind === 'bomb') hex = gold;
      else hex = renderer.cellColorHex(colIdx || ((res.piece && res.piece.color) || 1));
      viewBoard[cell.r][cell.c] = 0;
      var pt = renderer.cellCenter(cell.r, cell.c);
      sumX += pt.x; sumY += pt.y; n++;
      var count = wave.depth === 0 ? 10 : Math.min(16, 9 + wave.depth * 2);
      renderer.burstAt(pt.x, pt.y, hex, count, {
        speed: 150 + wave.depth * 28,
        size: L.cell * 0.11,
        life: 0.5 + wave.depth * 0.03
      });
      renderer.ringAt(pt.x, pt.y, {
        from: L.cell * 0.15,
        to: L.cell * (0.72 + wave.depth * 0.13),
        life: 0.3 + wave.depth * 0.03,
        color: hex,
        width: 2.5
      });
    }
    if (!n) return;
    var cx = sumX / n, cy = sumY / n;

    a.displayScore += wave.points;
    scoreEl.textContent = formatScore(a.displayScore);

    if (wave.depth === 0) {
      if (wave.kind === 'bomb') {
        Audio.bomb();
        Audio.vibrate(60);
        addShake(10, 0.28);
        hitstopUntil = Math.max(hitstopUntil, clock + 0.07);
        flash.color = gold;
        flash.alpha = Math.max(flash.alpha, 0.4);
        flash.decay = 3;
        renderer.ringAt(cx, cy, { from: L.cell * 0.4, to: L.cell * 3.1, life: 0.48, color: gold, width: 6 });
        for (var e = 0; e < 3; e++) {
          renderer.burstAt(cx, cy, gold, 14, { speed: 300, size: L.cell * 0.13, life: 0.65, spread: L.cell });
        }
        renderer.popupAt(cx, cy, '+' + wave.points, { color: gold, size: 32, life: 0.85 });
      } else {
        Audio.pop(res.comboStep);
        Audio.vibrate(res.linesCleared >= 2 ? 35 : 20);
        addShake(res.linesCleared >= 2 ? 6 : 2.5, res.linesCleared >= 2 ? 0.16 : 0.09);
        hitstopUntil = Math.max(hitstopUntil, clock + (res.linesCleared >= 2 ? 0.05 : 0.025));
        renderer.popupAt(cx, cy - L.cell * 0.15, '+' + wave.points, { color: '#ffffff', size: 30, life: 0.8 });
        if (res.linesCleared >= 2) {
          renderer.popupAt(cx, cy - L.cell * 1.15, res.linesCleared + ' LINES!', { color: th.accent || '#00e5ff', size: 26, life: 0.85, delay: 0.02 });
        }
      }
    } else {
      Audio.chain(wave.depth);
      Audio.vibrate(35);
      addShake(4 + wave.depth, 0.14);
      hitstopUntil = Math.max(hitstopUntil, clock + 0.04);
      renderer.popupAt(cx, cy, 'CHAIN \u00d7' + wave.depth + '  +' + wave.points, { color: gold, size: 21, life: 0.85 });
    }

    if (wave.depth === 0 && res.comboStep >= 2) {
      renderer.popupAt(L.boardX + L.boardSize / 2, L.boardY + L.boardSize * 0.26, 'COMBO \u00d7' + res.comboMultiplier, {
        color: th.accent || '#00e5ff', size: 34, life: 0.9, rise: 16
      });
    }
  }

  function processAnimation() {
    var a = anim;
    if (!a) return;
    var interval = ((season.rules && season.rules.chainIntervalMs) || 90) / 1000;
    while (a.index + 1 < a.waves.length && clock >= a.nextAt) {
      a.index++;
      detonateWave(a, a.index);
      a.nextAt = clock + interval;
      if (a.index === a.waves.length - 1 && a.result.stageCleared && !a.stageCelebrated) {
        a.stageCelebrated = true;
        celebrateStage(a.result);
      }
    }
    if (a.index >= a.waves.length - 1) {
      if (!a.endAt) a.endAt = a.nextAt + interval;
      if (clock >= a.endAt) finishResolution();
    }
  }

  function finishResolution() {
    var res = anim.result;
    resolving = false;
    anim = null;
    viewBoard = state.board;
    if (state.score > best) {
      best = state.score;
      isNewBest = true;
      saveBest(best);
    }
    updateHud();
    if (pendingTutorialClear) {
      pendingTutorialClear = false;
      completeTutorial();
    }
    if (res.gameOver) {
      pendingGameOverAt = clock + 0.55;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Pointer input: drag & drop + tap-select placement                  */
  /* ------------------------------------------------------------------ */

  function getPos(e) {
    var rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function liftFor(pointerType) {
    var cell = renderer.layout ? renderer.layout.cell : 40;
    // Finger occlusion offset: the dragged piece floats 1.15 cells above the finger.
    if (pointerType === 'touch' || pointerType === 'pen') return cell * 1.15;
    return cell * 0.15;
  }

  function hoverGhost(piece, row, col, valid) {
    return {
      piece: piece, row: row, col: col, valid: valid,
      preview: valid ? Core.previewPlacement(state, piece, row, col) : null
    };
  }

  function computeDragGhost(piece, topX, topY) {
    var cell = renderer.layout.cell;
    var col = Math.round((topX - renderer.layout.boardX) / cell);
    var row = Math.round((topY - renderer.layout.boardY) / cell);
    // reuse the last preview while the pointer stays on the same cell
    if (ghost && ghost.piece === piece && ghost.row === row && ghost.col === col) return;
    var valid = Core.canPlace(state.board, piece, row, col);
    ghost = {
      piece: piece, row: row, col: col, valid: valid,
      preview: valid ? Core.previewPlacement(state, piece, row, col) : null
    };
  }

  function onPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    Audio.unlock();
    if (mode !== 'play' || resolving || !state || state.gameOver) return;
    var p = getPos(e);
    var slot = renderer.slotAt(p.x, p.y);
    if (slot >= 0) {
      e.preventDefault();
      if (state.tray[slot]) {
        pointer = {
          kind: 'tray', slotIndex: slot, pointerId: e.pointerId,
          startX: p.x, startY: p.y, moved: false, pointerType: e.pointerType || 'mouse'
        };
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      } else {
        selectedSlot = null;
        ghost = null;
      }
      return;
    }
    if (selectedSlot != null && state.tray[selectedSlot]) {
      var cell = renderer.cellAt(p.x, p.y);
      if (cell) {
        e.preventDefault();
        var piece = state.tray[selectedSlot];
        var anchor = findTapAnchor(piece, cell.r, cell.c);
        if (anchor) {
          attemptPlace(selectedSlot, anchor.row, anchor.col);
        } else {
          Audio.error();
          addShake(2, 0.08);
        }
      }
    }
  }

  function onPointerMove(e) {
    var p = getPos(e);
    if (!pointer || e.pointerId !== pointer.pointerId) {
      // Mouse hover preview when a tray piece is selected
      if (e.pointerType === 'mouse' && mode === 'play' && !resolving && selectedSlot != null && state && state.tray[selectedSlot]) {
        var cellHover = renderer.cellAt(p.x, p.y);
        var pieceSel = state.tray[selectedSlot];
        if (cellHover) {
          var anchor = findTapAnchor(pieceSel, cellHover.r, cellHover.c);
          if (anchor) ghost = hoverGhost(pieceSel, anchor.row, anchor.col, true);
          else ghost = hoverGhost(pieceSel, cellHover.r - Math.floor(pieceSel.h / 2), cellHover.c - Math.floor(pieceSel.w / 2), false);
        } else {
          ghost = null;
        }
      }
      return;
    }
    if (pointer.kind !== 'tray') return;
    var dx = p.x - pointer.startX, dy = p.y - pointer.startY;
    if (!pointer.moved && Math.sqrt(dx * dx + dy * dy) > 8) pointer.moved = true;
    if (!pointer.moved) return;
    var piece = state.tray[pointer.slotIndex];
    if (!piece) { pointer = null; drag = null; ghost = null; return; }
    var cellPx = renderer.layout.cell;
    var lift = liftFor(pointer.pointerType);
    var topX = p.x - (piece.w * cellPx) / 2;
    var topY = p.y - lift - (piece.h * cellPx) / 2;
    drag = { piece: piece, topX: topX, topY: topY, slotIndex: pointer.slotIndex };
    computeDragGhost(piece, topX, topY);
  }

  function onPointerUp(e) {
    if (!pointer || e.pointerId !== pointer.pointerId) return;
    var p = getPos(e);
    if (pointer.kind === 'tray') {
      if (pointer.moved) {
        var piece = state.tray[pointer.slotIndex];
        var ok = false;
        if (piece && ghost) {
          ok = attemptPlace(pointer.slotIndex, ghost.row, ghost.col);
        }
        if (!ok) {
          Audio.error();
          drag = null;
          ghost = null;
          pointer = null;
        }
      } else {
        if (selectedSlot === pointer.slotIndex) selectedSlot = null;
        else { selectedSlot = pointer.slotIndex; Audio.ui(); }
        ghost = null;
        pointer = null;
        if (selectedSlot != null && e.pointerType === 'mouse') {
          var cell = renderer.cellAt(p.x, p.y);
          if (cell) {
            var ps = state.tray[selectedSlot];
            var an = findTapAnchor(ps, cell.r, cell.c);
            ghost = an ? hoverGhost(ps, an.row, an.col, true)
              : hoverGhost(ps, cell.r - Math.floor(ps.h / 2), cell.c - Math.floor(ps.w / 2), false);
          }
        }
      }
    }
  }

  function onPointerCancel(e) {
    if (pointer && e.pointerId === pointer.pointerId) {
      pointer = null;
      drag = null;
      ghost = null;
    }
  }

  function onPointerLeave(e) {
    if (e.pointerType === 'mouse' && !pointer) ghost = null;
  }

  /* ------------------------------------------------------------------ */
  /* Frame loop                                                          */
  /* ------------------------------------------------------------------ */

  function sceneNow() {
    var feverActive = !!(state && state.feverTurns > 0 && mode === 'play');
    var tray = state && mode !== 'title' ? state.tray : backdropTray;
    var livePreview = (mode === 'play' && ghost && ghost.valid && ghost.preview) ? ghost.preview : null;
    var softPreview = null;
    if (!livePreview && mode === 'play' && tutorial.active && tutorialPreview && !drag) softPreview = tutorialPreview;
    return {
      time: clock,
      mode: mode,
      board: viewBoard,
      tray: tray,
      selectedSlot: selectedSlot,
      draggingSlot: drag ? drag.slotIndex : -1,
      drag: drag ? { piece: drag.piece, topX: drag.topX, topY: drag.topY } : null,
      ghost: ghost,
      preview: livePreview || softPreview,
      previewSoft: !livePreview && !!softPreview,
      tutorial: (mode === 'play' && tutorial.active) ? {
        active: true,
        targetRow: tutorial.targetRow,
        targetCol: tutorial.targetCol,
        slotIndex: tutorial.slotIndex,
        startAt: tutorial.startAt,
        nudgeAt: tutorial.nudgeAt
      } : null,
      shake: { power: shake.time < shake.dur ? shake.mag * (1 - shake.time / shake.dur) : 0 },
      flash: { alpha: flash.alpha, color: flash.color },
      fever: { active: feverActive }
    };
  }

  function frame(ts) {
    if (!lastTs) lastTs = ts;
    var rawDt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;
    var dt = helpOpen ? 0 : rawDt * timeScale;
    clock += dt;

    var frozen = helpOpen || clock < hitstopUntil;
    if (!frozen) {
      renderer.updateFx(dt);
      if (mouseHoverGhostNeedsRefresh) mouseHoverGhostNeedsRefresh = false;
      if (resolving) processAnimation();
    }
    if (!helpOpen) {
      if (shake.time < shake.dur) shake.time += dt;
      if (flash.alpha > 0) flash.alpha = Math.max(0, flash.alpha - flash.decay * dt);
      if (pendingGameOverAt && clock >= pendingGameOverAt) {
        pendingGameOverAt = 0;
        showGameOver();
      }
    }
    renderer.draw(sceneNow());
    window.requestAnimationFrame(frame);
  }
  var mouseHoverGhostNeedsRefresh = false;

  /* ------------------------------------------------------------------ */
  /* Boot                                                                */
  /* ------------------------------------------------------------------ */

  function bindUI() {
    playBtn.addEventListener('click', function () { Audio.ui(); startGame(); });
    retryBtn.addEventListener('click', function () { Audio.ui(); startGame(); });
    reviveBtn.addEventListener('click', function () { Audio.ui(); doRevive(); });
    muteBtn.addEventListener('click', function () {
      Audio.unlock();
      Audio.toggleMute();
      updateMuteButton();
      if (!Audio.isMuted()) Audio.ui();
    });

    if (helpBtn) helpBtn.addEventListener('click', function () { Audio.ui(); openHelp(); });
    if (titleHelpBtn) titleHelpBtn.addEventListener('click', function () { Audio.ui(); openHelp(); });
    if (helpCloseBtn) helpCloseBtn.addEventListener('click', function () { Audio.ui(); closeHelp(); });
    if (helpTutorialBtn) helpTutorialBtn.addEventListener('click', function () {
      Audio.ui();
      closeHelp();
      startGame({ tutorial: true });
    });
    if (helpScreen) helpScreen.addEventListener('click', function (e) {
      if (e.target === helpScreen) closeHelp();
    });

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    window.addEventListener('resize', function () {
      renderer.resize();
    });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', function () { renderer.resize(); });
    }
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (helpOpen) { closeHelp(); return; }
        selectedSlot = null; ghost = null; drag = null; pointer = null;
      }
    });
  }

  function init() {
    canvas = document.getElementById('game');
    appEl = document.getElementById('app');
    scoreEl = document.getElementById('score');
    bestEl = document.getElementById('best');
    comboBadge = document.getElementById('comboBadge');
    feverFill = document.getElementById('feverFill');
    feverTurnsEl = document.getElementById('feverTurns');
    muteBtn = document.getElementById('muteBtn');
    titleScreen = document.getElementById('titleScreen');
    playBtn = document.getElementById('playBtn');
    titleBestEl = document.getElementById('titleBest');
    gameOverScreen = document.getElementById('gameOverScreen');
    finalScoreEl = document.getElementById('finalScore');
    finalBestEl = document.getElementById('finalBest');
    newBestEl = document.getElementById('newBest');
    reviveBtn = document.getElementById('reviveBtn');
    retryBtn = document.getElementById('retryBtn');
    stageRow = document.getElementById('stageRow');
    stageLabel = document.getElementById('stageLabel');
    stageFill = document.getElementById('stageFill');
    stageTargetEl = document.getElementById('stageTarget');
    finalStageEl = document.getElementById('finalStage');
    finalStagePctEl = document.getElementById('finalStagePct');
    helpBtn = document.getElementById('helpBtn');
    titleHelpBtn = document.getElementById('titleHelpBtn');
    helpScreen = document.getElementById('helpScreen');
    helpCloseBtn = document.getElementById('helpCloseBtn');
    helpTutorialBtn = document.getElementById('helpTutorialBtn');

    tutorialDone = loadTutorialDone();
    forceTutorial = readForceTutorial();
    best = loadBest();
    buildBackdrop();
    renderer = RendererNS.createRenderer(canvas, season);
    renderer.resize();
    bindUI();
    updateMuteButton();
    showTitle();

    // Debug/E2E hook (not used by gameplay logic)
    window.__cb = {
      get state() { return state; },
      get mode() { return mode; },
      get resolving() { return resolving; },
      get selectedSlot() { return selectedSlot; },
      get ghost() { return ghost; },
      get preview() { return ghost && ghost.valid ? ghost.preview : null; },
      get tutorial() { return tutorial; },
      get tutorialPreview() { return tutorialPreview; },
      get tutorialDone() { return tutorialDone; },
      get helpOpen() { return helpOpen; },
      get best() { return best; },
      get clock() { return clock; },
      startGame: startGame,
      startTutorial: function () { startGame({ tutorial: true }); },
      openHelp: openHelp,
      closeHelp: closeHelp,
      attemptPlace: attemptPlace,
      placeAt: function (slot, r, c) { return attemptPlace(slot, r, c); },
      revive: doRevive,
      setTimeScale: function (v) { timeScale = v; },
      setBoard: function (rows) {
        state.board = Core.boardFromRows(rows);
        viewBoard = state.board;
      },
      givePiece: function (slot, shapeId, color, bomb) {
        state.tray[slot] = bomb ? Core.makeBombPiece() : Core.makePiece(shapeId, color);
      },
      clearTray: function () { state.tray[0] = null; state.tray[1] = null; state.tray[2] = null; },
      setStage: function (score, stage, floor) {
        state.score = score;
        state.stage = stage || 1;
        state.stageFloor = floor || 0;
      },
      refresh: function () { viewBoard = state.board; updateHud(); },
      selectSlot: function (i) { selectedSlot = (i == null || i < 0) ? null : i; ghost = null; },
      screenPos: function (kind, a, b) {
        var L = renderer.layout;
        if (kind === 'cell') return renderer.cellCenter(a, b);
        if (kind === 'slot') { var s = L.tray.slots[a]; return { x: s.x + s.w / 2, y: s.y + s.h / 2 }; }
        return { x: 0, y: 0 };
      },
      bounds: function () { return canvas.getBoundingClientRect(); },
      core: Core,
      renderer: renderer,
      audio: Audio
    };

    window.requestAnimationFrame(frame);
  }

  function boot() {
    loadSeason().then(function () {
      try { init(); }
      catch (err) {
        // Surface startup errors on screen for QA (never hide a crash).
        document.body.insertAdjacentHTML('beforeend',
          '<pre style="position:fixed;left:8px;bottom:8px;color:#ff6b8a;font-size:11px;z-index:99;">' +
          String(err && err.stack || err) + '</pre>');
        throw err;
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
