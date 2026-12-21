/* =========================================================================
   YANGYANG LAND — 3D 단지 뷰어 & 수지분석 계산기  (v2 · 52세대 타운하우스)
   · 순수 HTML5 Canvas 2D 자체 투영(원근) 엔진 — WebGL/Three.js 미사용
   · 두 필지만 다룸: 기리 산23(계획관리 7,780평) + 기리 193(농림 답 885평) = 8,665평
   · 52세대 타운하우스 단지(하단 19 · 중단 25 · 상단 8 + 커뮤니티 클럽하우스)
    3단 테라스 지형 · 블록형 단지 도로망(연석·보행로·차선·문주 게이트·세대 주차 진입부)
   · 모든 배치는 '개념 시안'이며 실제 지적 경계·경사·도로를 반영하지 않습니다.
   ========================================================================= */
(function () {
  'use strict';

  var TAU = Math.PI * 2;
  var PYEONG_M2 = 3.3058;
  var AREA_A = 25718;      /* ㎡ — 기리 산23 (약 7,780평) */
  var AREA_B = 2925.9;     /* ㎡ — 기리 193  (약 885평)   */

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function norm3(v) { var l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function rgb(c) { return 'rgb(' + Math.round(clamp(c[0], 0, 255)) + ',' + Math.round(clamp(c[1], 0, 255)) + ',' + Math.round(clamp(c[2], 0, 255)) + ')'; }
  function mixc(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function smoothstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function kfmt(n) { return Math.round(n).toLocaleString('ko-KR'); }

  /* ======================================================================
     1. 2D 지오메트리 유틸 (개념 필지 형상)
     ====================================================================== */
  function polyArea(P) {
    var s = 0, n = P.length;
    for (var i = 0; i < n; i++) { var a = P[i], b = P[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; }
    return Math.abs(s) / 2;
  }
  function polyCentroid(P) {
    var A = 0, cx = 0, cy = 0, n = P.length;
    for (var i = 0; i < n; i++) {
      var a = P[i], b = P[(i + 1) % n], c = a[0] * b[1] - b[0] * a[1];
      A += c; cx += (a[0] + b[0]) * c; cy += (a[1] + b[1]) * c;
    }
    A /= 2;
    return [cx / (6 * A), cy / (6 * A)];
  }
  function pointInPoly(P, x, y) {
    var c = false, n = P.length;
    for (var i = 0, j = n - 1; i < n; j = i++) {
      var xi = P[i][0], yi = P[i][1], xj = P[j][0], yj = P[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) c = !c;
    }
    return c;
  }
  function distToPolyEdge(P, x, y) {
    var best = 1e9, n = P.length;
    for (var i = 0; i < n; i++) {
      var a = P[i], b = P[(i + 1) % n];
      var dx = b[0] - a[0], dy = b[1] - a[1];
      var t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1);
      var qx = a[0] + t * dx, qy = a[1] + t * dy;
      var d = Math.sqrt((x - qx) * (x - qx) + (y - qy) * (y - qy));
      if (d < best) best = d;
    }
    return best;
  }
  function distToLine(pts, x, y) {
    var best = 1e9;
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1];
      var dx = b[0] - a[0], dy = b[1] - a[1];
      var t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1);
      var qx = a[0] + t * dx, qy = a[1] + t * dy;
      var d = Math.sqrt((x - qx) * (x - qx) + (y - qy) * (y - qy));
      if (d < best) best = d;
    }
    return best;
  }
  function resizePoly(P, c, k) { return P.map(function (p) { return [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]; }); }

  /* 개념 필지: 기리 산23(임야 7,780평) + 여기에 붙은 기리 193(답 885평) */
  var A_RAW = [[-84, -44], [-30, -52], [24, -49], [66, -30], [80, 6], [66, 50], [34, 80], [-16, 86], [-58, 66], [-86, 30], [-92, -6]];
  var PAR = (function () {
    var c0 = polyCentroid(A_RAW);
    var k = Math.sqrt(AREA_A / polyArea(A_RAW));
    var A = resizePoly(A_RAW, c0, k);
    var P0 = [c0[0] + (A_RAW[0][0] - c0[0]) * k, c0[1] + (A_RAW[0][1] - c0[1]) * k];
    var P1 = [c0[0] + (A_RAW[1][0] - c0[0]) * k, c0[1] + (A_RAW[1][1] - c0[1]) * k];
    var lo = 5, hi = 120, h = 20, B = null;
    for (var i = 0; i < 50; i++) {
      h = (lo + hi) / 2;
      B = [[P0[0], P0[1]], [P1[0], P1[1]], [P1[0] + 5.5, P1[1] - h], [P0[0] - 20, P0[1] - h]];
      if (polyArea(B) < AREA_B) lo = h; else hi = h;
    }
    return { A: A, B: B, P0: P0, P1: P1 };
  })();
  var PolyA = PAR.A, PolyB = PAR.B;

  /* 193 필지 내부의 쌍선형 좌표 (s: 서→동 0..1, t: 북(산23쪽)→남(도로쪽) 0..1) */
  function bPt(s, t) {
    var P0 = PAR.P0, P1 = PAR.P1, P0b = PAR.B[3], P1b = PAR.B[2];
    var tx = P0[0] + (P1[0] - P0[0]) * s, ty = P0[1] + (P1[1] - P0[1]) * s;
    var bx = P0b[0] + (P1b[0] - P0b[0]) * s, by = P0b[1] + (P1b[1] - P0b[1]) * s;
    return [tx + (bx - tx) * t, ty + (by - ty) * t];
  }

  /* 도로: 193 필지 남쪽 변에 나란한 왕복 2차선 포장도로 */
  var ROAD = (function () {
    var P0b = PAR.B[3], P1b = PAR.B[2];
    var mid = [(P0b[0] + P1b[0]) / 2, (P0b[1] + P1b[1]) / 2];
    var ex = P1b[0] - P0b[0], ey = P1b[1] - P0b[1];
    var el = Math.sqrt(ex * ex + ey * ey); ex /= el; ey /= el;
    var nx = ey, ny = -ex;
    var cx = mid[0] + nx * 8.5, cy = mid[1] + ny * 8.5;
    return {
      e: [ex, ey], n: [nx, ny], c: [cx, cy],
      pt: function (t) { return [cx + ex * t, cy + ey * t]; }
    };
  })();

  /* ======================================================================
     2. 지형 — 자연 지형(글램핑·원형) / 3단 테라스 지형(타운하우스)
     ====================================================================== */
  var TERR = {
    lowerY: -5,    /* 하단 → 중단 (y: -5 → 0 에서 3.4m 상승 — 5m 폭 옹벽형 사면) */
    midY: 0,
    upperY: 50,    /* 중단 → 상단 (y: 50 → 55 에서 3.4m 상승) */
    upperTopY: 55,
    step: 3.4
  };

  function outerHill(x, y) {
    var r = Math.sqrt(x * x * 0.9 + (y - 18) * (y - 18));
    var ridge = 0.55 + 0.45 * Math.sin(x * 0.028 + 0.8) * Math.cos(y * 0.024 + 0.3);
    var h = 20 * ridge * smoothstep(108, 290, r);
    h += 5 * smoothstep(120, 200, r);
    var dd = Math.sqrt((x + 73) * (x + 73) + (y + 100) * (y + 100));
    h *= smoothstep(85, 150, dd);       /* 193·왕복 2차선 도로 주변은 평탄 유지 */
    return h;
  }
  function terraceFactor(x, y) {
    if (pointInPoly(PolyA, x, y)) return 1;
    var d = distToPolyEdge(PolyA, x, y);
    return clamp(1 - d / 16, 0, 1);
  }
  function terraceRaw(x, y) {
    return TERR.step * smoothstep(TERR.lowerY, TERR.midY, y) + TERR.step * smoothstep(TERR.upperY, TERR.upperTopY, y);
  }
  function terrainNat(x, y) {
    var t = clamp((y + 58) / 162, 0, 1);
    var s = t * t * (3 - 2 * t);
    var h = 9.6 * s;
    var dx1 = x - 50, dy1 = y - 72;
    h += 3.0 * Math.exp(-(dx1 * dx1 + dy1 * dy1) / (2 * 30 * 30));
    var dx2 = x + 84, dy2 = y - 8;
    h += 1.3 * Math.exp(-(dx2 * dx2 + dy2 * dy2) / (2 * 24 * 24));
    return h + outerHill(x, y) * (pointInPoly(PolyA, x, y) ? 0 : 0.6);
  }
  function terrainTown(x, y) {
    return terraceRaw(x, y) * terraceFactor(x, y) + outerHill(x, y);
  }
  var TH_IMPL = terrainNat;
  function terrainH(x, y) { return TH_IMPL(x, y); }

  var LIGHT = norm3([-0.48, 0.36, 0.80]);     /* 광원(북서쪽 위) */
  var SHADOW_DIR = [0.62, -0.48];             /* 그림자 드리움 방향(간이) */

  function terrainColorAt(x, y, z, quad, steep) {
    var inA = pointInPoly(PolyA, x, y), inB = pointInPoly(PolyB, x, y);
    var nz = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
    var jitter = (Math.abs(nz) - 0.5) * 4.6;
    if (inA) {
      if (steep) return [92 + jitter * 0.6, 104 + jitter * 0.6, 78 + jitter * 0.6];   /* 3단 테라스 사면(잔디·석축) */
      if (quad === 'town') {
        var e = clamp(z / 7.0, 0, 1);
        return mixc([58, 97, 63], [104, 130, 76], e).map(function (v) { return v + jitter * 0.5; });
      }
      var e0 = clamp(z / 11, 0, 1);
      return mixc([44, 78, 54], [76, 104, 64], e0).map(function (v) { return v + jitter * 0.6; });
    }
    if (inB) {
      if (quad === 'raw') {
        var stripe = (Math.floor((y * 0.99 + x * 0.147 + 300) / 4.6) % 2) ? 9 : -7;
        return [132 + stripe + jitter * 0.4, 148 + stripe + jitter * 0.4, 90 + stripe * 0.6 + jitter * 0.4];
      }
      return [86, 102, 74].map(function (v) { return v + jitter * 0.5; });
    }
    var e2 = clamp(z / 20, 0, 1);
    return mixc([26, 50, 40], [54, 82, 58], e2).map(function (v) { return v + jitter * 0.9; });
  }

  /* 비균일 지형 메쉬: 필지 주변은 촘촘히(테라스 단차 표현), 외곽 산지는 듬성듬성 */
  function axisNodes(oMin, fMin, fMax, fStep, oMax, cStep) {
    var arr = [], v;
    for (v = oMin; v < fMin - 0.001; v += cStep) arr.push(v);
    for (v = fMin; v <= fMax + 0.001; v += fStep) arr.push(Math.round(v * 100) / 100);
    for (v = fMax + cStep; v <= oMax + 0.001; v += cStep) arr.push(v);
    return arr;
  }
  function buildTerrainMesh(fStepX, fStepY, fn, quadKind) {
    var XS = axisNodes(-410, -140, 130, fStepX, 410, 30);
    var YS = axisNodes(-330, -140, 130, fStepY, 450, 30);
    var cols = XS.length - 1, rows = YS.length - 1;
    var H = [];
    for (var j = 0; j <= rows; j++) {
      H[j] = [];
      for (var i = 0; i <= cols; i++) H[j][i] = fn(XS[i], YS[j]);
    }
    var quads = [];
    for (var jj = 0; jj < rows; jj++) {
      for (var ii = 0; ii < cols; ii++) {
        var xa = XS[ii], xb = XS[ii + 1], ya = YS[jj], yb = YS[jj + 1];
        var ha = H[jj][ii], hb = H[jj][ii + 1], hc = H[jj + 1][ii + 1], hd = H[jj + 1][ii];
        var cw = xb - xa, ch = yb - ya;
        var e1 = [cw, 0, hb - ha], e2 = [0, ch, hd - ha];
        var n = norm3([e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]);
        if (n[2] < 0) n = [-n[0], -n[1], -n[2]];
        var sh = 0.80 + 0.42 * Math.max(0, dot3(n, LIGHT));
        var cxm = (xa + xb) / 2, cym = (ya + yb) / 2, czm = (ha + hb + hc + hd) / 4;
        var hRange = Math.max(ha, hb, hc, hd) - Math.min(ha, hb, hc, hd);
        var steep = hRange > Math.min(cw, ch) * 0.26;
        var cDev = terrainColorAt(cxm, cym, czm, quadKind, steep).map(function (v) { return v * sh; });
        var cRaw = terrainColorAt(cxm, cym, czm, 'raw', steep).map(function (v) { return v * sh; });
        quads.push({
          p: [[xa, ya, ha], [xb, ya, hb], [xb, yb, hc], [xa, yb, hd]],
          dev: rgb(cDev), raw: rgb(cRaw)
        });
      }
    }
    return quads;
  }

  /* 등고선 (Marching squares) — 자연 지형 전용 */
  function buildContours() {
    var step = 5, x0 = -130, x1 = 110, y0 = -85, y1 = 120;
    var levels = [2, 4, 6, 8, 10, 12];
    var out = levels.map(function (lv) { return { z: lv, segs: [] }; });
    for (var x = x0; x < x1; x += step) {
      for (var y = y0; y < y1; y += step) {
        var cs = [[x, y, terrainNat(x, y)], [x + step, y, terrainNat(x + step, y)], [x + step, y + step, terrainNat(x + step, y + step)], [x, y + step, terrainNat(x, y + step)]];
        for (var li = 0; li < levels.length; li++) {
          var lv = levels[li], pts = [];
          for (var e = 0; e < 4; e++) {
            var a = cs[e], b = cs[(e + 1) % 4];
            if ((a[2] - lv) * (b[2] - lv) < 0) {
              var t = (lv - a[2]) / (b[2] - a[2]);
              pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
            }
          }
          if (pts.length >= 2) out[li].segs.push([pts[0][0], pts[0][1], pts[1][0], pts[1][1]]);
          if (pts.length === 4) out[li].segs.push([pts[2][0], pts[2][1], pts[3][0], pts[3][1]]);
        }
      }
    }
    return out;
  }

  /* ======================================================================
     3. 씬 구성 공통 유틸
     ====================================================================== */
  function Face(pts, n, color, alpha) {
    var cx = 0, cy = 0, cz = 0;
    for (var i = 0; i < pts.length; i++) { cx += pts[i][0]; cy += pts[i][1]; cz += pts[i][2]; }
    var k = pts.length;
    return { p: pts, n: n, c: color, a: alpha == null ? 1 : alpha, ctr: [cx / k, cy / k, cz / k] };
  }
  function faceShade(base, n, boost) {
    var k = (boost || 1) * (0.56 + 0.50 * Math.max(0, dot3(n, LIGHT)));
    return rgb([base[0] * k, base[1] * k, base[2] * k]);
  }
  /* 로컬(u=가로 x, v=깊이 y, front = -v) → 월드 변환 박스 */
  function boxFaces(out, cx, cy, w, d, h, rot, z0, palette, opt) {
    opt = opt || {};
    var ux = [Math.cos(rot), Math.sin(rot)], uy = [-Math.sin(rot), Math.cos(rot)];
    function P(lx, ly, lz) {
      return [cx + lx * ux[0] + ly * uy[0], cy + lx * ux[1] + ly * uy[1], z0 + lz];
    }
    var hw = w / 2, hd = d / 2;
    var c = [P(-hw, -hd, 0), P(hw, -hd, 0), P(hw, hd, 0), P(-hw, hd, 0)];
    var cT = [P(-hw, -hd, h), P(hw, -hd, h), P(hw, hd, h), P(-hw, hd, h)];
    var nF = [-uy[0], -uy[1], 0], nB = [uy[0], uy[1], 0], nR = [ux[0], ux[1], 0], nL = [-ux[0], -ux[1], 0], nUp = [0, 0, 1];
    var sides = [
      { a: 0, b: 1, n: nF, s0: [-hw, -hd], s1: [hw, -hd] },
      { a: 1, b: 2, n: nR, s0: [hw, -hd], s1: [hw, hd] },
      { a: 2, b: 3, n: nB, s0: [hw, hd], s1: [-hw, hd] },
      { a: 3, b: 0, n: nL, s0: [-hw, hd], s1: [-hw, -hd] }
    ];
    for (var si = 0; si < 4; si++) {
      var sd = sides[si];
      out.push(Face([c[sd.a], c[sd.b], cT[sd.b], cT[sd.a]], sd.n, faceShade(palette.wall, sd.n), opt.alpha == null ? 1 : opt.alpha));
      if (palette.window && opt.win !== false) {
        var f0 = opt.winPad == null ? 0.10 : opt.winPad;
        var b0 = sd.s0[0] + (sd.s1[0] - sd.s0[0]) * f0, b1 = sd.s0[0] + (sd.s1[0] - sd.s0[0]) * (1 - f0);
        var g0 = sd.s0[1] + (sd.s1[1] - sd.s0[1]) * f0, g1 = sd.s0[1] + (sd.s1[1] - sd.s0[1]) * (1 - f0);
        var zA = h * (opt.winLow == null ? 0.30 : opt.winLow), zB = h * (opt.winHigh == null ? 0.78 : opt.winHigh);
        var ox = sd.n[0] * 0.09, oy = sd.n[1] * 0.09;
        var wp = [
          P(b0, g0, zA), P(b1, g1, zA), P(b1, g1, zB), P(b0, g0, zB)
        ].map(function (p) { return [p[0] + ox, p[1] + oy, p[2]]; });
        out.push(Face(wp, sd.n, rgb(palette.window), opt.winAlpha == null ? 0.96 : opt.winAlpha));
      }
    }
    out.push(Face([cT[0], cT[1], cT[2], cT[3]], nUp, faceShade(palette.roof, nUp, 1.04), opt.alpha == null ? 1 : opt.alpha));
    return { P: P, ux: ux, uy: uy };
  }

  /* 박공지붕 (용마루는 로컬 x 방향, 처마는 앞·뒤 = ±y) */
  function gableRoof(out, cx, cy, w, d, h, rise, rot, z0, color, over) {
    over = over == null ? 0.9 : over;
    var ux = [Math.cos(rot), Math.sin(rot)], uy = [-Math.sin(rot), Math.cos(rot)];
    function P(lx, ly, lz) { return [cx + lx * ux[0] + ly * uy[0], cy + lx * ux[1] + ly * uy[1], z0 + lz]; }
    var hw = w / 2 + over, hd = d / 2 + over;
    var e0 = P(-hw, -hd, h), e1 = P(hw, -hd, h), e2 = P(hw, hd, h), e3 = P(-hw, hd, h), r0 = P(-hw, 0, h + rise), r1 = P(hw, 0, h + rise);
    var nS = norm3([-uy[0] * rise, -uy[1] * rise, hd]); var nN = norm3([uy[0] * rise, uy[1] * rise, hd]);
    out.push(Face([e0, e1, r1, r0], nS, faceShade(color, nS)));
    out.push(Face([e2, e3, r0, r1], nN, faceShade(color, nN)));
  }

  /* 접선 방향으로 평행 이동한 폴리라인 (연석·보행로용) */
  function offsetPolyline(pts, d) {
    var out = [], n = pts.length;
    for (var i = 0; i < n; i++) {
      var p = pts[i];
      var pPrev = pts[Math.max(0, i - 1)], pNext = pts[Math.min(n - 1, i + 1)];
      var dx = pNext[0] - pPrev[0], dy = pNext[1] - pPrev[1];
      var l = Math.sqrt(dx * dx + dy * dy) || 1;
      var nx = dy / l, ny = -dx / l;
      var k = 1;
      if (i > 0 && i < n - 1) {
        var ax = p[0] - pPrev[0], ay = p[1] - pPrev[1], bx = pNext[0] - p[0], by = pNext[1] - p[1];
        var la = Math.sqrt(ax * ax + ay * ay) || 1, lb = Math.sqrt(bx * bx + by * by) || 1;
        var cosHalf = Math.max(0.45, ((ax / la) * (bx / lb) + (ay / la) * (by / lb)));
        k = 1 / Math.max(0.55, Math.sqrt(Math.max(0.05, (1 + (ax * bx + ay * by) / (la * lb)) / 2)));
        if (cosHalf < 0) k = 1;
      }
      out.push([p[0] + nx * d * k, p[1] + ny * d * k]);
    }
    return out;
  }
  function densify(pts, step) {
    var out = [];
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1];
      var l = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1]));
      var n = Math.max(1, Math.round(l / step));
      for (var k = 0; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  /* 도로·산책로 리본(지면에 깔린 띠) */
  function ribbonQuads(pts, half, lift) {
    var out = [];
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1];
      var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy) || 1;
      var nx = dy / l * half, ny = -dx / l * half;
      var p1 = [a[0] + nx, a[1] + ny], p2 = [b[0] + nx, b[1] + ny], p3 = [b[0] - nx, b[1] - ny], p4 = [a[0] - nx, a[1] - ny];
      out.push([p1, p2, p3, p4].map(function (p) { return [p[0], p[1], terrainH(p[0], p[1]) + lift]; }));
    }
    return out;
  }
  function dashQuads(pts, half, dashLen, gapLen, lift) {
    var out = [], acc = 0, on = true, segStart = null;
    function add(a, b) {
      var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy) || 1;
      var nx = dy / l * half, ny = -dx / l * half;
      out.push([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]].map(function (p) { return [p[0], p[1], terrainH(p[0], p[1]) + lift]; }));
    }
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1];
      var segLen = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1]));
      var cur = a, rem = segLen;
      while (rem > 1e-6) {
        var limit = on ? dashLen - acc : gapLen - acc;
        var take = Math.min(rem, limit);
        var t = take / segLen;
        var nxt = [cur[0] + (b[0] - cur[0]) * t, cur[1] + (b[1] - cur[1]) * t];
        if (on) {
          if (!segStart) segStart = cur;
          if (Math.abs(acc + take - dashLen) < 1e-4) { add(segStart, nxt); segStart = null; }
        }
        acc += take; rem -= take; cur = nxt;
        if (on && acc >= dashLen - 1e-6) { on = false; acc = 0; segStart = null; }
        else if (!on && acc >= gapLen - 1e-6) { on = true; acc = 0; }
      }
    }
    return out;
  }
  function ellipsePts(cx, cy, rx, ry, n, wob) {
    var pts = [];
    for (var i = 0; i < n; i++) {
      var a = i / n * TAU, r = 1 + (wob ? wob * Math.sin(3 * a + 0.7) : 0);
      pts.push([cx + rx * r * Math.cos(a), cy + ry * r * Math.sin(a)]);
    }
    return pts;
  }
  function circlePoly(cx, cy, r, n) { return ellipsePts(cx, cy, r, r, n || 18, 0); }
  function discPoly(x, y, r, opt) {
    var rx = opt && opt.rx ? opt.rx : r, ry = opt && opt.ry ? opt.ry : r;
    return ellipsePts(x, y, rx, ry, 22, 0);
  }

  /* ops 빌더 (배열을 씬 생성 시점에 미리 계산) */
  function makeOps() {
    return {
      _ribbons: [], _dashes: [], _fills: [], _lines: [],
      ribbon: function (pts, half, lift, color) {
        this._ribbons.push({ quads: ribbonQuads(pts, half, lift), color: color });
      },
      dash: function (pts, half, dashLen, gapLen, lift, color) {
        var qs = dashQuads(pts, half, dashLen, gapLen, lift);
        this._dashes.push(qs.map(function (q) { q.color = color; return q; }));
      },
      disc: function (x, y, r, color, lift, opt) {
        var poly = discPoly(x, y, r, opt || null);
        var pts = poly.map(function (p) { return [p[0], p[1], terrainH(p[0], p[1]) + lift]; });
        this._fills.push({ pts: pts, color: color });
      },
      quads: function (qArr, color, edge) {
        for (var i = 0; i < qArr.length; i++) this._fills.push({ pts: qArr[i], color: color, edge: edge || null });
      },
      lines: function (segs, w, color) {
        var arr = [];
        for (var i = 0; i < segs.length; i++) {
          var s = segs[i];
          arr.push({ pts: [[s[0][0], s[0][1], terrainH(s[0][0], s[0][1]) + 0.2], [s[1][0], s[1][1], terrainH(s[1][0], s[1][1]) + 0.2]], w: w, color: color });
        }
        this._lines = this._lines.concat(arr);
      }
    };
  }

  /* ---------- 공통: 진입로(왕복 2차선 → 193 → 문주 → 단지) ---------- */
  function buildEntry(ops) {
    var roadEntry = ROAD.pt(-4);
    var bBottom = bPt(0.52, 1.0);
    var bMid = bPt(0.52, 0.55);
    var bTop = bPt(0.52, 0.0);
    ops.ribbon([[roadEntry[0] - ROAD.e[0] * 0.1, roadEntry[1] - ROAD.e[1] * 0.1], bBottom, bMid, bTop], 3.0, 0.14, '#39414c');
    return bTop;
  }
  function buildParking(ops) {
    var area = [bPt(0.06, 0.10), bPt(0.44, 0.10), bPt(0.44, 0.92), bPt(0.06, 0.92)];
    var q = [[area[0], area[1], area[2], area[3]].map(function (p) { return [p[0], p[1], terrainH(p[0], p[1]) + 0.12]; })];
    ops.quads(q, '#4a525d', '#3a424c');
    var lines = [];
    for (var i = 0; i <= 6; i++) {
      var s = 0.08 + i * 0.06;
      lines.push([bPt(s, 0.16), bPt(s, 0.40)]);
      lines.push([bPt(s, 0.62), bPt(s, 0.86)]);
    }
    ops.lines(lines, 0.13, 'rgba(232,226,210,0.62)');
    return area;
  }
  function buildGarden(ops) {
    var beds = [
      { s: 0.63, t: 0.22, r: 4.2, c: [154, 138, 196] },
      { s: 0.82, t: 0.36, r: 5.0, c: [199, 122, 138] },
      { s: 0.66, t: 0.66, r: 3.8, c: [216, 181, 106] },
      { s: 0.89, t: 0.72, r: 4.4, c: [124, 160, 122] },
      { s: 0.76, t: 0.50, r: 2.6, c: [232, 200, 140] }
    ];
    for (var i = 0; i < beds.length; i++) {
      var b = beds[i], p = bPt(b.s, b.t);
      ops.disc(p[0], p[1], b.r, rgb(b.c), 0.22);
      ops.disc(p[0], p[1], b.r * 0.45, rgb([b.c[0] * 1.12, b.c[1] * 1.12, b.c[2] * 1.12]), 0.26);
    }
    var path = [bPt(0.50, 0.86), bPt(0.58, 0.66), bPt(0.64, 0.50), bPt(0.74, 0.34), bPt(0.88, 0.22)];
    ops.ribbon(path, 1.1, 0.2, '#c9b58f');
    var path2 = [bPt(0.64, 0.50), bPt(0.82, 0.52), bPt(0.93, 0.62)];
    ops.ribbon(path2, 0.9, 0.2, '#c9b58f');
  }
  function buildFarm(ops) {
    var cols2 = [0.585, 0.64, 0.695, 0.75, 0.805, 0.86, 0.915];
    for (var i = 0; i < cols2.length; i++) {
      var pts = [bPt(cols2[i], 0.12), bPt(cols2[i], 0.5), bPt(cols2[i], 0.9)];
      ops.ribbon(pts, 1.5, 0.2, i % 2 ? '#7d9b56' : '#93a85e');
    }
    ops.ribbon([bPt(0.55, 0.9), bPt(0.95, 0.9)], 1.0, 0.21, '#c9b58f');
  }
  function rectPoly(cx, cy, w, d, rot) {
    var ux = [Math.cos(rot), Math.sin(rot)], uy = [-Math.sin(rot), Math.cos(rot)];
    var hw = w / 2, hd = d / 2;
    return [
      [cx - hw * ux[0] - hd * uy[0], cy - hw * ux[1] - hd * uy[1]],
      [cx + hw * ux[0] - hd * uy[0], cy + hw * ux[1] - hd * uy[1]],
      [cx + hw * ux[0] + hd * uy[0], cy + hw * ux[1] + hd * uy[1]],
      [cx - hw * ux[0] + hd * uy[0], cy - hw * ux[1] + hd * uy[1]]
    ];
  }
  function convexHull(pts) {
    pts = pts.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    function cross(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    var lo = [], hi = [];
    for (var i = 0; i < pts.length; i++) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], pts[i]) <= 0) lo.pop(); lo.push(pts[i]); }
    for (var j = pts.length - 1; j >= 0; j--) { while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], pts[j]) <= 0) hi.pop(); hi.push(pts[j]); }
    hi.pop(); lo.pop();
    return lo.concat(hi);
  }
  function pushBoxShadow(scene, cx, cy, w, d, h, rot) {
    var r = rectPoly(cx, cy, w, d, rot);
    var offx = SHADOW_DIR[0] * h * 0.72, offy = SHADOW_DIR[1] * h * 0.70;
    var all = r.concat(r.map(function (p) { return [p[0] + offx, p[1] + offy]; }));
    scene.shadows.push({ poly: convexHull(all), h: 0 });
  }
  function addCar(scene, x, y, rot, ci) {
    var cols = [[232, 232, 234], [176, 184, 194], [54, 64, 80], [172, 72, 66], [212, 198, 166], [92, 104, 120], [40, 44, 52]];
    var col = cols[ci % cols.length];
    var z = terrainH(x, y) + 0.05;
    boxFaces(scene.faces, x, y, 4.3, 1.8, 0.86, rot + Math.PI / 2, z, { wall: col, roof: [col[0] * 0.78, col[1] * 0.78, col[2] * 0.78] }, { win: false });
    boxFaces(scene.faces, x, y, 2.3, 1.62, 0.62, rot + Math.PI / 2, z + 0.86, { wall: [40, 52, 66], roof: [col[0] * 0.86, col[1] * 0.86, col[2] * 0.86] }, { win: false });
    scene.shadows.push({ poly: rectPoly(x, y, 4.5, 2.0, rot + Math.PI / 2), h: 1.2 });
  }
  function carList() {
    var L = [];
    for (var i = 0; i < 6; i++) {
      var s = 0.095 + i * 0.06;
      var p = bPt(s, 0.30), q = bPt(s + 0.002, 0.34);
      var rot = Math.atan2(q[1] - p[1], q[0] - p[0]);
      L.push([p[0], p[1], rot]);
      if (i % 2 === 0) { var p2 = bPt(s, 0.76); L.push([p2[0], p2[1], rot]); }
    }
    return L;
  }

  /* ---------- 공통: 나무 ---------- */
  function addTrees(scene, blocked, densityFn, opts) {
    opts = opts || {};
    var rnd = mulberry32(20261221);
    var want = opts.count || 140;
    var placed = 0, tries = 0;
    var tones = [
      { c: [58, 98, 66], h: [86, 124, 82] },
      { c: [48, 88, 62], h: [78, 116, 78] },
      { c: [74, 108, 62], h: [106, 134, 80] },
      { c: [92, 102, 58], h: [132, 130, 78] },
      { c: [40, 78, 60], h: [70, 106, 76] }
    ];
    while (placed < want && tries < 7000) {
      tries++;
      var x = -190 + rnd() * 380, y = -150 + rnd() * 320;
      var prob = densityFn(x, y, rnd);
      if (rnd() > prob) continue;
      if (blocked(x, y)) continue;
      var z = terrainH(x, y);
      var pine = rnd() < (opts.pineRatio == null ? 0.46 : opts.pineRatio);
      var h = pine ? 9 + rnd() * 5 : 6 + rnd() * 3.6;
      var r = pine ? 2.7 + rnd() * 0.9 : 2.9 + rnd() * 1.2;
      var tone = tones[Math.floor(rnd() * tones.length)];
      scene.trees.push({ x: x, y: y, z: z, h: h, r: r, pine: pine, c: tone.c, hl: tone.h, seed: rnd() });
      scene.shadows.push({ poly: circlePoly(x + SHADOW_DIR[0] * h * 0.5, y + SHADOW_DIR[1] * h * 0.48, r * 1.1, 8), h: 0 });
      placed++;
    }
  }
  function addTree(scene, x, y, small, pine) {
    if (!pointInPoly(PolyA, x, y) && !pointInPoly(PolyB, x, y)) return;
    var z = terrainH(x, y);
    var tones = [{ c: [64, 106, 70], h: [96, 136, 90] }, { c: [74, 112, 66], h: [110, 140, 84] }, { c: [52, 94, 64], h: [84, 122, 80] }];
    var t = tones[Math.abs(Math.round(x + y)) % tones.length];
    scene.trees.push({ x: x, y: y, z: z, h: small ? 5.4 : 8.2, r: small ? 2.1 : 2.9, pine: !!pine, c: t.c, hl: t.h, seed: 0.5 });
    scene.shadows.push({ poly: circlePoly(x + SHADOW_DIR[0] * 2.4, y + SHADOW_DIR[1] * 2.2, (small ? 2.1 : 2.9) * 1.05, 8), h: 0 });
  }

  /* ======================================================================
     3-1. MODE: 타운하우스 단지 (기본 메인 · 52세대 · 3단 테라스)
     ====================================================================== */
  var TOWN = (function () {
    var R = {
      lowerY: -32.6, middleY: 26.4, upperY: 80.2, spineX: -4,
      lower: [-90, 71], middle: [-88, 80], upper: [-50, 41],
      entryX: -64.5, gateY: -51.5, entryTopY: -58.9
    };
    var PITCH = 12.4, HALF_D = 6.8;      /* 세대 필지 폭 12.4m · 깊이 13.6m */
    var ROWS = [
      { id: 'LS', y: -47.0, face: 1, terr: 0, roadY: -32.6, xs: [-83.2, -46.0, -33.6, -21.2, 16.0, 28.4] },
      { id: 'LN', y: -20.0, face: -1, terr: 0, roadY: -32.6, xs: [-90.6, -78.2, -65.8, -53.4, -41.0, -28.6, -16.2, 8.6, 21.0, 33.4, 45.8, 58.2, 70.6] },
      { id: 'MS', y: 14.0, face: 1, terr: 1, roadY: 26.4, xs: [-87.6, -75.2, -62.8, -50.4, -38.0, -25.6, -13.2, 11.6, 24.0, 36.4, 48.8, 61.2, 73.6] },
      { id: 'MN', y: 40.0, face: -1, terr: 1, roadY: 26.4, xs: [-79.4, -67.0, -54.6, -42.2, -29.8, -17.4, 7.4, 19.8, 32.2, 44.6, 57.0, 69.4] },
      { id: 'US', y: 67.0, face: 1, terr: 2, roadY: 80.2, xs: [-53.6, -41.2, -28.8, -16.4, 8.4, 20.8, 33.2, 45.6] }
    ];
    var houses = [];
    for (var ri = 0; ri < ROWS.length; ri++) {
      var row = ROWS[ri];
      for (var k = 0; k < row.xs.length; k++) {
        houses.push({
          x: row.xs[k], y: row.y, row: row.id, terr: row.terr, face: row.face,
          rot: row.face > 0 ? Math.PI : 0,
          gap: Math.max(1.6, Math.abs(row.y - row.roadY) - 3.0 - HALF_D)
        });
      }
    }
    var club = { x: -4, y: 91.2, w: 17.0, d: 8.8, h: 6.2, rot: 0 };
    return {
      R: R, PITCH: PITCH, HALF_D: HALF_D, ROWS: ROWS, houses: houses, club: club,
      counts: { LS: 6, LN: 13, MS: 13, MN: 12, US: 8 }   /* 하단 19 · 중단 25 · 상단 8 = 52세대 */
    };
  })();

  /* 타운하우스 로컬 좌표 헬퍼: 월드 (x,y) → 필지 중심 기준 로컬 (lx,ly) */
  function lotToWorld(h, lx, ly) {
    var c = Math.cos(h.rot), s = Math.sin(h.rot);
    /* ux = (cos, sin), uy = (-sin, cos) */
    return [h.x + lx * c + ly * (-s), h.y + lx * s + ly * c];
  }

  function houseFaces(sc, h, idx) {
    var x = h.x, y = h.y, rot = h.rot;
    var z0 = terrainH(x, y);
    var W = 8.6, D = 8.4, H = 6.0, BURY = 1.5;
    var ux = [Math.cos(rot), Math.sin(rot)], uy = [-Math.sin(rot), Math.cos(rot)];
    function P(lx, ly, lz) { return [x + lx * ux[0] + ly * uy[0], y + lx * ux[1] + ly * uy[1], z0 + lz]; }
    var hw = W / 2, hd = D / 2, hx = -1.25;      /* 집은 필지 왼쪽으로 살짝 치우쳐 오른쪽에 측면 주차장 */
    function L(lx, ly, lz) { return P(hx + lx, ly, lz); }
    var WALL_TONES = [[234, 226, 210], [226, 214, 194], [214, 208, 196], [240, 235, 224], [220, 212, 196]];
    var ROOF_TONES = [[52, 58, 68], [46, 52, 62], [74, 62, 52], [58, 66, 76], [42, 48, 58]];
    var wallT = WALL_TONES[idx % WALL_TONES.length];
    var roofT = ROOF_TONES[(idx * 3 + 1) % ROOF_TONES.length];
    var WOOD = [148, 112, 72], STONE = [128, 122, 110];
    var WIN_LIT = [[252, 208, 130], [250, 196, 116], [255, 220, 156], [246, 188, 110]];
    var winC = WIN_LIT[idx % WIN_LIT.length];
    var zb = z0 - BURY, zt = z0 + H;
    var nF = [-uy[0], -uy[1], 0], nB = [uy[0], uy[1], 0], nR = [ux[0], ux[1], 0], nL = [-ux[0], -ux[1], 0];

    /* 벽체 4면 (지면 아래 BURY만큼 연장해 경사 보정) */
    sc.faces.push(Face([L(-hw, -hd, zb), L(hw, -hd, zb), L(hw, -hd, zt), L(-hw, -hd, zt)], nF, faceShade(wallT, nF)));
    sc.faces.push(Face([L(hw, hd, zb), L(-hw, hd, zb), L(-hw, hd, zt), L(hw, hd, zt)], nB, faceShade(wallT, nB)));
    sc.faces.push(Face([L(hw, -hd, zb), L(hw, hd, zb), L(hw, hd, zt), L(hw, -hd, zt)], nR, faceShade(wallT, nR)));
    sc.faces.push(Face([L(-hw, hd, zb), L(-hw, -hd, zb), L(-hw, -hd, zt), L(-hw, hd, zt)], nL, faceShade(wallT, nL)));
    /* 1층 하단 석재 플린스 띠 */
    var PZ = 0.52;
    sc.faces.push(Face([L(-hw, -hd - 0.02, z0), L(hw, -hd - 0.02, z0), L(hw, -hd - 0.02, z0 + PZ), L(-hw, -hd - 0.02, z0 + PZ)], nF, faceShade(STONE, nF, 0.95)));
    sc.faces.push(Face([L(hw, hd + 0.02, z0), L(-hw, hd + 0.02, z0), L(-hw, hd + 0.02, z0 + PZ), L(hw, hd + 0.02, z0 + PZ)], nB, faceShade(STONE, nB, 0.95)));

    /* 창호: 앞면(1·2층), 뒷면, 좌·우 측면 */
    function winFace(n, make) {
      sc.faces.push(Face(make(0.07), n, rgb(mixc(winC, [255, 236, 190], (idx % 3) * 0.08)), 0.97));
    }
    // 앞면 1층: 큰 창 + 현관문 + 작은 창
    winFace(nF, function (o) { return [L(-3.7, -hd - o, z0 + 1.0), L(-1.25, -hd - o, z0 + 1.0), L(-1.25, -hd - o, z0 + 2.45), L(-3.7, -hd - o, z0 + 2.45)]; });
    winFace(nF, function (o) { return [L(0.95, -hd - o, z0 + 1.0), L(3.45, -hd - o, z0 + 1.0), L(3.45, -hd - o, z0 + 2.45), L(0.95, -hd - o, z0 + 2.45)]; });
    // 현관문 (우드 도어)
    sc.faces.push(Face([L(-0.55, -hd - 0.08, z0 + 0.12), L(0.5, -hd - 0.08, z0 + 0.12), L(0.5, -hd - 0.08, z0 + 2.25), L(-0.55, -hd - 0.08, z0 + 2.25)], nF, faceShade(WOOD, nF, 1.12)));
    // 앞면 2층: 발코니 도어 겸 창 + 좌우 창
    winFace(nF, function (o) { return [L(-3.6, -hd - o, z0 + 3.75), L(-1.35, -hd - o, z0 + 3.75), L(-1.35, -hd - o, z0 + 5.2), L(-3.6, -hd - o, z0 + 5.2)]; });
    winFace(nF, function (o) { return [L(-0.45, -hd - o, z0 + 3.3), L(1.45, -hd - o, z0 + 3.3), L(1.45, -hd - o, z0 + 5.05), L(-0.45, -hd - o, z0 + 5.05)]; });
    winFace(nF, function (o) { return [L(2.35, -hd - o, z0 + 3.75), L(3.6, -hd - o, z0 + 3.75), L(3.6, -hd - o, z0 + 5.2), L(2.35, -hd - o, z0 + 5.2)]; });
    // 뒷면
    winFace(nB, function (o) { return [L(-3.3, hd + o, z0 + 1.05), L(-1.1, hd + o, z0 + 1.05), L(-1.1, hd + o, z0 + 2.4), L(-3.3, hd + o, z0 + 2.4)]; });
    winFace(nB, function (o) { return [L(1.0, hd + o, z0 + 3.8), L(3.3, hd + o, z0 + 3.8), L(3.3, hd + o, z0 + 5.15), L(1.0, hd + o, z0 + 5.15)]; });
    // 좌측면 (nL → x = -hw)
    sc.faces.push(Face([L(-hw - 0.07, 0.6, z0 + 1.05), L(-hw - 0.07, 2.9, z0 + 1.05), L(-hw - 0.07, 2.9, z0 + 2.4), L(-hw - 0.07, 0.6, z0 + 2.4)], nL, rgb(winC), 0.95));
    sc.faces.push(Face([L(-hw - 0.07, 0.4, z0 + 3.8), L(-hw - 0.07, 2.7, z0 + 3.8), L(-hw - 0.07, 2.7, z0 + 5.15), L(-hw - 0.07, 0.4, z0 + 5.15)], nL, rgb(winC), 0.95));
    // 우측면 (nR → x = +hw) — 측면 주차장 쪽
    sc.faces.push(Face([L(hw + 0.07, 2.9, z0 + 3.8), L(hw + 0.07, 0.6, z0 + 3.8), L(hw + 0.07, 0.6, z0 + 5.15), L(hw + 0.07, 2.9, z0 + 5.15)], nR, rgb(winC), 0.95));
    sc.faces.push(Face([L(hw + 0.07, 2.9, z0 + 1.3), L(hw + 0.07, 1.0, z0 + 1.3), L(hw + 0.07, 1.0, z0 + 2.5), L(hw + 0.07, 2.9, z0 + 2.5)], nR, faceShade(WOOD, nR, 0.9)));

    /* 박공지붕 + 박공 삼각 벽면 */
    var RISE = 2.35, OVER = 0.55;
    (function () {
      var e0 = P(hx - hw - OVER, -hd - OVER, z0 + H), e1 = P(hx + hw + OVER, -hd - OVER, z0 + H);
      var e2 = P(hx + hw + OVER, hd + OVER, z0 + H), e3 = P(hx - hw - OVER, hd + OVER, z0 + H);
      var r0 = P(hx - hw - OVER, 0, z0 + H + RISE), r1 = P(hx + hw + OVER, 0, z0 + H + RISE);
      var nS = norm3([-uy[0] * RISE, -uy[1] * RISE, hd + OVER]), nN = norm3([uy[0] * RISE, uy[1] * RISE, hd + OVER]);
      sc.faces.push(Face([e0, e1, r1, r0], nS, faceShade(roofT, nS, 1.04)));
      sc.faces.push(Face([e2, e3, r0, r1], nN, faceShade(roofT, nN, 1.04)));
      /* 용마루 캡 */
      var rc0 = P(hx - hw - OVER, -0.16, z0 + H + RISE + 0.02), rc1 = P(hx + hw + OVER, -0.16, z0 + H + RISE + 0.02);
      var rc2 = P(hx + hw + OVER, 0.16, z0 + H + RISE + 0.02), rc3 = P(hx - hw - OVER, 0.16, z0 + H + RISE + 0.02);
      sc.faces.push(Face([rc0, rc1, rc2, rc3], [0, 0, 1], rgb([58, 62, 70])));
      /* 박공 삼각 벽면 (좌·우 끝) */
      sc.faces.push(Face([P(hx + hw, -hd, z0 + H), P(hx + hw, hd, z0 + H), P(hx + hw, 0, z0 + H + RISE)], nR, faceShade(wallT, nR, 0.92)));
      sc.faces.push(Face([P(hx - hw, hd, z0 + H), P(hx - hw, -hd, z0 + H), P(hx - hw, 0, z0 + H + RISE)], nL, faceShade(wallT, nL, 0.92)));
    })();

    /* 2층 발코니 (슬래브 + 유리 난간) */
    (function () {
      var bx = hx - 1.5, bw = 4.2, bd = 1.05, bz = z0 + 3.05;
      var cx = x + bx * ux[0] + (-hd - bd / 2) * uy[0], cy = y + bx * ux[1] + (-hd - bd / 2) * uy[1];
      boxFaces(sc.faces, cx, cy, bw, bd, 0.16, rot, bz, { wall: [64, 66, 72], roof: [86, 88, 94] }, { win: false });
      /* 유리 난간: 앞 + 좌우 */
      var gz0 = bz + 0.16, gz1 = bz + 0.16 + 0.85;
      var gl = [205, 224, 235];
      sc.faces.push(Face([L(bx - bw / 2, -hd - bd - 0.02, gz0), L(bx + bw / 2, -hd - bd - 0.02, gz0), L(bx + bw / 2, -hd - bd - 0.02, gz1), L(bx - bw / 2, -hd - bd - 0.02, gz1)], nF, rgb(gl), 0.5));
      sc.faces.push(Face([L(bx + bw / 2 + 0.02, -hd, gz0), L(bx + bw / 2 + 0.02, -hd - bd, gz0), L(bx + bw / 2 + 0.02, -hd - bd, gz1), L(bx + bw / 2 + 0.02, -hd, gz1)], nR, rgb(gl), 0.5));
      sc.faces.push(Face([L(bx - bw / 2 - 0.02, -hd - bd, gz0), L(bx - bw / 2 - 0.02, -hd, gz0), L(bx - bw / 2 - 0.02, -hd, gz1), L(bx - bw / 2 - 0.02, -hd - bd, gz1)], nL, rgb(gl), 0.5));
    })();

    /* 현관 캐노피 (우드) + 기둥 */
    (function () {
      var px = hx - 0.05, pw = 2.1, pd = 1.15, pz = z0 + 2.42;
      var cx = x + px * ux[0] + (-hd - pd / 2) * uy[0], cy = y + px * ux[1] + (-hd - pd / 2) * uy[1];
      boxFaces(sc.faces, cx, cy, pw, pd, 0.18, rot, pz, { wall: WOOD, roof: [96, 74, 48] }, { win: false });
      var ppx = x + (px + pw / 2 - 0.14) * ux[0] + (-hd - pd + 0.14) * uy[0], ppy = y + (px + pw / 2 - 0.14) * ux[1] + (-hd - pd + 0.14) * uy[1];
      boxFaces(sc.faces, ppx, ppy, 0.16, 0.16, 2.42, rot, z0, { wall: WOOD, roof: [86, 66, 44] }, { win: false });
    })();

    /* 굴뚝 */
    (function () {
      var cx = x + (hx + 2.3) * ux[0] + 1.1 * uy[0], cy = y + (hx + 2.3) * ux[1] + 1.1 * uy[1];
      boxFaces(sc.faces, cx, cy, 0.72, 0.72, 1.7, rot, z0 + H + 1.15, { wall: [110, 104, 96], roof: [70, 66, 60] }, { win: false });
    })();

    pushBoxShadow(sc, x + hx * ux[0], y + hx * ux[1], W + 0.7, D + 0.7, H + 1.6, rot);

    /* ---- 필지 (마당·주차 진입부·정원·울타리) ---- */
    var LW = TOWN.PITCH / 2 - 0.25;    /* 필지 반폭 5.95 */
    function W3(p, lift) { return [p[0], p[1], terrainH(p[0], p[1]) + (lift == null ? 0.05 : lift)]; }
    function lotQuad(x0, y0, x1, y1, col, lift) {
      var a = lotToWorld(h, x0, y0), b = lotToWorld(h, x1, y0), c = lotToWorld(h, x1, y1), d = lotToWorld(h, x0, y1);
      sc.ops.quads([[W3(a, lift), W3(b, lift), W3(c, lift), W3(d, lift)]], col);
    }
    // 앞마당 잔디 + 현관 앞 정원 스트립
    lotQuad(-LW, -TOWN.HALF_D, 3.0, -4.35, '#6f995f', 0.06);
    // 진입 보도(현관까지) — 우드 데크
    lotQuad(-1.05, -TOWN.HALF_D + 0.1, 0.1, -4.35, '#c3ac84', 0.09);
    // 측면 주차 진입로 (도로 → 주차베이) : 콘크리트파버
    lotQuad(3.15, -TOWN.HALF_D - 0.6, LW, 3.4, '#9a958a', 0.07);
    // 도로 연석·보행로를 넘어 도로 가장자리까지 이어지는 차량 진입부(apron) + 연석 컷
    lotQuad(3.15, -TOWN.HALF_D - (h.gap || 2.5) - 0.4, LW, -TOWN.HALF_D - 0.2, '#8f8a80', 0.185);
    lotQuad(3.05, -TOWN.HALF_D - (h.gap || 2.5) - 0.4, 3.32, -TOWN.HALF_D - 0.2, '#d9d2c2', 0.19);
    lotQuad(LW - 0.12, -TOWN.HALF_D - (h.gap || 2.5) - 0.4, LW + 0.06, -TOWN.HALF_D - 0.2, '#d9d2c2', 0.19);
    // 주차베이 (차량 2대 길이) — 짙은 파버 + 흰 주차선
    lotQuad(3.2, -4.7, LW - 0.1, 3.2, '#807b71', 0.10);
    // 뒤마당 잔디
    lotQuad(-LW, 3.5, 3.0, TOWN.HALF_D, '#6a9459', 0.06);
    lotQuad(-LW, 3.4, 3.0, TOWN.HALF_D, '#6a9459', 0.06);
    // 주차선 2줄
    var l1a = lotToWorld(h, 3.25, -0.75), l1b = lotToWorld(h, LW - 0.15, -0.75);
    var l2a = lotToWorld(h, 3.25, 0.75), l2b = lotToWorld(h, LW - 0.15, 0.75);
    sc.ops.lines([[l1a, l1b], [l2a, l2b]], 0.11, 'rgba(240,236,224,0.7)');

    /* 정원 울타리(측면 생울타리) + 앞면 낮은 목책 */
    var HEDGE = [56, 92, 62], HEDGE_T = [70, 108, 72];
    var sideC = lotToWorld(h, -LW + 0.12, -1.4);
    boxFaces(sc.faces, sideC[0], sideC[1], 0.34, 9.6, 0.88, rot, terrainH(sideC[0], sideC[1]), { wall: HEDGE, roof: HEDGE_T }, { win: false });
    /* 앞면 낮은 목책: 차로 좌측 구간 (lx -LW..-1.3) + 차로 우측 (5.95..? no) */
    var f1c = lotToWorld(h, (-LW - 1.25) / 2, -TOWN.HALF_D + 0.1);
    boxFaces(sc.faces, f1c[0], f1c[1], Math.abs(-1.25 + LW), 0.14, 0.78, rot, terrainH(f1c[0], f1c[1]), { wall: [150, 134, 106], roof: [126, 110, 84] }, { win: false });
    /* 낮은 생울타리: 차로 좌측 정원 끝 */
    var f2c = lotToWorld(h, -LW + 1.6, -TOWN.HALF_D + 0.55);
    boxFaces(sc.faces, f2c[0], f2c[1], 2.9, 0.5, 0.62, rot, terrainH(f2c[0], f2c[1]), { wall: HEDGE, roof: HEDGE_T }, { win: false });

    /* 차량: 짝수 필지에 1대 (측면 주차베이) */
    if (idx % 2 === 0 || idx % 7 === 3) {
      var cp = lotToWorld(h, (3.1 + LW) / 2 + 0.05, -1.7 + ((idx * 37) % 10) * 0.12);
      addCar(sc, cp[0], cp[1], rot, idx);
    } else if (idx % 5 === 1) {
      var cp2 = lotToWorld(h, (3.1 + LW) / 2 + 0.05, 1.9);
      addCar(sc, cp2[0], cp2[1], rot, idx + 2);
    }
  }

  function clubhouseFaces(sc) {
    var c = TOWN.club;
    var x = c.x, y = c.y, rot = c.rot;
    var z0 = terrainH(x, y);
    var W = c.w, D = c.d, H = c.h, BURY = 1.6;
    var ux = [Math.cos(rot), Math.sin(rot)], uy = [-Math.sin(rot), Math.cos(rot)];
    function P(lx, ly, lz) { return [x + lx * ux[0] + ly * uy[0], y + lx * ux[1] + ly * uy[1], z0 + lz]; }
    var hw = W / 2, hd = D / 2, zb = z0 - BURY, zt = z0 + H;
    var wall = [228, 220, 204], roof = [56, 60, 68], wood = [150, 114, 74], winC = [252, 212, 140];
    var nF = [-uy[0], -uy[1], 0], nB = [uy[0], uy[1], 0], nR = [ux[0], ux[1], 0], nL = [-ux[0], -ux[1], 0];
    sc.faces.push(Face([P(-hw, -hd, zb), P(hw, -hd, zb), P(hw, -hd, zt), P(-hw, -hd, zt)], nF, faceShade(wall, nF)));
    sc.faces.push(Face([P(hw, hd, zb), P(-hw, hd, zb), P(-hw, hd, zt), P(hw, hd, zt)], nB, faceShade(wall, nB)));
    sc.faces.push(Face([P(hw, -hd, zb), P(hw, hd, zb), P(hw, hd, zt), P(hw, -hd, zt)], nR, faceShade(wall, nR)));
    sc.faces.push(Face([P(-hw, hd, zb), P(-hw, -hd, zb), P(-hw, -hd, zt), P(-hw, hd, zt)], nL, faceShade(wall, nL)));
    /* 전면 통유리 (좌·우) + 중앙 현관 */
    sc.faces.push(Face([P(-hw + 1.2, -hd - 0.07, z0 + 0.9), P(-1.7, -hd - 0.07, z0 + 0.9), P(-1.7, -hd - 0.07, z0 + 5.0), P(-hw + 1.2, -hd - 0.07, z0 + 5.0)], nF, rgb(winC), 0.96));
    sc.faces.push(Face([P(1.7, -hd - 0.07, z0 + 0.9), P(hw - 1.2, -hd - 0.07, z0 + 0.9), P(hw - 1.2, -hd - 0.07, z0 + 5.0), P(1.7, -hd - 0.07, z0 + 5.0)], nF, rgb(winC), 0.96));
    /* 유리 멀리언 (세로 프레임) */
    var mullions = [-6.2, -4.6, -3.0, 3.0, 4.6, 6.2];
    for (var mi = 0; mi < mullions.length; mi++) {
      var mx = mullions[mi];
      sc.faces.push(Face([P(mx - 0.09, -hd - 0.1, z0 + 0.9), P(mx + 0.09, -hd - 0.1, z0 + 0.9), P(mx + 0.09, -hd - 0.1, z0 + 5.0), P(mx - 0.09, -hd - 0.1, z0 + 5.0)], nF, rgb([56, 58, 64])));
    }
    sc.faces.push(Face([P(-1.3, -hd - 0.09, z0 + 0.1), P(1.3, -hd - 0.09, z0 + 0.1), P(1.3, -hd - 0.09, z0 + 2.8), P(-1.3, -hd - 0.09, z0 + 2.8)], nF, faceShade(wood, nF, 1.1)));
    /* 측면 창 */
    sc.faces.push(Face([P(-hw - 0.07, 1.2, z0 + 3.4), P(-hw - 0.07, 3.2, z0 + 3.4), P(-hw - 0.07, 3.2, z0 + 5.0), P(-hw - 0.07, 1.2, z0 + 5.0)], nL, rgb(winC), 0.95));
    sc.faces.push(Face([P(hw + 0.07, 3.2, z0 + 3.4), P(hw + 0.07, 1.2, z0 + 3.4), P(hw + 0.07, 1.2, z0 + 5.0), P(hw + 0.07, 3.2, z0 + 5.0)], nR, rgb(winC), 0.95));
    /* 박공지붕 + 박공 벽 */
    var RISE = 2.7, OVER = 0.9;
    var e0 = P(-hw - OVER, -hd - OVER, z0 + H), e1 = P(hw + OVER, -hd - OVER, z0 + H);
    var e2 = P(hw + OVER, hd + OVER, z0 + H), e3 = P(-hw - OVER, hd + OVER, z0 + H);
    var r0 = P(-hw - OVER, 0, z0 + H + RISE), r1 = P(hw + OVER, 0, z0 + H + RISE);
    var nS = norm3([-uy[0] * RISE, -uy[1] * RISE, hd + OVER]), nN = norm3([uy[0] * RISE, uy[1] * RISE, hd + OVER]);
    sc.faces.push(Face([e0, e1, r1, r0], nS, faceShade(roof, nS, 1.05)));
    sc.faces.push(Face([e2, e3, r0, r1], nN, faceShade(roof, nN, 1.05)));
    sc.faces.push(Face([P(hw, -hd, z0 + H), P(hw, hd, z0 + H), P(hw, 0, z0 + H + RISE)], nR, faceShade(wall, nR, 0.92)));
    sc.faces.push(Face([P(-hw, hd, z0 + H), P(-hw, -hd, z0 + H), P(-hw, 0, z0 + H + RISE)], nL, faceShade(wall, nL, 0.92)));
    /* 현관 캐노피 */
    var ccx = P(0, -hd - 1.0, 0)[0], ccy = P(0, -hd - 1.0, 0)[1];
    boxFaces(sc.faces, ccx, ccy, 5.4, 2.0, 0.22, rot, z0 + 3.05, { wall: wood, roof: [100, 76, 50] }, { win: false });
    pushBoxShadow(sc, x, y, W + 1.4, D + 1.4, H + 2.2, rot);
  }

  function gateFaces(sc, R) {
    var gx = R.entryX, gy = R.gateY;
    var z0 = terrainH(gx, gy);
    var stone = [176, 170, 158], cap = [120, 114, 104], gold = [228, 196, 132];
    for (var s = -1; s <= 1; s += 2) {
      var px = gx + s * 4.9;
      boxFaces(sc.faces, px, gy, 1.45, 1.45, 4.5, 0, z0, { wall: stone, roof: cap }, { win: false });
      boxFaces(sc.faces, px, gy, 1.65, 1.65, 0.25, 0, z0 + 4.5, { wall: cap, roof: cap }, { win: false });
      /* 게이트 조명 */
      boxFaces(sc.faces, px, gy, 0.3, 0.3, 0.45, 0, z0 + 4.85, { wall: [255, 220, 150], roof: [255, 220, 150] }, { win: false });
    }
    /* 상부 문주 보(빔) + 사인 패널 */
    var beam = boxFaces(sc.faces, gx, gy, 11.4, 0.95, 0.62, 0, z0 + 3.9, { wall: [92, 98, 108], roof: [70, 76, 86] }, { win: false });
    /* 정면 사인 */
    sc.faces.push(Face([[gx - 4.2, gy - 0.5, z0 + 3.62], [gx + 4.2, gy - 0.5, z0 + 3.62], [gx + 4.2, gy - 0.5, z0 + 4.0 + 0.5], [gx - 4.2, gy - 0.5, z0 + 4.0 + 0.5]], [0, -1, 0], rgb(gold)));
    /* 경비·관리 부스 */
    boxFaces(sc.faces, gx - 7.6, gy + 3.6, 2.6, 2.4, 2.7, 0, z0, { wall: [212, 204, 190], roof: [74, 80, 90], window: [250, 210, 136] }, { winPad: 0.16, winLow: 0.38, winHigh: 0.82 });
    pushBoxShadow(sc, gx, gy, 11.4, 1.2, 4.4, 0);
    pushBoxShadow(sc, gx - 7.6, gy + 3.6, 2.8, 2.6, 2.7, 0);
    /* 스피드 게이트(차단기) 암 */
    sc.faces.push(Face([[gx - 3.9, gy - 1.1, z0 + 1.0], [gx + 1.4, gy - 1.1, z0 + 1.0], [gx + 1.4, gy - 1.1, z0 + 1.22], [gx - 3.9, gy - 1.1, z0 + 1.22]], [0, -1, 0], rgb([216, 86, 76])));
  }

  /* 도로 스트립: 아스팔트 + 연석 + 보행로 + 차선 */
  function roadStrip(ops, ptsIn, half, opt) {
    opt = opt || {};
    var pts = densify(ptsIn, 7.5);
    var lift = opt.lift == null ? 0.12 : opt.lift;
    /* 보행로 (반대편 제외) */
    if (opt.walk !== false) {
      for (var s = -1; s <= 1; s += 2) {
        var sw = offsetPolyline(pts, s * (half + 0.5 + 0.62));
        ops.ribbon(sw, 0.62, lift + 0.015, '#bdb4a0');
      }
    }
    /* 연석 (경계석) */
    for (var c = -1; c <= 1; c += 2) {
      var cb = offsetPolyline(pts, c * (half + 0.16));
      ops.ribbon(cb, 0.16, lift + 0.04, '#e9e3d3');
    }
    /* 아스팔트 본체 */
    ops.ribbon(pts, half, lift, '#343b46');
    /* 가장자리 흰 실선 */
    for (var e = -1; e <= 1; e += 2) {
      var ed = offsetPolyline(pts, e * (half - 0.28));
      ops.ribbon(ed, 0.07, lift + 0.05, 'rgba(232,228,216,0.55)');
    }
    /* 중앙 점선 */
    if (opt.dash !== false) {
      ops.dash(pts, 0.13, opt.dashLen || 2.8, opt.gapLen || 3.2, lift + 0.055, '#f0dca6');
    }
  }

  function sceneTown() {
    var sc = { faces: [], domes: [], trees: [], shadows: [], ops: makeOps(), labels: [], mode: 'town' };
    var ops = sc.ops;
    var R = TOWN.R;

    /* ---- 193 필지: 진입로 · 방문객 주차장 · 테마 정원 ---- */
    var bTop = buildEntry(ops);
    buildParking(ops);
    buildGarden(ops);
    var cars = carList();
    for (var ci = 0; ci < cars.length; ci++) addCar(sc, cars[ci][0], cars[ci][1], cars[ci][2], ci + 3);

    /* ---- 단지 주진입로 (문주 → 하단 도로) : 6m ---- */
    var entryPts = [[R.entryX, R.entryTopY], [R.entryX, -46], [R.entryX, R.lowerY]];
    roadStrip(ops, entryPts, 3.0, { dash: false });
    /* 문주 게이트 */
    gateFaces(sc, R);

    /* ---- 단지 내 6m 블록 도로 (하단 · 중단 · 상단 + 중앙 주진입축) ---- */
    var lowerRoad = [[R.lower[0], R.lowerY], [R.lower[1], R.lowerY]];
    var middleRoad = [[R.middle[0], R.middleY], [R.middle[1], R.middleY]];
    var upperRoad = [[R.upper[0], R.upperY], [R.upper[1], R.upperY]];
    var spine = [[R.spineX, R.lowerY], [R.spineX, R.middleY], [R.spineX, R.upperY]];
    roadStrip(ops, lowerRoad, 3.0, {});
    roadStrip(ops, middleRoad, 3.0, {});
    roadStrip(ops, upperRoad, 3.0, {});
    roadStrip(ops, spine, 3.0, {});
    /* 교차부 보행로 끊김 정리용 노면 패치(어두운 아스팔트) */
    ops.ribbon([[R.lower[0], R.lowerY], [R.lower[1], R.lowerY]], 3.0, 0.135, '#343b46');
    ops.ribbon([[R.middle[0], R.middleY], [R.middle[1], R.middleY]], 3.0, 0.135, '#343b46');
    ops.ribbon([[R.upper[0], R.upperY], [R.upper[1], R.upperY]], 3.0, 0.135, '#343b46');
    ops.dash(densify(spine, 7), 0.13, 2.8, 3.2, 0.19, '#f0dca6');

    /* ---- 세대 52채 ---- */
    for (var i = 0; i < TOWN.houses.length; i++) houseFaces(sc, TOWN.houses[i], i);

    /* ---- 3단 테라스 옹벽 상단 립(석축 캡) ---- */
    ops.ribbon(densify([[-101, -0.25], [89, -0.25]], 10), 0.34, 0.16, '#d8d0bd');
    ops.ribbon(densify([[-78, 54.75], [72, 54.75]], 10), 0.34, 0.16, '#d8d0bd');

    /* ---- 커뮤니티 클럽하우스 + 앞마당 광장 · 포켓 수영장 ---- */
    var cb = TOWN.club;
    clubhouseFaces(sc);
    ops.disc(cb.x, cb.y - 7.6, 8.6, '#c7bca4', 0.16, { rx: 10.5, ry: 4.6 });     /* 진입 광장(전정) */
    ops.disc(cb.x, cb.y - 8.2, 4.6, '#7fa863', 0.17, { rx: 5.2, ry: 2.1 });      /* 잔디 원 */
    /* 우드 데크 테라스 (클럽하우스 앞) */
    (function () {
      var z1 = terrainH(cb.x, cb.y - 5.6);
      var q = [[cb.x - 6.0, cb.y - 6.4, z1 + 0.2], [cb.x + 6.0, cb.y - 6.4, z1 + 0.2], [cb.x + 6.0, cb.y - 4.6, z1 + 0.2], [cb.x - 6.0, cb.y - 4.6, z1 + 0.2]];
      ops.quads([q], '#b08b5e', '#8a6a44');
    })();
    /* 포켓 수영장 (서쪽) */
    (function () {
      var px = cb.x - 12.5, py = cb.y - 3.2, z = terrainH(px, py);
      var q1 = [[px - 3.4, py - 1.7, z + 0.19], [px + 3.4, py - 1.7, z + 0.19], [px + 3.4, py + 1.7, z + 0.19], [px - 3.4, py + 1.7, z + 0.19]];
      var q2 = [[px - 2.9, py - 1.25, z + 0.22], [px + 2.9, py - 1.25, z + 0.22], [px + 2.9, py + 1.25, z + 0.22], [px - 2.9, py + 1.25, z + 0.22]];
      ops.quads([q1], '#d8ceb8', '#b9ad94');
      ops.quads([q2], '#5aa7c4');
    })();

    /* ---- 가로수 + 완충녹지 수목 ---- */
    function blocked(x, y) {
      if (distToLine([ROAD.pt(-165), ROAD.pt(165)], x, y) < 9.5) return true;
      if (pointInPoly(PolyB, x, y) || distToPolyEdge(PolyB, x, y) < 2.5) return true;
      var roads = [lowerRoad, middleRoad, upperRoad, spine, entryPts];
      for (var r = 0; r < roads.length; r++) if (distToLine(roads[r], x, y) < 7.6) return true;
      for (var i = 0; i < TOWN.houses.length; i++) {
        var h = TOWN.houses[i];
        if (Math.abs(x - h.x) < TOWN.PITCH / 2 + 0.4 && Math.abs(y - h.y) < TOWN.HALF_D + 0.4) return true;
      }
      if (Math.abs(x - cb.x) < 16 && Math.abs(y - cb.y + 3) < 11) return true;
      if ((x + 12.5) * (x + 12.5) + (y + 3.2) * (y + 3.2) < 0) return true;
      if (Math.abs(x - (cb.x - 12.5)) < 4.4 && Math.abs(y - (cb.y - 3.2)) < 2.8) return true;
      return false;
    }
    function density(x, y, rnd) {
      if (pointInPoly(PolyA, x, y)) {
        var d = distToPolyEdge(PolyA, x, y);
        if (d < 11) return 0.7;       /* 필지 경계 완충녹지 */
        return 0.05;
      }
      if (pointInPoly(PolyB, x, y)) return 0;
      return 0.42;
    }
    addTrees(sc, blocked, density, { count: 150, pineRatio: 0.5 });
    /* 가로수: 블록 도로 연석 밖 2.6m 지점에 일정 간격 작은 나무 */
    function streetTrees(pts, half, step, phase) {
      for (var s = -1; s <= 1; s += 2) {
        var off = offsetPolyline(densify(pts, 14), s * (half + 3.1));
        var acc = phase;
        for (var i = 1; i < off.length - 1; i++) {
          var p = off[i];
          if (acc % step < 14) {
            if (pointInPoly(PolyA, p[0], p[1]) && distToPolyEdge(PolyA, p[0], p[1]) > 2.2 && !blocked(p[0], p[1])) addTree(sc, p[0], p[1], true, false);
          }
          acc += 14;
        }
      }
    }
    streetTrees(lowerRoad, 3.0, 52, 0);
    streetTrees(middleRoad, 3.0, 52, 20);
    streetTrees(upperRoad, 3.0, 40, 10);
    streetTrees(spine, 3.0, 52, 30);

    /* ---- 라벨 ---- */
    sc.labels = [
      { x: ROAD.pt(-58)[0], y: ROAD.pt(-58)[1], z: 1.2, text: '왕복 2차선 포장도로', sub: '', dx: 6, dy: 36, small: true, minorSm: true },
      { x: bPt(0.25, 0.5)[0], y: bPt(0.25, 0.5)[1], z: 5, text: '기리 193 · 방문객 주차장', sub: '농림지역 답 885평 · 테마 정원', dx: -56, dy: 64 },
      { x: bPt(0.78, 0.5)[0], y: bPt(0.78, 0.5)[1], z: 3, text: '테마 정원', sub: '', dx: 62, dy: 30, small: true, minor: true },
      { x: R.entryX, y: R.gateY, z: 12.5, text: '단지 주진입로 · 문주(게이트)', sub: '6m 포장도로 · 연석 · 보행로', dx: 84, dy: 10, small: true, minorSm: true },
      { x: -4, y: 26.4, z: terrainH(-4, 26.4) + 10, text: '타운하우스 52세대', sub: '기리 산23 · 계획관리 7,780평 · 3단 테라스', dx: 226, dy: -128 },
      { x: 44, y: 40, z: terrainH(44, 40) + 10, text: '중단 테라스 25세대', sub: '', dx: 64, dy: -4, small: true, minor: true },
      { x: -58, y: -20, z: terrainH(-58, -20) + 10, text: '하단 테라스 19세대', sub: '', dx: -58, dy: 4, small: true, minor: true },
      { x: 30, y: 67, z: terrainH(30, 67) + 10, text: '상단 테라스 8세대', sub: '', dx: 52, dy: -14, small: true, minor: true },
      { x: cb.x, y: cb.y, z: terrainH(cb.x, cb.y) + 12.5, text: '커뮤니티 클럽하우스', sub: '라운지 · 포켓 수영장 · 전정광장', dx: -6, dy: -32, minorSm: true },
      { x: -52, y: 26.4, z: terrainH(-52, 26.4) + 3.0, text: '단지 내 6m 블록 도로', sub: '', dx: -116, dy: 26, small: true, minor: true }
    ];
    return sc;
  }

  /* ======================================================================
     3-2. MODE: 글램핑 · 카페펜션 (보조)
     ====================================================================== */
  var GLAMP = (function () {
    var center = [6, 16];
    var cafe = { x: -58, y: 4, w: 19, d: 11, h: 6.4, rot: 0.16 };
    var ringPts = ellipsePts(center[0], center[1], 34, 24, 56, 0.03);
    var domes = [];
    function place(rx, ry, n, start, rnd) {
      for (var i = 0; i < n; i++) {
        var ang = start + i * TAU / n + (rnd() - 0.5) * 0.12;
        var rr = 1 + (rnd() - 0.5) * 0.10;
        var x = center[0] + rx * rr * Math.cos(ang), y = center[1] + ry * rr * Math.sin(ang);
        if (!pointInPoly(PolyA, x, y) || distToPolyEdge(PolyA, x, y) < 6.5) continue;
        var ex = (x - center[0]) / 41, ey = (y - center[1]) / 31;
        if (ex * ex + ey * ey < 1) continue;
        if ((x - cafe.x) * (x - cafe.x) + (y - cafe.y) * (y - cafe.y) < 17 * 17) continue;
        domes.push({ x: x, y: y, r: 4.2, h: 4.4 });
      }
    }
    var rnd = mulberry32(777);
    place(52, 39, 11, 0.25, rnd);
    place(72, 57, 17, 0.42, rnd);
    domes = domes.slice(0, 25);
    return { center: center, cafe: cafe, ringPts: ringPts, domes: domes };
  })();

  function sceneGlamp() {
    var sc = { faces: [], domes: [], trees: [], shadows: [], ops: makeOps(), labels: [], mode: 'glamp' };
    var ops = sc.ops;
    buildEntry(ops);
    buildParking(ops);
    buildFarm(ops);
    var cars = carList();
    var c = GLAMP.center;
    ops.disc(c[0], c[1], 30, '#7da35c', 0.12, { rx: 30, ry: 20 });
    ops.disc(c[0], c[1], 12, '#8cb06a', 0.15, { rx: 12, ry: 8 });
    var ring = GLAMP.ringPts.concat([GLAMP.ringPts[0]]);
    ops.ribbon(ring, 1.5, 0.18, '#cdb891');
    ops.disc(c[0], c[1], 2.6, '#8d7f6d', 0.2);
    ops.disc(c[0], c[1], 1.3, '#f3b45f', 0.24);
    ops.ribbon([GLAMP.cafe.x + 8, GLAMP.cafe.y, -44, 8, -34, 14], 1.5, 0.18, '#cdb891');
    var cf = GLAMP.cafe, cz = terrainH(cf.x, cf.y) + 0.2;
    var CB = 2.0, CH = cf.h + CB;
    boxFaces(sc.faces, cf.x, cf.y, cf.w, cf.d, CH, cf.rot, cz - CB, { wall: [118, 92, 66], roof: [56, 44, 34], window: [248, 206, 128] }, { winPad: 0.06, winLow: (CB + 0.24 * cf.h) / CH, winHigh: (CB + 0.84 * cf.h) / CH });
    gableRoof(sc.faces, cf.x, cf.y, cf.w, cf.d, cf.h, 2.6, cf.rot, cz, [62, 48, 36], 1.1);
    pushBoxShadow(sc, cf.x, cf.y, cf.w + 1.2, cf.d + 1.2, cf.h + 2, cf.rot);
    for (var ci = 0; ci < cars.length; ci++) addCar(sc, cars[ci][0], cars[ci][1], cars[ci][2], ci);
    for (var i = 0; i < GLAMP.domes.length; i++) {
      var d = GLAMP.domes[i];
      sc.domes.push({ x: d.x, y: d.y, z: terrainH(d.x, d.y), r: d.r, h: d.h, rot: i * 1.3 });
      sc.shadows.push({ poly: circlePoly(d.x + SHADOW_DIR[0] * 2.2, d.y + SHADOW_DIR[1] * 2.1, d.r * 1.05, 12), h: 0 });
      ops.disc(d.x, d.y, d.r + 1.5, '#7c5f42', 0.16, null);
    }
    var spurPts = [bPt(0.52, 0.0), [-54, -48], [-44, -36], [-38, -22], [-34, -9]];
    function blocked(x, y) {
      if (distToLine([ROAD.pt(-160), ROAD.pt(160)], x, y) < 8.5) return true;
      if (pointInPoly(PolyB, x, y) || distToPolyEdge(PolyB, x, y) < 3) return true;
      if (distToLine(spurPts, x, y) < 6) return true;
      var ex = (x - c[0]) / 34, ey = (y - c[1]) / 24;
      var er = Math.sqrt(ex * ex + ey * ey);
      if (er < 1.12) return true;
      if ((x - cf.x) * (x - cf.x) + (y - cf.y) * (y - cf.y) < 16 * 16) return true;
      for (var i = 0; i < GLAMP.domes.length; i++) {
        var d = GLAMP.domes[i];
        var dd = Math.sqrt((x - d.x) * (x - d.x) + (y - d.y) * (y - d.y));
        if (dd < 7.6) return true;
      }
      return false;
    }
    function density(x, y) {
      if (pointInPoly(PolyA, x, y)) return 0.42;
      if (pointInPoly(PolyB, x, y)) return 0;
      return 0.36;
    }
    addTrees(sc, blocked, density, { count: 130, pineRatio: 0.52 });
    sc.labels = [
      { x: ROAD.pt(-62)[0], y: ROAD.pt(-62)[1], z: 1.2, text: '왕복 2차선 포장도로', sub: '', dx: 0, dy: 34, small: true },
      { x: bPt(0.25, 0.5)[0], y: bPt(0.25, 0.5)[1], z: 5, text: '기리 193 · 방문객 주차장', sub: '농림지역 답 885평', dx: -54, dy: 62 },
      { x: bPt(0.78, 0.5)[0], y: bPt(0.78, 0.5)[1], z: 3, text: '체험 농장', sub: '', dx: 66, dy: 30, small: true, minor: true },
      { x: cf.x, y: cf.y, z: cz + 12, text: '카페 · 관리동', sub: '', dx: -78, dy: -22, minor: false },
      { x: c[0], y: c[1], z: terrainH(c[0], c[1]) + 2, text: '중앙 잔디광장', sub: '', dx: -6, dy: -58, small: true, minor: true },
      { x: 32, y: 66, z: terrainH(32, 66) + 9, text: '프리미엄 글램핑 25동', sub: '기리 산23 · 계획관리 7,780평', dx: 66, dy: -26 }
    ];
    return sc;
  }

  /* ======================================================================
     3-3. MODE: 원형 부지 보기
     ====================================================================== */
  function sceneRaw() {
    var sc = { faces: [], domes: [], trees: [], shadows: [], ops: makeOps(), labels: [], mode: 'raw' };
    var ops = sc.ops;
    buildEntry(ops);
    ops.disc(bPt(0.52, 1.0)[0], bPt(0.52, 1.0)[1], 2.2, '#e1c794', 0.2);
    function blocked(x, y) {
      if (distToLine([ROAD.pt(-160), ROAD.pt(160)], x, y) < 8.5) return true;
      if (pointInPoly(PolyB, x, y) || distToPolyEdge(PolyB, x, y) < 2.5) return true;
      if (distToLine([bPt(0.52, 0.0), [-54, -48], [-44, -36], [-38, -22], [-34, -9]], x, y) < 5) return true;
      if (pointInPoly(PolyB, x, y)) return true;
      return false;
    }
    function density(x, y) {
      if (pointInPoly(PolyA, x, y)) return 0.78;
      if (pointInPoly(PolyB, x, y)) return 0;
      return 0.36;
    }
    addTrees(sc, blocked, density, { count: 140, pineRatio: 0.5 });
    var c = [bPt(0.5, 0.5)[0], bPt(0.5, 0.5)[1]];
    sc.labels = [
      { x: ROAD.pt(-62)[0], y: ROAD.pt(-62)[1], z: 1.2, text: '왕복 2차선 포장도로', sub: '', dx: 0, dy: 36, small: true },
      { x: c[0], y: c[1], z: 3, text: '기리 193 · 답 885평', sub: '농림지역 · 농업진흥구역', dx: -56, dy: 66 },
      { x: -8, y: 52, z: terrainH(-8, 52) + 8, text: '기리 산23 · 임야 7,780평', sub: '계획관리지역 · 준보전산지', dx: 34, dy: -44 },
      { x: bPt(0.52, 1.0)[0], y: bPt(0.52, 1.0)[1], z: 1.5, text: '진입 예정 지점', sub: '도로 접면', dx: 76, dy: 74, small: true, minor: true }
    ];
    return sc;
  }

  /* ======================================================================
     4. 뷰어 렌더러
     ====================================================================== */
  var canvas = document.getElementById('yyCanvas');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var stage = document.getElementById('yyStage');

  var isSmall = function () { return cssW < 620; };
  var cssW = 960, cssH = 560, dpr = 1;
  var TERRAIN = { terD: null, terM: null, natD: null, natM: null, cont: null };
  var SCENES = {};
  var curMode = 'town';
  var lastDevMode = 'town';
  var scene = null;

  var ZOOM_MIN = 0.55, ZOOM_MAX = 6.0;      /* 깊은 확대(Deep Zoom) 최대 6.0x */
  var view = { yaw: 0.58, pitch: 0.60, zoom: 1.0, tx: -5, ty: 16, tz: 2.5 };
  var fitScale = null;
  var autoRotate = false;

  var D = 520;
  var FIT_T = [-5, 16, 2.5];
  var REF_PTS = (function () {
    var pts = [];
    PolyA.forEach(function (p) { pts.push([p[0], p[1], terrainTown(p[0], p[1])]); });
    PolyB.forEach(function (p) { pts.push([p[0], p[1], 0]); });
    pts.push([ROAD.pt(-96)[0], ROAD.pt(-96)[1], 0]);
    pts.push([ROAD.pt(96)[0], ROAD.pt(96)[1], 0]);
    pts.push([-10, 98, 12]);
    pts.push([90, 0, 7]);
    return pts;
  })();

  function computeCam() {
    var yaw = view.yaw, pitch = view.pitch, zoom = view.zoom;
    var cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    var fpitch = Math.max(pitch, 0.42), cpf = Math.cos(fpitch), spf = Math.sin(fpitch);
    var umin = 1e9, umax = -1e9, vmin = 1e9, vmax = -1e9;
    for (var i = 0; i < REF_PTS.length; i++) {
      var q = REF_PTS[i];
      var dx = q[0] - FIT_T[0], dy = q[1] - FIT_T[1], dz = q[2] - FIT_T[2];
      var rx = dx * cy - dy * sy, ry = dx * sy + dy * cy;
      var dep = ry * cpf - dz * spf, upr = ry * spf + dz * cpf;
      var w = D / Math.max(D * 0.42, D + dep);
      var u = rx * w, v = -upr * w;
      if (u < umin) umin = u; if (u > umax) umax = u; if (v < vmin) vmin = v; if (v > vmax) vmax = v;
    }
    var ts = Math.min(cssW * (isSmall() ? 1.04 : 1.06) / (umax - umin), cssH * 0.98 / (vmax - vmin));
    if (fitScale == null) fitScale = ts; else fitScale += (ts - fitScale) * 0.25;
    var s = fitScale * zoom;
    /* 화면 중심은 항상 시점 대상(tx, ty, tz) — 프리셋·딥줌·팬이 정확히 그 지점을 비춥니다 */
    var offX = cssW / 2;
    var offY = cssH * 0.52;
    var tx = view.tx, ty = view.ty, tz = view.tz;

    function pt(x, y, z) {
      var dx2 = x - tx, dy2 = y - ty, dz2 = z - tz;
      var rx2 = dx2 * cy - dy2 * sy, ry2 = dx2 * sy + dy2 * cy;
      var dep2 = ry2 * cp - dz2 * sp, up2 = ry2 * sp + dz2 * cp;
      var w2 = D / Math.max(D * 0.42, D + dep2);
      return { x: offX + rx2 * w2 * s, y: offY - up2 * w2 * s, s: w2 * s, d: dep2, w: w2 };
    }
    return {
      pt: pt, s: s, offX: offX, offY: offY, cy: cy, sy: sy, cp: cp, sp: sp,
      horizonY: offY - D * Math.tan(pitch) * s,
      camPos: [tx - D * cp * sy, ty - D * cp * cy, tz + D * sp]
    };
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }

  /* --- 하늘 · 원경 --- */
  function drawBackdrop(cam) {
    var hy = cam.horizonY;
    ctx.fillStyle = '#16261f'; ctx.fillRect(0, 0, cssW, cssH);
    if (hy < -40) return;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, cssW, Math.max(0, hy + 8)); ctx.clip();
    var H0 = Math.max(hy, 160);
    var g = ctx.createLinearGradient(0, 0, 0, H0);
    g.addColorStop(0, '#050b16'); g.addColorStop(0.42, '#0b1a2e'); g.addColorStop(0.74, '#1c2e46'); g.addColorStop(1, '#6a5a4a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, cssW, Math.max(0, hy + 8));
    var gr = ctx.createRadialGradient(cssW * 0.74, hy + 4, 0, cssW * 0.74, hy + 4, cssW * 0.5);
    gr.addColorStop(0, 'rgba(232,176,108,0.42)'); gr.addColorStop(0.4, 'rgba(200,140,90,0.15)'); gr.addColorStop(1, 'rgba(200,140,90,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, cssW, Math.max(0, hy + 8));
    var shift = view.yaw * 90;
    for (var layer = 0; layer < 2; layer++) {
      var amp = layer ? 44 : 76, base = hy + (layer ? 3 : -4);
      ctx.beginPath(); ctx.moveTo(0, hy + 8);
      for (var x = 0; x <= cssW; x += 12) {
        var a = (x + shift * (layer ? 1.5 : 0.8)) * 0.008 + layer * 1.7;
        var f = 0.5 + 0.28 * Math.sin(a * 1.6 + 0.6) + 0.16 * Math.sin(a * 3.7 + 2.1) + 0.08 * Math.sin(a * 6.3 + 0.2);
        ctx.lineTo(x, base - amp * f);
      }
      ctx.lineTo(cssW, hy + 8); ctx.closePath();
      ctx.fillStyle = layer ? 'rgba(11,24,38,0.98)' : 'rgba(20,40,60,0.92)';
      ctx.fill();
    }
    ctx.restore();
  }

  /* --- 지형 --- */
  function drawTerrain(cam) {
    var qset = scene.mode === 'town'
      ? (isSmall() ? TERRAIN.terM : TERRAIN.terD)
      : (isSmall() ? TERRAIN.natM : TERRAIN.natD);
    var raw = scene.mode === 'raw';
    var items = [];
    for (var i = 0; i < qset.length; i++) {
      var q = qset[i], p = q.p;
      var a = cam.pt(p[0][0], p[0][1], p[0][2]);
      var b = cam.pt(p[1][0], p[1][1], p[1][2]);
      var c2 = cam.pt(p[2][0], p[2][1], p[2][2]);
      var d = cam.pt(p[3][0], p[3][1], p[3][2]);
      var dep = (a.d + b.d + c2.d + d.d) / 4;
      items.push({ d: dep, a: a, b: b, c: c2, e: d, col: raw ? q.raw : q.dev });
    }
    items.sort(function (m, n) { return n.d - m.d; });
    for (var k = 0; k < items.length; k++) {
      var it = items[k];
      ctx.fillStyle = it.col; ctx.strokeStyle = it.col; ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(it.a.x, it.a.y); ctx.lineTo(it.b.x, it.b.y); ctx.lineTo(it.c.x, it.c.y); ctx.lineTo(it.e.x, it.e.y); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
  }

  function drawContours(cam) {
    ctx.lineWidth = 1;
    for (var i = 0; i < TERRAIN.cont.length; i++) {
      var lv = TERRAIN.cont[i];
      var major = lv.z % 4 === 0;
      ctx.strokeStyle = major ? 'rgba(244,236,212,0.27)' : 'rgba(244,236,212,0.14)';
      ctx.beginPath();
      for (var j = 0; j < lv.segs.length; j++) {
        var s = lv.segs[j];
        var a = cam.pt(s[0], s[1], lv.z), b = cam.pt(s[2], s[3], lv.z);
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
    }
  }

  /* --- 지면 위 요소(도로·주차장·광장·경계) --- */
  function drawGround(cam) {
    var ops = scene.ops;
    var i, q, pts;
    var rb = ops._ribbons;
    for (i = 0; i < rb.length; i++) {
      var r = rb[i];
      ctx.fillStyle = r.color; ctx.strokeStyle = r.color; ctx.lineWidth = 0.6;
      for (var j = 0; j < r.quads.length; j++) {
        var qq = r.quads[j];
        var a = cam.pt(qq[0][0], qq[0][1], qq[0][2]), b = cam.pt(qq[1][0], qq[1][1], qq[1][2]),
            c = cam.pt(qq[2][0], qq[2][1], qq[2][2]), d = cam.pt(qq[3][0], qq[3][1], qq[3][2]);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
    }
    var dq = ops._dashes;
    for (i = 0; i < dq.length; i++) {
      var dd = dq[i];
      var a2 = cam.pt(dd[0][0], dd[0][1], dd[0][2]), b2 = cam.pt(dd[1][0], dd[1][1], dd[1][2]),
          c3 = cam.pt(dd[2][0], dd[2][1], dd[2][2]), d3 = cam.pt(dd[3][0], dd[3][1], dd[3][2]);
      ctx.fillStyle = dd.color;
      ctx.beginPath(); ctx.moveTo(a2.x, a2.y); ctx.lineTo(b2.x, b2.y); ctx.lineTo(c3.x, c3.y); ctx.lineTo(d3.x, d3.y); ctx.closePath(); ctx.fill();
    }
    var fills = ops._fills;
    for (i = 0; i < fills.length; i++) {
      var f = fills[i];
      ctx.fillStyle = f.color;
      var p0 = cam.pt(f.pts[0][0], f.pts[0][1], f.pts[0][2]);
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y);
      for (var m = 1; m < f.pts.length; m++) { var pm = cam.pt(f.pts[m][0], f.pts[m][1], f.pts[m][2]); ctx.lineTo(pm.x, pm.y); }
      ctx.closePath(); ctx.fill();
      if (f.edge) { ctx.strokeStyle = f.edge; ctx.lineWidth = 1; ctx.stroke(); }
    }
    var gl = ops._lines;
    for (i = 0; i < gl.length; i++) {
      var ln = gl[i];
      ctx.strokeStyle = ln.color; ctx.lineWidth = Math.max(0.9, ln.w * cam.s); ctx.lineCap = 'butt';
      ctx.beginPath();
      for (var n = 0; n < ln.pts.length; n++) {
        var p = cam.pt(ln.pts[n][0], ln.pts[n][1], ln.pts[n][2]);
        if (n === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
    for (i = 0; i < scene.shadows.length; i++) {
      var sh = scene.shadows[i];
      var poly = sh.poly;
      ctx.fillStyle = 'rgba(4,9,14,0.26)';
      ctx.beginPath();
      for (var s2 = 0; s2 < poly.length; s2++) {
        var sp = cam.pt(poly[s2][0], poly[s2][1], terrainH(poly[s2][0], poly[s2][1]) + 0.18);
        if (s2 === 0) ctx.moveTo(sp.x, sp.y); else ctx.lineTo(sp.x, sp.y);
      }
      ctx.closePath(); ctx.fill();
    }
    drawBoundary(cam, PolyA, scene.mode === 'raw' ? '#f0d291' : 'rgba(240,210,145,0.62)', scene.mode === 'raw' ? 2.6 : 1.7);
    drawBoundary(cam, PolyB, scene.mode === 'raw' ? '#c4e0c2' : 'rgba(196,224,194,0.6)', scene.mode === 'raw' ? 2.4 : 1.5);
  }
  function drawBoundary(cam, poly, color, w) {
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineJoin = 'round';
    ctx.beginPath();
    for (var i = 0; i < poly.length; i++) {
      var a = poly[i], b = poly[(i + 1) % poly.length];
      var n = Math.max(1, Math.round(Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])) / 6));
      for (var k = 0; k < n; k++) {
        var t0 = k / n, t1 = (k + 1) / n;
        var x0 = a[0] + (b[0] - a[0]) * t0, y0 = a[1] + (b[1] - a[1]) * t0;
        var x1 = a[0] + (b[0] - a[0]) * t1, y1 = a[1] + (b[1] - a[1]) * t1;
        var p0 = cam.pt(x0, y0, terrainH(x0, y0) + 0.3), p1 = cam.pt(x1, y1, terrainH(x1, y1) + 0.3);
        if (i === 0 && k === 0) ctx.moveTo(p0.x, p0.y); else ctx.lineTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
      }
    }
    ctx.closePath(); ctx.stroke();
  }

  /* --- 건물·나무·돔 그리기 --- */
  function drawObjects(cam) {
    var items = [];
    var faces = scene.faces;
    var cp = cam.camPos;
    function depthOf(x, y, z) {
      return ((x - view.tx) * cam.sy + (y - view.ty) * cam.cy) * cam.cp - (z - view.tz) * cam.sp;
    }
    for (var i = 0; i < faces.length; i++) {
      var f = faces[i];
      var vx = cp[0] - f.ctr[0], vy = cp[1] - f.ctr[1], vz = cp[2] - f.ctr[2];
      if (f.n[0] * vx + f.n[1] * vy + f.n[2] * vz <= 0) continue;
      items.push({ kind: 0, d: depthOf(f.ctr[0], f.ctr[1], f.ctr[2]), f: f });
    }
    for (var t = 0; t < scene.trees.length; t++) {
      var tr = scene.trees[t];
      items.push({ kind: 1, d: depthOf(tr.x, tr.y, tr.z + tr.h * 0.4), o: tr });
    }
    for (var dm = 0; dm < scene.domes.length; dm++) {
      var doo = scene.domes[dm];
      items.push({ kind: 2, d: depthOf(doo.x, doo.y, doo.z + 1.6), o: doo });
    }
    items.sort(function (a, b) { return b.d - a.d; });
    for (var k = 0; k < items.length; k++) {
      var it = items[k];
      if (it.kind === 0) {
        var f2 = it.f;
        ctx.beginPath();
        for (var q = 0; q < f2.p.length; q++) {
          var pp = cam.pt(f2.p[q][0], f2.p[q][1], f2.p[q][2]);
          if (q === 0) ctx.moveTo(pp.x, pp.y); else ctx.lineTo(pp.x, pp.y);
        }
        ctx.closePath();
        ctx.globalAlpha = f2.a;
        ctx.fillStyle = f2.c; ctx.fill();
        ctx.globalAlpha = 1;
        if (f2.a > 0.9) { ctx.strokeStyle = f2.c; ctx.lineWidth = 0.5; ctx.stroke(); }
      } else if (it.kind === 1) {
        drawTree(cam, it.o);
      } else {
        drawDome(cam, it.o);
      }
    }
  }

  function drawDome(cam, dm) {
    var base = cam.pt(dm.x, dm.y, dm.z + 1.6);
    var rpx = dm.r * base.s;
    if (rpx < 1.5) return;
    var gr = ctx.createRadialGradient(base.x - rpx * 0.35, base.y - rpx * 0.42, rpx * 0.1, base.x, base.y, rpx * 1.08);
    gr.addColorStop(0, '#fff6e2'); gr.addColorStop(0.42, '#e2cda4'); gr.addColorStop(0.82, '#a58c64'); gr.addColorStop(1, '#6f5c40');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(base.x, base.y, rpx, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(250,208,130,0.92)';
    ctx.beginPath();
    if (ctx.ellipse) ctx.ellipse(base.x + rpx * 0.06, base.y + rpx * 0.28, rpx * 0.3, rpx * 0.2, 0, 0, TAU); else ctx.arc(base.x, base.y + rpx * 0.28, rpx * 0.25, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,74,52,0.5)'; ctx.lineWidth = Math.max(0.7, rpx * 0.045);
    ctx.beginPath(); ctx.arc(base.x, base.y, rpx * 0.8, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  }

  function drawTree(cam, tr) {
    var base = cam.pt(tr.x, tr.y, tr.z);
    var s = base.s;
    if (s < 0.2) return;
    if (tr.pine) {
      var top = cam.pt(tr.x, tr.y, tr.z + tr.h);
      var trunkTop = cam.pt(tr.x, tr.y, tr.z + tr.h * 0.28);
      ctx.strokeStyle = '#2c2017'; ctx.lineWidth = Math.max(1, 0.42 * s); ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(trunkTop.x, trunkTop.y); ctx.stroke();
      var tiers = 3;
      for (var k = 0; k < tiers; k++) {
        var yT = cam.pt(tr.x, tr.y, tr.z + tr.h * (1 - k * 0.26));
        var yB = cam.pt(tr.x, tr.y, tr.z + tr.h * (1 - (k + 1) * 0.26));
        var hw = tr.r * s * (0.55 + k * 0.42);
        ctx.fillStyle = rgb([tr.c[0] * (0.82 + k * 0.13), tr.c[1] * (0.82 + k * 0.13), tr.c[2] * (0.82 + k * 0.13)]);
        ctx.beginPath(); ctx.moveTo(yT.x, yT.y); ctx.lineTo(yB.x - hw, yB.y); ctx.lineTo(yB.x + hw, yB.y); ctx.closePath(); ctx.fill();
        ctx.fillStyle = rgb([tr.hl[0] * (0.85 + k * 0.1), tr.hl[1] * (0.85 + k * 0.1), tr.hl[2] * (0.85 + k * 0.1)]);
        ctx.beginPath(); ctx.moveTo(yT.x, yT.y); ctx.lineTo(yB.x - hw, yB.y); ctx.lineTo(yB.x - hw * 0.15, yB.y); ctx.closePath(); ctx.fill();
      }
      return;
    }
    var c0 = cam.pt(tr.x, tr.y, tr.z + tr.h * 0.72);
    var R = tr.r * s;
    ctx.strokeStyle = '#3a2a1d'; ctx.lineWidth = Math.max(1, 0.4 * s);
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(c0.x, c0.y + R * 0.3); ctx.stroke();
    ctx.fillStyle = rgb([tr.c[0] * 0.72, tr.c[1] * 0.72, tr.c[2] * 0.72]);
    ctx.beginPath(); ctx.arc(c0.x + R * 0.16, c0.y + R * 0.2, R * 0.95, 0, TAU); ctx.fill();
    ctx.fillStyle = rgb(tr.c);
    ctx.beginPath(); ctx.arc(c0.x, c0.y, R * 0.95, 0, TAU); ctx.fill();
    ctx.fillStyle = rgb(tr.hl);
    ctx.beginPath(); ctx.arc(c0.x - R * 0.3, c0.y - R * 0.32, R * 0.56, 0, TAU); ctx.fill();
  }

  /* --- 라벨 --- */
  function drawLabels(cam) {
    var labels = scene.labels;
    if (!labels || !labels.length) return;
    var small = isSmall();
    var deep = view.zoom > 2.6;
    for (var i = 0; i < labels.length; i++) {
      var lb = labels[i];
      if (small && (lb.minor || lb.minorSm)) continue;
      if (deep && lb.minor) continue;
      if (view.zoom > 3.8) continue;
      var p = cam.pt(lb.x, lb.y, lb.z);
      if (p.x < -80 || p.x > cssW + 80 || p.y < -60 || p.y > cssH + 60) continue;
      var fs = small ? 11.5 : 12.5, fss = small ? 10 : 10.8;
      if (lb.small && small) fs = 10.5;
      ctx.font = '600 ' + fs + 'px Pretendard, -apple-system, "Noto Sans KR", sans-serif';
      var tw = ctx.measureText(lb.text).width;
      ctx.font = '500 ' + fss + 'px Pretendard, -apple-system, "Noto Sans KR", sans-serif';
      var sw = lb.sub ? ctx.measureText(lb.sub).width : 0;
      var padX = small ? 8 : 10, padY = small ? 5 : 6.5;
      var bw = Math.max(tw, sw) + padX * 2;
      var bh = (lb.sub ? fs + fss + 4 : fs) + padY * 2 - 1;
      var bx = p.x + lb.dx - bw / 2, by = p.y + lb.dy - bh;
      var topPad = small ? 44 : 6;
      bx = clamp(bx, 6, cssW - bw - 6); by = clamp(by, topPad, cssH - bh - 6);
      var cx = clamp(p.x, bx, bx + bw), cy = clamp(p.y, by, by + bh);
      ctx.strokeStyle = 'rgba(225,199,148,0.75)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(cx, cy); ctx.stroke();
      ctx.fillStyle = '#e1c794'; ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(7,12,20,0.9)'; ctx.lineWidth = 1.4; ctx.stroke();
      roundRect(ctx, bx, by, bw, bh, 4);
      ctx.fillStyle = 'rgba(6,12,22,0.84)'; ctx.fill();
      ctx.strokeStyle = 'rgba(225,199,148,0.5)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      ctx.font = '600 ' + fs + 'px Pretendard, -apple-system, "Noto Sans KR", sans-serif';
      ctx.fillStyle = '#f7f3ea';
      ctx.fillText(lb.text, bx + padX, by + padY + fs * 0.5 - 1);
      if (lb.sub) {
        ctx.font = '500 ' + fss + 'px Pretendard, -apple-system, "Noto Sans KR", sans-serif';
        ctx.fillStyle = '#e1c794';
        ctx.fillText(lb.sub, bx + padX, by + padY + fs + fss * 0.5 + 2);
      }
    }
  }

  function render() {
    if (!cssW || !cssH) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    if (!scene) return;
    var cam = computeCam();
    drawBackdrop(cam);
    drawTerrain(cam);
    if (scene.mode !== 'town') drawContours(cam);
    drawGround(cam);
    drawObjects(cam);
    drawLabels(cam);
  }

  /* ======================================================================
     5. 모드·시점·조작(딥줌·팬)·투어
     ====================================================================== */
  function ensureInit() {
    if (!TERRAIN.terD) TERRAIN.terD = buildTerrainMesh(10, 5, terrainTown, 'town');
    if (!TERRAIN.terM) TERRAIN.terM = buildTerrainMesh(20, 10, terrainTown, 'town');
    if (!TERRAIN.natD) TERRAIN.natD = buildTerrainMesh(10, 10, terrainNat, 'dev');
    if (!TERRAIN.natM) TERRAIN.natM = buildTerrainMesh(20, 20, terrainNat, 'dev');
    if (!TERRAIN.cont) TERRAIN.cont = buildContours();
  }
  function setTH(mode) { TH_IMPL = (mode === 'town') ? terrainTown : terrainNat; }
  function getScene(mode) {
    ensureInit();
    setTH(mode);
    if (!SCENES[mode]) {
      SCENES[mode] = mode === 'town' ? sceneTown() : mode === 'glamp' ? sceneGlamp() : sceneRaw();
      SCENES[mode].ops._ribbons.unshift({ quads: ribbonQuads(roadLine(-300, 300, 20), 4.6, 0.10), color: '#2a3039' });
      SCENES[mode].ops._dashes.unshift.apply(SCENES[mode].ops._dashes, publicRoadDashes());
    }
    return SCENES[mode];
  }
  function roadLine(t0, t1, step) {
    var pts = [], n = Math.max(2, Math.round((t1 - t0) / (step || 12)));
    for (var i = 0; i <= n; i++) pts.push(ROAD.pt(t0 + (t1 - t0) * i / n));
    return pts;
  }
  function publicRoadDashes() {
    var pts = roadLine(-300, 300, 15);
    var qs = dashQuads(pts, 0.16, 4.2, 4.6, 0.2);
    return qs.map(function (q) { q.color = '#f0dca6'; return q; });
  }

  function setMode(mode) {
    if (mode !== 'town' && mode !== 'glamp' && mode !== 'raw') return;
    curMode = mode;
    if (mode !== 'raw') lastDevMode = mode;
    scene = getScene(mode);
    var btns = document.querySelectorAll('[data-yy-mode]');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-yy-mode') === mode;
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      btns[i].classList.toggle('is-active', on);
    }
    if (typeof window.__yyOnMode === 'function') window.__yyOnMode(mode, lastDevMode);
    render();
  }

  function resize() {
    var r = stage.getBoundingClientRect();
    cssW = Math.max(200, Math.round(r.width));
    cssH = Math.max(220, Math.round(r.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    fitScale = null;
    render();
  }

  function clampView() {
    view.zoom = clamp(view.zoom, ZOOM_MIN, ZOOM_MAX);
    view.pitch = clamp(view.pitch, 0.08, 1.22);
    view.tx = clamp(view.tx, -140, 130);
    view.ty = clamp(view.ty, -140, 130);
  }
  function panByPixels(dx, dy) {
    var cam = computeCam();
    var k = fitScale * view.zoom * 0.82;
    var sp = Math.max(0.14, cam.sp);
    var A = (-dx / k) * cam.cy + (-dy / (k * sp)) * cam.sy;
    var B = (dx / k) * cam.sy + (-dy / (k * sp)) * cam.cy;
    view.tx = clamp(view.tx + A, -140, 130);
    view.ty = clamp(view.ty + B, -140, 130);
  }

  /* --- 포인터 조작: 드래그 회전 · Shift/우클릭 드래그 팬 · 두 손가락 핀치+팬 --- */
  var pointers = {}, pinchStart = 0, pinchZoom = 1, panMode = false;
  var twoStart = null;
  function pCount() { var n = 0; for (var k in pointers) if (pointers.hasOwnProperty(k)) n++; return n; }
  function idsOf() { return Object.keys(pointers); }
  function midOf() { var ids = idsOf(); return { x: (pointers[ids[0]].x + pointers[ids[1]].x) / 2, y: (pointers[ids[0]].y + pointers[ids[1]].y) / 2 }; }
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  canvas.addEventListener('pointerdown', function (e) {
    if (tour.active) stopTour();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (pCount() === 1) {
      panMode = (e.button === 2 || e.shiftKey);
    }
    if (pCount() === 2) {
      var ids = idsOf();
      pinchStart = Math.hypot(pointers[ids[0]].x - pointers[ids[1]].x, pointers[ids[0]].y - pointers[ids[1]].y);
      pinchZoom = view.zoom;
      twoStart = midOf();
    }
    canvas.classList.add(panMode ? 'is-pan' : 'is-drag');
  });
  canvas.addEventListener('pointermove', function (e) {
    var p = pointers[e.pointerId];
    if (!p) return;
    var dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (pCount() === 1) {
      if (panMode) {
        panByPixels(dx, dy);
      } else {
        view.yaw -= dx * 0.0062;
        view.pitch = clamp(view.pitch + dy * 0.0042, 0.08, 1.22);
        if (autoRotate) setAutoRotate(false);
      }
      render();
    } else if (pCount() === 2 && pinchStart > 0) {
      var ids = idsOf();
      var dist = Math.hypot(pointers[ids[0]].x - pointers[ids[1]].x, pointers[ids[0]].y - pointers[ids[1]].y);
      view.zoom = clamp(pinchZoom * dist / pinchStart, ZOOM_MIN, ZOOM_MAX);
      var mid = midOf();
      if (twoStart) panByPixels(mid.x - twoStart.x, mid.y - twoStart.y);
      twoStart = mid;
      render();
    }
  });
  function endPointer(e) {
    delete pointers[e.pointerId];
    if (pCount() < 2) { pinchStart = 0; twoStart = null; }
    if (pCount() === 0) { canvas.classList.remove('is-drag'); canvas.classList.remove('is-pan'); panMode = false; }
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('wheel', function (e) {
    e.preventDefault();
    view.zoom = clamp(view.zoom * Math.exp(-e.deltaY * 0.0014), ZOOM_MIN, ZOOM_MAX);
    if (tour.active) stopTour();
    render();
  }, { passive: false });
  canvas.addEventListener('dblclick', function () {
    var tgt = { yaw: view.yaw, pitch: view.pitch, zoom: view.zoom < 2.4 ? 3.0 : 1.0, tx: view.tx, ty: view.ty, tz: view.tz };
    animateTo(tgt, 550);
  });
  canvas.addEventListener('keydown', function (e) {
    var handled = true;
    if (e.shiftKey) {
      if (e.key === 'ArrowLeft') panByPixels(-40, 0);
      else if (e.key === 'ArrowRight') panByPixels(40, 0);
      else if (e.key === 'ArrowUp') panByPixels(0, -40);
      else if (e.key === 'ArrowDown') panByPixels(0, 40);
      else handled = false;
    } else if (e.key === 'ArrowLeft') view.yaw += 0.12;
    else if (e.key === 'ArrowRight') view.yaw -= 0.12;
    else if (e.key === 'ArrowUp') view.pitch = clamp(view.pitch + 0.08, 0.08, 1.22);
    else if (e.key === 'ArrowDown') view.pitch = clamp(view.pitch - 0.08, 0.08, 1.22);
    else if (e.key === '+' || e.key === '=') view.zoom = clamp(view.zoom * 1.18, ZOOM_MIN, ZOOM_MAX);
    else if (e.key === '-') view.zoom = clamp(view.zoom / 1.18, ZOOM_MIN, ZOOM_MAX);
    else handled = false;
    if (handled) { e.preventDefault(); render(); }
  });

  /* 시점 프리셋: 전체 조감 · 도로 진입뷰 · 정면 · 세대 클로즈업 · 단지 도로뷰 */
  var PRESETS = {
    overview: { yaw: 0.58, pitch: 0.60, zoom: 1.0, tx: -5, ty: 16, tz: 2.5 },
    road: { yaw: 1.03, pitch: 0.20, zoom: 1.55, tx: -66, ty: -76, tz: 1.0 },
    front: { yaw: 0.0, pitch: 0.42, zoom: 1.12, tx: -4, ty: 16, tz: 3.0 },
    closeup: { yaw: 0.56, pitch: 0.42, zoom: 4.4, tx: 7, ty: 19, tz: 4.7 },
    street: { yaw: 1.10, pitch: 0.20, zoom: 2.35, tx: -12, ty: 22, tz: 4.4 }
  };
  var anim = null;
  function animateTo(target, ms, onDone) {
    if (tour.active) stopTour();
    var from = { yaw: view.yaw, pitch: view.pitch, zoom: view.zoom, tx: view.tx, ty: view.ty, tz: view.tz };
    var dyaw = target.yaw - from.yaw;
    while (dyaw > Math.PI) dyaw -= TAU;
    while (dyaw < -Math.PI) dyaw += TAU;
    anim = { from: from, to: target, dyaw: dyaw, t0: performance.now(), ms: ms || 600, onDone: onDone };
    requestLoop();
  }
  function stepAnim(now) {
    if (!anim) return false;
    var t = clamp((now - anim.t0) / anim.ms, 0, 1);
    var e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    view.yaw = anim.from.yaw + anim.dyaw * e;
    view.pitch = lerp(anim.from.pitch, anim.to.pitch, e);
    view.zoom = lerp(anim.from.zoom, anim.to.zoom, e);
    view.tx = lerp(anim.from.tx, anim.to.tx, e);
    view.ty = lerp(anim.from.ty, anim.to.ty, e);
    view.tz = lerp(anim.from.tz, anim.to.tz, e);
    if (t >= 1) { var cb = anim.onDone; anim = null; if (cb) cb(); }
    return true;
  }
  function setPreset(name) {
    if (!PRESETS[name]) return;
    setAutoRotate(false);
    animateTo(PRESETS[name], 750);
  }
  function setAutoRotate(on) {
    autoRotate = !!on;
    var b = document.getElementById('yyAuto');
    if (b) { b.setAttribute('aria-pressed', autoRotate ? 'true' : 'false'); b.classList.toggle('is-active', autoRotate); }
    if (autoRotate) requestLoop();
  }

  /* --- 자동 투어: 도로 진입 → 193·문주 → 하단/중단/상단 블록 선회 → 항공뷰 --- */
  var TOUR = [
    { t: 0, to: { yaw: 1.03, pitch: 0.20, zoom: 1.6, tx: -66, ty: -76, tz: 1 }, step: '1 / 3', title: '도로 진입', desc: '왕복 2차선 포장도로 옆 — 193 필지 진입로에서 단지 주진입부를 향해 들어갑니다.' },
    { t: 4.2, to: { yaw: 0.92, pitch: 0.26, zoom: 1.95, tx: -64, ty: -46, tz: 2 }, step: '1 / 3', title: '도로 진입', desc: '기리 193 방문객 주차장 · 테마 정원을 지나 문주(게이트)를 통과합니다.' },
    { t: 8.4, to: { yaw: 0.78, pitch: 0.34, zoom: 1.75, tx: -40, ty: -28, tz: 2.5 }, step: '2 / 3', title: '하단 블록', desc: '하단 테라스 19세대 — 6m 도로를 따라 마당·주차베이·정원 울타리가 이어집니다.' },
    { t: 13.2, to: { yaw: 0.72, pitch: 0.40, zoom: 1.62, tx: -14, ty: 6, tz: 4 }, step: '2 / 3', title: '중단 블록', desc: '중앙 주진입축을 따라 올라가며 중단 테라스 25세대를 선회합니다.' },
    { t: 18.2, to: { yaw: 0.78, pitch: 0.44, zoom: 1.55, tx: -2, ty: 58, tz: 6.5 }, step: '2 / 3', title: '상단 블록 · 클럽하우스', desc: '상단 테라스 8세대와 커뮤니티 클럽하우스 — 동해 숲 조망이 열리는 언덕 위 라운지.' },
    { t: 23.4, to: { yaw: 0.58 + Math.PI * 2 + 0.35, pitch: 0.90, zoom: 1.12, tx: -4, ty: 12, tz: 2 }, step: '3 / 3', title: '항공뷰 클로즈업', desc: '양양 8,665평 전체 조감 — 계획관리 7,780평(기리 산23) + 농림 885평(기리 193)의 52세대 타운하우스 단지.' }
  ];
  var TOUR_TOTAL = 30.0;
  var tour = { active: false, t0: 0, from: null };
  var tourCap = document.getElementById('yyTourCap');
  var tourBtn = document.getElementById('yyTourBtn');

  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function setTourLabel(txt) {
    if (!tourBtn) return;
    var l = tourBtn.querySelector('.yy-tour-label');
    if (l) l.textContent = txt; else if (!tourBtn.querySelector('.yy-tour-play')) tourBtn.textContent = (txt === '투어 중지' ? '■ ' : '▶ ') + txt;
    if (txt === '투어 중지') { tourBtn.classList.add('is-playing'); tourBtn.setAttribute('aria-pressed', 'true'); }
    else { tourBtn.classList.remove('is-playing'); tourBtn.setAttribute('aria-pressed', 'false'); }
  }
  function setTourCaption(cap) {
    if (!tourCap || !cap) return;
    var s = tourCap.querySelector('.yy-tc-step'), t = tourCap.querySelector('.yy-tc-title'), d = tourCap.querySelector('.yy-tc-desc');
    if (s) s.textContent = cap.step;
    if (t) t.textContent = cap.title;
    if (d) d.textContent = cap.desc;
  }
  function startTour() {
    if (tour.active) return;
    try { if (curMode !== 'town') setMode('town'); } catch (err) { curMode = 'town'; }
    try { if (!scene) scene = getScene('town'); } catch (err) {}
    setAutoRotate(false);
    anim = null;
    tour.active = true;
    tour.t0 = performance.now();
    tour.from = { yaw: view.yaw, pitch: view.pitch, zoom: view.zoom, tx: view.tx, ty: view.ty, tz: view.tz };
    var k = clampYawNear(tour.from.yaw, TOUR[0].to.yaw);
    tour.from.yaw = k;
    view.yaw = k;
    setTourLabel('투어 중지');
    if (tourCap) { tourCap.hidden = false; setTourCaption(TOUR[0]); }
    if (stage) stage.classList.add('is-touring');
    /* 첫 프레임을 기다리지 않고 즉시 자막·캔버스를 갱신 */
    try { stepTour(performance.now()); render(); } catch (err) {}
    requestLoop();
  }
  function stopTour() {
    if (!tour.active) return;
    tour.active = false;
    setTourLabel('단지 투어 재생');
    if (tourCap) tourCap.hidden = true;
    if (stage) stage.classList.remove('is-touring');
    try { render(); } catch (err) {}
  }
  function clampYawNear(y, target) {
    while (y - target > Math.PI) y -= TAU;
    while (y - target < -Math.PI) y += TAU;
    return y;
  }
  function stepTour(now) {
    if (!tour.active) return false;
    var t = (now - tour.t0) / 1000;
    if (t >= TOUR_TOTAL) {
      var last = TOUR[TOUR.length - 1].to;
      view.yaw = last.yaw; view.pitch = last.pitch; view.zoom = last.zoom; view.tx = last.tx; view.ty = last.ty; view.tz = last.tz;
      stopTour();
      return false;
    }
    var i = 0;
    while (i < TOUR.length - 1 && t >= TOUR[i + 1].t) i++;
    var a = TOUR[i], b = TOUR[i + 1];
    var from = i === 0 ? tour.from : TOUR[i].to;
    var span = (b ? b.t : TOUR_TOTAL) - a.t;
    var local = span > 0 ? clamp((t - a.t) / span, 0, 1) : 1;
    var e = easeInOut(local);
    var target = b ? b.to : a.to;
    view.yaw = lerp(from.yaw, target.yaw, e);
    view.pitch = lerp(from.pitch, target.pitch, e);
    view.zoom = lerp(from.zoom, target.zoom, e);
    view.tx = lerp(from.tx, target.tx, e);
    view.ty = lerp(from.ty, target.ty, e);
    view.tz = lerp(from.tz, target.tz, e);
    var cap = b && local > 0.55 ? b : a;
    if (tourCap) {
      setTourCaption(cap);
      var bar = tourCap.querySelector('.yy-tc-bar i');
      if (bar) bar.style.width = (clamp(t / TOUR_TOTAL, 0, 1) * 100).toFixed(1) + '%';
    }
    return true;
  }

  /* --- 렌더 루프 --- */
  var loopScheduled = false, visible = true, lastTick = 0;
  function requestLoop() {
    if (loopScheduled) return;
    loopScheduled = true;
    requestAnimationFrame(tick);
  }
  function tick(now) {
    loopScheduled = false;
    var dt = Math.min(0.05, (now - lastTick) / 1000 || 0.016);
    lastTick = now;
    var need = false;
    if (tour.active) { need = stepTour(now) || true; }
    else if (anim) { need = stepAnim(now) || true; }
    else if (autoRotate && visible) { view.yaw += dt * 0.2; need = true; }
    if (need) { try { render(); } catch (err) {} }
    if ((tour.active || anim || (autoRotate && visible)) && !loopScheduled) {
      loopScheduled = true;
      requestAnimationFrame(tick);
    }
  }

  /* --- 버튼 연결 --- */
  function bind() {
    var modeBtns = document.querySelectorAll('[data-yy-mode]');
    for (var i = 0; i < modeBtns.length; i++) {
      (function (b) { b.addEventListener('click', function () { if (tour.active) stopTour(); setMode(b.getAttribute('data-yy-mode')); }); })(modeBtns[i]);
    }
    var pv = document.querySelectorAll('[data-yy-view]');
    for (var j = 0; j < pv.length; j++) {
      (function (b) {
        b.addEventListener('click', function () {
          var name = b.getAttribute('data-yy-view');
          var grp = document.querySelectorAll('[data-yy-view]');
          for (var k = 0; k < grp.length; k++) grp[k].classList.toggle('is-active', grp[k] === b);
          if (tour.active) stopTour();
          setPreset(name);
        });
      })(pv[j]);
    }
    var zin = document.getElementById('yyZoomIn'), zout = document.getElementById('yyZoomOut'), au = document.getElementById('yyAuto');
    if (zin) zin.addEventListener('click', function () { view.zoom = clamp(view.zoom * 1.25, ZOOM_MIN, ZOOM_MAX); if (tour.active) stopTour(); render(); });
    if (zout) zout.addEventListener('click', function () { view.zoom = clamp(view.zoom / 1.25, ZOOM_MIN, ZOOM_MAX); if (tour.active) stopTour(); render(); });
    if (au) au.addEventListener('click', function () { setAutoRotate(!autoRotate); });
    /* 단지 투어 재생: click(마우스·키보드·모던 터치) + touchend(구형 웹뷰 300ms 지연 우회).
       350ms 가드로 두 이벤트가 겹쳐도 한 번만 토글됩니다. */
    var lastTourToggle = 0;
    function toggleTour() {
      var now = Date.now();
      if (now - lastTourToggle < 350) return;
      lastTourToggle = now;
      try { if (tour.active) stopTour(); else startTour(); } catch (err) {}
    }
    if (tourBtn) {
      tourBtn.addEventListener('click', toggleTour);
      var touchStartAt = null;
      tourBtn.addEventListener('touchstart', function (e) {
        var t = e.changedTouches && e.changedTouches[0];
        touchStartAt = t ? { x: t.clientX, y: t.clientY, t: Date.now() } : null;
      }, { passive: true });
      tourBtn.addEventListener('touchend', function (e) {
        var t = e.changedTouches && e.changedTouches[0];
        if (!t || !touchStartAt) return;
        var moved = Math.abs(t.clientX - touchStartAt.x) > 12 || Math.abs(t.clientY - touchStartAt.y) > 12;
        var elapsed = Date.now() - touchStartAt.t;
        touchStartAt = null;
        if (moved || elapsed > 900) return;
        if (e.cancelable) e.preventDefault();
        toggleTour();
      }, { passive: false });
    }
    setAutoRotate(false);
    var ov = document.querySelector('[data-yy-view="overview"]'); if (ov) ov.classList.add('is-active');
    try { setMode('town'); } catch (err) {}
  }

  function safeResize() { try { resize(); } catch (err) {} }
  if ('ResizeObserver' in window) {
    new ResizeObserver(function () { safeResize(); }).observe(stage);
  } else {
    window.addEventListener('resize', safeResize);
  }
  if ('IntersectionObserver' in window) {
    try {
      new IntersectionObserver(function (en) {
        visible = !!(en && en[0] && en[0].isIntersecting);
        if (visible) { try { render(); } catch (err) {} }
      }, { rootMargin: '80px' }).observe(stage);
    } catch (err) {}
  }
  /* 버튼 리스너를 먼저 붙이고(장면 빌드·렌더 오류가 있어도 동작) 그다음에 첫 렌더 */
  bind();
  safeResize();
  window.addEventListener('load', function () { fitScale = null; safeResize(); });
  window.__yyTour = tour;

  /* ======================================================================
     6. 수지분석 계산기 — 52세대 현실적·보수적 수지
        · 토지 8,665평 × 평당 35만 원 = 30.33억
        · 52세대 × 40평 × 680만 원 = 141.44억
        · 토목·기반 18.0억 · 설계·인허가 7.5억 · 금융 6.5억
        · 분양대행·광고홍보 4.0% · 제세공과·예비비 = 토지 취득부대비 5.15% + 직접비의 3.0%
     ====================================================================== */
  var LAND_PYEONG = 8665;          /* 총 8,665평 (산23 7,780 + 193 885) */
  var BODY_PYEONG = 7780;          /* 계획관리 본체 기리 산23 */
  var EFFECTIVE_PYEONG = 5200;     /* 유효 가용대지 — 도로·완충녹지·경사·커뮤니티 제척 약 2,580평(33.2%) 후 */
  var LAND_INC_RATE = 0.0515;      /* 토지 취득부대비: 취득세 4.0 + 지방교육세 0.4 + 농특세 0.2 + 법무·채권·중개 0.55 */
  var RESERVE_RATE = 0.03;         /* 제세공과·예비비: 직접비의 3.0% (공과금 0.5 + 예비비 2.5) */
  var wonEok = function (won) { return (won / 1e8).toFixed(2); };
  var CALC = {
    land: 35,
    town: { units: 52, area: 40, build: 680, civil: 18.0, design: 7.5, finance: 6.5, sales: 4.0, price: 4.8 },
    glamp: { units: 25, unitInvest: 5200, cafe: 4.0, infra: 2.5, design: 1.5, occ: 45, adr: 25, cafeRev: 2.5, opex: 50 }
  };
  var calcMode = 'town';

  function $(id) { return document.getElementById(id); }
  function setText(id, v) { var el = $(id); if (el) el.textContent = v; }
  function koreanWon(won) {
    won = Math.round(won);
    var eok = Math.floor(won / 1e8), man = Math.round((won % 1e8) / 1e4);
    var s = '';
    if (eok > 0) s += eok + '억 ';
    if (man > 0) s += kfmt(man) + '만 ';
    return (s || '0') + '원';
  }
  function fmtManwon(v) {
    var n = Number(v);
    var s = Number.isInteger(n) ? kfmt(n) : n.toFixed(1).replace(/\.0$/, '');
    return s + '만 원';
  }
  function fmtPct(v) { return Number(v).toFixed(1).replace(/\.0$/, '') + '%'; }

  function calcTown() {
    var land = CALC.land, t = CALC.town;
    var landWon = LAND_PYEONG * land * 10000;
    var buildWon = t.units * t.area * t.build * 10000;
    var civil = t.civil * 1e8, design = t.design * 1e8, finance = t.finance * 1e8;
    var revenue = t.units * t.price * 1e8;
    var sales = revenue * t.sales / 100;
    var landInc = landWon * LAND_INC_RATE;                 /* 토지 취득부대비 5.15% */
    var base = landWon + buildWon + civil + design + finance;
    var reserve = RESERVE_RATE * base;                    /* 직접비의 3.0% (공과금+예비비) */
    var taxReserve = landInc + reserve;                   /* ⑦ 제세공과·예비비 */
    var total = base + taxReserve + sales;
    var profit = revenue - total;
    var margin = total > 0 ? profit / total * 100 : 0;
    var share = EFFECTIVE_PYEONG / t.units;
    var floorRate = (t.units * 22) / BODY_PYEONG * 100;
    var farRate = (t.units * t.area) / BODY_PYEONG * 100;

    var landOut = $('tLandCost'); if (landOut) landOut.textContent = wonEok(landWon) + '억 원';
    setText('tLandDetail', '8,665평 × ' + (Number.isInteger(land) ? land : land.toFixed(1)) + '만 원 = ' + kfmt(landWon) + '원');
    setText('tBuildCost', wonEok(buildWon) + '억 원');
    setText('tBuildDetail', t.units + '세대 × ' + t.area + '평 × ' + fmtManwon(t.build) + ' = 세대당 ' + wonEok(t.area * t.build * 10000) + '억 원');
    setText('tCivil', wonEok(civil) + '억 원');
    setText('tDesign', wonEok(design) + '억 원');
    setText('tFinance', wonEok(finance) + '억 원');
    setText('tSales', wonEok(sales) + '억 원');
    setText('tSalesDetail', '분양매출의 ' + fmtPct(t.sales));
    setText('tReserve', wonEok(taxReserve) + '억 원');
    setText('tReserveDetail', '토지 취득부대비 5.15%(' + wonEok(landInc) + '억) + 직접비의 3.0%(' + wonEok(reserve) + '억)');
    setText('tTotal', wonEok(total) + '억 원');
    setText('tTotalWon', kfmt(total) + '원');
    setText('tRevenue', wonEok(revenue) + '억 원');
    setText('tRevenueDetail', t.units + '세대 × 세대당 ' + Number(t.price).toFixed(1) + '억 원');
    setText('tProfit', wonEok(profit) + '억 원');
    setText('tProfit2', wonEok(profit) + '억 원');
    setText('tMargin', margin.toFixed(1) + '%');
    setText('tMargin2', margin.toFixed(1) + '%');
    setText('tPerUnit', profit > 0 ? '세대당 약 ' + (profit / t.units / 1e8).toFixed(2) + '억 원' : '세대당 ' + (profit / t.units / 1e8).toFixed(2) + '억 원');
    setText('tEff', kfmt(EFFECTIVE_PYEONG) + '평');
    setText('tReject', kfmt(BODY_PYEONG - EFFECTIVE_PYEONG) + '평');
    setText('tShare', share.toFixed(0) + '평');
    setText('tShare2', share.toFixed(0) + '평');
    setText('tUnitsVal', t.units + '세대');
    setText('tAreaVal', t.area + '평');
    setText('tFar', kfmt(t.units * t.area) + '평');
    setText('tBcr', floorRate.toFixed(1) + '%');
    setText('tFarRate', farRate.toFixed(1) + '%');
    var pf = $('tProfit'); if (pf) pf.classList.toggle('is-neg', profit < 0);
    var mg = $('tMargin'); if (mg) mg.classList.toggle('is-neg', profit < 0);
    var mg2 = $('tMargin2'); if (mg2) mg2.classList.toggle('is-neg', profit < 0);
  }

  function calcGlamp() {
    var land = CALC.land, g = CALC.glamp;
    var landWon = LAND_PYEONG * land * 10000;
    var unitWon = g.units * g.unitInvest * 10000;
    var cafe = g.cafe * 1e8, infra = g.infra * 1e8, design = g.design * 1e8;
    var base = landWon + unitWon + cafe + infra + design;
    var reserve = RESERVE_RATE * base;
    var totalInvest = base + reserve;
    var lodgingRev = g.units * 365 * (g.occ / 100) * g.adr * 10000;
    var cafeRev = g.cafeRev * 1e8;
    var revenue = lodgingRev + cafeRev;
    var opex = revenue * g.opex / 100;
    var net = revenue - opex;
    var payback = net > 0 ? totalInvest / net : 0;
    var roi = totalInvest > 0 ? net / totalInvest * 100 : 0;
    setText('gLandCost', wonEok(landWon) + '억 원');
    setText('gLandDetail', '8,665평 × ' + (Number.isInteger(land) ? land : land.toFixed(1)) + '만 원 = ' + kfmt(landWon) + '원');
    setText('gUnitCost', wonEok(unitWon) + '억 원');
    setText('gUnitDetail', g.units + '동 × ' + fmtManwon(g.unitInvest) + ' (동당)');
    setText('gCafe', wonEok(cafe) + '억 원');
    setText('gInfra', wonEok(infra) + '억 원');
    setText('gDesign', wonEok(design) + '억 원');
    setText('gReserve', wonEok(reserve) + '억 원');
    setText('gTotalInvest', wonEok(totalInvest) + '억 원');
    setText('gTotalInvestWon', kfmt(totalInvest) + '원');
    setText('gLodgingRev', wonEok(lodgingRev) + '억 원');
    setText('gLodgingDetail', g.units + '동 × 365일 × 가동률 ' + g.occ + '% × 객단가 ' + fmtManwon(g.adr));
    setText('gCafeRev', wonEok(cafeRev) + '억 원');
    setText('gRevenue', wonEok(revenue) + '억 원');
    setText('gOpex', wonEok(opex) + '억 원');
    setText('gOpexDetail', '매출의 ' + g.opex + '% (인건비·운영·유지관리)');
    setText('gNet', wonEok(net) + '억 원');
    setText('gNet2', wonEok(net) + '억 원');
    setText('gPayback', net > 0 ? payback.toFixed(1) + '년' : '—');
    setText('gPayback2', net > 0 ? payback.toFixed(1) + '년' : '—');
    setText('gRoi', roi.toFixed(1) + '%');
    var nEl = $('gNet'); if (nEl) nEl.classList.toggle('is-neg', net < 0);
    var pEl = $('gPayback'); if (pEl) pEl.classList.toggle('is-neg', net <= 0);
  }

  var CALC_UNIT = {
    cLand: '만 원', land: '만 원', tUnits: '세대', tArea: '평', tBuild: '만 원/평', tPrice: '억 원', tCivil: '억 원', tCivilIn: '억 원', tDesign: '억 원', tDesignIn: '억 원', tFinance: '억 원', tFinanceIn: '억 원', tSales: '%', tSalesIn: '%',
    gUnits: '동', gUnitInvest: '만 원', gCafe: '억 원', gCafeIn: '억 원', gInfra: '억 원', gInfraIn: '억 원', gDesign: '억 원', gDesignIn: '억 원', gOcc: '%', gAdr: '만 원', gCafeRev: '억 원', gCafeRevIn: '억 원', gOpex: '%', gOpexIn: '%'
  };
  function fmtInput(id, key, v) {
    var u = CALC_UNIT[id] || '';
    var n = Number(v);
    var s = (key === 'tPrice') ? n.toFixed(1) : (key === 'tBuild' || key === 'gUnitInvest') ? kfmt(n) : (Number.isInteger(n) ? kfmt(n) : n.toFixed(1));
    if (key === 'tSales' || key === 'gOcc' || key === 'gOpex') s = String(n);
    if (key === 'tCivil' || key === 'tDesign' || key === 'tFinance' || key === 'gCafe' || key === 'gInfra' || key === 'gDesign' || key === 'gCafeRev') s = n.toFixed(1).replace(/\.0$/, '');
    if (key === 'tPrice') s = n.toFixed(1);
    return s + u;
  }
  function readCalcInputs() {
    var inputs = document.querySelectorAll('input[type="range"][data-calc]');
    for (var i = 0; i < inputs.length; i++) {
      var el = inputs[i], key = el.getAttribute('data-calc'), v = parseFloat(el.value);
      var parts = key.split('.');
      if (parts.length === 1) CALC[parts[0]] = v; else CALC[parts[0]][parts[1]] = v;
      var out = document.querySelector('output[data-for="' + el.id + '"]');
      if (out) out.textContent = fmtInput(el.id, parts[parts.length - 1], v);
      el.style.setProperty('--p', ((v - el.min) / (el.max - el.min) * 100) + '%');
    }
    var landShow = Number.isInteger(CALC.land) ? CALC.land : CALC.land.toFixed(1);
    setText('calcBasis', '(토지 평당 ' + landShow + '만 원 기준)');
    var lw = LAND_PYEONG * CALC.land * 10000;
    setText('cLandTotal', '8,665평 × ' + landShow + '만 원 = ' + koreanWon(lw) + ' (' + kfmt(lw) + '원)');
    calcTown(); calcGlamp();
  }
  function setCalcMode(mode) {
    calcMode = mode === 'glamp' ? 'glamp' : 'town';
    var ct = $('calcTown'), cg = $('calcGlamp');
    if (ct) ct.hidden = calcMode !== 'town';
    if (cg) cg.hidden = calcMode !== 'glamp';
    var title = $('calcTitleMain');
    if (title) title.textContent = calcMode === 'town' ? '타운하우스 52세대 개발 간단 수지분석표' : '글램핑 · 카페펜션 간단 수지분석표';
    var tabT = $('calcTabTown'), tabG = $('calcTabGlamp');
    if (tabT) tabT.setAttribute('aria-pressed', calcMode === 'town' ? 'true' : 'false');
    if (tabG) tabG.setAttribute('aria-pressed', calcMode === 'glamp' ? 'true' : 'false');
    if (tabT) tabT.classList.toggle('is-active', calcMode === 'town');
    if (tabG) tabG.classList.toggle('is-active', calcMode === 'glamp');
    var note = $('calcRawNote');
    if (note) note.hidden = curMode !== 'raw';
    setText('calcModeName', calcMode === 'town' ? '타운하우스 52세대 모델' : '글램핑 · 카페펜션 모델');
  }
  function initCalculator() {
    var inputs = document.querySelectorAll('input[type="range"][data-calc]');
    for (var i = 0; i < inputs.length; i++) inputs[i].addEventListener('input', readCalcInputs);
    var tabT = $('calcTabTown'), tabG = $('calcTabGlamp');
    if (tabT) tabT.addEventListener('click', function () { if (tour.active) stopTour(); setMode('town'); });
    if (tabG) tabG.addEventListener('click', function () { if (tour.active) stopTour(); setMode('glamp'); });
    readCalcInputs();
    setCalcMode('town');
    window.__yyOnMode = function (mode, lastDev) { setCalcMode(lastDev); };
  }
  initCalculator();
  window.__yyDebug = { view: view, get scene() { return scene; }, get fit() { return fitScale; }, presets: PRESETS };
})();
