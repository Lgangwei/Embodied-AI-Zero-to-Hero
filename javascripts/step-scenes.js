/* Numeric scenes are shared between the lesson controls and GitHub GIFs.
   p = 0, 1, 2 is the authored example step. Intermediate poses are visual aids. */
(function(scope) {
  "use strict";
  const ink="#edf6ff", muted="#92aecd", cyan="#55f1d6", blue="#78b3ff";
  const amber="#ffc17d", panel="#122c4b", bg="#081b32";
  const num = (x,n=3) => Number(x.toFixed(n));
  const clamp = x => Math.max(0,Math.min(1,x));
  const txt = (x,y,s,c=ink,z=15,align="middle") =>
    '<text x="'+x+'" y="'+y+'" fill="'+c+'" font-size="'+z+'" text-anchor="'+align+'" dominant-baseline="central">'+s+'</text>';
  const path = (d,c=cyan,w=3,fill="none") =>
    '<path d="'+d+'" fill="'+fill+'" stroke="'+c+'" stroke-width="'+w+'"/>';
  const line = (x,y,a,b,c=muted,w=2,dash="") =>
    '<line x1="'+x+'" y1="'+y+'" x2="'+a+'" y2="'+b+'" stroke="'+c+'" stroke-width="'+w+'" stroke-dasharray="'+(dash || "none")+'"/>';
  const dot = (x,y,r=5,c=cyan) => '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
  const box = (x,y,w,h,c=panel,b=muted,r=6) =>
    '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'" stroke="'+b+'" rx="'+r+'"/>';
  const scenes = {
  'numpy-axis-semantics'(p) {
    const a = clamp(p), b = clamp(p - 1);
    const t = a * a * (3 - 2 * a);
    const rows = [[0, 1], [1, 2], [2, 3]];
    const xs = [92, 157], ys = [66, 106, 146], end = [278, 386];
    let s = txt(105, 19, 'q   (3, 2)   rad', ink, 16) + txt(30, 42, 't', muted, 13);
    for (let j = 0; j !== 2; ++j) {
      const color = j ? blue : cyan;
      s += txt(xs[j], 42, 'q' + (j + 1), color, 14);
      for (let i = 0; i !== 3; ++i) {
        if (!j) s += txt(30, ys[i], i + ' s', muted, 14);
        s += box(xs[j] - 27, ys[i] - 16, 54, 32, panel, color, 5)
          + txt(xs[j], ys[i], String(rows[i][j]), ink, 17);
      }
    }
    s += line(204, 15, 204, 195, muted, 1, '3 6')
      + txt(337, 20, 'mean(axis=0)', ink, 16);
    for (let j = 0; j !== 2; ++j) {
      const color = j ? blue : cyan;
      s += box(end[j] - 46, 36, 92, 65, panel, color)
        + '<g opacity="' + clamp(1 - a * 3) + '">' + txt(end[j], 68, '?', color, 21) + '</g>';
      s += '<g opacity="' + clamp((t - 0.65) / 0.35) + '">'
        + txt(end[j], 54, j ? '(1+2+3)/3' : '(0+1+2)/3', color, 14)
        + txt(end[j], 82, String(j + 1), ink, 21) + '</g>';
      for (let i = 0; i !== 3; ++i) {
        const x = xs[j] + t * (end[j] - xs[j]), y = ys[i] + t * (82 - ys[i]);
        s += '<g opacity="' + (clamp(a * 7) * clamp((1 - a) * 6)) + '">'
          + dot(x, y, 12, color) + txt(x, y, String(rows[i][j]), bg, 14) + '</g>';
      }
    }
    s += '<g opacity="' + clamp(1 - a * 3) + '">' + txt(335, 129, '3 × 2 → ?', ink, 17) + '</g>'
      + '<g opacity="' + a + '">' + txt(335, 119, 'shape = (2,)', cyan, 15) + '</g>'
      + '<g opacity="' + b + '">' + line(225, 135, 451, 135, muted, 1)
      + txt(335, 155, 'mean(axis=1)    (3,)', amber, 15)
      + txt(335, 183, '[ 0.5,  1.5,  2.5 ]', ink, 17) + '</g>';
    return s;
  },

  'optimization-gradient-step'(p) {
    const steps = [0, 1.5, 2.25, 2.625];
    const k = p <= 1 ? p * 2 : 1 + p;
    const i = Math.min(2, Math.floor(k)), t = clamp((k - i - 0.1) / 0.8);
    const x = steps[i] + (steps[i + 1] - steps[i]) * t * t * (3 - 2 * t);
    const X = u => 33 + 68 * u, Y = u => 165 - 14 * (u - 3) ** 2;
    let s = txt(144, 17, 'f(x) = 0.5 (x − 3)²', ink, 16)
      + line(22, 165, 293, 165) + line(33, 30, 33, 173)
      + line(X(3), 43, X(3), 165, amber, 1.5, '4 5')
      + txt(X(3), 36, 'x* = 3', amber, 14);
    let d = 'M' + X(0) + ' ' + Y(0);
    for (let j = 1; j <= 74; ++j) d += ' L' + X(j / 20) + ' ' + Y(j / 20);
    s += path(d, blue, 3) + txt(278, 181, 'x', muted, 14);
    for (let j = 0; j <= 3; ++j) {
      s += txt(X(j), 184, String(j), muted, 14) + line(X(j), 165, X(j), 170, muted, 1);
    }
    const m = Math.min(3, Math.floor(k + 0.1));
    s += line(309, 14, 309, 197, muted, 1, '3 5')
      + txt(390, 18, 'α = 0.5', ink, 17);
    steps.forEach((u, j) => {
      const y = 48 + j * 39, c = j <= m ? cyan : muted;
      s += dot(X(u), Y(u), 3.5, c)
        + txt(323, y, 'x' + j + ' = ' + num(u), c, 15, 'start')
        + line(325, y + 14, 325 + 42 * (3 - u), y + 14, c, 5);
    });
    const px = X(x), py = Y(x);
    s += line(px, py, px, 165, cyan, 1.5, '3 4') + dot(px, py, 8, bg) + dot(px, py, 5.5)
      + txt(135, 56, 'f′ = ' + num(x - 3), cyan, 15)
      + txt(135, 79, '3 − x = ' + num(3 - x), amber, 15);
    return s;
  },

  'kinematics-planar-fk'(p) {
    const t = clamp(p - 1), a = t * t * (3 - 2 * t) * Math.PI / 2;
    const c = Math.cos(a), h = Math.sin(a), scale = 100, ox = 112, oy = 163;
    const ex = ox + scale * c, ey = oy - scale * h;
    const x = ex - 0.7 * scale * h, y = ey - 0.7 * scale * c;
    const angle = num(a * 180 / Math.PI, 1);
    let s = line(18, oy, 252, oy) + line(ox, 16, ox, 187)
      + txt(244, 181, 'x', muted) + txt(97, 18, 'y', muted)
      + txt(103, 182, 'O', muted, 13)
      + line(263, 14, 263, 197, muted, 1, '4 5');
    if (a > 0) {
      s += path('M212 93 A122.0656 122.0656 0 0 0 ' + x + ' ' + y, muted, 1.4)
        + path('M137 163 A25 25 0 0 0 ' + (ox + 25*c) + ' ' + (oy - 25*h), amber, 2);
    }
    s += line(ox, oy, ex, ey, blue, 9) + line(ex, ey, x, y, cyan, 8)
      + line(ex, ey, ex + 30*c, ey - 30*h, muted, 1.5, '3 4')
      + line(ex + 13*c, ey - 13*h, ex + 13*(c - h), ey - 13*(h + c), amber, 2)
      + line(ex + 13*(c - h), ey - 13*(h + c), ex - 13*h, ey - 13*c, amber, 2)
      + dot(ox, oy, 8, ink) + dot(ex, ey, 7, ink) + dot(x, y, 7, cyan);
    const w = clamp(2 * p), v = clamp(2 * p - 1);
    s += dot(ox + (ex - ox)*w + (x - ex)*v, oy + (ey - oy)*w + (y - ey)*v, 4.5, amber)
      + txt(371, 22, 'q1 = ' + angle + '°    q2 = 90°', ink, 16)
      + txt(371, 49, 'q1 + q2 = ' + num(90 + Number(angle), 1) + '°', amber, 15);
    const pair = (u, z) => '(' + num(Math.abs(u) < 1e-8 ? 0 : u, 2) + ', ' + num(Math.abs(z) < 1e-8 ? 0 : z, 2) + ')';
    s += '<g opacity="' + clamp(1 - 3*p) + '">'
      + txt(371, 94, 'L1 = 1 m', blue, 17)
      + txt(371, 121, 'L2 = 0.7 m', cyan, 17)
      + txt(371, 164, '(x, y) = ?', ink, 17) + '</g>'
      + '<g opacity="' + clamp(2*p - 0.5) + '">'
      + txt(371, 82, 'L1  ' + pair(c, h), blue, 16)
      + txt(371, 110, 'L2  ' + pair(-0.7*h, 0.7*c), cyan, 16)
      + line(281, 132, 461, 132, muted, 1)
      + txt(371, 151, 'L1 + L2   (m)', muted, 14)
      + txt(371, 179, pair(c - 0.7*h, h + 0.7*c), ink, 19) + '</g>';
    return s;
  },

  'estimate-kalman-gain'(p) {
    const t = clamp(p), w = clamp(p - 1);
    const end = 48 + 360 * 0.8, x = 48 + (end - 48) * w * w * (3 - 2*w);
    let s = txt(27, 19, 'P⁻ = 0.04 m²', blue, 15, 'start')
      + txt(452, 19, 'R = 0.01 m²', amber, 15, 'end')
      + line(48, 73, 408, 73, muted, 2)
      + txt(48, 52, '1.00 m', blue, 15) + txt(408, 52, '1.30 m', amber, 15)
      + dot(48, 73, 7, blue) + dot(408, 73, 7, amber);
    for (let k = 1; k < 15; ++k) {
      const a = 48 + 24*k;
      s += line(a, 73, a, k % 5 ? 78 : 83, muted, 1);
    }
    s += '<g opacity="' + clamp(1 - t * 4) + '">'
      + txt(240, 110, 'P⁻ : R = 4 : 1', ink, 16)
      + line(90, 136, 330, 136, blue, 9) + line(330, 136, 390, 136, amber, 9)
      + txt(210, 161, '0.04', blue, 15) + txt(360, 161, '0.01', amber, 15) + '</g>'
      + '<g opacity="' + clamp((t - 0.25) / 0.75) + '">' + txt(228, 43, 'Δ = 0.30 m', ink, 15)
      + line(48, 95, 48 + (end - 48) * t, 95, cyan, 4)
      + txt(193, 113, 'KΔ = 0.24 m', cyan, 15)
      + txt(240, 141, 'K = 0.04 / (0.04 + 0.01) = 0.8', ink, 16) + '</g>';
    if (p >= 1) {
      s += dot(x, 73, 9, bg) + dot(x, 73, 6, cyan)
        + '<g opacity="' + w + '">' + box(33, 161, 414, 37, panel, cyan, 6)
        + txt(135, 180, 'x⁺ = 1.24 m', cyan, 16)
        + txt(331, 180, 'P⁺ = 0.008 m²', ink, 16) + '</g>';
    }
    return s;
  },

  'episode-causal-alignment'(p) {
    const t = clamp(p), b = clamp(p - 1), X = ms => 68 + (ms - 80) * 12;
    const now = 80 + 20 * t;
    let s = txt(24, 21, 'ms', muted, 14) + line(X(80), 36, X(110), 36)
      + '<g opacity="' + 0.16 * t + '">' + box(X(100), 40, 138, 112, amber, amber, 3) + '</g>';
    for (let ms = 80; ms <= 110; ms += 5) {
      s += txt(X(ms), 20, String(ms), ms === 100 ? amber : ink, 14)
        + line(X(ms), 32, X(ms), 41, muted, 1.5);
    }
    s += line(X(100), 36, X(100), 152, amber, 2.5, '5 4');
    for (const [name, start, finish, y, color] of [['A',90,105,68,blue],['B',80,95,123,cyan]]) {
      const u = clamp((now - start) / (finish - start));
      s += txt(26, y, name, color, 19)
        + line(X(start), y, X(finish), y, muted, 2, '4 4')
        + dot(X(start), y, 4, color)
        + box(X(finish)-5, y-5, 10, 10, panel, color, 2)
        + line(X(start), y, X(start) + u * (X(finish) - X(start)), y, color, 4)
        + txt(X(start), y + 18, String(start), color, 13)
        + txt(X(finish), y + 18, String(finish), color, 13);
      if (now >= start) s += dot(X(start) + u * (X(finish) - X(start)), y, 7, color);
    }
    s += '<g opacity="' + (t*(1-b)) + '">' + line(X(now), 41, X(now), 151, ink, 1.4)
      + '</g>'
      + txt(117, 181, 't = ' + num(now, 1) + ' ms', ink, 16)
      + '<g opacity="' + clamp((now - 95) / 5) + '">' + txt(353, 123, 'B ✓', cyan, 17)
      + txt(418, 68, 'A ×', amber, 17) + '</g>'
      + '<g opacity="' + b + '">' + box(225, 161, 222, 37, panel, cyan)
      + txt(336, 180, 'B → policy @ 100 ms', cyan, 16) + '</g>';
    return s;
  },
    'nn-chain-rule'(p) {
      const reverse = clamp(p), perturb = clamp(p - 1);
      const flow = 415 - 350 * reverse;
      let out = '';
      for (const [x, label, formula] of [[65, 'w = 1', 'input'], [240, 'z = 4', '3w + 1'], [415, 'L = 16', 'z²']]) {
        out += box(x - 51, 16, 102, 57, panel, blue) +
          txt(x, 34, label, ink, 17) + txt(x, 57, formula, cyan, 14);
      }
      for (const [x, derivative, gate] of [[327.5, '2z = 8', 0], [152.5, '×3', .5]]) {
        out += line(x - 29, 42, x + 29, 42, cyan) +
          path('M' + (x + 22) + ' 36l7 6-7 6', cyan, 2) +
          '<g opacity="' + clamp((reverse - gate) * 2) + '">' +
          line(x + 28, 87, x - 28, 87, amber) +
          path('M' + (x - 21) + ' 81l-7 6 7 6', amber, 2) +
          txt(x, 106, derivative, amber, 15) + '</g>';
      }
      out += '<g opacity="' + clamp(reverse * 8) + '">' + dot(flow, 87, 5, amber) + '</g>';
      return out +
        '<g opacity="' + (1 - reverse) + '">' + txt(240, 151, 'L = (3 × 1 + 1)² = 4² = 16', cyan, 19) + '</g>' +
        '<g opacity="' + reverse + '">' + txt(240, 130, 'dL/dw = (dL/dz) × (dz/dw) = 8 × 3 = 24', amber, 16) + '</g>' +
        '<g opacity="' + perturb + '">' +
        txt(240, 161, 'Δw = 0.001     linear ΔL = 24 × 0.001 = 0.024', ink, 15) +
        txt(240, 188, 'exact ΔL = 4.003² − 16 = 0.024009', cyan, 16) + '</g>';
    },
    'transformer-scaled-softmax'(p) {
      const normalize = clamp(p), apply = clamp(p - 1);
      const a = Math.exp(1) / (Math.exp(1) + 1);
      let out = txt(42, 19, 'q · k', muted) + txt(126, 19, '÷ √4', muted) +
        txt(249, 19, 'softmax', cyan) + txt(402, 19, 'weight × v', amber);
      for (const [i, score, weight, value] of [[0, 2, a, 10], [1, 0, 1 - a, 0]]) {
        const y = 59 + i * 58;
        out += box(15, y - 18, 54, 36, panel, blue) + txt(42, y, String(score), ink, 18) +
          line(70, y, 96, y, muted) + path('M89 ' + (y - 5) + 'l6 5-6 5', muted, 2) +
          box(99, y - 18, 54, 36, panel, blue) + txt(126, y, String(score / 2), ink, 18) +
          line(163, y, 329, y, muted, 1, '3 5') +
          '<g opacity="' + normalize + '">' +
          box(178, y - 18, 143, 36, bg, muted) +
          box(181, y - 15, 137 * weight, 30, panel, cyan, 3) +
          txt(249, y, '≈ ' + num(weight, 4), ink, 16) + '</g>' +
          '<g opacity="' + apply + '">' +
          box(337, y - 18, 130, 36, panel, amber) +
          txt(402, y, '× ' + value + '  →  ' + num(value * weight, 3), amber, 15) + '</g>';
      }
      return out +
        '<g opacity="' + clamp(1 - 2 * apply) + '">' +
        txt(240, 171, 'dₖ = 4     √4 = 2     scores → (1, 0)', ink, 16) + '</g>' +
        '<g opacity="' + normalize * (1 - apply) + '">' +
        txt(240, 194, 'e¹ / (e¹ + e⁰) ≈ 0.7311', cyan, 15) + '</g>' +
        '<g opacity="' + clamp(2 * apply - 1) + '">' +
        txt(240, 172, 'output ≈ 7.311 + 0 = 7.311', amber, 18) + '</g>';
    },
    'rl-bellman-bootstrap'(p) {
      const target = clamp(p), update = clamp(p - 1);
      const x = v => 42 + 66 * v;
      let out = box(18, 12, 115, 43, panel, blue) + txt(75, 33, 'V(s) = 3', ink, 16) +
        line(134, 33, 343, 33, muted) + path('M335 27l8 6-8 6', muted, 2) +
        box(162, 17, 154, 32, bg, bg) + txt(239, 33, 'r = 1   γ = 0.9', ink, 16) +
        box(347, 12, 115, 43, panel, blue) + txt(405, 33, 'V(s′) = 5', ink, 16) +
        line(x(0), 117, x(6), 117, muted);
      for (let i = 0; i <= 6; i++) {
        out += line(x(i), 112, x(i), 122, muted) + txt(x(i), 135, String(i), muted, 13);
      }
      return out + dot(x(3), 117, 6, blue) + txt(x(3) - 10, 96, '3', ink, 15) +
        '<g opacity="' + target + '">' +
        line(x(3), 81, x(5.5), 81, amber, 1.5) +
        line(x(3), 81, x(3), 107, amber, 1, '3 4') + line(x(5.5), 81, x(5.5), 107, amber, 1, '3 4') +
        txt(x(4.25), 68, 'δ = 5.5 − 3 = 2.5', amber, 14) +
        dot(x(5.5), 117, 6, amber) + txt(x(5.5) + 19, 96, '5.5', amber, 15) +
        txt(240, 160, 'y = 1 + 0.9 × 5 = 5.5', ink, 16) + '</g>' +
        '<g opacity="' + update + '">' +
        line(x(3), 117, x(3 + .5 * update), 117, cyan, 4) +
        dot(x(3 + .5 * update), 117, 6, cyan) +
        txt(x(3.5), 98, '3.5', cyan, 15) +
        txt(240, 188, 'V new = 3 + 0.2 × 2.5 = 3.5', cyan, 17) + '</g>';
    },
    'action-chunk-horizon'(p) {
      const elapsed = clamp(p), extra = clamp(p - 1);
      const x = ms => 34 + 2.06 * ms;
      let out = txt(240, 16, (extra > 0 ? 'H = 8 → 16' : 'H = 8') + '    K = 2    L = 100 ms    Δt = 50 ms', ink, 15);
      for (let i = 0; i < 16; i++) {
        const left = 21 + 27.5 * i, color = i < 2 ? cyan : muted;
        out += '<g opacity="' + (i < 8 ? 1 : clamp(extra * 9 - (i - 8))) + '">' +
          box(left, 33, 24, 27, panel, color, 4) + txt(left + 12, 47, String(i), color, 13) + '</g>';
      }
      out += box(x(0), 91, 206, 39, panel, blue) + txt(x(50), 111, 'inference · 100 ms', ink) +
        box(x(100), 91, 103, 39, panel, cyan) + txt(x(125), 111, 'a₀ · 50', cyan) +
        box(x(150), 91, 103, 39, panel, cyan) + txt(x(175), 111, 'a₁ · 50', cyan);
      for (const ms of [0, 100, 150, 200]) {
        out += txt(x(ms), 146, String(ms), ms === 150 && extra > .5 ? amber : muted, 14);
      }
      const cursor = x(200 * elapsed);
      return out +
        '<g opacity="' + elapsed + '">' +
        line(cursor, 84, cursor, 133, ink, 2.5) +
        txt(240, 170, '100 + 2 × 50 = 200 ms', cyan, 16) + '</g>' +
        '<g opacity="' + extra + '">' +
        line(x(0), 77, x(150), 77, amber, 2) + dot(x(0), 77, 3, amber) +
        path('M' + (x(150) - 7) + ' 72l7 5-7 5', amber, 2) +
        line(x(150), 78, x(150), 132, amber, 2) +
        txt(240, 194, 'a₁ starts at 150 ms   ·   H = 16, still 200 ms', amber, 15) + '</g>';
    },
    'vla-action-decoding-contract'(p) {
      const correct = clamp(p), mismatch = clamp(p - 1);
      const x = z => 240 + 187 * z;
      let out = txt(240, 15, 'z = 0.5    ·    Δx = z × scale', ink, 16) +
        line(x(-1), 40, x(1), 40, muted) + dot(x(.5), 40, 6, cyan);
      for (const z of [-1, 0, .5, 1]) {
        out += line(x(z), 36, x(z), 46, z === .5 ? cyan : muted) +
          txt(x(z), 59, String(z), z === .5 ? cyan : muted, 14);
      }
      for (const [y, scale, fade, color] of [[84, .05, correct, cyan], [142, .5, mismatch, amber]]) {
        const w = 1000 * .5 * scale;
        out += '<g opacity="' + (scale === .05 ? 1 : fade) + '">' +
          txt(19, y, '±' + scale + ' m', color, 15, 'start') +
          line(118, y, 368, y, muted, 1, '2 4') +
          '<g opacity="' + fade + '">' +
          line(118, y, 118 + w * fade, y, color, 8) +
          dot(118 + w * fade, y, 5, color) +
          txt(460, y, num(.5 * scale) + ' m', color, 15, 'end') + '</g></g>';
      }
      return out + line(118, 75, 118, 154, muted, 1.5) +
        '<g opacity="' + correct + '">' + txt(240, 112, '0.5 × 0.05 m = 0.025 m', cyan, 15) + '</g>' +
        '<g opacity="' + mismatch + '">' + txt(240, 182, 'Wrong scale    0.25 / 0.025 = 10×', amber, 17) + '</g>';
    },
    'world-one-step-rollout'(p) {
      const k = 3 * clamp(p);
      const x = n => 55+103*n;
      let s = txt(28,22,'x₀ = 0',ink,16,'start') + txt(450,22,'Δx = 1  /  1.1',muted,15,'end');
      for (let i=0;i<=3;i++) s+=line(x(i),45,x(i),158,panel,2)+txt(x(i),170,i,muted,13);
      for (const [y,step,c] of [[69,1,cyan],[127,1.1,blue]]) {
        s+=line(x(0),y,x(k*step),y,c,3);
        for(let j=0;j<=k;j++) s+=dot(x(j*step),y,4,c);
        s+=dot(x(k*step),y,8,c)+txt(451,y,num(step*k),c,17,"end");
      }
      if (p>=1) s+=line(x(3),80,x(3),114,amber,1,'3 3') + line(x(3.3),80,x(3.3),114,amber,1,'3 3') +
        line(x(3),97,x(3+.3*(p-1)),97,amber,3);
      return s+txt(230,192,p<1?'Open loop   /   3 steps':'3.3 − 3.0 = +0.3',p<1?muted:amber,16);
    },
    'world-mpc'(p) {
      const shift=clamp(p-1), X=a=>40+183*a;
      let s=txt(40,23,'x₀ = 0',ink,16,'start')+txt(X(2),23,'goal = 2',amber)
        +line(X(2),42,X(2),146,amber,1.5,'4 4');
      for(const [step,y,c,name] of [[1,65,cyan,'A'],[.5,123,blue,'B']]){
        const k=2*clamp(p);
        s+=txt(19,y,name,c,15)+line(X(0),y,X(2*step),y,muted,1,'4 5')
          +line(X(0),y,X(k*step),y,c,3)+dot(X(0),y,5,c)+dot(X(k*step),y,6,c)
          +dot(X(step),y,5,c)+txt(X(step),y-19,step,c,14)+txt(X(2*step),y+18,step*2,c,14);
      }
      if(p>1) s+=line(X(0),65,X(.8*shift),65,amber,5)+dot(X(.8*shift),65,8,amber);
      return s+txt(240,180,p<1?'A = [1, 1]    B = [0.5, 0.5]':p===1?'J(A) = 0.20    J(B) = 1.05':'x₁ = 0.8   →   replan',p>1?amber:ink,17);
    },
    'dex-filter-lag'(p) {
      const t=3*clamp(p);
      const vals=[0,.2,.36,.488], i=Math.floor(t), frac=t-i;
      const a=vals[i]+((vals[i+1]??vals[i])-vals[i])*frac;
      const joint=(rad,c,w) => {
        const x=77+129*Math.sin(rad),y=173-129*Math.cos(rad);
        return line(77,173,x,y,c,w)+dot(x,y,7,c);
      };
      let s=joint(1,muted,3)+joint(a,cyan,10)+dot(77,173,12,blue)+dot(77,173,6,bg)
        +txt(85,19,'α = 0.2',ink,16)+txt(171,126,'1 rad',muted);
      for (let j=1;j<=3;j++) {
        const y=33+38*(j-1);
        s+=txt(245,y,'t'+j,muted)+box(271,y-8,148,16,panel,panel)
          +box(271,y-8,148*vals[j]*clamp(t-j+1),16,cyan,cyan,4)
          +txt(460,y,t>=j?vals[j]:'…',ink,14,'end');
      }
      if(p>1) s+=box(271+148*.488,101,148*.512*(p-1),16,amber,amber,3);
      return s+txt(343,163,p<=1?'y ← y + α(1 − y)':'1 − 0.488 = 0.512',p<=1?ink:amber,17);
    },
    'locomotion-capture-point'(p) {
      const x=m=>201+m*1090, pos=x(.05), end=x(.05+.1*clamp(p));
      let s=box(x(-.1),146,x(.1)-x(-.1),12,panel,blue)
        +txt(x(-.1),174,'−0.1',blue,15)+txt(x(.1),174,'0.1 m',blue,15)
        +line(pos,49,pos,144,muted,1.5,'4 4')+dot(pos,49,10,cyan)
        +txt(pos,21,'x = 0.05 m',cyan,16)+line(pos+17,49,pos+93,49,cyan,3)
        +path('M337 42 L349 49 L337 56',cyan)+txt(390,49,'0.3 m/s',cyan,15)
        +txt(26,43,'ω = 3 /s',ink,17,'start')+txt(26,78,'ξ = x + v/ω',ink,17,'start')
        +line(pos,139,end,139,amber,3)+dot(end,139,7,amber)+txt(end,116,'ξ',amber,18);
      if(p>1) s+=line(x(.1),151,x(.1+.05*(p-1)),151,amber,3)+txt(405,176,'+0.05 m',amber);
      return s+txt(143,195,p<1?'v/ω = 0.1 m':'ξ = 0.15 m',ink,15);
    },
    'metric-success-efficiency'(p) {
      const k=clamp(p), a=157+150*k;
      let s=txt(20,44,'A',cyan,17,'start')+txt(20,149,'B',blue,17,'start')
        +line(157,44,307,44,muted,2,'4 6')+line(157,149,307,149,muted,2,'4 6')
        +path('M157 149 V74 H307 V149',muted,1.5)
        +line(157,44,a,44,cyan,5)+dot(a,44,7)+txt(232,19,'2 m',ink)
        +txt(232,98,'4 m',ink);
      // Scale is 75 px/m on both axes, including the two 1 m turns.
      const x=157+150*clamp(2*k-.5), y=149-75*Math.min(clamp(4*k),clamp(4-4*k));
      s+=line(157,149,157,149-75*clamp(4*k),blue,4)+line(157,74,x,74,blue,4)
        +line(307,74,307,74+75*clamp(4*k-3),blue,4)+dot(x,y,7,blue);
      if (p>=1) s+=txt(415,44,'2/2 = 1',cyan)+txt(415,149,'2/4 = 0.5',blue);
      return s+txt(240,185,p<=1?'S = 1      L = 2 m':'SPL = (1 + 0.5) / 2 = 0.75',amber,17);
    },
  };
  function frame(id,p) {
    if(!Object.hasOwn(scenes,id) || !Number.isFinite(p) || p<0 || p>2) throw new RangeError("Invalid scene or step");
    const grid=Array.from({length:19},(_,i)=>line(12+i*25,8,12+i*25,202,"#112843",1,"1 12")).join("");
    return '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="210" viewBox="0 0 480 210" font-family="Arial,sans-serif" font-weight="600" stroke-linecap="round" stroke-linejoin="round">'+box(0,0,480,210,bg,bg,0)+grid+scenes[id](p)+'</svg>';
  }
  const api = {ids:Object.keys(scenes),frame};
  if (typeof module === "object" && module.exports) module.exports = api;
  else scope.stepScenes = api;
})(globalThis);
