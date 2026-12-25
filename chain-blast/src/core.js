/*
 * CHAIN BLAST — Core logic (v0.5)
 * Pure game rules: line clears, ENERGY CHAIN domino clusters, COMBO multiplier,
 * FEVER gauge, smart spawn fairness, revive.
 * v0.2 adds: side-effect-free placement preview (drag predictive highlight),
 * STAGE goal progression with clearing bonus, and the first-game tutorial setup.
 * v0.3 adds: coin economy (line / chain / stage payouts), block skins catalog,
 * achievements with progress, and date-seeded daily missions + profile helpers.
 * v0.4 adds: 12-chapter campaign (variable 8x8 / 10x10 / 12x12 boards, MOVES
 * budget, objectives: score / lines / color / chain / ice, 1-3 stars), ice
 * obstacle layer (2 hits), locked sky rows that unlock and expand the board
 * as lines/chains break through, and exactly 3 booster items (hammer, bomb,
 * shuffle) with coin purchase helpers + chapter/profile persistence.
 * v0.5 adds: clear treasure chest (3-pick-1 weighted reward pool with fair
 * RNG), WIN STREAK (consecutive clear counter, streak>=2 free 3x3 bonus bomb
 * at chapter start, streak>=3 +25% clear coins), CLUTCH CLEAR (+20 coins when
 * 1-2 MOVES are left) and low-MOVES tension helpers.
 * v0.6 adds: 7-day check-in rewards (KST date, 1/day, 7-day cycle with a
 * cumulative total), date-seeded deterministic DAILY CHALLENGE (8x8 or 10x10
 * board, +120 coins on the first clear, consecutive-day streak badge) and
 * profile v6 (v0.5 saves upgrade in place, chapter records kept).
 *
 * No DOM, no timers: runs in the browser as window.ChainBlastCore and in
 * tests (QuickJS/Node) via module.exports.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.ChainBlastCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var BOARD_SIZE = 8; // default board width/height (variable boards: board.length)
  var EMPTY = 0;
  var COLOR_COUNT = 4; // 1..4
  var BOMB_COLOR = 9;  // sentinel colour for the 3x3 MEGA BOMB piece (never stored on the board)
  var ICE_HP = 2;      // an ice cell takes 2 hits to break

  var COLOR_NAMES = { 1: '시안', 2: '마젠타', 3: '앰버', 4: '에메랄드' };

  var DIRS4 = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  function boardSizeOf(board) { return (board && board.length) ? board.length : BOARD_SIZE; }
  function lockedOf(v) { return (typeof v === 'number' && v > 0) ? Math.floor(v) : 0; }

  // v0.4 chapters come from data/chapters.json -> src/chapters.js (window.CHAIN_BLAST_CHAPTERS).
  var CH_ROOT = (typeof globalThis !== 'undefined') ? globalThis : (typeof window !== 'undefined' ? window : {});
  function loadChapters() {
    var src = CH_ROOT.CHAIN_BLAST_CHAPTERS;
    if (src && Array.isArray(src.chapters)) return src.chapters.slice();
    if (Array.isArray(src)) return src.slice();
    return [];
  }
  var CHAPTERS = loadChapters();

  function getChapter(id) {
    var n = Number(id);
    for (var i = 0; i < CHAPTERS.length; i++) if (CHAPTERS[i].id === n) return CHAPTERS[i];
    return null;
  }

  function setChapters(list) {
    if (!Array.isArray(list) || !list.length) return CHAPTERS.length;
    CHAPTERS.length = 0;
    for (var i = 0; i < list.length; i++) CHAPTERS.push(list[i]);
    return CHAPTERS.length;
  }

  // Default tuning (mirrors data/seasons/s01-neon-tokyo.json -> rules).
  var DEFAULT_RULES = {
    chainMinCluster: 3,
    chainMaxDepth: 5,
    chainIntervalMs: 90,
    comboMultipliers: [1, 2, 3, 4, 6, 8],
    comboResetAfterMisses: 3,
    scorePerCell: 10,
    lineBonusSquare: 50,
    chainBonusPerCell: 40,
    feverMax: 100,
    feverTurns: 5,
    feverMultiplier: 2,
    feverGainPerLineCell: 2,
    feverGainPerChainCell: 3,
    feverGainPerMultiLine: 12,
    hardModeScore: 15000,
    occupyThresholdMid: 0.5,
    occupyThresholdHigh: 0.75,
    minPlaceableMid: 1,
    minPlaceableHigh: 2,
    minPlaceableHard: 1,
    largeChanceNormal: 0.25,
    largeChanceMid: 0.15,
    largeChanceHigh: 0.05,
    chainColorWeightBonus: 0.15,
    reviveSize: 3,
    stageTargets: [1000, 3000, 7000],
    stageBonusPerStage: 100
  };

  // Piece catalog. tier: small | mid | large (large = 3x3 bounding box class).
  var SHAPE_DEFS = [
    { id: 'dot',    tier: 'small', weight: 6,   grid: ['X'] },
    { id: 'h2',     tier: 'small', weight: 7,   grid: ['XX'] },
    { id: 'v2',     tier: 'small', weight: 7,   grid: ['X', 'X'] },
    { id: 'h3',     tier: 'mid',   weight: 5,   grid: ['XXX'] },
    { id: 'v3',     tier: 'mid',   weight: 5,   grid: ['X', 'X', 'X'] },
    { id: 'l3a',    tier: 'small', weight: 4,   grid: ['XX', 'X.'] },
    { id: 'l3b',    tier: 'small', weight: 4,   grid: ['XX', '.X'] },
    { id: 'l3c',    tier: 'small', weight: 4,   grid: ['X.', 'XX'] },
    { id: 'l3d',    tier: 'small', weight: 4,   grid: ['.X', 'XX'] },
    { id: 'sq2',    tier: 'mid',   weight: 8,   grid: ['XX', 'XX'] },
    { id: 'h4',     tier: 'mid',   weight: 2.5, grid: ['XXXX'] },
    { id: 'v4',     tier: 'mid',   weight: 2.5, grid: ['X', 'X', 'X', 'X'] },
    { id: 's4h',    tier: 'mid',   weight: 2,   grid: ['.XX', 'XX.'] },
    { id: 's4v',    tier: 'mid',   weight: 2,   grid: ['X.', 'XX', '.X'] },
    { id: 'z4h',    tier: 'mid',   weight: 2,   grid: ['XX.', '.XX'] },
    { id: 'z4v',    tier: 'mid',   weight: 2,   grid: ['.X', 'XX', 'X.'] },
    { id: 't4u',    tier: 'mid',   weight: 2,   grid: ['XXX', '.X.'] },
    { id: 't4d',    tier: 'mid',   weight: 2,   grid: ['.X.', 'XXX'] },
    { id: 'l4a',    tier: 'mid',   weight: 2,   grid: ['X.', 'X.', 'XX'] },
    { id: 'l4b',    tier: 'mid',   weight: 2,   grid: ['.X', '.X', 'XX'] },
    { id: 'l4c',    tier: 'mid',   weight: 2,   grid: ['XX', 'X.', 'X.'] },
    { id: 'l4d',    tier: 'mid',   weight: 2,   grid: ['XX', '.X', '.X'] },
    { id: 'rect23', tier: 'mid',   weight: 2.2, grid: ['XXX', 'XXX'] },
    { id: 'rect32', tier: 'mid',   weight: 2.2, grid: ['XX', 'XX', 'XX'] },
    { id: 'corner3a', tier: 'large', weight: 1.2, grid: ['XXX', 'X..', 'X..'] },
    { id: 'corner3b', tier: 'large', weight: 1.2, grid: ['XXX', '..X', '..X'] },
    { id: 'corner3c', tier: 'large', weight: 1.2, grid: ['X..', 'X..', 'XXX'] },
    { id: 'corner3d', tier: 'large', weight: 1.2, grid: ['..X', '..X', 'XXX'] },
    { id: 'sq3',    tier: 'large', weight: 2.4, grid: ['XXX', 'XXX', 'XXX'] }
  ];

  var SHAPES = {};
  var SHAPE_LIST = SHAPE_DEFS.map(function (def) {
    var cells = [];
    var w = 0, h = 0;
    for (var r = 0; r < def.grid.length; r++) {
      var row = def.grid[r];
      h = Math.max(h, r + 1);
      w = Math.max(w, row.length);
      for (var c = 0; c < row.length; c++) {
        if (row[c] === 'X') cells.push([r, c]);
      }
    }
    var shape = { id: def.id, tier: def.tier, weight: def.weight, cells: cells, w: w, h: h };
    SHAPES[def.id] = shape;
    return shape;
  });

  function isLargeTier(shape) { return shape.tier === 'large'; }

  /* ------------------------------------------------------------------ */
  /* Board helpers                                                       */
  /* ------------------------------------------------------------------ */

  function emptyBoard(size) {
    var n = (typeof size === 'number' && size > 0) ? Math.floor(size) : BOARD_SIZE;
    var b = [];
    for (var r = 0; r < n; r++) {
      var row = new Array(n);
      for (var c = 0; c < n; c++) row[c] = EMPTY;
      b.push(row);
    }
    return b;
  }

  function emptyIce(size) {
    var n = (typeof size === 'number' && size > 0) ? Math.floor(size) : BOARD_SIZE;
    var layer = [];
    for (var r = 0; r < n; r++) {
      var row = new Array(n);
      for (var c = 0; c < n; c++) row[c] = 0;
      layer.push(row);
    }
    return layer;
  }

  function iceFromCells(size, cells, hp) {
    // cells: [[r, c], ...] or [{r, c}, ...] -> ice layer with `hp` hits (default ICE_HP) in bounds.
    var n = (typeof size === 'number' && size > 0) ? Math.floor(size) : BOARD_SIZE;
    var layer = emptyIce(n);
    var h = (typeof hp === 'number' && hp > 0) ? Math.floor(hp) : ICE_HP;
    if (!cells || !cells.length) return layer;
    for (var i = 0; i < cells.length; i++) {
      var cell = cells[i];
      var r = Array.isArray(cell) ? cell[0] : cell && cell.r;
      var c = Array.isArray(cell) ? cell[1] : cell && cell.c;
      if (typeof r !== 'number' || typeof c !== 'number') continue;
      if (r < 0 || c < 0 || r >= n || c >= n) continue;
      layer[r][c] = h;
    }
    return layer;
  }

  function countIce(ice, lockedRows) {
    if (!ice) return 0;
    var n = ice.length;
    var lock = lockedOf(lockedRows);
    var count = 0;
    for (var r = lock; r < n; r++) {
      for (var c = 0; c < n; c++) if (ice[r][c] > 0) count++;
    }
    return count;
  }

  function cloneBoard(board) {
    return board.map(function (row) { return row.slice(); });
  }

  function cloneLayer(layer) {
    if (!layer) return null;
    return layer.map(function (row) { return row.slice(); });
  }

  function boardFromRows(rows) {
    // rows: array of arrays or strings ("0123" / ".123...") -> board. Accepts 0-4 digits.
    // Board size is derived from the rows (square), defaulting to 8 when rows is empty.
    var n = 0;
    if (rows && rows.length) {
      for (var k = 0; k < rows.length; k++) {
        if (rows[k] != null && rows[k].length > n) n = rows[k].length;
      }
      if (rows.length > n) n = rows.length;
    }
    if (!n) n = BOARD_SIZE;
    var b = emptyBoard(n);
    for (var r = 0; r < n && r < rows.length; r++) {
      var src = rows[r];
      for (var c = 0; c < n; c++) {
        var ch = src[c];
        if (ch == null) continue;
        if (typeof ch === 'number') { b[r][c] = ch; continue; }
        if (ch === '.' || ch === ' ' || ch === '_') { b[r][c] = EMPTY; continue; }
        b[r][c] = parseInt(ch, 10) || EMPTY;
      }
    }
    return b;
  }

  function countFilled(board) {
    var n = boardSizeOf(board);
    var total = 0;
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) if (board[r][c] !== EMPTY) total++;
    }
    return total;
  }

  function detectFullLines(board, lockedRows) {
    // lockedRows: number of top (sky) rows that are sealed -> not part of rows/columns.
    var n = boardSizeOf(board);
    var lock = Math.min(n, lockedOf(lockedRows));
    var rows = [], cols = [];
    if (lock >= n) return { rows: rows, cols: cols };
    for (var r = lock; r < n; r++) {
      var full = true;
      for (var c = 0; c < n; c++) if (board[r][c] === EMPTY) { full = false; break; }
      if (full) rows.push(r);
    }
    for (var cc = 0; cc < n; cc++) {
      var fullC = true;
      for (var rr = lock; rr < n; rr++) if (board[rr][cc] === EMPTY) { fullC = false; break; }
      if (fullC) cols.push(cc);
    }
    return { rows: rows, cols: cols };
  }

  /* ------------------------------------------------------------------ */
  /* Pieces                                                              */
  /* ------------------------------------------------------------------ */

  function makePiece(shapeId, color) {
    var shape = SHAPES[shapeId];
    if (!shape) throw new Error('Unknown shape: ' + shapeId);
    var cells = shape.cells.map(function (p) { return [p[0], p[1]]; });
    return {
      shapeId: shape.id,
      tier: shape.tier,
      cells: cells,
      w: shape.w,
      h: shape.h,
      color: color,
      bomb: false
    };
  }

  function makeBombPiece() {
    var cells = [];
    for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) cells.push([r, c]);
    return {
      shapeId: 'bomb',
      tier: 'bomb',
      cells: cells,
      w: 3,
      h: 3,
      color: BOMB_COLOR,
      bomb: true
    };
  }

  function canPlace(board, piece, row, col, ice, lockedRows) {
    if (!piece) return false;
    var n = boardSizeOf(board);
    var lock = lockedOf(lockedRows);
    if (piece.bomb) {
      if (row < lock || col < 0 || row + piece.h > n || col + piece.w > n) return false;
      return true;
    }
    for (var i = 0; i < piece.cells.length; i++) {
      var r = row + piece.cells[i][0];
      var c = col + piece.cells[i][1];
      if (r < 0 || c < 0 || r >= n || c >= n) return false;
      if (r < lock) return false;
      if (board[r][c] !== EMPTY) return false;
      if (ice && ice[r][c] > 0) return false;
    }
    return true;
  }

  function findPlacements(board, piece, ice, lockedRows) {
    var out = [];
    if (!piece) return out;
    var n = boardSizeOf(board);
    var lock = lockedOf(lockedRows);
    for (var r = lock; r + piece.h <= n; r++) {
      for (var c = 0; c + piece.w <= n; c++) {
        if (canPlace(board, piece, r, c, ice, lock)) out.push({ row: r, col: c });
      }
    }
    return out;
  }

  function hasAnyPlacement(board, piece, ice, lockedRows) {
    if (!piece) return false;
    var n = boardSizeOf(board);
    var lock = lockedOf(lockedRows);
    for (var r = lock; r + piece.h <= n; r++) {
      for (var c = 0; c + piece.w <= n; c++) {
        if (canPlace(board, piece, r, c, ice, lock)) return true;
      }
    }
    return false;
  }

  function canAnyPlacement(board, tray, ice, lockedRows) {
    for (var i = 0; i < tray.length; i++) {
      if (tray[i] && hasAnyPlacement(board, tray[i], ice, lockedRows)) return true;
    }
    return false;
  }

  /* ------------------------------------------------------------------ */
  /* RNG                                                                 */
  /* ------------------------------------------------------------------ */

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ------------------------------------------------------------------ */
  /* Smart spawn                                                         */
  /* ------------------------------------------------------------------ */

  function computeColorWeights(board, bonus, lockedRows) {
    // 4 colours -> weights. When bonus > 0, colours that already have at least
    // one same-colour orthogonal pair get +15% weight (ENERGY CHAIN bait).
    var weights = [1, 1, 1, 1];
    if (!bonus) return weights;
    var n = boardSizeOf(board);
    var lock = lockedOf(lockedRows);
    var hasPair = [false, false, false, false];
    for (var r = lock; r < n; r++) {
      for (var c = 0; c < n; c++) {
        var col = board[r][c];
        if (col < 1 || col > COLOR_COUNT) continue;
        if (r + 1 < n && board[r + 1][c] === col) hasPair[col - 1] = true;
        if (c + 1 < n && board[r][c + 1] === col) hasPair[col - 1] = true;
      }
    }
    for (var i = 0; i < COLOR_COUNT; i++) {
      if (hasPair[i]) weights[i] = weights[i] * (1 + bonus);
    }
    return weights;
  }

  function weightedIndex(weights, rng) {
    var total = 0, i;
    for (i = 0; i < weights.length; i++) total += weights[i];
    var x = rng() * total;
    for (i = 0; i < weights.length; i++) {
      x -= weights[i];
      if (x < 0) return i;
    }
    return weights.length - 1;
  }

  function pickShape(largeChance, rng) {
    var pool = [];
    var large = rng() < largeChance;
    for (var i = 0; i < SHAPE_LIST.length; i++) {
      var s = SHAPE_LIST[i];
      if (isLargeTier(s) === large) pool.push(s);
    }
    var total = 0;
    for (var j = 0; j < pool.length; j++) total += pool[j].weight;
    var x = rng() * total;
    for (var k = 0; k < pool.length; k++) {
      x -= pool[k].weight;
      if (x < 0) return pool[k];
    }
    return pool[pool.length - 1];
  }

  function randomPiece(state, largeChance, colorWeights) {
    var rng = state.rng;
    var shape = pickShape(largeChance, rng);
    var color = weightedIndex(colorWeights, rng) + 1;
    return makePiece(shape.id, color);
  }

  function generateTray(state) {
    var rules = state.rules;
    var board = state.board;
    var rng = state.rng;
    var n = boardSizeOf(board);
    var lock = lockedOf(state.lockedRows);
    var ice = state.ice || null;
    var filled = countFilled(board) + (ice ? countIce(ice, lock) : 0);
    var usable = Math.max(1, (n - lock) * n);
    var occupancy = filled / usable;
    var high = occupancy >= rules.occupyThresholdHigh;
    var mid = occupancy >= rules.occupyThresholdMid;
    var hard = state.score >= rules.hardModeScore;

    var minPlaceable = 0;
    if (high) minPlaceable = hard ? rules.minPlaceableHard : rules.minPlaceableHigh;
    else if (mid) minPlaceable = hard ? rules.minPlaceableHard : rules.minPlaceableMid;

    var largeChance = high ? rules.largeChanceHigh : (mid ? rules.largeChanceMid : rules.largeChanceNormal);
    var colorWeights = computeColorWeights(board, (mid || high) ? rules.chainColorWeightBonus : 0, lock);

    var pieces = [];
    var i;
    for (i = 0; i < 3; i++) pieces.push(randomPiece(state, largeChance, colorWeights));

    var placeable = pieces.map(function (p) { return hasAnyPlacement(board, p, ice, lock); });
    var placeableCount = 0;
    for (i = 0; i < 3; i++) if (placeable[i]) placeableCount++;

    // Replace non-placeable slots until the guaranteed count is met.
    for (var slot = 2; slot >= 0 && placeableCount < minPlaceable; slot--) {
      if (placeable[slot]) continue;
      for (var attempt = 0; attempt < 60; attempt++) {
        var cand = randomPiece(state, largeChance, colorWeights);
        if (hasAnyPlacement(board, cand, ice, lock)) {
          pieces[slot] = cand;
          placeable[slot] = true;
          placeableCount++;
          break;
        }
      }
    }
    // Last-resort fallback: single cell (always fits while any usable cell is free).
    for (var slot2 = 2; slot2 >= 0 && placeableCount < minPlaceable; slot2--) {
      if (placeable[slot2]) continue;
      var anyEmpty = filled < usable;
      if (!anyEmpty) break;
      var dot = makePiece('dot', weightedIndex(colorWeights, rng) + 1);
      if (!hasAnyPlacement(board, dot, ice, lock)) break;
      pieces[slot2] = dot;
      placeable[slot2] = true;
      placeableCount++;
    }
    return pieces;
  }

  function generatePlayableTray(state) {
    // Tray where at least one piece is guaranteed placeable (used by shuffle / auto-shuffle).
    var ice = state.ice || null;
    var lock = lockedOf(state.lockedRows);
    var tray = null;
    for (var attempt = 0; attempt < 40; attempt++) {
      tray = generateTray(state);
      if (canAnyPlacement(state.board, tray, ice, lock)) return tray;
    }
    // Last resort: every slot becomes a single dot (placeable if any usable empty cell exists).
    var weights = computeColorWeights(state.board, 0, lock);
    var out = [];
    for (var i = 0; i < 3; i++) out.push(makePiece('dot', weightedIndex(weights, state.rng) + 1));
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* ENERGY CHAIN                                                        */
  /* ------------------------------------------------------------------ */

  function findChainGroups(board, sources, minCluster) {
    // Candidate cells: non-empty coloured cells orthogonally adjacent to the
    // cells that just exploded (sources).
    var n = boardSizeOf(board);
    var adj = {};
    var i, d;
    for (i = 0; i < sources.length; i++) {
      for (d = 0; d < 4; d++) {
        var nr = sources[i].r + DIRS4[d][0];
        var nc = sources[i].c + DIRS4[d][1];
        if (nr < 0 || nc < 0 || nr >= n || nc >= n) continue;
        var col = board[nr][nc];
        if (col >= 1 && col <= COLOR_COUNT) adj[nr * n + nc] = true;
      }
    }
    var keys = Object.keys(adj).map(Number);
    if (!keys.length) return [];

    var visited = {};
    var groups = [];
    for (i = 0; i < keys.length; i++) {
      var startKey = keys[i];
      if (visited[startKey]) continue;
      var sr = Math.floor(startKey / n);
      var sc = startKey % n;
      var color = board[sr][sc];
      var stack = [[sr, sc]];
      visited[startKey] = true;
      var group = [];
      while (stack.length) {
        var cur = stack.pop();
        group.push({ r: cur[0], c: cur[1] });
        for (d = 0; d < 4; d++) {
          var r2 = cur[0] + DIRS4[d][0];
          var c2 = cur[1] + DIRS4[d][1];
          if (r2 < 0 || c2 < 0 || r2 >= n || c2 >= n) continue;
          var k2 = r2 * n + c2;
          if (visited[k2]) continue;
          if (board[r2][c2] === color) {
            visited[k2] = true;
            stack.push([r2, c2]);
          }
        }
      }
      if (group.length >= minCluster) groups.push(group);
    }
    groups.sort(function (a, b) {
      var ka = a[0].r * n + a[0].c;
      var kb = b[0].r * n + b[0].c;
      return ka - kb;
    });
    return groups;
  }

  /* ------------------------------------------------------------------ */
  /* State                                                               */
  /* ------------------------------------------------------------------ */

  function mergeRules(rules) {
    var out = {};
    var k;
    for (k in DEFAULT_RULES) out[k] = DEFAULT_RULES[k];
    if (rules) for (k in rules) if (rules[k] !== undefined) out[k] = rules[k];
    if (!Array.isArray(out.comboMultipliers)) out.comboMultipliers = DEFAULT_RULES.comboMultipliers.slice();
    return out;
  }

  function comboMultiplierFor(comboStep, rules) {
    var mults = (rules && rules.comboMultipliers) || DEFAULT_RULES.comboMultipliers;
    if (!comboStep || comboStep <= 0) return 1;
    return mults[Math.min(comboStep, mults.length) - 1];
  }

  function createState(opts) {
    opts = opts || {};
    var rules = mergeRules(opts.rules);
    var seed = opts.seed != null ? opts.seed : ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
    var chDef = null;
    if (opts.chapter !== undefined && opts.chapter !== null) {
      chDef = (typeof opts.chapter === 'object') ? opts.chapter : getChapter(opts.chapter);
    }
    var state = {
      rules: rules,
      mode: chDef ? 'chapter' : 'infinite',
      chapterId: chDef ? chDef.id : 0,
      chapter: chDef,
      boardSize: BOARD_SIZE,
      board: emptyBoard(BOARD_SIZE),
      ice: null,
      lockedRows: 0,
      lockedRowsTotal: 0,
      moves: 0,
      movesTotal: 0,
      expandMeter: 0,
      expandEvery: (chDef && chDef.expandEvery) || 2,
      rowsPerExpand: (chDef && chDef.rowsPerExpand) || 2,
      chapterStats: { lines: 0, chain: 0, colors: [0, 0, 0, 0, 0], iceCleared: 0 },
      chapterCleared: false,
      chapterFailed: false,
      failReason: null,
      continueUsed: false,
      streak: 0,          // v0.5: win streak carried into this chapter
      streakBomb: false,  // v0.5: free 3x3 BONUS BOMB was dropped into the tray
      challenge: !!(chDef && chDef.challenge),                      // v0.6: daily challenge run
      challengeDate: (chDef && chDef.challenge && chDef.date) ? chDef.date : '',
      tray: [null, null, null],
      score: 0,
      best: opts.best || 0,
      comboStep: 0,
      missStreak: 0,
      feverGauge: 0,
      feverTurns: 0,
      reviveUsed: false,
      gameOver: false,
      turnCount: 0,
      stage: 1,
      stageFloor: 0,
      rng: typeof opts.rng === 'function' ? opts.rng : mulberry32(seed)
    };
    if (chDef) {
      var n = (chDef.board || BOARD_SIZE);
      state.boardSize = n;
      state.board = emptyBoard(n);
      state.ice = iceFromCells(n, chDef.ice || [], ICE_HP);
      var lock = Math.max(0, Math.min(n - 4, Math.floor(chDef.lockedTopRows || 0)));
      state.lockedRows = lock;
      state.lockedRowsTotal = lock;
      state.moves = Math.max(1, Math.floor(chDef.moves || 20));
      state.movesTotal = state.moves;
      // v0.6 daily challenge: deterministic pre-filled blocks from the date seed
      if (Array.isArray(chDef.prefill)) {
        for (var pfi = 0; pfi < chDef.prefill.length; pfi++) {
          var pf = chDef.prefill[pfi];
          if (!pf || pf.length < 3) continue;
          var pfr = Number(pf[0]), pfc = Number(pf[1]), pfcol = Number(pf[2]);
          if (pfr >= 0 && pfc >= 0 && pfr < n && pfc < n && pfcol >= 1 && pfcol <= COLOR_COUNT) {
            state.board[pfr][pfc] = pfcol;
          }
        }
      }
    }
    var tray = generateTray(state);
    state.tray[0] = tray[0];
    state.tray[1] = tray[1];
    state.tray[2] = tray[2];
    // v0.5 streak buff: streak >= 2 drops a free gold 3x3 BONUS BOMB in the tray.
    if (chDef) {
      state.streak = Math.max(0, Math.floor(Number(opts.streak) || 0));
      if (streakInfo(state.streak).freeBomb) {
        state.tray[2] = makeBombPiece();
        state.streakBomb = true;
      }
    }
    return state;
  }

  /* ------------------------------------------------------------------ */
  /* Placement + resolution                                              */
  /* ------------------------------------------------------------------ */

  function placeBlock(state, trayIndex, row, col) {
    var board = state.board;
    var n = boardSizeOf(board);
    var ice = state.ice || null;
    var lock = lockedOf(state.lockedRows);
    var isChapter = state.mode === 'chapter' && !!state.chapter;
    if (state.gameOver) return { valid: false, reason: 'game_over' };
    var piece = state.tray[trayIndex];
    if (!piece) return { valid: false, reason: 'empty_slot' };
    if (!canPlace(board, piece, row, col, ice, lock)) return { valid: false, reason: 'cannot_place' };

    var rules = state.rules;
    var preClearBoard = cloneBoard(board);
    var preIce = ice ? cloneLayer(ice) : null;
    var wave0Cells = [];
    var wave0Kind = null;
    var lines = { rows: [], cols: [] };
    var linesCleared = 0;
    var seen0 = {};
    var colorTally = [0, 0, 0, 0, 0];
    var i, r, c;

    if (piece.bomb) {
      wave0Kind = 'bomb';
      for (r = 0; r < piece.h; r++) {
        for (c = 0; c < piece.w; c++) {
          var br = row + r, bc = col + c;
          if (!seen0[br * n + bc]) {
            seen0[br * n + bc] = true;
            wave0Cells.push({ r: br, c: bc });
          }
        }
      }
      for (i = 0; i < wave0Cells.length; i++) {
        var bcol = board[wave0Cells[i].r][wave0Cells[i].c];
        if (bcol >= 1 && bcol <= COLOR_COUNT) colorTally[bcol]++;
        board[wave0Cells[i].r][wave0Cells[i].c] = EMPTY;
      }
      // A drop cannot complete a line after wiping an area, but detect anyway
      // for safety/for combined rules.
      lines = detectFullLines(board, lock);
      linesCleared = lines.rows.length + lines.cols.length;
    } else {
      for (i = 0; i < piece.cells.length; i++) {
        board[row + piece.cells[i][0]][col + piece.cells[i][1]] = piece.color;
      }
      lines = detectFullLines(board, lock);
      linesCleared = lines.rows.length + lines.cols.length;
      if (linesCleared > 0) {
        wave0Kind = 'line';
        for (i = 0; i < lines.rows.length; i++) {
          var rr = lines.rows[i];
          for (c = 0; c < n; c++) {
            var k = rr * n + c;
            if (!seen0[k]) { seen0[k] = true; wave0Cells.push({ r: rr, c: c }); }
          }
        }
        for (i = 0; i < lines.cols.length; i++) {
          var cc = lines.cols[i];
          for (r = lock; r < n; r++) {
            var k2 = r * n + cc;
            if (!seen0[k2]) { seen0[k2] = true; wave0Cells.push({ r: r, c: cc }); }
          }
        }
        for (i = 0; i < wave0Cells.length; i++) {
          var lcol = board[wave0Cells[i].r][wave0Cells[i].c];
          if (lcol >= 1 && lcol <= COLOR_COUNT) colorTally[lcol]++;
          board[wave0Cells[i].r][wave0Cells[i].c] = EMPTY;
        }
      }
    }

    // ---- ENERGY CHAIN: domino detonation, 0.09s apart, max depth 5 --------
    var waves = [];
    if (wave0Cells.length) {
      waves.push({ depth: 0, kind: wave0Kind, cells: wave0Cells });
    }
    var exploded = {};
    for (i = 0; i < wave0Cells.length; i++) exploded[wave0Cells[i].r * n + wave0Cells[i].c] = true;
    var sources = wave0Cells;
    var chainDepth = 0;
    while (sources.length && chainDepth < rules.chainMaxDepth) {
      var groups = findChainGroups(board, sources, rules.chainMinCluster);
      if (!groups.length) break;
      chainDepth++;
      var newCells = [];
      for (i = 0; i < groups.length; i++) {
        for (var j = 0; j < groups[i].length; j++) {
          var cell = groups[i][j];
          var key = cell.r * n + cell.c;
          if (exploded[key]) continue;
          exploded[key] = true;
          newCells.push(cell);
        }
      }
      newCells.sort(function (a, b) { return (a.r - b.r) || (a.c - b.c); });
      for (i = 0; i < newCells.length; i++) {
        var ccol = board[newCells[i].r][newCells[i].c];
        if (ccol >= 1 && ccol <= COLOR_COUNT) colorTally[ccol]++;
        board[newCells[i].r][newCells[i].c] = EMPTY;
      }
      waves.push({ depth: chainDepth, kind: 'chain', cells: newCells });
      sources = newCells;
    }

    // ---- v0.4 ice layer: each exploding wave hits ice in its own cell and on
    // orthogonal neighbours for 1 level (deduped per wave, so a 3x3 blast
    // cracks surrounding ice once). Ice cells in still-locked rows are skipped.
    var iceHits = [];
    var iceBrokenList = [];
    if (ice) {
      for (var wi = 0; wi < waves.length; wi++) {
        var wCells = waves[wi].cells;
        var hitMap = {};
        for (i = 0; i < wCells.length; i++) {
          var wc = wCells[i];
          if (ice[wc.r][wc.c] > 0) hitMap[wc.r * n + wc.c] = { r: wc.r, c: wc.c };
          for (var d = 0; d < 4; d++) {
            var ir = wc.r + DIRS4[d][0], ic = wc.c + DIRS4[d][1];
            if (ir < lock || ir >= n || ic < 0 || ic >= n) continue;
            if (ice[ir][ic] > 0) hitMap[ir * n + ic] = { r: ir, c: ic };
          }
        }
        var hitKeys = Object.keys(hitMap);
        var waveHits = [];
        for (var hk = 0; hk < hitKeys.length; hk++) {
          var hcell = hitMap[hitKeys[hk]];
          var before = ice[hcell.r][hcell.c];
          var after = Math.max(0, before - 1);
          ice[hcell.r][hcell.c] = after;
          var isBroken = after === 0;
          var hitRec = { r: hcell.r, c: hcell.c, from: before, to: after, broken: isBroken, wave: wi };
          iceHits.push(hitRec);
          waveHits.push({ r: hcell.r, c: hcell.c, from: before, to: after, broken: isBroken });
          if (isBroken) iceBrokenList.push({ r: hcell.r, c: hcell.c });
        }
        if (waveHits.length) waves[wi].iceHits = waveHits;
        if (waveHits.length) waves[wi].iceBroken = iceBrokenList.length;
      }
    }

    // ---- Scoring inputs ---------------------------------------------------
    var clearedCells = wave0Cells.length;
    for (i = 1; i < waves.length; i++) clearedCells += waves[i].cells.length;
    var chainCount = clearedCells - wave0Cells.length;
    var directCells = wave0Cells.length;

    // ---- COMBO ------------------------------------------------------------
    var comboStepBefore = state.comboStep;
    var comboStep = state.comboStep;
    var missStreak = state.missStreak;
    if (linesCleared > 0) {
      comboStep += 1;
      missStreak = 0;
    } else {
      missStreak += 1;
      if (missStreak >= rules.comboResetAfterMisses) { comboStep = 0; missStreak = 0; }
    }
    var comboMultiplier = comboMultiplierFor(comboStep, rules);

    // ---- FEVER --------------------------------------------------------------
    var feverActive = state.feverTurns > 0;
    var feverActivated = false;
    var feverEnded = false;
    var feverGauge = state.feverGauge;
    if (!feverActive && clearedCells > 0) {
      var gain = directCells * rules.feverGainPerLineCell
        + chainCount * rules.feverGainPerChainCell
        + (linesCleared >= 2 ? rules.feverGainPerMultiLine : 0);
      feverGauge = Math.min(rules.feverMax, feverGauge + gain);
      if (feverGauge >= rules.feverMax) {
        feverGauge = 0;
        state.feverTurns = rules.feverTurns;
        feverActive = true;
        feverActivated = true;
      }
    }

    // ---- Final score ---------------------------------------------------------
    var base = rules.scorePerCell * clearedCells;
    var lineBonus = linesCleared >= 2 ? linesCleared * linesCleared * rules.lineBonusSquare : 0;
    var chainBonus = chainCount * rules.chainBonusPerCell;
    var rawScore = base + lineBonus + chainBonus;
    var feverMultiplier = feverActive ? rules.feverMultiplier : 1;
    var multTotal = comboMultiplier * feverMultiplier;
    var scoreGained = rawScore * multTotal;

    var waveCoinsTotal = 0;
    for (i = 0; i < waves.length; i++) {
      var wv = waves[i];
      var waveRaw = wv.depth === 0
        ? (rules.scorePerCell * wv.cells.length + lineBonus)
        : (rules.scorePerCell + rules.chainBonusPerCell) * wv.cells.length;
      wv.rawPoints = waveRaw;
      wv.points = waveRaw * multTotal;
      // v0.3 coin economy: line / chain waves pay out coins as they detonate
      var wvCoins = 0;
      if (wv.depth === 0) {
        if (wv.kind === 'line' && linesCleared > 0) wvCoins = linesCleared * COIN_RULES.perLine;
        else if (wv.kind === 'bomb') wvCoins = COIN_RULES.perBomb;
      } else {
        wvCoins = COIN_RULES.perChainWave;
      }
      wv.coins = wvCoins;
      waveCoinsTotal += wvCoins;
    }

    // ---- Apply state -----------------------------------------------------------
    var scoreBefore = state.score;
    var stageBefore = state.stage || 1;
    var stageFloorBefore = state.stageFloor || 0;
    state.comboStep = comboStep;
    state.missStreak = missStreak;
    state.feverGauge = feverGauge;
    state.score += scoreGained;
    state.turnCount += 1;

    // ---- STAGE goal progression (v0.2, infinite mode only) -------------------
    var stagesCleared = [];
    var stageBonus = 0;
    var stageCoins = 0;
    var stageGuard = 0;
    if (!isChapter) {
      while (state.score >= stageTargetFor(state.stage || 1, rules) && stageGuard < 60) {
        stageGuard++;
        var clearedStage = state.stage || 1;
        var clearedTarget = stageTargetFor(clearedStage, rules);
        var clearedBonus = (rules.stageBonusPerStage || 0) * clearedStage;
        stagesCleared.push({ stage: clearedStage, target: clearedTarget, bonus: clearedBonus });
        state.stageFloor = clearedTarget;
        state.stage = clearedStage + 1;
        state.score += clearedBonus;
        stageBonus += clearedBonus;
        stageCoins += COIN_RULES.stageClearPerStage * clearedStage;
      }
    }
    state.tray[trayIndex] = null;

    // FEVER bonus: grant one 3x3 MEGA BOMB into the empty slot (the slot just used).
    var bombGranted = false;
    if (feverActivated) {
      for (i = 0; i < state.tray.length; i++) {
        if (state.tray[i] === null) {
          state.tray[i] = makeBombPiece();
          bombGranted = true;
          break;
        }
      }
      if (!bombGranted) {
        // Defensive: no empty slot (should not happen — the placed slot was just cleared).
        state.tray.push(makeBombPiece());
        bombGranted = true;
      }
    }

    if (feverActive) {
      state.feverTurns = Math.max(0, state.feverTurns - 1);
      if (state.feverTurns === 0) feverEnded = true;
    }

    // ---- Tray refill --------------------------------------------------------------
    var trayRefilled = false;
    var allEmpty = true;
    for (i = 0; i < state.tray.length; i++) if (state.tray[i]) allEmpty = false;
    if (allEmpty) {
      var newTray = generateTray(state);
      for (i = 0; i < newTray.length; i++) state.tray[i] = newTray[i];
      trayRefilled = true;
    }

    // ---- v0.4 chapter mode: MOVES, objectives, expanding grid, fail ------------
    var lockedRowsBefore = lock;
    var expansions = [];
    var expandCoins = 0;
    var chapterComplete = false;
    var chapterFailed = false;
    var starsEarned = 0;
    var autoShuffled = false;
    var objectives = null;
    var gameOver = false;

    if (isChapter) {
      var cs = state.chapterStats || (state.chapterStats = { lines: 0, chain: 0, colors: [0, 0, 0, 0, 0], iceCleared: 0 });
      cs.lines += linesCleared;
      cs.chain += chainDepth;
      for (i = 1; i <= COLOR_COUNT; i++) cs.colors[i] += colorTally[i];
      cs.iceCleared += iceBrokenList.length;
      state.moves = Math.max(0, (state.moves || 0) - 1);

      // --- Expanding grid: line clear / chain wave / FEVER break locked sky rows ---
      var pts = linesCleared + chainDepth + (feverActivated ? 2 : 0);
      state.expandMeter = (state.expandMeter || 0) + pts;
      var every = Math.max(1, state.expandEvery || 2);
      var perExpand = Math.max(1, state.rowsPerExpand || 2);
      var expGuard = 0;
      while (state.lockedRows > 0 && state.expandMeter >= every && expGuard < 16) {
        expGuard++;
        state.expandMeter -= every;
        var fromLocked = state.lockedRows;
        var rowsN = Math.min(perExpand, state.lockedRows);
        state.lockedRows -= rowsN;
        var unlockedRows = [];
        for (i = state.lockedRows; i < fromLocked; i++) unlockedRows.push(i);
        expansions.push({ fromLocked: fromLocked, lockedRows: state.lockedRows, rows: rowsN, unlockedRows: unlockedRows });
        expandCoins += COIN_RULES.perExpandRow * rowsN;
      }

      objectives = chapterObjectives(state);
      var allDone = true;
      for (i = 0; i < objectives.length; i++) if (!objectives[i].done) allDone = false;
      if (allDone) {
        chapterComplete = true;
        state.chapterCleared = true;
        state.chapterFailed = false;
        state.gameOver = false;
        starsEarned = chapterStars(state.chapter, state.moves);
      } else if (state.moves <= 0) {
        chapterFailed = true;
        state.chapterFailed = true;
        state.failReason = 'moves';
        state.gameOver = true;
        gameOver = true;
      } else if (!canAnyPlacement(state.board, state.tray, state.ice, state.lockedRows)) {
        // auto-reshuffle a blocked tray so a chapter never dead-ends
        var freshTray = generatePlayableTray(state);
        if (canAnyPlacement(state.board, freshTray, state.ice, state.lockedRows)) {
          for (i = 0; i < 3; i++) state.tray[i] = freshTray[i];
          autoShuffled = true;
        } else {
          chapterFailed = true;
          state.chapterFailed = true;
          state.failReason = 'blocked';
          state.gameOver = true;
          gameOver = true;
        }
      }
    } else {
      var anyPlaceable = canAnyPlacement(state.board, state.tray, ice, lock);
      if (!anyPlaceable) {
        state.gameOver = true;
        gameOver = true;
      }
    }

    var placedCells = [];
    if (!piece.bomb) {
      for (i = 0; i < piece.cells.length; i++) {
        placedCells.push({ r: row + piece.cells[i][0], c: col + piece.cells[i][1], color: piece.color });
      }
    }

    return {
      valid: true,
      trayIndex: trayIndex,
      piece: piece,
      row: row,
      col: col,
      placedCells: placedCells,
      preClearBoard: preClearBoard,
      preIce: preIce,
      board: state.board,
      lines: lines,
      linesCleared: linesCleared,
      wave0Kind: wave0Kind,
      waves: waves,
      chainDepth: chainDepth,
      chainCount: chainCount,
      clearedCells: clearedCells,
      directCells: directCells,
      colorTally: colorTally,
      iceHits: iceHits,
      iceBroken: iceBrokenList.length,
      iceBrokenCells: iceBrokenList,
      base: base,
      lineBonus: lineBonus,
      chainBonus: chainBonus,
      rawScore: rawScore,
      comboStepBefore: comboStepBefore,
      comboStep: comboStep,
      comboMultiplier: comboMultiplier,
      feverActive: feverActive,
      feverActivated: feverActivated,
      feverMultiplier: feverMultiplier,
      feverEnded: feverEnded,
      feverGauge: state.feverGauge,
      feverTurns: state.feverTurns,
      bombGranted: bombGranted,
      scoreGained: scoreGained,
      scoreBefore: scoreBefore,
      totalScore: state.score,
      stageBefore: stageBefore,
      stageFloorBefore: stageFloorBefore,
      stage: state.stage || 1,
      stageFloor: state.stageFloor || 0,
      stagesCleared: stagesCleared,
      stageBonus: stageBonus,
      stageCleared: stagesCleared.length > 0,
      stageCoins: stageCoins,
      // v0.4 chapter results
      chapter: isChapter,
      chapterComplete: chapterComplete,
      chapterFailed: chapterFailed,
      chapterObjectives: objectives,
      stars: starsEarned,
      movesLeft: state.moves || 0,
      lockedRowsBefore: lockedRowsBefore,
      lockedRows: state.lockedRows || 0,
      expansions: expansions,
      expanded: expansions.length > 0,
      expandCoins: expandCoins,
      autoShuffled: autoShuffled,
      failReason: state.failReason || null,
      coinBreakdown: {
        waves: waveCoinsTotal,
        lines: waves.length ? (waves[0].kind === 'line' ? linesCleared * COIN_RULES.perLine : (waves[0].kind === 'bomb' ? COIN_RULES.perBomb : 0)) : 0,
        chain: chainDepth * COIN_RULES.perChainWave,
        stage: stageCoins,
        total: waveCoinsTotal + stageCoins + expandCoins
      },
      coinsEarned: waveCoinsTotal + stageCoins + expandCoins,
      trayRefilled: trayRefilled,
      gameOver: gameOver,
      turnCount: state.turnCount
    };
  }

  /* ------------------------------------------------------------------ */
  /* STAGE goals (v0.2)                                                   */
  /* ------------------------------------------------------------------ */

  function stageTargetFor(stage, rules) {
    rules = rules || DEFAULT_RULES;
    var targets = (rules && rules.stageTargets) || DEFAULT_RULES.stageTargets;
    if (!targets || !targets.length) return 1000 * stage;
    var n = Math.max(1, stage || 1);
    if (n <= targets.length) return targets[n - 1];
    var last = targets[targets.length - 1];
    var step = targets.length >= 2 ? (targets[targets.length - 1] - targets[targets.length - 2]) : last;
    return last + (n - targets.length) * step;
  }

  function stageProgress(state, rules) {
    rules = rules || (state && state.rules) || DEFAULT_RULES;
    var stage = (state && state.stage) || 1;
    var floor = (state && state.stageFloor) || 0;
    var target = stageTargetFor(stage, rules);
    var score = state ? state.score : 0;
    var span = Math.max(1, target - floor);
    var pct = Math.max(0, Math.min(100, ((score - floor) / span) * 100));
    return { stage: stage, floor: floor, target: target, score: score, pct: pct };
  }

  /* ------------------------------------------------------------------ */
  /* v0.4 — Chapter mode: objectives, stars, boosters, expanding grid     */
  /* ------------------------------------------------------------------ */

  var OBJ_META = {
    score: { icon: '⭐', label: '점수' },
    lines: { icon: '💥', label: '줄' },
    chain: { icon: '🔗', label: '연쇄' },
    color: { icon: '🎯', label: '색' },
    ice: { icon: '🧊', label: '얼음' }
  };

  function objectiveValue(state, obj) {
    var cs = (state && state.chapterStats) || {};
    if (obj.type === 'score') return state.score || 0;
    if (obj.type === 'lines') return cs.lines || 0;
    if (obj.type === 'chain') return cs.chain || 0;
    if (obj.type === 'ice') return cs.iceCleared || 0;
    if (obj.type === 'color') return (cs.colors && cs.colors[obj.color]) || 0;
    return 0;
  }

  function objectiveLabel(o) {
    if (o.type === 'score') return '점수 ' + formatInt(o.target);
    if (o.type === 'lines') return '줄 ' + o.target + '개';
    if (o.type === 'chain') return '연쇄 ' + o.target + '회';
    if (o.type === 'ice') return '얼음 ' + o.target + '칸';
    if (o.type === 'color') return (COLOR_NAMES[o.color] || ('색' + o.color)) + ' ' + o.target + '개';
    return '';
  }

  function chapterObjectives(state) {
    var out = [];
    var def = state && state.chapter;
    if (!def) return out;
    var objs = def.objectives || [];
    for (var i = 0; i < objs.length; i++) {
      var o = objs[i];
      var v = objectiveValue(state, o);
      var target = Math.max(1, o.target || 1);
      out.push({
        type: o.type, color: o.color || 0, target: target,
        value: Math.min(v, target), raw: v, done: v >= target,
        pct: Math.max(0, Math.min(100, (v / target) * 100)),
        icon: (OBJ_META[o.type] || {}).icon || '●',
        label: objectiveLabel(o)
      });
    }
    return out;
  }

  function chapterStars(chapter, movesLeft) {
    // 3 stars: 35%+ of the MOVES budget left, 2 stars: 15%+, else 1 star.
    var total = (chapter && chapter.moves) || 20;
    var left = Math.max(0, Number(movesLeft) || 0);
    var t3 = Math.max(1, Math.ceil(total * 0.35));
    var t2 = Math.max(1, Math.ceil(total * 0.15));
    if (left >= t3) return 3;
    if (left >= t2) return 2;
    return 1;
  }

  // Exactly 3 booster items. target: true -> arm then tap a board cell.
  var BOOSTERS = [
    { id: 'hammer', icon: '🔨', name: '해머', price: 60, free: 2, target: true, desc: '아무 블록·얼음 1칸 즉시 파괴' },
    { id: 'bomb', icon: '💣', name: '폭탄', price: 90, free: 1, target: true, desc: '아무 칸 3×3 폭발 · 얼음 1단계 파쇄' },
    { id: 'shuffle', icon: '🔄', name: '셔플', price: 40, free: 2, target: false, desc: '트레이 블록 3개 즉시 새 블록으로 교체' }
  ];

  function findBooster(id) {
    for (var i = 0; i < BOOSTERS.length; i++) if (BOOSTERS[i].id === id) return BOOSTERS[i];
    return null;
  }

  function defaultItems() {
    var items = {};
    for (var i = 0; i < BOOSTERS.length; i++) items[BOOSTERS[i].id] = BOOSTERS[i].free;
    return items;
  }

  function itemCount(profile, id) {
    return (profile && profile.items && typeof profile.items[id] === 'number') ? profile.items[id] : 0;
  }

  function addItem(profile, id, n) {
    if (!profile || !findBooster(id)) return 0;
    if (!profile.items) profile.items = defaultItems();
    profile.items[id] = Math.max(0, (itemCount(profile, id) || 0) + Math.floor(Number(n) || 0));
    return profile.items[id];
  }

  function consumeItem(profile, id) {
    if (!profile || !findBooster(id)) return { ok: false, reason: 'unknown_item', count: 0 };
    if (itemCount(profile, id) <= 0) return { ok: false, reason: 'empty', count: 0 };
    profile.items[id] = itemCount(profile, id) - 1;
    return { ok: true, count: profile.items[id] };
  }

  function buyBooster(profile, id) {
    var b = findBooster(id);
    if (!b) return { ok: false, reason: 'unknown_item', booster: null };
    if ((profile.coins || 0) < b.price) {
      return { ok: false, reason: 'insufficient', booster: b, missing: b.price - (profile.coins || 0) };
    }
    profile.coins = (profile.coins || 0) - b.price;
    if (!profile.items) profile.items = defaultItems();
    profile.items[id] = itemCount(profile, id) + 1;
    return { ok: true, reason: 'bought', booster: b, count: profile.items[id], spent: b.price };
  }

  /* ------------------------- chapter progress --------------------------- */

  function chapterClearedInfo(profile, id) {
    if (!profile || !profile.chapters) return null;
    return profile.chapters[String(id)] || null;
  }

  function isChapterUnlocked(profile, id) {
    var n = Number(id) || 1;
    if (n <= 1) return true;
    if (!getChapter(n)) return false;
    return !!chapterClearedInfo(profile, n - 1);
  }

  function nextChapterToPlay(profile) {
    var total = CHAPTERS.length || 1;
    for (var i = 1; i <= total; i++) {
      if (isChapterUnlocked(profile, i) && !chapterClearedInfo(profile, i)) return i;
    }
    // every chapter cleared: PLAY replays the final chapter
    return CHAPTERS.length ? CHAPTERS[CHAPTERS.length - 1].id : 1;
  }

  function totalChaptersCleared(profile) {
    var count = 0;
    if (!profile || !profile.chapters) return 0;
    for (var i = 0; i < CHAPTERS.length; i++) if (chapterClearedInfo(profile, CHAPTERS[i].id)) count++;
    return count;
  }

  function applyChapterClear(profile, chapterId, info) {
    // Records the clear + pays the reward. First clear: full coin reward + first-clear
    // items; repeat clear: half coins, no items. Star count keeps the best.
    info = info || {};
    var ch = getChapter(chapterId);
    if (!profile || !ch) return { ok: false, reason: 'unknown_chapter', coins: 0, items: {}, first: false };
    if (!profile.chapters) profile.chapters = {};
    var key = String(ch.id);
    var prev = profile.chapters[key] || null;
    var first = !prev;
    var stars = Math.max(1, Math.min(3, Math.floor(Number(info.stars) || 1)));
    var movesLeft = Math.max(0, Math.floor(Number(info.movesLeft) || 0));
    var score = Math.max(0, Math.floor(Number(info.score) || 0));
    profile.chapters[key] = {
      stars: prev ? Math.max(prev.stars || 0, stars) : stars,
      bestMovesLeft: prev ? Math.max(prev.bestMovesLeft || 0, movesLeft) : movesLeft,
      bestScore: prev ? Math.max(prev.bestScore || 0, score) : score,
      clears: (prev ? (prev.clears || 0) : 0) + 1
    };
    var baseReward = ch.reward || 0;
    var coins = first ? baseReward : Math.floor(baseReward / 2);
    if (coins > 0) addCoins(profile, coins);
    var granted = {};
    if (first && ch.items) {
      for (var id in ch.items) {
        if (!Object.prototype.hasOwnProperty.call(ch.items, id)) continue;
        var n = Math.floor(Number(ch.items[id]) || 0);
        if (n > 0 && findBooster(id)) {
          addItem(profile, id, n);
          granted[id] = n;
        }
      }
    }
    return { ok: true, first: first, coins: coins, items: granted, stars: profile.chapters[key].stars, record: profile.chapters[key] };
  }

  /* ------------------------------------------------------------------ */
  /* v0.5 — WIN STREAK · CLUTCH CLEAR · treasure chest                    */
  /* ------------------------------------------------------------------ */

  var STREAK_RULES = {
    bombAt: 2,          // streak >= 2 -> next chapter starts with a free 3x3 BONUS BOMB
    coinBonusAt: 3,     // streak >= 3 -> clear coin reward +25%
    coinBonusPct: 25,
    clutchMovesMin: 1,  // CLUTCH CLEAR when 1..2 MOVES are left at the moment of the clear
    clutchMovesMax: 2,
    clutchCoins: 20
  };

  function streakInfo(streak) {
    var s = Math.max(0, Math.floor(Number(streak) || 0));
    return {
      streak: s,
      active: s >= 1,
      freeBomb: s >= STREAK_RULES.bombAt,
      coinBonusPct: s >= STREAK_RULES.coinBonusAt ? STREAK_RULES.coinBonusPct : 0,
      label: s >= 1 ? ('\ud83d\udd25 ' + s + '\uc5f0\uc2b9') : ''
    };
  }

  function bumpStreak(profile) {
    if (!profile) return 0;
    profile.streak = Math.max(0, Math.floor(Number(profile.streak) || 0)) + 1;
    if (profile.streak > (Number(profile.bestStreak) || 0)) profile.bestStreak = profile.streak;
    return profile.streak;
  }

  function resetStreak(profile) {
    if (!profile) return 0;
    profile.streak = 0;
    return 0;
  }

  function isClutchClear(movesLeft) {
    var m = Math.floor(Number(movesLeft) || 0);
    return m >= STREAK_RULES.clutchMovesMin && m <= STREAK_RULES.clutchMovesMax;
  }

  function grantStreakBomb(state) {
    // v0.5 streak buff: streak >= 2 drops a free gold 3x3 BONUS BOMB in the
    // last tray slot (once per chapter start).
    if (!state || state.mode !== 'chapter' || !state.chapter) return { granted: false, reason: 'not_chapter' };
    var info = streakInfo(state.streak);
    if (!info.freeBomb) return { granted: false, reason: 'no_streak' };
    if (state.streakBomb) return { granted: false, reason: 'already_granted' };
    state.tray[2] = makeBombPiece();
    state.streakBomb = true;
    return { granted: true, slot: 2, streak: state.streak, piece: state.tray[2] };
  }

  function finishChapterClear(profile, chapterId, info) {
    // v0.5 chapter clear wrapper: bumps the WIN STREAK, pays the v0.4 base
    // reward through applyChapterClear, then adds the streak (+25% at 3+) and
    // CLUTCH CLEAR (+20 at 1-2 MOVES left) coin bonuses.
    info = info || {};
    var ch = getChapter(chapterId);
    if (!profile || !ch) return { ok: false, reason: 'unknown_chapter', coins: 0, items: {}, first: false, streak: 0, streakBonusCoins: 0, coinBonusPct: 0, clutch: false, clutchCoins: 0 };
    var movesLeft = Math.max(0, Math.floor(Number(info.movesLeft) || 0));
    var streak = bumpStreak(profile);
    var si = streakInfo(streak);
    var base = applyChapterClear(profile, chapterId, { stars: info.stars, movesLeft: info.movesLeft, score: info.score });
    if (!base.ok) return base;
    var baseCoins = base.coins;
    var streakBonusCoins = si.coinBonusPct ? Math.floor(baseCoins * si.coinBonusPct / 100) : 0;
    var clutch = isClutchClear(movesLeft);
    var clutchCoins = clutch ? STREAK_RULES.clutchCoins : 0;
    var bonus = streakBonusCoins + clutchCoins;
    if (bonus > 0) addCoins(profile, bonus);
    base.baseCoins = baseCoins;
    base.coins = baseCoins + bonus;
    base.streak = streak;
    base.bestStreak = profile.bestStreak || streak;
    base.coinBonusPct = si.coinBonusPct;
    base.streakBonusCoins = streakBonusCoins;
    base.clutch = clutch;
    base.clutchCoins = clutchCoins;
    base.freeBombNext = si.freeBomb; // this streak already grants a bombing next chapter
    return base;
  }

  // v0.5 treasure chest: 3-pick-1 weighted reward pool. Weights are out of 100
  // so each weight is also the exact probability displayed to the player.
  var CHEST_POOL = [
    { id: 'coin50',  icon: '\ud83d\udcb0', label: '+50 \ucf54\uc778',              short: '+50',        kind: 'coins',  amount: 50,  weight: 30, rarity: 'common',  tag: '\ud765\ud568' },
    { id: 'hammer',  icon: '\ud83d\udd28', label: '\ubb34\ub8cc \ud574\uba38 \u00d71',      short: '\ud574\uba38',      kind: 'item',   item: 'hammer',  amount: 1, weight: 15, rarity: 'common',  tag: '\ud765\ud568' },
    { id: 'shuffle', icon: '\ud83d\udd04', label: '\ubb34\ub8cc \uc154\ud50c \u00d71',      short: '\uc154\ud50c',      kind: 'item',   item: 'shuffle', amount: 1, weight: 15, rarity: 'common',  tag: '\ud765\ud568' },
    { id: 'bomb',    icon: '\ud83d\udca3', label: '\ubb34\ub8cc \ud3ed\ud0c4 \u00d71',      short: '\ud3ed\ud0c4',      kind: 'item',   item: 'bomb',    amount: 1, weight: 13, rarity: 'rare',    tag: '\ub808\uc5b4' },
    { id: 'double',  icon: '\u2728', label: '\ucf54\uc778 2\ubc30! (\ud074\ub9ac\uc5b4 \ubcf4\uc0c1\u00d72)', short: '\ucf54\uc778 2\ubc30',   kind: 'double', amount: 0,  weight: 19, rarity: 'rare',    tag: '\ub808\uc5b4' },
    { id: 'jackpot', icon: '\ud83c\udfc6', label: 'JACKPOT +200 \ucf54\uc778!',      short: 'JACKPOT',    kind: 'coins',  amount: 200, weight: 8,  rarity: 'jackpot', tag: '\ud76c\uadc0' }
  ];
  var CHEST_TOTAL_WEIGHT = 100;
  (function () {
    var sum = 0;
    for (var i = 0; i < CHEST_POOL.length; i++) sum += CHEST_POOL[i].weight;
    CHEST_TOTAL_WEIGHT = sum;
  })();

  function chestPool() {
    var out = [];
    for (var i = 0; i < CHEST_POOL.length; i++) {
      var r = CHEST_POOL[i];
      out.push({
        id: r.id, icon: r.icon, label: r.label, short: r.short, kind: r.kind, item: r.item || null,
        amount: r.amount, weight: r.weight, rarity: r.rarity, tag: r.tag,
        pct: Math.round((r.weight / CHEST_TOTAL_WEIGHT) * 1000) / 10
      });
    }
    return out;
  }

  function findChestReward(id) {
    for (var i = 0; i < CHEST_POOL.length; i++) if (CHEST_POOL[i].id === id) return CHEST_POOL[i];
    return null;
  }

  function rollChestReward(rng) {
    var draw = (typeof rng === 'function') ? rng() : Math.random();
    if (!(draw >= 0 && draw < 1)) draw = 0;
    var x = draw * CHEST_TOTAL_WEIGHT;
    var picked = CHEST_POOL[CHEST_POOL.length - 1];
    for (var i = 0; i < CHEST_POOL.length; i++) {
      x -= CHEST_POOL[i].weight;
      if (x < 0) { picked = CHEST_POOL[i]; break; }
    }
    return {
      id: picked.id, icon: picked.icon, label: picked.label, short: picked.short, kind: picked.kind,
      item: picked.item || null, amount: picked.amount, weight: picked.weight, rarity: picked.rarity,
      tag: picked.tag, pct: Math.round((picked.weight / CHEST_TOTAL_WEIGHT) * 1000) / 10, roll: draw
    };
  }

  function rollChests(rng, count) {
    var n = Math.max(1, Math.floor(Number(count) || 3));
    var out = [];
    for (var i = 0; i < n; i++) out.push(rollChestReward(rng));
    return out;
  }

  function applyChestReward(profile, reward, opts) {
    // Applies the chosen chest reward to the wallet / items immediately.
    // opts.clearCoins = the chapter's base clear coins (for the 'double' reward).
    if (!profile || !reward || !findChestReward(reward.id)) return { ok: false, reason: 'invalid', coins: 0, items: {} };
    opts = opts || {};
    if (!profile.totals) profile.totals = { coinsEarned: 0, chestsOpened: 0, jackpots: 0 };
    var coins = 0, items = {}, label = reward.label;
    if (reward.kind === 'coins') {
      coins = Math.max(0, Math.floor(Number(reward.amount) || 0));
      if (coins > 0) addCoins(profile, coins);
    } else if (reward.kind === 'item' && findBooster(reward.item)) {
      var n = Math.max(0, Math.floor(Number(reward.amount) || 0));
      if (n > 0) { addItem(profile, reward.item, n); items[reward.item] = n; }
    } else if (reward.kind === 'double') {
      coins = Math.max(0, Math.floor(Number(opts.clearCoins) || 0));
      if (coins > 0) addCoins(profile, coins);
      label = '\ucf54\uc778 2\ubc30! +' + coins + ' \ucf54\uc778';
    }
    profile.totals.chestsOpened = Math.floor(profile.totals.chestsOpened || 0) + 1;
    if (reward.id === 'jackpot') profile.totals.jackpots = Math.floor(profile.totals.jackpots || 0) + 1;
    return {
      ok: true, id: reward.id, icon: reward.icon, kind: reward.kind, rarity: reward.rarity,
      coins: coins, items: items, label: label,
      jackpot: reward.id === 'jackpot', doubled: reward.kind === 'double'
    };
  }

  /* --------------------------- boosters --------------------------------- */

  function finalizeBooster(state, effect) {
    var out = { chapterComplete: false, chapterFailed: false, objectives: null, stars: 0, autoShuffled: false, failReason: null };
    if (state.mode === 'chapter' && state.chapter) {
      var cs = state.chapterStats || (state.chapterStats = { lines: 0, chain: 0, colors: [0, 0, 0, 0, 0], iceCleared: 0 });
      if (effect) {
        if (effect.colors) {
          for (var ci = 1; ci <= COLOR_COUNT; ci++) cs.colors[ci] += (effect.colors[ci] || 0);
        }
        if (effect.iceBroken) cs.iceCleared += effect.iceBroken;
        if (effect.lines) cs.lines += effect.lines;
        if (effect.chain) cs.chain += effect.chain;
      }
      var objectives = chapterObjectives(state);
      out.objectives = objectives;
      var allDone = true;
      for (var i = 0; i < objectives.length; i++) if (!objectives[i].done) allDone = false;
      if (allDone) {
        state.chapterCleared = true;
        state.chapterFailed = false;
        state.gameOver = false;
        out.chapterComplete = true;
        out.stars = chapterStars(state.chapter, state.moves || 0);
      } else if ((state.moves || 0) <= 0) {
        state.chapterFailed = true;
        state.failReason = 'moves';
        state.gameOver = true;
        out.chapterFailed = true;
        out.failReason = 'moves';
      } else if (!canAnyPlacement(state.board, state.tray, state.ice, state.lockedRows)) {
        var fresh = generatePlayableTray(state);
        if (canAnyPlacement(state.board, fresh, state.ice, state.lockedRows)) {
          for (var s = 0; s < 3; s++) state.tray[s] = fresh[s];
          out.autoShuffled = true;
        } else {
          state.chapterFailed = true;
          state.failReason = 'blocked';
          state.gameOver = true;
          out.chapterFailed = true;
          out.failReason = 'blocked';
        }
      }
    }
    return out;
  }

  function useHammer(state, r, c) {
    // 🔨 Hammer: instantly destroys one block or one ice cell (full ice layer).
    // Never costs a MOVES turn.
    if (!state || state.gameOver) return { valid: false, reason: 'game_over' };
    var board = state.board;
    var n = boardSizeOf(board);
    var lock = lockedOf(state.lockedRows);
    if (r < lock || r >= n || c < 0 || c >= n) return { valid: false, reason: 'out_of_bounds' };
    var ice = state.ice || null;
    var hasIce = !!(ice && ice[r][c] > 0);
    var col = board[r][c];
    var hasBlock = col >= 1 && col <= COLOR_COUNT;
    if (!hasIce && !hasBlock) return { valid: false, reason: 'empty_cell' };
    var iceBefore = hasIce ? ice[r][c] : 0;
    if (hasIce) ice[r][c] = 0;
    if (hasBlock) board[r][c] = EMPTY;
    var scoreGained = hasBlock ? (state.rules && state.rules.scorePerCell ? state.rules.scorePerCell : 10) : 0;
    state.score += scoreGained;
    var colors = [0, 0, 0, 0, 0];
    if (hasBlock) colors[col] = 1;
    var fin = finalizeBooster(state, { colors: colors, iceBroken: hasIce ? 1 : 0 });
    return {
      valid: true, booster: 'hammer', r: r, c: c,
      clearedCell: hasBlock ? { r: r, c: c, color: col } : null,
      iceHit: hasIce ? { r: r, c: c, from: iceBefore, to: 0, broken: true } : null,
      iceBroken: hasIce ? 1 : 0,
      scoreGained: scoreGained,
      chapterComplete: fin.chapterComplete, chapterFailed: fin.chapterFailed,
      objectives: fin.objectives, stars: fin.stars, autoShuffled: fin.autoShuffled, failReason: fin.failReason
    };
  }

  function useBomb(state, r, c) {
    // 💣 Booster bomb: 3x3 explosion centred on (r, c) (clipped to usable area).
    // Ice inside the area loses exactly 1 level. Never costs a MOVES turn.
    if (!state || state.gameOver) return { valid: false, reason: 'game_over' };
    var board = state.board;
    var n = boardSizeOf(board);
    var lock = lockedOf(state.lockedRows);
    if (r < lock || r >= n || c < 0 || c >= n) return { valid: false, reason: 'out_of_bounds' };
    var ice = state.ice || null;
    var minR = Math.max(lock, r - 1), maxR = Math.min(n - 1, r + 1);
    var minC = Math.max(0, c - 1), maxC = Math.min(n - 1, c + 1);
    var cells = [];
    var colors = [0, 0, 0, 0, 0];
    var iceHits = [];
    var iceBroken = 0;
    for (var rr = minR; rr <= maxR; rr++) {
      for (var cc = minC; cc <= maxC; cc++) {
        var v = board[rr][cc];
        if (v >= 1 && v <= COLOR_COUNT) { colors[v]++; cells.push({ r: rr, c: cc, color: v }); board[rr][cc] = EMPTY; }
        else if (v !== EMPTY) board[rr][cc] = EMPTY;
        if (ice && ice[rr][cc] > 0) {
          var before = ice[rr][cc];
          ice[rr][cc] = Math.max(0, before - 1);
          var broken = ice[rr][cc] === 0;
          if (broken) iceBroken++;
          iceHits.push({ r: rr, c: cc, from: before, to: ice[rr][cc], broken: broken });
        }
      }
    }
    var clearedN = cells.length;
    var scoreGained = clearedN * (state.rules && state.rules.scorePerCell ? state.rules.scorePerCell : 10);
    state.score += scoreGained;
    var fin = finalizeBooster(state, { colors: colors, iceBroken: iceBroken });
    return {
      valid: true, booster: 'bomb', r: r, c: c,
      area: { row: minR, col: minC, rows: maxR - minR + 1, cols: maxC - minC + 1 },
      cells: cells, clearedCells: clearedN, colorTally: colors,
      iceHits: iceHits, iceBroken: iceBroken,
      scoreGained: scoreGained,
      chapterComplete: fin.chapterComplete, chapterFailed: fin.chapterFailed,
      objectives: fin.objectives, stars: fin.stars, autoShuffled: fin.autoShuffled, failReason: fin.failReason
    };
  }

  function shuffleTray(state) {
    // 🔄 Shuffle: replaces all 3 tray pieces with a fresh playable tray.
    if (!state || state.gameOver) return { valid: false, reason: 'game_over' };
    var fresh = generatePlayableTray(state);
    for (var i = 0; i < 3; i++) state.tray[i] = fresh[i];
    return { valid: true, tray: state.tray };
  }

  function continueChapter(state) {
    // [TEST] +5수 계속하기: once per attempt. Adds 5 MOVES; if the tray is stuck,
    // opens the centre 3x3 of the usable area and re-deals a playable tray.
    if (!state || state.mode !== 'chapter' || !state.chapter) return { valid: false, reason: 'not_chapter' };
    if (!state.gameOver || state.chapterCleared) return { valid: false, reason: 'not_failed' };
    if (state.continueUsed) return { valid: false, reason: 'continue_used' };
    state.continueUsed = true;
    state.gameOver = false;
    state.chapterFailed = false;
    state.failReason = null;
    state.moves = (state.moves || 0) + 5;
    var cleared = [];
    if (!canAnyPlacement(state.board, state.tray, state.ice, state.lockedRows)) {
      var board = state.board;
      var n = boardSizeOf(board);
      var lock = lockedOf(state.lockedRows);
      var usable = n - lock;
      var size = Math.min(3, usable, n);
      var startR = lock + Math.max(0, Math.floor((usable - size) / 2));
      var startC = Math.max(0, Math.floor((n - size) / 2));
      for (var r = startR; r < startR + size && r < n; r++) {
        for (var c = startC; c < startC + size && c < n; c++) {
          if (board[r][c] !== EMPTY) cleared.push({ r: r, c: c, color: board[r][c] });
          board[r][c] = EMPTY;
          if (state.ice && state.ice[r][c] > 0) state.ice[r][c] = 0;
        }
      }
      var fresh = generatePlayableTray(state);
      if (!canAnyPlacement(state.board, state.tray, state.ice, state.lockedRows)) {
        for (var s = 0; s < 3; s++) state.tray[s] = fresh[s];
      } else {
        for (var k = 0; k < 3; k++) if (!state.tray[k] || !hasAnyPlacement(state.board, state.tray[k], state.ice, state.lockedRows)) state.tray[k] = fresh[k];
      }
    }
    return { valid: true, moves: state.moves, cleared: cleared, tray: state.tray };
  }

  /* ------------------------------------------------------------------ */
  /* v0.3 — Coin economy, skins, achievements, daily missions              */
  /* ------------------------------------------------------------------ */

  var COIN_RULES = {
    perLine: 5,            // each line cleared in wave 0
    perChainWave: 6,       // each ENERGY CHAIN wave (depth >= 1)
    perBomb: 4,            // MEGA BOMB detonation
    stageClearPerStage: 40, // × cleared stage number
    perExpandRow: 8        // v0.4: each locked sky row unlocked by an expansion
  };

  // Block themes (skins). theme mirrors the season theme shape plus
  // surface/boardTop/boardBottom/boardEdge/wellStroke for the renderer.
  var SKINS = [
    {
      id: 'neon-tokyo', name: 'NEON TOKYO', price: 0, badge: '기본 무료',
      desc: '오리지널 다크 네온 — 시안·마젠타·앰버·에메랄드',
      theme: {
        surface: 'neon',
        background: '#050816', backgroundGlow: '#14265c', backgroundBottom: '#04060f',
        boardTop: '#0c1330', boardBg: '#0a1024', boardBottom: '#070c1e',
        boardEdge: 'rgba(90,130,230,0.35)', wellStroke: 'rgba(70,100,190,0.18)',
        cellBg: '#0e1630', cellStroke: '#1b2a55',
        text: '#e8f4ff', textDim: '#7d92c4', accent: '#00e5ff', fever: '#ffd43b', danger: '#ff3b6b',
        palette: [
          { id: 'cyan', name: 'CYAN', base: '#00e5ff', light: '#b5f8ff', dark: '#006b7d', glow: '#00e5ff' },
          { id: 'magenta', name: 'MAGENTA', base: '#ff2bd6', light: '#ffb3f1', dark: '#7a0f65', glow: '#ff2bd6' },
          { id: 'amber', name: 'AMBER', base: '#ffb300', light: '#ffe08a', dark: '#7a5200', glow: '#ffb300' },
          { id: 'emerald', name: 'EMERALD', base: '#00e08a', light: '#a8ffd9', dark: '#00663e', glow: '#00e08a' }
        ]
      }
    },
    {
      id: 'royal-gold', name: 'ROYAL GOLD', price: 200, badge: '블랙 + 골드 메탈릭',
      desc: '블랙 보드 위에 번쩍이는 골드·루비·플래티넘 메탈릭 블록',
      theme: {
        surface: 'metal',
        background: '#0a0803', backgroundGlow: '#3a2a08', backgroundBottom: '#050302',
        boardTop: '#171207', boardBg: '#0f0b04', boardBottom: '#060402',
        boardEdge: 'rgba(255,207,77,0.42)', wellStroke: 'rgba(255,207,77,0.16)',
        cellBg: '#171106', cellStroke: '#3d2f0e',
        text: '#fff6dc', textDim: '#bfa768', accent: '#ffd24a', fever: '#ffb300', danger: '#ff5b3a',
        palette: [
          { id: 'gold', name: 'GOLD', base: '#f5c23b', light: '#fff1a8', dark: '#7a4d00', glow: '#ffcf4d' },
          { id: 'ruby', name: 'RUBY', base: '#e2394a', light: '#ff9aa4', dark: '#5e0f18', glow: '#ff4054' },
          { id: 'platinum', name: 'PLATINUM', base: '#b9c3d6', light: '#f4f8ff', dark: '#3c465c', glow: '#cfd8ea' },
          { id: 'bronze', name: 'BRONZE', base: '#d9822b', light: '#ffc98a', dark: '#6b3505', glow: '#e88f35' }
        ]
      }
    },
    {
      id: 'crystal-ice', name: 'CRYSTAL ICE', price: 400, badge: '빙하 · 에메랄드 크리스털',
      desc: '영롱한 빙하 블루와 에메랄드 크리스털이 반짝이는 테마',
      theme: {
        surface: 'ice',
        background: '#030a14', backgroundGlow: '#0d4a66', backgroundBottom: '#02060d',
        boardTop: '#0b2133', boardBg: '#07131f', boardBottom: '#030a12',
        boardEdge: 'rgba(95,226,255,0.42)', wellStroke: 'rgba(95,226,255,0.18)',
        cellBg: '#0a1c2b', cellStroke: '#1e4d66',
        text: '#eafcff', textDim: '#7fb3c9', accent: '#58f0ff', fever: '#9dffe6', danger: '#ff5c8a',
        palette: [
          { id: 'glacier', name: 'GLACIER', base: '#4fdcff', light: '#e6fbff', dark: '#0f5673', glow: '#5fe2ff' },
          { id: 'emerald', name: 'EMERALD', base: '#2fe6a8', light: '#d9fff1', dark: '#0a5a44', glow: '#39f0b2' },
          { id: 'violet', name: 'VIOLET ICE', base: '#9aa8ff', light: '#eef0ff', dark: '#2e3890', glow: '#a8b4ff' },
          { id: 'frost', name: 'FROST', base: '#cfe6ff', light: '#ffffff', dark: '#56759c', glow: '#d6ebff' }
        ]
      }
    },
    {
      id: 'candy-pop', name: 'CANDY POP', price: 600, badge: '파스텔 · 글로시 캔디',
      desc: '딸기·버블검·레몬·민트 파스텔 캔디처럼 반짝이는 글로스 블록',
      theme: {
        surface: 'candy',
        background: '#180a1e', backgroundGlow: '#5a2168', backgroundBottom: '#0c0510',
        boardTop: '#2e1638', boardBg: '#22102b', boardBottom: '#150a1c',
        boardEdge: 'rgba(255,143,224,0.42)', wellStroke: 'rgba(255,143,224,0.16)',
        cellBg: '#2c1538', cellStroke: '#5a2d6c',
        text: '#fff0fb', textDim: '#c79bd8', accent: '#ff7ac8', fever: '#ffe066', danger: '#ff4d6d',
        palette: [
          { id: 'strawberry', name: 'STRAWBERRY', base: '#ff5c8a', light: '#ffd3de', dark: '#8a1f3f', glow: '#ff6a96' },
          { id: 'bubblegum', name: 'BUBBLEGUM', base: '#ff8fe0', light: '#ffe3f8', dark: '#8a2a72', glow: '#ff9ae5' },
          { id: 'lemon', name: 'LEMON', base: '#ffd93b', light: '#fff5bf', dark: '#8a6a00', glow: '#ffe04f' },
          { id: 'mint', name: 'MINT', base: '#5fe6c8', light: '#d9fff6', dark: '#1a7a68', glow: '#6ff0d2' }
        ]
      }
    }
  ];

  function findSkin(id) {
    for (var i = 0; i < SKINS.length; i++) if (SKINS[i].id === id) return SKINS[i];
    return null;
  }
  function getSkin(id) { return findSkin(id) || SKINS[0]; }

  var ACHIEVEMENTS = [
    { id: 'first-line', icon: '💥', name: '첫 줄 클리어', desc: '한 줄을 처음으로 터뜨리기', stat: 'linesTotal', goal: 1, reward: 20 },
    { id: 'first-chain', icon: '🔗', name: '첫 연쇄', desc: 'ENERGY CHAIN 1회 발동', stat: 'chainWaves', goal: 1, reward: 30 },
    { id: 'chain-2', icon: '⚡', name: '2단 연쇄', desc: '연쇄 깊이 2단계 달성', stat: 'maxChainDepth', goal: 2, reward: 50 },
    { id: 'combo-4', icon: '🔥', name: '콤보 ×4', desc: 'COMBO ×4 달성', stat: 'maxComboMult', goal: 4, reward: 60 },
    { id: 'first-fever', icon: '🌟', name: 'FEVER 발동', desc: 'FEVER 모드 처음 발동', stat: 'feverCount', goal: 1, reward: 60 },
    { id: 'stage-2', icon: '🚀', name: 'STAGE 2 돌파', desc: 'STAGE 1 목표를 돌파해 STAGE 2 도달', stat: 'stageReached', goal: 2, reward: 40 },
    { id: 'stage-5', icon: '👑', name: 'STAGE 5 돌파', desc: 'STAGE 5 도달', stat: 'stageReached', goal: 5, reward: 100 },
    { id: 'first-skin', icon: '🎨', name: '첫 스킨 구매', desc: '스킨을 처음 구매하기', stat: 'skinsPurchased', goal: 1, reward: 40 },
    { id: 'first-mission', icon: '🎯', name: '첫 미션 클리어', desc: '오늘의 미션 보상을 받기', stat: 'missionsClaimed', goal: 1, reward: 30 }
  ];

  function findAchievement(id) {
    for (var i = 0; i < ACHIEVEMENTS.length; i++) if (ACHIEVEMENTS[i].id === id) return ACHIEVEMENTS[i];
    return null;
  }

  function createStats() {
    return {
      linesTotal: 0, chainWaves: 0, maxChainDepth: 0, maxComboMult: 0,
      feverCount: 0, stageReached: 1, skinsPurchased: 0, missionsClaimed: 0, bestScore: 0
    };
  }

  function applyResultToStats(stats, res) {
    if (!stats || !res) return stats;
    var base = createStats();
    for (var k in base) if (typeof stats[k] !== 'number' || !isFinite(stats[k])) stats[k] = base[k];
    stats.linesTotal += res.linesCleared || 0;
    stats.chainWaves += res.chainDepth || 0;
    if ((res.chainDepth || 0) > stats.maxChainDepth) stats.maxChainDepth = res.chainDepth || 0;
    if ((res.comboMultiplier || 1) > stats.maxComboMult) stats.maxComboMult = res.comboMultiplier || 1;
    if (res.feverActivated) stats.feverCount += 1;
    if ((res.stage || 1) > stats.stageReached) stats.stageReached = res.stage;
    if ((res.totalScore || 0) > stats.bestScore) stats.bestScore = res.totalScore;
    return stats;
  }

  function achievementProgress(ach, stats) {
    var v = (stats && typeof stats[ach.stat] === 'number') ? stats[ach.stat] : 0;
    var pct = Math.max(0, Math.min(100, (v / ach.goal) * 100));
    return { value: Math.min(v, ach.goal), raw: v, goal: ach.goal, pct: pct, done: v >= ach.goal };
  }

  function checkAchievements(stats, unlocked) {
    var out = [];
    for (var i = 0; i < ACHIEVEMENTS.length; i++) {
      var a = ACHIEVEMENTS[i];
      if (unlocked && unlocked[a.id]) continue;
      if (achievementProgress(a, stats).done) out.push(a);
    }
    return out;
  }

  /* ---------------------------- Daily missions ---------------------------- */

  function pad2(n) { return n < 10 ? '0' + n : String(n); }

  function localDateKey(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function hashDateKey(key) {
    var h = 2166136261 >>> 0;
    key = String(key);
    for (var i = 0; i < key.length; i++) {
      h ^= key.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function formatInt(n) {
    var s = String(Math.floor(Number(n) || 0));
    var neg = s.charAt(0) === '-';
    if (neg) s = s.slice(1);
    s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return neg ? '-' + s : s;
  }

  var MISSION_POOLS = {
    lines: [4, 5, 6],
    chain: [2, 3, 4],
    score: [1200, 1500, 2000]
  };
  var MISSION_REWARDS = { lines: 40, chain: 40, score: 50 };

  function dailyMissions(dateKey) {
    var key = String(dateKey || '');
    var rng = mulberry32(hashDateKey(key + '|missions-v1'));
    var linesGoal = MISSION_POOLS.lines[Math.floor(rng() * MISSION_POOLS.lines.length)];
    var chainGoal = MISSION_POOLS.chain[Math.floor(rng() * MISSION_POOLS.chain.length)];
    var scoreGoal = MISSION_POOLS.score[Math.floor(rng() * MISSION_POOLS.score.length)];
    return [
      { id: key + ':lines', type: 'lines', icon: '💥', title: '오늘 ' + linesGoal + '줄 클리어', goal: linesGoal, reward: MISSION_REWARDS.lines, unit: '줄' },
      { id: key + ':chain', type: 'chain', icon: '🔗', title: '오늘 연쇄 ' + chainGoal + '회', goal: chainGoal, reward: MISSION_REWARDS.chain, unit: '회' },
      { id: key + ':score', type: 'score', icon: '⭐', title: '오늘 점수 ' + formatInt(scoreGoal) + '점 달성', goal: scoreGoal, reward: MISSION_REWARDS.score, unit: '점' }
    ];
  }

  function createDaily(dateKey) {
    return {
      date: dateKey || localDateKey(),
      progress: { lines: 0, chain: 0, score: 0 },
      claimed: { lines: false, chain: false, score: false }
    };
  }

  function normalizeDaily(daily, dateKey) {
    var dk = dateKey || localDateKey();
    if (!daily || typeof daily !== 'object' || daily.date !== dk || !daily.progress || !daily.claimed) {
      return createDaily(dk);
    }
    var out = createDaily(dk);
    var k;
    for (k in out.progress) {
      var pv = daily.progress[k];
      if (typeof pv === 'number' && isFinite(pv) && pv >= 0) out.progress[k] = pv;
    }
    for (k in out.claimed) {
      if (daily.claimed[k] === true) out.claimed[k] = true;
    }
    return out;
  }

  function applyResultToDaily(daily, res, totalScore) {
    if (!daily || !daily.progress || !res) return daily;
    daily.progress.lines = (daily.progress.lines || 0) + (res.linesCleared || 0);
    daily.progress.chain = (daily.progress.chain || 0) + (res.chainDepth || 0);
    if ((totalScore || 0) > (daily.progress.score || 0)) daily.progress.score = totalScore || 0;
    return daily;
  }

  function missionState(mission, daily) {
    var value = (daily && daily.progress && typeof daily.progress[mission.type] === 'number') ? daily.progress[mission.type] : 0;
    var done = value >= mission.goal;
    var claimed = !!(daily && daily.claimed && daily.claimed[mission.type]);
    return {
      value: Math.min(value, mission.goal), raw: value, goal: mission.goal,
      pct: Math.max(0, Math.min(100, (value / mission.goal) * 100)),
      done: done, claimed: claimed, claimable: done && !claimed
    };
  }

  /* ------------------------------------------------------------------ */
  /* v0.6 — KST date · 7-day check-in · daily challenge                   */
  /* ------------------------------------------------------------------ */

  function kstDateKey(d) {
    // KST (UTC+9) calendar date as YYYY-MM-DD. Accepts a Date, ms timestamp or
    // nothing (now). Independent of the device timezone.
    var t;
    if (d == null) t = Date.now();
    else if (typeof d === 'number') t = d;
    else t = d.getTime();
    var k = new Date(t + 9 * 3600 * 1000);
    return k.getUTCFullYear() + '-' + pad2(k.getUTCMonth() + 1) + '-' + pad2(k.getUTCDate());
  }

  function prevDateKey(key) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ''));
    if (!m) return '';
    var t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - 86400000;
    var d = new Date(t);
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
  }

  function isDateKey(key) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ''));
    if (!m) return false;
    var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
    var t = new Date(Date.UTC(y, mo - 1, d));
    return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
  }

  // ---- 7-day check-in (Daily Check-In) -------------------------------------
  var CHECKIN_DAYS = 7;
  var CHECKIN_REWARDS = [
    { day: 1, icon: '💰', kind: 'coins', amount: 30, label: '+30 코인' },
    { day: 2, icon: '💰', kind: 'coins', amount: 50, label: '+50 코인' },
    { day: 3, icon: '🔨', kind: 'item', item: 'hammer', amount: 1, label: '무료 해머 ×1' },
    { day: 4, icon: '💰', kind: 'coins', amount: 80, label: '+80 코인' },
    { day: 5, icon: '💣', kind: 'item', item: 'bomb', amount: 1, label: '무료 폭탄 ×1' },
    { day: 6, icon: '💰', kind: 'coins', amount: 120, label: '+120 코인' },
    { day: 7, icon: '🏆', kind: 'bundle', coins: 250, items: { shuffle: 1 }, jackpot: true, label: 'JACKPOT 250코인 + 셔플 ×1' }
  ];

  function checkinRewards() {
    var out = [];
    for (var i = 0; i < CHECKIN_REWARDS.length; i++) {
      var r = CHECKIN_REWARDS[i];
      var items = null;
      if (r.items) {
        items = {};
        for (var k in r.items) if (Object.prototype.hasOwnProperty.call(r.items, k)) items[k] = r.items[k];
      }
      out.push({
        day: r.day, icon: r.icon, kind: r.kind, item: r.item || null,
        amount: r.amount || 0, coins: r.coins || 0, items: items,
        label: r.label, jackpot: !!r.jackpot
      });
    }
    return out;
  }

  function checkinStatus(profile, dateKey) {
    var dk = String(dateKey || kstDateKey());
    var ck = (profile && profile.checkin && typeof profile.checkin === 'object')
      ? profile.checkin : { lastClaim: '', day: 0, total: 0 };
    var day = Math.max(0, Math.min(CHECKIN_DAYS, Math.floor(Number(ck.day) || 0)));
    var claimedToday = !!ck.lastClaim && ck.lastClaim === dk;
    var nextDay = claimedToday ? 0 : (day >= CHECKIN_DAYS ? 1 : day + 1);
    return {
      date: dk,
      claimedToday: claimedToday,
      canClaim: !claimedToday,
      day: day,                                  // last claimed day in the 7-day cycle (0 = none)
      nextDay: nextDay,                          // day the next claim pays (0 when already claimed today)
      displayDay: claimedToday ? day : nextDay,  // card to highlight on the 7-day board
      total: Math.max(0, Math.floor(Number(ck.total) || 0)),
      cycleReset: !claimedToday && day >= CHECKIN_DAYS,
      days: CHECKIN_DAYS
    };
  }

  function claimCheckin(profile, dateKey) {
    var dk = String(dateKey || kstDateKey());
    if (!profile) return { ok: false, reason: 'no_profile', day: 0, coins: 0, items: {} };
    var st = checkinStatus(profile, dk);
    if (!st.canClaim) return { ok: false, reason: 'already_claimed', day: st.day, coins: 0, items: {} };
    var day = st.nextDay;
    var rw = CHECKIN_REWARDS[day - 1];
    var coins = 0, items = {}, id;
    if (rw.kind === 'coins') coins = rw.amount;
    else if (rw.kind === 'item') { addItem(profile, rw.item, rw.amount); items[rw.item] = rw.amount; }
    else if (rw.kind === 'bundle') {
      coins = rw.coins || 0;
      for (id in rw.items) {
        if (!Object.prototype.hasOwnProperty.call(rw.items, id)) continue;
        addItem(profile, id, rw.items[id]); items[id] = rw.items[id];
      }
    }
    if (coins > 0) addCoins(profile, coins);
    profile.checkin = { lastClaim: dk, day: day, total: st.total + 1 };
    if (!profile.totals) profile.totals = { coinsEarned: 0, chestsOpened: 0, jackpots: 0, checkinClaims: 0, dailyChallenges: 0 };
    profile.totals.checkinClaims = Math.floor(profile.totals.checkinClaims || 0) + 1;
    return {
      ok: true, reason: null, day: day, coins: coins, items: items, total: st.total + 1,
      cycleReset: st.cycleReset, jackpot: !!rw.jackpot,
      reward: { day: day, icon: rw.icon, kind: rw.kind, label: rw.label, item: rw.item || null, amount: rw.amount || 0 }
    };
  }

  // ---- Daily Challenge: date-seeded deterministic board + goals ------------
  var DAILY_CHALLENGE = { reward: 120 };

  function dailyChallenge(dateKey) {
    var key = String(dateKey || kstDateKey());
    var rng = mulberry32(hashDateKey(key + '|daily-challenge-v1'));
    var size = rng() < 0.5 ? 8 : 10;                          // 8x8 or 10x10
    var seed = (hashDateKey(key + '|daily-challenge-seed') ^ Math.floor(rng() * 0xffffffff)) >>> 0;
    var moves, objectives, kind, c;
    if (size === 8) {
      moves = 16 + Math.floor(rng() * 5);                    // 16..20 MOVES
      kind = Math.floor(rng() * 4);
      c = 1 + Math.floor(rng() * COLOR_COUNT);
      if (kind === 0) objectives = [{ type: 'score', target: 1600 + 200 * Math.floor(rng() * 4) }, { type: 'lines', target: 3 }];
      else if (kind === 1) objectives = [{ type: 'color', color: c, target: 8 + Math.floor(rng() * 4) }, { type: 'lines', target: 3 }];
      else if (kind === 2) objectives = [{ type: 'chain', target: 3 }, { type: 'score', target: 1600 + 200 * Math.floor(rng() * 3) }];
      else objectives = [{ type: 'lines', target: 4 }, { type: 'chain', target: 2 }];
    } else {
      moves = 22 + Math.floor(rng() * 5);                    // 22..26 MOVES
      kind = Math.floor(rng() * 4);
      c = 1 + Math.floor(rng() * COLOR_COUNT);
      if (kind === 0) objectives = [{ type: 'score', target: 2600 + 300 * Math.floor(rng() * 4) }, { type: 'lines', target: 4 }];
      else if (kind === 1) objectives = [{ type: 'color', color: c, target: 10 + Math.floor(rng() * 4) }, { type: 'lines', target: 4 }];
      else if (kind === 2) objectives = [{ type: 'chain', target: 4 }, { type: 'score', target: 2600 + 300 * Math.floor(rng() * 3) }];
      else objectives = [{ type: 'lines', target: 4 }, { type: 'chain', target: 3 }];
    }
    // deterministic pre-filled blocks: never completes a row or a column
    var prefill = [];
    var want = size === 8 ? 10 : 16;
    var rowUse = {}, colUse = {};
    var guard = 0;
    while (prefill.length < want && guard < 600) {
      guard++;
      var pr = Math.floor(rng() * size), pc = Math.floor(rng() * size), pcol = 1 + Math.floor(rng() * COLOR_COUNT);
      var taken = false;
      for (var i = 0; i < prefill.length; i++) if (prefill[i][0] === pr && prefill[i][1] === pc) { taken = true; break; }
      if (taken) continue;
      if ((rowUse[pr] || 0) >= size - 1) continue;
      if ((colUse[pc] || 0) >= size - 1) continue;
      rowUse[pr] = (rowUse[pr] || 0) + 1;
      colUse[pc] = (colUse[pc] || 0) + 1;
      prefill.push([pr, pc, pcol]);
    }
    return {
      id: 0,
      challenge: true,
      date: key,
      name: '오늘의 챌린지',
      tier: 'CHALLENGE',
      board: size,
      moves: moves,
      seed: seed,
      lockedTopRows: 0,
      ice: [],
      objectives: objectives,
      prefill: prefill,
      reward: DAILY_CHALLENGE.reward
    };
  }

  function challengeStatus(profile, dateKey) {
    var key = String(dateKey || kstDateKey());
    var dc = (profile && profile.dailyChallenge && typeof profile.dailyChallenge === 'object')
      ? profile.dailyChallenge : { lastClear: '', streak: 0, best: 0, clears: 0 };
    var clearedToday = !!dc.lastClear && dc.lastClear === key;
    var alive = clearedToday || (!!dc.lastClear && dc.lastClear === prevDateKey(key));
    return {
      date: key,
      clearedToday: clearedToday,
      streak: alive ? Math.max(0, Math.floor(Number(dc.streak) || 0)) : 0,
      best: Math.max(0, Math.floor(Number(dc.best) || 0)),
      reward: DAILY_CHALLENGE.reward
    };
  }

  function finishDailyChallenge(profile, dateKey, info) {
    info = info || {};
    var key = String(dateKey || kstDateKey());
    if (!profile) return { ok: false, reason: 'no_profile', first: false, practice: false, coins: 0, streak: 0, best: 0, date: key };
    if (!profile.dailyChallenge || typeof profile.dailyChallenge !== 'object') {
      profile.dailyChallenge = { lastClear: '', streak: 0, best: 0, clears: 0 };
    }
    var dc = profile.dailyChallenge;
    if (dc.lastClear === key) {
      // already cleared today -> practice replay, no extra reward
      dc.clears = Math.floor(dc.clears || 0) + 1;
      return { ok: true, reason: null, first: false, practice: true, coins: 0, streak: Math.max(0, Math.floor(dc.streak || 0)), best: Math.max(0, Math.floor(dc.best || 0)), date: key, stars: info.stars || 0 };
    }
    dc.streak = (dc.lastClear === prevDateKey(key)) ? (Math.floor(dc.streak || 0) + 1) : 1;
    if (dc.streak > (Math.floor(dc.best) || 0)) dc.best = dc.streak;
    dc.lastClear = key;
    dc.clears = Math.floor(dc.clears || 0) + 1;
    var coins = DAILY_CHALLENGE.reward;
    addCoins(profile, coins);
    if (!profile.totals) profile.totals = { coinsEarned: 0, chestsOpened: 0, jackpots: 0, checkinClaims: 0, dailyChallenges: 0 };
    profile.totals.dailyChallenges = Math.floor(profile.totals.dailyChallenges || 0) + 1;
    return { ok: true, reason: null, first: true, practice: false, coins: coins, streak: dc.streak, best: dc.best, date: key, stars: info.stars || 0 };
  }

  /* ------------------------------ Profile -------------------------------- */

  function createProfile(dateKey) {
    return {
      version: 6,
      coins: 0,
      ownedSkins: ['neon-tokyo'],
      activeSkin: 'neon-tokyo',
      achievements: {},
      newAchievements: [],
      stats: createStats(),
      daily: createDaily(dateKey || localDateKey()),
      totals: { coinsEarned: 0, chestsOpened: 0, jackpots: 0, checkinClaims: 0, dailyChallenges: 0 },
      items: defaultItems(),   // v0.4: hammer 2 · bomb 1 · shuffle 2 (free starters)
      chapters: {},            // v0.4: { "1": { stars, bestMovesLeft, bestScore, clears } }
      streak: 0,               // v0.5: consecutive chapter clears (WIN STREAK)
      bestStreak: 0,           // v0.5: best streak reached
      checkin: { lastClaim: '', day: 0, total: 0 },                 // v0.6: 7-day check-in state
      dailyChallenge: { lastClear: '', streak: 0, best: 0, clears: 0 } // v0.6: daily challenge state
    };
  }

  function normalizeProfile(raw, dateKey) {
    var dk = dateKey || localDateKey();
    var p = createProfile(dk);
    if (!raw || typeof raw !== 'object') return p;
    if (typeof raw.coins === 'number' && isFinite(raw.coins) && raw.coins >= 0) p.coins = Math.floor(raw.coins);
    if (Array.isArray(raw.ownedSkins)) {
      for (var i = 0; i < raw.ownedSkins.length; i++) {
        var sid = raw.ownedSkins[i];
        if (findSkin(sid) && p.ownedSkins.indexOf(sid) < 0) p.ownedSkins.push(sid);
      }
    }
    if (typeof raw.activeSkin === 'string' && p.ownedSkins.indexOf(raw.activeSkin) >= 0) p.activeSkin = raw.activeSkin;
    if (raw.achievements && typeof raw.achievements === 'object') {
      for (var k in raw.achievements) if (raw.achievements[k] === true && findAchievement(k)) p.achievements[k] = true;
    }
    if (Array.isArray(raw.newAchievements)) {
      for (var j = 0; j < raw.newAchievements.length; j++) {
        var nid = raw.newAchievements[j];
        if (p.achievements[nid] && p.newAchievements.indexOf(nid) < 0) p.newAchievements.push(nid);
      }
    }
    var st = createStats();
    if (raw.stats && typeof raw.stats === 'object') {
      for (var sk in st) {
        if (typeof raw.stats[sk] === 'number' && isFinite(raw.stats[sk]) && raw.stats[sk] >= 0) st[sk] = raw.stats[sk];
      }
    }
    if (st.stageReached < 1) st.stageReached = 1;
    p.stats = st;
    p.daily = normalizeDaily(raw.daily, dk);
    if (raw.totals && typeof raw.totals === 'object') {
      if (typeof raw.totals.coinsEarned === 'number' && isFinite(raw.totals.coinsEarned) && raw.totals.coinsEarned >= 0) {
        p.totals.coinsEarned = Math.floor(raw.totals.coinsEarned);
      }
      if (typeof raw.totals.chestsOpened === 'number' && isFinite(raw.totals.chestsOpened) && raw.totals.chestsOpened >= 0) {
        p.totals.chestsOpened = Math.floor(raw.totals.chestsOpened);
      }
      if (typeof raw.totals.jackpots === 'number' && isFinite(raw.totals.jackpots) && raw.totals.jackpots >= 0) {
        p.totals.jackpots = Math.floor(raw.totals.jackpots);
      }
      if (typeof raw.totals.checkinClaims === 'number' && isFinite(raw.totals.checkinClaims) && raw.totals.checkinClaims >= 0) {
        p.totals.checkinClaims = Math.floor(raw.totals.checkinClaims);
      }
      if (typeof raw.totals.dailyChallenges === 'number' && isFinite(raw.totals.dailyChallenges) && raw.totals.dailyChallenges >= 0) {
        p.totals.dailyChallenges = Math.floor(raw.totals.dailyChallenges);
      }
    }
    // v0.6: 7-day check-in state (missing in v0.5 profiles -> fresh day 0)
    if (raw.checkin && typeof raw.checkin === 'object') {
      var rawCk = raw.checkin;
      if (typeof rawCk.lastClaim === 'string' && isDateKey(rawCk.lastClaim)) p.checkin.lastClaim = rawCk.lastClaim;
      if (typeof rawCk.day === 'number' && isFinite(rawCk.day) && rawCk.day >= 0) p.checkin.day = Math.min(7, Math.floor(rawCk.day));
      if (typeof rawCk.total === 'number' && isFinite(rawCk.total) && rawCk.total >= 0) p.checkin.total = Math.floor(rawCk.total);
    }
    // v0.6: daily challenge record (missing in v0.5 profiles -> not cleared)
    if (raw.dailyChallenge && typeof raw.dailyChallenge === 'object') {
      var rawDc = raw.dailyChallenge;
      if (typeof rawDc.lastClear === 'string' && isDateKey(rawDc.lastClear)) p.dailyChallenge.lastClear = rawDc.lastClear;
      if (typeof rawDc.streak === 'number' && isFinite(rawDc.streak) && rawDc.streak >= 0) p.dailyChallenge.streak = Math.floor(rawDc.streak);
      if (typeof rawDc.best === 'number' && isFinite(rawDc.best) && rawDc.best >= 0) p.dailyChallenge.best = Math.floor(rawDc.best);
      if (typeof rawDc.clears === 'number' && isFinite(rawDc.clears) && rawDc.clears >= 0) p.dailyChallenge.clears = Math.floor(rawDc.clears);
      if (p.dailyChallenge.best < p.dailyChallenge.streak) p.dailyChallenge.best = p.dailyChallenge.streak;
    }
    // v0.5: WIN STREAK (missing in v0.4 profiles -> 0)
    if (typeof raw.streak === 'number' && isFinite(raw.streak) && raw.streak >= 0) p.streak = Math.floor(raw.streak);
    if (typeof raw.bestStreak === 'number' && isFinite(raw.bestStreak) && raw.bestStreak >= 0) p.bestStreak = Math.floor(raw.bestStreak);
    if (p.bestStreak < p.streak) p.bestStreak = p.streak;
    // v0.4: booster inventory (missing/invalid entries get the free starter count)
    var items = defaultItems();
    if (raw.items && typeof raw.items === 'object') {
      for (var bi = 0; bi < BOOSTERS.length; bi++) {
        var bid = BOOSTERS[bi].id;
        var bv = raw.items[bid];
        if (typeof bv === 'number' && isFinite(bv) && bv >= 0) items[bid] = Math.min(99, Math.floor(bv));
      }
    }
    p.items = items;
    // v0.4: chapter clear records (only known chapter ids, valid star counts)
    if (raw.chapters && typeof raw.chapters === 'object') {
      for (var cid in raw.chapters) {
        if (!Object.prototype.hasOwnProperty.call(raw.chapters, cid)) continue;
        var chNum = Number(cid);
        var rec = raw.chapters[cid];
        if (!getChapter(chNum) || !rec || typeof rec !== 'object') continue;
        p.chapters[String(chNum)] = {
          stars: Math.max(1, Math.min(3, Math.floor(Number(rec.stars) || 1))),
          bestMovesLeft: Math.max(0, Math.floor(Number(rec.bestMovesLeft) || 0)),
          bestScore: Math.max(0, Math.floor(Number(rec.bestScore) || 0)),
          clears: Math.max(1, Math.floor(Number(rec.clears) || 1))
        };
      }
    }
    return p;
  }

  function isSkinOwned(profile, id) {
    return !!(profile && profile.ownedSkins && profile.ownedSkins.indexOf(id) >= 0);
  }

  function skinCanBuy(profile, id) {
    var skin = findSkin(id);
    if (!skin) return { ok: false, reason: 'unknown_skin', skin: null };
    if (isSkinOwned(profile, id)) return { ok: false, reason: 'owned', skin: skin };
    if ((profile.coins || 0) < skin.price) {
      return { ok: false, reason: 'insufficient', skin: skin, missing: skin.price - (profile.coins || 0) };
    }
    return { ok: true, reason: null, skin: skin };
  }

  function purchaseSkin(profile, id) {
    var chk = skinCanBuy(profile, id);
    if (!chk.skin) return chk;
    if (chk.reason === 'owned') {
      profile.activeSkin = id;
      return { ok: true, reason: 'equipped', skin: chk.skin, spent: 0 };
    }
    if (chk.reason === 'insufficient') return chk;
    profile.coins = (profile.coins || 0) - chk.skin.price;
    if (!profile.ownedSkins) profile.ownedSkins = ['neon-tokyo'];
    profile.ownedSkins.push(id);
    profile.activeSkin = id;
    if (!profile.stats) profile.stats = createStats();
    profile.stats.skinsPurchased = (profile.stats.skinsPurchased || 0) + 1;
    return { ok: true, reason: 'purchased', skin: chk.skin, spent: chk.skin.price };
  }

  function equipSkin(profile, id) {
    if (!isSkinOwned(profile, id)) return { ok: false, reason: 'not_owned', skin: findSkin(id) };
    profile.activeSkin = id;
    return { ok: true, reason: 'equipped', skin: getSkin(id) };
  }

  function activeSkin(profile) { return getSkin(profile && profile.activeSkin); }

  function addCoins(profile, n) {
    if (!profile) return 0;
    var delta = Math.floor(Number(n) || 0);
    profile.coins = Math.max(0, (profile.coins || 0) + delta);
    if (delta > 0) {
      if (!profile.totals) profile.totals = { coinsEarned: 0 };
      profile.totals.coinsEarned = (profile.totals.coinsEarned || 0) + delta;
    }
    return profile.coins;
  }

  /* ------------------------------------------------------------------ */
  /* Predictive placement preview (v0.2)                                   */
  /* ------------------------------------------------------------------ */

  function stubRng() { return 0.5; }

  function previewPlacement(state, piece, row, col) {
    // Side-effect-free simulation of what happens if `piece` is dropped at
    // (row, col): completed lines, every ENERGY CHAIN wave, ice hits, score.
    // Never mutates `state` and never advances state.rng (a stub RNG is used).
    var invalid = {
      valid: false, piece: piece || null, row: row, col: col,
      placedCells: [], bombArea: null, lines: { rows: [], cols: [] },
      linesCleared: 0, wave0: null, waves: [], chainDepth: 0, chainCount: 0,
      clearedCells: 0, directCells: 0, scoreGained: 0, willClear: false,
      preClearBoard: null, iceHits: [], iceBroken: 0
    };
    if (!state || !piece || !canPlace(state.board, piece, row, col, state.ice || null, state.lockedRows || 0)) return invalid;

    var sim = {
      rules: state.rules,
      mode: 'preview',
      chapter: null,
      boardSize: boardSizeOf(state.board),
      board: cloneBoard(state.board),
      ice: state.ice ? cloneLayer(state.ice) : null,
      lockedRows: lockedOf(state.lockedRows),
      moves: state.moves || 0,
      tray: [piece, null, null],
      score: state.score || 0,
      best: state.best || 0,
      comboStep: state.comboStep || 0,
      missStreak: state.missStreak || 0,
      feverGauge: state.feverGauge || 0,
      feverTurns: state.feverTurns || 0,
      reviveUsed: !!state.reviveUsed,
      gameOver: false,
      turnCount: state.turnCount || 0,
      stage: state.stage || 1,
      stageFloor: state.stageFloor || 0,
      rng: stubRng
    };
    var res = placeBlock(sim, 0, row, col);
    if (!res.valid) return invalid;

    var bombArea = null;
    if (piece.bomb) bombArea = { row: row, col: col, w: piece.w, h: piece.h };

    return {
      valid: true,
      piece: piece,
      row: row,
      col: col,
      placedCells: res.placedCells,
      bombArea: bombArea,
      lines: res.lines,
      linesCleared: res.linesCleared,
      wave0: res.waves.length ? res.waves[0] : null,
      waves: res.waves,
      chainDepth: res.chainDepth,
      chainCount: res.chainCount,
      clearedCells: res.clearedCells,
      directCells: res.directCells,
      scoreGained: res.scoreGained,
      willClear: res.clearedCells > 0,
      preClearBoard: res.preClearBoard,
      iceHits: res.iceHits || [],
      iceBroken: res.iceBroken || 0
    };
  }

  /* ------------------------------------------------------------------ */
  /* Tutorial setup (v0.2)                                                */
  /* ------------------------------------------------------------------ */

  var TUTORIAL_MOVE = { slot: 0, row: 7, col: 7 };
  var TUTORIAL_ROWS = [
    '........',
    '........',
    '........',
    '........',
    '........',
    '.2......',
    '22......',
    '1111111.'
  ];

  function applyTutorialSetup(state) {
    // One move away from a full line; clearing it also detonates a same-colour
    // 3-cell cluster (ENERGY CHAIN depth 1). Tray slot 0 = the guided piece.
    // Always an 8x8 board: reset the ice layer, locked sky rows and chapter
    // counters too (v0.4) so chapter 1's tutorial starts clean.
    state.board = boardFromRows(TUTORIAL_ROWS);
    state.ice = state.ice ? emptyIce(8) : null;
    state.lockedRows = 0;
    state.expandMeter = 0;
    state.chapterStats = { lines: 0, chain: 0, colors: [0, 0, 0, 0, 0], iceCleared: 0 };
    state.chapterCleared = false;
    state.chapterFailed = false;
    state.failReason = null;
    state.continueUsed = false;
    state.streakBomb = false;
    state.tray = [makePiece('dot', 1), makePiece('sq2', 3), makePiece('h3', 4)];
    state.score = 0;
    state.comboStep = 0;
    state.missStreak = 0;
    state.feverGauge = 0;
    state.feverTurns = 0;
    state.turnCount = 0;
    state.stage = 1;
    state.stageFloor = 0;
    state.gameOver = false;
    state.reviveUsed = false;
    return state;
  }

  /* ------------------------------------------------------------------ */
  /* Revive (mock rewarded ad)                                            */
  /* ------------------------------------------------------------------ */

  function revive(state) {
    if (!state.gameOver) return { valid: false, reason: 'not_game_over' };
    if (state.reviveUsed) return { valid: false, reason: 'revive_used' };
    var rules = state.rules;
    var n = boardSizeOf(state.board);
    var size = rules.reviveSize || 3;
    var start = Math.floor((n - size) / 2);
    var cleared = [];
    for (var r = start; r < start + size; r++) {
      for (var c = start; c < start + size; c++) {
        if (state.board[r][c] !== EMPTY) cleared.push({ r: r, c: c, color: state.board[r][c] });
        state.board[r][c] = EMPTY;
      }
    }
    state.reviveUsed = true;
    state.gameOver = false;
    state.missStreak = 0;
    var newTray = generateTray(state);
    for (var i = 0; i < newTray.length; i++) state.tray[i] = newTray[i];
    return {
      valid: true,
      cleared: cleared,
      area: { row: start, col: start, size: size },
      board: state.board,
      tray: state.tray
    };
  }

  return {
    BOARD_SIZE: BOARD_SIZE,
    EMPTY: EMPTY,
    COLOR_COUNT: COLOR_COUNT,
    BOMB_COLOR: BOMB_COLOR,
    ICE_HP: ICE_HP,
    COLOR_NAMES: COLOR_NAMES,
    DEFAULT_RULES: DEFAULT_RULES,
    SHAPES: SHAPES,
    SHAPE_LIST: SHAPE_LIST,
    emptyBoard: emptyBoard,
    emptyIce: emptyIce,
    iceFromCells: iceFromCells,
    countIce: countIce,
    cloneBoard: cloneBoard,
    cloneLayer: cloneLayer,
    boardFromRows: boardFromRows,
    countFilled: countFilled,
    detectFullLines: detectFullLines,
    makePiece: makePiece,
    makeBombPiece: makeBombPiece,
    canPlace: canPlace,
    findPlacements: findPlacements,
    hasAnyPlacement: hasAnyPlacement,
    canAnyPlacement: canAnyPlacement,
    mulberry32: mulberry32,
    computeColorWeights: computeColorWeights,
    generateTray: generateTray,
    generatePlayableTray: generatePlayableTray,
    mergeRules: mergeRules,
    comboMultiplierFor: comboMultiplierFor,
    createState: createState,
    placeBlock: placeBlock,
    previewPlacement: previewPlacement,
    stageTargetFor: stageTargetFor,
    stageProgress: stageProgress,
    // v0.4 chapter mode
    CHAPTERS: CHAPTERS,
    getChapter: getChapter,
    setChapters: setChapters,
    OBJ_META: OBJ_META,
    objectiveValue: objectiveValue,
    objectiveLabel: objectiveLabel,
    chapterObjectives: chapterObjectives,
    chapterStars: chapterStars,
    BOOSTERS: BOOSTERS,
    findBooster: findBooster,
    defaultItems: defaultItems,
    itemCount: itemCount,
    addItem: addItem,
    consumeItem: consumeItem,
    buyBooster: buyBooster,
    chapterClearedInfo: chapterClearedInfo,
    isChapterUnlocked: isChapterUnlocked,
    nextChapterToPlay: nextChapterToPlay,
    totalChaptersCleared: totalChaptersCleared,
    applyChapterClear: applyChapterClear,
    // v0.5 streak · clutch · treasure chest
    STREAK_RULES: STREAK_RULES,
    streakInfo: streakInfo,
    bumpStreak: bumpStreak,
    resetStreak: resetStreak,
    isClutchClear: isClutchClear,
    grantStreakBomb: grantStreakBomb,
    finishChapterClear: finishChapterClear,
    CHEST_POOL: CHEST_POOL,
    CHEST_TOTAL_WEIGHT: CHEST_TOTAL_WEIGHT,
    chestPool: chestPool,
    findChestReward: findChestReward,
    rollChestReward: rollChestReward,
    rollChests: rollChests,
    applyChestReward: applyChestReward,
    useHammer: useHammer,
    useBomb: useBomb,
    shuffleTray: shuffleTray,
    continueChapter: continueChapter,
    COIN_RULES: COIN_RULES,
    SKINS: SKINS,
    ACHIEVEMENTS: ACHIEVEMENTS,
    MISSION_POOLS: MISSION_POOLS,
    MISSION_REWARDS: MISSION_REWARDS,
    findSkin: findSkin,
    getSkin: getSkin,
    findAchievement: findAchievement,
    createStats: createStats,
    applyResultToStats: applyResultToStats,
    achievementProgress: achievementProgress,
    checkAchievements: checkAchievements,
    localDateKey: localDateKey,
    hashDateKey: hashDateKey,
    formatInt: formatInt,
    dailyMissions: dailyMissions,
    createDaily: createDaily,
    normalizeDaily: normalizeDaily,
    applyResultToDaily: applyResultToDaily,
    missionState: missionState,
    createProfile: createProfile,
    normalizeProfile: normalizeProfile,
    isSkinOwned: isSkinOwned,
    skinCanBuy: skinCanBuy,
    purchaseSkin: purchaseSkin,
    equipSkin: equipSkin,
    activeSkin: activeSkin,
    addCoins: addCoins,
    TUTORIAL_MOVE: TUTORIAL_MOVE,
    TUTORIAL_ROWS: TUTORIAL_ROWS,
    applyTutorialSetup: applyTutorialSetup,
    revive: revive,
    // v0.6 check-in · daily challenge · KST date
    CHECKIN_DAYS: CHECKIN_DAYS,
    CHECKIN_REWARDS: CHECKIN_REWARDS,
    DAILY_CHALLENGE: DAILY_CHALLENGE,
    kstDateKey: kstDateKey,
    prevDateKey: prevDateKey,
    isDateKey: isDateKey,
    checkinRewards: checkinRewards,
    checkinStatus: checkinStatus,
    claimCheckin: claimCheckin,
    dailyChallenge: dailyChallenge,
    challengeStatus: challengeStatus,
    finishDailyChallenge: finishDailyChallenge
  };
});
