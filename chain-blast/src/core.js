/*
 * CHAIN BLAST — Core logic (v0.2)
 * Pure game rules: 8x8 board, line clears, ENERGY CHAIN domino clusters,
 * COMBO multiplier, FEVER gauge, smart spawn fairness, revive.
 * v0.2 adds: side-effect-free placement preview (drag predictive highlight),
 * STAGE goal progression with clearing bonus, and the first-game tutorial setup.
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

  var BOARD_SIZE = 8;
  var EMPTY = 0;
  var COLOR_COUNT = 4; // 1..4
  var BOMB_COLOR = 9;  // sentinel colour for the 3x3 MEGA BOMB piece (never stored on the board)

  var DIRS4 = [[-1, 0], [1, 0], [0, -1], [0, 1]];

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

  function emptyBoard() {
    var b = [];
    for (var r = 0; r < BOARD_SIZE; r++) {
      var row = new Array(BOARD_SIZE);
      for (var c = 0; c < BOARD_SIZE; c++) row[c] = EMPTY;
      b.push(row);
    }
    return b;
  }

  function cloneBoard(board) {
    return board.map(function (row) { return row.slice(); });
  }

  function boardFromRows(rows) {
    // rows: array of arrays or strings ("0123" / ".123...") -> board. Accepts 0-4 digits.
    var b = emptyBoard();
    for (var r = 0; r < BOARD_SIZE && r < rows.length; r++) {
      var src = rows[r];
      for (var c = 0; c < BOARD_SIZE; c++) {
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
    var n = 0;
    for (var r = 0; r < BOARD_SIZE; r++) {
      for (var c = 0; c < BOARD_SIZE; c++) if (board[r][c] !== EMPTY) n++;
    }
    return n;
  }

  function detectFullLines(board) {
    var rows = [], cols = [];
    for (var r = 0; r < BOARD_SIZE; r++) {
      var full = true;
      for (var c = 0; c < BOARD_SIZE; c++) if (board[r][c] === EMPTY) { full = false; break; }
      if (full) rows.push(r);
    }
    for (var cc = 0; cc < BOARD_SIZE; cc++) {
      var fullC = true;
      for (var rr = 0; rr < BOARD_SIZE; rr++) if (board[rr][cc] === EMPTY) { fullC = false; break; }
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

  function canPlace(board, piece, row, col) {
    if (!piece) return false;
    if (piece.bomb) {
      return row >= 0 && col >= 0 && row + piece.h <= BOARD_SIZE && col + piece.w <= BOARD_SIZE;
    }
    for (var i = 0; i < piece.cells.length; i++) {
      var r = row + piece.cells[i][0];
      var c = col + piece.cells[i][1];
      if (r < 0 || c < 0 || r >= BOARD_SIZE || c >= BOARD_SIZE) return false;
      if (board[r][c] !== EMPTY) return false;
    }
    return true;
  }

  function findPlacements(board, piece) {
    var out = [];
    if (!piece) return out;
    for (var r = 0; r + piece.h <= BOARD_SIZE; r++) {
      for (var c = 0; c + piece.w <= BOARD_SIZE; c++) {
        if (canPlace(board, piece, r, c)) out.push({ row: r, col: c });
      }
    }
    return out;
  }

  function hasAnyPlacement(board, piece) {
    if (!piece) return false;
    for (var r = 0; r + piece.h <= BOARD_SIZE; r++) {
      for (var c = 0; c + piece.w <= BOARD_SIZE; c++) {
        if (canPlace(board, piece, r, c)) return true;
      }
    }
    return false;
  }

  function canAnyPlacement(board, tray) {
    for (var i = 0; i < tray.length; i++) {
      if (tray[i] && hasAnyPlacement(board, tray[i])) return true;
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

  function computeColorWeights(board, bonus) {
    // 4 colours -> weights. When bonus > 0, colours that already have at least
    // one same-colour orthogonal pair get +15% weight (ENERGY CHAIN bait).
    var weights = [1, 1, 1, 1];
    if (!bonus) return weights;
    var hasPair = [false, false, false, false];
    for (var r = 0; r < BOARD_SIZE; r++) {
      for (var c = 0; c < BOARD_SIZE; c++) {
        var col = board[r][c];
        if (col < 1 || col > COLOR_COUNT) continue;
        if (r + 1 < BOARD_SIZE && board[r + 1][c] === col) hasPair[col - 1] = true;
        if (c + 1 < BOARD_SIZE && board[r][c + 1] === col) hasPair[col - 1] = true;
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
    var filled = countFilled(board);
    var occupancy = filled / (BOARD_SIZE * BOARD_SIZE);
    var high = occupancy >= rules.occupyThresholdHigh;
    var mid = occupancy >= rules.occupyThresholdMid;
    var hard = state.score >= rules.hardModeScore;

    var minPlaceable = 0;
    if (high) minPlaceable = hard ? rules.minPlaceableHard : rules.minPlaceableHigh;
    else if (mid) minPlaceable = hard ? rules.minPlaceableHard : rules.minPlaceableMid;

    var largeChance = high ? rules.largeChanceHigh : (mid ? rules.largeChanceMid : rules.largeChanceNormal);
    var colorWeights = computeColorWeights(board, (mid || high) ? rules.chainColorWeightBonus : 0);

    var pieces = [];
    var i;
    for (i = 0; i < 3; i++) pieces.push(randomPiece(state, largeChance, colorWeights));

    var placeable = pieces.map(function (p) { return hasAnyPlacement(board, p); });
    var placeableCount = 0;
    for (i = 0; i < 3; i++) if (placeable[i]) placeableCount++;

    // Replace non-placeable slots until the guaranteed count is met.
    for (var slot = 2; slot >= 0 && placeableCount < minPlaceable; slot--) {
      if (placeable[slot]) continue;
      for (var attempt = 0; attempt < 60; attempt++) {
        var cand = randomPiece(state, largeChance, colorWeights);
        if (hasAnyPlacement(board, cand)) {
          pieces[slot] = cand;
          placeable[slot] = true;
          placeableCount++;
          break;
        }
      }
    }
    // Last-resort fallback: single cell (always fits while any cell is free).
    for (var slot2 = 2; slot2 >= 0 && placeableCount < minPlaceable; slot2--) {
      if (placeable[slot2]) continue;
      var anyEmpty = filled < BOARD_SIZE * BOARD_SIZE;
      if (!anyEmpty) break;
      pieces[slot2] = makePiece('dot', weightedIndex(colorWeights, rng) + 1);
      placeable[slot2] = true;
      placeableCount++;
    }
    return pieces;
  }

  /* ------------------------------------------------------------------ */
  /* ENERGY CHAIN                                                        */
  /* ------------------------------------------------------------------ */

  function findChainGroups(board, sources, minCluster) {
    // Candidate cells: non-empty coloured cells orthogonally adjacent to the
    // cells that just exploded (sources).
    var adj = {};
    var i, d;
    for (i = 0; i < sources.length; i++) {
      for (d = 0; d < 4; d++) {
        var nr = sources[i].r + DIRS4[d][0];
        var nc = sources[i].c + DIRS4[d][1];
        if (nr < 0 || nc < 0 || nr >= BOARD_SIZE || nc >= BOARD_SIZE) continue;
        var col = board[nr][nc];
        if (col >= 1 && col <= COLOR_COUNT) adj[nr * BOARD_SIZE + nc] = true;
      }
    }
    var keys = Object.keys(adj).map(Number);
    if (!keys.length) return [];

    var visited = {};
    var groups = [];
    for (i = 0; i < keys.length; i++) {
      var startKey = keys[i];
      if (visited[startKey]) continue;
      var sr = Math.floor(startKey / BOARD_SIZE);
      var sc = startKey % BOARD_SIZE;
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
          if (r2 < 0 || c2 < 0 || r2 >= BOARD_SIZE || c2 >= BOARD_SIZE) continue;
          var k2 = r2 * BOARD_SIZE + c2;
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
      var ka = a[0].r * BOARD_SIZE + a[0].c;
      var kb = b[0].r * BOARD_SIZE + b[0].c;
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
    var state = {
      rules: rules,
      board: emptyBoard(),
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
    var tray = generateTray(state);
    state.tray[0] = tray[0];
    state.tray[1] = tray[1];
    state.tray[2] = tray[2];
    return state;
  }

  /* ------------------------------------------------------------------ */
  /* Placement + resolution                                              */
  /* ------------------------------------------------------------------ */

  function placeBlock(state, trayIndex, row, col) {
    if (state.gameOver) return { valid: false, reason: 'game_over' };
    var piece = state.tray[trayIndex];
    if (!piece) return { valid: false, reason: 'empty_slot' };
    if (!canPlace(state.board, piece, row, col)) return { valid: false, reason: 'cannot_place' };

    var rules = state.rules;
    var board = state.board;
    var preClearBoard = cloneBoard(board);
    var wave0Cells = [];
    var wave0Kind = null;
    var lines = { rows: [], cols: [] };
    var linesCleared = 0;
    var seen0 = {};
    var i, r, c;

    if (piece.bomb) {
      wave0Kind = 'bomb';
      for (r = 0; r < piece.h; r++) {
        for (c = 0; c < piece.w; c++) {
          var br = row + r, bc = col + c;
          if (!seen0[br * BOARD_SIZE + bc]) {
            seen0[br * BOARD_SIZE + bc] = true;
            wave0Cells.push({ r: br, c: bc });
          }
        }
      }
      for (i = 0; i < wave0Cells.length; i++) board[wave0Cells[i].r][wave0Cells[i].c] = EMPTY;
      // A drop cannot complete a line after wiping an area, but detect anyway
      // for safety/for combined rules.
      lines = detectFullLines(board);
      linesCleared = lines.rows.length + lines.cols.length;
    } else {
      for (i = 0; i < piece.cells.length; i++) {
        board[row + piece.cells[i][0]][col + piece.cells[i][1]] = piece.color;
      }
      lines = detectFullLines(board);
      linesCleared = lines.rows.length + lines.cols.length;
      if (linesCleared > 0) {
        wave0Kind = 'line';
        for (i = 0; i < lines.rows.length; i++) {
          var rr = lines.rows[i];
          for (c = 0; c < BOARD_SIZE; c++) {
            var k = rr * BOARD_SIZE + c;
            if (!seen0[k]) { seen0[k] = true; wave0Cells.push({ r: rr, c: c }); }
          }
        }
        for (i = 0; i < lines.cols.length; i++) {
          var cc = lines.cols[i];
          for (r = 0; r < BOARD_SIZE; r++) {
            var k2 = r * BOARD_SIZE + cc;
            if (!seen0[k2]) { seen0[k2] = true; wave0Cells.push({ r: r, c: cc }); }
          }
        }
        for (i = 0; i < wave0Cells.length; i++) board[wave0Cells[i].r][wave0Cells[i].c] = EMPTY;
      }
    }

    // ---- ENERGY CHAIN: domino detonation, 0.09s apart, max depth 5 --------
    var waves = [];
    if (wave0Cells.length) {
      waves.push({ depth: 0, kind: wave0Kind, cells: wave0Cells });
    }
    var exploded = {};
    for (i = 0; i < wave0Cells.length; i++) exploded[wave0Cells[i].r * BOARD_SIZE + wave0Cells[i].c] = true;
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
          var key = cell.r * BOARD_SIZE + cell.c;
          if (exploded[key]) continue;
          exploded[key] = true;
          newCells.push(cell);
        }
      }
      newCells.sort(function (a, b) { return (a.r - b.r) || (a.c - b.c); });
      for (i = 0; i < newCells.length; i++) board[newCells[i].r][newCells[i].c] = EMPTY;
      waves.push({ depth: chainDepth, kind: 'chain', cells: newCells });
      sources = newCells;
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

    for (i = 0; i < waves.length; i++) {
      var wv = waves[i];
      var waveRaw = wv.depth === 0
        ? (rules.scorePerCell * wv.cells.length + lineBonus)
        : (rules.scorePerCell + rules.chainBonusPerCell) * wv.cells.length;
      wv.rawPoints = waveRaw;
      wv.points = waveRaw * multTotal;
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

    // ---- STAGE goal progression (v0.2) ---------------------------------------
    var stagesCleared = [];
    var stageBonus = 0;
    var stageGuard = 0;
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

    // ---- Tray refill + game over -------------------------------------------------
    var trayRefilled = false;
    var allEmpty = true;
    for (i = 0; i < state.tray.length; i++) if (state.tray[i]) allEmpty = false;
    if (allEmpty) {
      var newTray = generateTray(state);
      for (i = 0; i < newTray.length; i++) state.tray[i] = newTray[i];
      trayRefilled = true;
    }

    var anyPlaceable = canAnyPlacement(state.board, state.tray);
    var gameOver = false;
    if (!anyPlaceable) {
      state.gameOver = true;
      gameOver = true;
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
      board: state.board,
      lines: lines,
      linesCleared: linesCleared,
      wave0Kind: wave0Kind,
      waves: waves,
      chainDepth: chainDepth,
      chainCount: chainCount,
      clearedCells: clearedCells,
      directCells: directCells,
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
  /* Predictive placement preview (v0.2)                                   */
  /* ------------------------------------------------------------------ */

  function stubRng() { return 0.5; }

  function previewPlacement(state, piece, row, col) {
    // Side-effect-free simulation of what happens if `piece` is dropped at
    // (row, col): completed lines, every ENERGY CHAIN wave, score. Never
    // mutates `state` and never advances state.rng (a stub RNG is used).
    var invalid = {
      valid: false, piece: piece || null, row: row, col: col,
      placedCells: [], bombArea: null, lines: { rows: [], cols: [] },
      linesCleared: 0, wave0: null, waves: [], chainDepth: 0, chainCount: 0,
      clearedCells: 0, directCells: 0, scoreGained: 0, willClear: false,
      preClearBoard: null
    };
    if (!state || !piece || !canPlace(state.board, piece, row, col)) return invalid;

    var sim = {
      rules: state.rules,
      board: cloneBoard(state.board),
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
      preClearBoard: res.preClearBoard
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
    state.board = boardFromRows(TUTORIAL_ROWS);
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
    var size = rules.reviveSize || 3;
    var start = Math.floor((BOARD_SIZE - size) / 2);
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
    DEFAULT_RULES: DEFAULT_RULES,
    SHAPES: SHAPES,
    SHAPE_LIST: SHAPE_LIST,
    emptyBoard: emptyBoard,
    cloneBoard: cloneBoard,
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
    mergeRules: mergeRules,
    comboMultiplierFor: comboMultiplierFor,
    createState: createState,
    placeBlock: placeBlock,
    previewPlacement: previewPlacement,
    stageTargetFor: stageTargetFor,
    stageProgress: stageProgress,
    TUTORIAL_MOVE: TUTORIAL_MOVE,
    TUTORIAL_ROWS: TUTORIAL_ROWS,
    applyTutorialSetup: applyTutorialSetup,
    revive: revive
  };
});
