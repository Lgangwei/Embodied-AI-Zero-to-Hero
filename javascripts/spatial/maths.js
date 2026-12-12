/* Timelines are absolute. Scrubbing backwards must restore all intermediate poses.
   Geometry between authored steps illustrates a transition, not a training sample. */
const sat = v => Math.max(0, Math.min(v, 1));
function ease(v) {
  const t = sat(v);
  return t * t * (3 - 2 * t);
}
const mix = (a, b, t) => a + (b - a) * t;
const nice = (value, digits = 3) => String(Number(value.toFixed(digits)));

export function maths(id, kit) {
  switch (id) {
    case "numpy-axis-semantics": return axisMean(kit);
    case "optimization-gradient-step": return descent(kit);
    case "estimate-kalman-gain": return fusion(kit);
    case "nn-chain-rule": return chainRule(kit);
    case "transformer-scaled-softmax": return attention(kit);
    case "rl-bellman-bootstrap": return bootstrap(kit);
    default: return null;
  }
}

// A slide holds two joint readings. Each lit socket is one radian. Redistributing
// a token within each column preserves its sum and makes all three rows equal.
function axisMean({box, rod, ball, group, label, shadow, colors: c, t}) {
  const xs = [-.77, 1.2], ys = [.93, 0, -.93], inks = [c.mint, c.blue];
  const slides = [], transfers = [], tags = [];
  shadow([.17, -1.23, 0], 5.2, 1.6);
  const frame = group();
  for (const x of [-1.68, 2.10]) {
    rod([x, -1.17, -.36], [x, 1.14, -.36], .039, c.slate, frame);
    for (const y of [-1.17, 1.14]) ball(.069, [x, y, -.36], c.white, frame);
  }
  ys.forEach((y, row) => {
    const plate = group();
    slides.push(plate);
    box([3.92, .12, .86], [.21, -.08, 0], c.dark, plate);
    box([.03, .04, .78], [.21, 0, 0], c.slate, plate);
    for (const [col, ink] of inks.entries()) {
      const x = xs[col];
      box([1.66, .045, .04], [x, -.054, .427], ink, plate);
      for (let n = 0; n < 3; n++) {
        const u = x + (n - 1) * .54;
        box([.494, .059, .57], [u, .015, 0], c.slate, plate);
        if (n >= row + col) continue;
        if (row === 2 && n === col + 1) {
          const token = box([.44, .216, .52], [u, y + .15, 0], ink);
          transfers.push({ token, u });
        } else {
          box([.44, .216, .52], [u, .15, 0], ink, plate);
        }
      }
    }
    tags.push(label(row + " s", [-2.17, y, 0], c.white));
  });
  const means = xs.map((x, i) => label("q" + (i + 1) + " = " + (i + 1) + " rad", [x, .68, 0], inks[i]));
  return {
    radius: 1.93, yaw: -.24, pitch: .41, floor: -1.25,
    update(p) {
      const redistribute = ease(p / .89), collapse = ease((p - 1) / .85);
      frame.scale.y = 1 - .97 * collapse;
      frame.visible = collapse < .95;
      slides.forEach((plate, row) => {
        plate.position.y = ys[row] * (1 - collapse);
        plate.visible = row === 1 || collapse < .97;
        tags[row].visible = p < 1.25;
        tags[row].text = p < .01 ? row + " s" : p < .9 ? "" : "⅓";
      });
      for (const {token, u} of transfers) {
        // Go around the front of the middle plate. The last socket in row 2
        // becomes the first unfilled socket in row 0.
        token.position.set(u - .54 * redistribute,
          mix(-.93, .93, redistribute) * (1 - collapse) + .15,
          1.25 * Math.sin(Math.PI * redistribute));
        token.visible = slides[0].visible;
      }
      for (const tag of means) tag.visible = p >= 1.55;
      if (p < .90) return [
        ["q₁", "[0, 1, 2]", c.mint], ["q₂", "[1, 2, 3]", c.blue],
        p < .01 ? [t("每格", "Each"), "1 rad", c.white] : [t("按列", "Column"), t("均分", "Share"), c.white],
      ];
      if (p < 1.55) return [
        ["q₁", "3 ÷ 3 = 1", c.mint], ["q₂", "6 ÷ 3 = 2", c.blue],
        [t("每列", "Column"), "÷ 3", c.white],
      ];
      return [["axis=0", "[1, 2]", c.mint], ["shape", "(2,)", c.blue],
        ["axis=1", "[0.5, 1.5, 2.5]", c.amber]];
    },
  };
}

// A 1D loss, extruded for visibility. Only x is an optimization variable.
// All interpolated positions stay on the parabola, even in reverse playback.
function descent({T, root, box, line, ball, rod, label, shadow, colors: c, t}) {
  const start = -.05, end = 4.2, steps = [0, 1.5, 2.25, 2.625];
  const X = x => (x - 2.1) * 1.07, Y = x => -.91 + .208 * (x - 3) ** 2;
  const surface = [], front = [], back = [], faces = [];
  for (let i = 0; i <= 80; i++) {
    const x = mix(start, end, i / 80), k = i * 2;
    const a = [X(x), Y(x), -.59], b = [X(x), Y(x), .59];
    surface.push(...a, ...b);
    front.push(b); back.push(a);
    if (i < 80) faces.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  const geom = new T.BufferGeometry();
  geom.setAttribute("position", new T.Float32BufferAttribute(surface, 3));
  geom.setIndex(faces);
  geom.computeVertexNormals();
  root.add(new T.Mesh(geom, new T.MeshStandardMaterial({
    color: "#245287", side: T.DoubleSide, roughness: .46, metalness: .2,
  })));
  line(front, c.blue); line(back, c.blue);
  for (let i = 0; i <= 80; i += 4) {
    const [x, y] = front[i];
    line([[x, y + .003, -.59], [x, y + .003, .59]], c.slate);
  }
  for (const x of steps) {
    rod([X(x), Y(x) + .008, -.59], [X(x), Y(x) + .008, .59], .016, c.mint);
    box([.035, .076, .12], [X(x), -1.16, .78], c.mint);
  }
  shadow([0, -1.28, 0], 5.3, 1.86);
  rod([X(0), -1.16, .78], [X(end), -1.16, .78], .019, c.slate);
  // Separate the objective and the current point even when x approaches 3.
  rod([X(3), Y(3), -.54], [X(3), .13, -.54], .019, c.amber);
  ball(.05, [X(3), .13, -.54], c.amber);
  label("x* = 3", [X(3), .4, -.54], c.amber);
  const bead = ball(.133, [0, 0, 0], c.mint);
  const gap = box([1, .061, .065], [0, -1.16, .78], c.amber);
  const stem = box([.013, 1, .013], [0, 0, .78], c.mint);
  const guide = box([.013, .013, .78], [0, 0, .39], c.mint);
  const tag = label("x₀", [0, 0, 0], c.mint);
  return {
    radius: 1.99, yaw: .21, pitch: .32, floor: -1.3,
    update(p) {
      const k = p <= 1 ? 2 * p : 1 + p;
      const i = Math.min(2, Math.floor(k)), f = ease((k - i - .1) / .8);
      const x = mix(steps[i], steps[i + 1], f);
      bead.position.set(X(x), Y(x) + .13, 0);
      guide.position.set(X(x), Y(x) + .13, .39);
      stem.position.set(X(x), (Y(x) - 1.03) / 2, .78);
      stem.scale.y = Y(x) + 1.29;
      gap.position.x = (X(x) + X(3)) / 2;
      gap.scale.x = X(3) - X(x);
      tag.text = f > 0 && f < 1 ? "x" : ["x₀", "x₁", "x₂", "x₃"][i + f];
      tag.position.set(X(x), Y(x) + .42, 0);
      // No extra gradient updates are implied by the interpolated bead.
      return [["x", nice(x), c.mint], ["f′(x)", nice(x - 3), c.blue],
        [t("到最小点", "Gap"), nice(3 - x), c.amber]];
    },
  };
}

// Each calibrated rail represents the same 1D position. A coloured segment
// extends one standard deviation either side of its marker (no density model).
function fusion({group, box, ball, rod, ring, label, shadow, colors: c, t}) {
  const X = metres => (metres - 1.1) * 7.2;
  const prior = 1, z = 1.3, P = .04, R = .01, K = P / (P + R);
  const correction = K * (z - prior);
  const post = prior + correction, variance = P * (1 - K);
  shadow([0, -.43, 0], 5.6, 4.1);
  box([4.86, .18, 3.52], [0, -.32, 0], c.dark);
  function slider(row, x, width, ink) {
    box([4.53, .035, .15], [0, -.21, row], "#111f32");
    for (let i = 0; i <= 12; i++) {
      const x = X(.8 + i * .05);
      box([.022, .019, i % 2 ? .066 : .147], [x, -.221, row + .3], c.slate);
    }
    const base = group();
    const span = group(base);
    rod([-1, -.086, 0], [1, -.086, 0], .044, ink, span);
    for (const side of [-1, 1]) {
      box([.026, .15, .18], [side, -.084, 0], ink, span);
    }
    rod([0, -.205, 0], [0, .012, 0], .159, c.dark, base);
    ring(.165, .021, [0, .01, 0], ink, base).rotation.x = Math.PI / 2;
    ball(.108, [0, .089, 0], ink, base);
    base.position.set(X(x), 0, row);
    span.scale.x = 7.2 * width;
    return {base, span};
  }
  slider(-1.2, prior, Math.sqrt(P), c.blue);
  slider(0, z, Math.sqrt(R), c.amber);
  const result = slider(1.2, prior, Math.sqrt(P), c.mint);
  label("1.0 ± 0.2 m", [X(prior), .48, -1.2], c.blue);
  label("1.3 ± 0.1 m", [X(z), .48, 0], c.amber);
  const fused = label("", [0, .47, 1.2], c.mint);
  const delta = box([1, .035, .057], [0, -.17, .57], c.mint);
  box([X(z) - X(prior), .02, .057], [X((z + prior) / 2), -.201, .57], c.slate);
  return {
    radius: 1.97, yaw: .2, pitch: .74, floor: -.45,
    update(p) {
      const u = ease(p), v = ease(p - 1), x = mix(prior, post, v);
      result.base.position.x = X(x);
      result.span.scale.x = 7.2 * mix(Math.sqrt(P), Math.sqrt(variance), v);
      result.base.visible = p >= 1;
      delta.visible = u > 0;
      delta.scale.x = 7.2 * correction * u;
      delta.position.x = X(prior + correction * u / 2);
      fused.visible = p >= 1;
      fused.position.x = X(x);
      fused.text = p === 2 ? "1.24 ± 0.089 m" : "x = " + nice(x) + " m";
      if (p < .65) return [["P⁻", "0.04 m²", c.blue], ["R", "0.01 m²", c.amber],
        [t("半宽", "Half-width"), "σ", c.white]];
      if (p < 2) return [["z − x⁻", "0.30 m", c.amber], ["K", "0.8", c.blue],
        ["KΔ", "0.24 m", c.mint]];
      return [["x⁺", "1.24 m", c.mint], ["P⁺", "0.008 m²", c.blue], ["σ⁺", "≈ 0.089 m", c.white]];
    },
  };
}

// The two tracks have distinct directions. Backprop travels left and the
// perturbed forward calculation travels right. No optimizer update is assumed.
function chainRule({T, root, box, rod, ring, ball, label, shadow, colors: c, t}) {
  const xs = [-1.88, 0, 1.88];
  const variables = ["w = 1", "z = 4", "L = 16"];
  const derivatives = ["dL/dw = 24", "dL/dz = 8", "dL/dL = 1"];
  const perturbed = ["w = 1.001", "z = 4.003", "L = 16.024009"];
  const tags = [], halos = [];
  box([4.94, .16, 1.98], [0, -.584, 0], c.dark);
  shadow([0, -.696, 0], 5.8, 2.9);
  for (const [i, x] of xs.entries()) {
    rod([x, -.52, 0], [x, -.17, 0], .43, "#13243e");
    rod([x, -.4, 0], [x, -.35, 0], .442, c.blue);
    rod([x, -.17, 0], [x, -.095, 0], .33, c.slate);
    const halo = ring(.36, .039, [x, -.083, 0], c.mint);
    halo.rotation.x = Math.PI / 2;
    halos.push(halo);
    ball(.244, [x, .064, 0], c.blue);
    tags.push(label(variables[i], [x, .66, 0], c.white));
  }
  for (const side of [-1, 1]) {
    const ink = side > 0 ? c.amber : c.mint;
    const z = side * .67;
    rod([xs[0], -.22, z], [xs[2], -.22, z], .027, ink);
    for (const x of xs) {
      rod([x, -.22, z], [x, -.22, 0], .026, ink);
      ball(.061, [x, -.22, z], ink);
    }
    for (const x of [-.94, .94]) {
      const tip = new T.Mesh(new T.ConeGeometry(.105, .24, 16),
        new T.MeshStandardMaterial({color: ink}));
      tip.rotation.z = side * Math.PI / 2;
      tip.position.set(x, -.22, z);
      root.add(tip);
    }
  }
  const reverse = ball(.124, [0, -.22, .67], c.amber);
  const forward = ball(.124, [0, -.22, -.67], c.mint);
  return {
    radius: 1.94, yaw: -.14, pitch: .61, floor: -.71,
    update(p) {
      const rev = ease(p), fwd = ease(p - 1);
      reverse.visible = p > 0 && p <= 1;
      reverse.position.x = mix(xs[2], xs[0], rev);
      forward.visible = p === 0 || p > 1;
      forward.position.x = p === 0 ? xs[2] : mix(xs[0], xs[2], fwd);
      for (const [i, tag] of tags.entries()) {
        const reached = p > 0 && rev * 2 >= 2 - i;
        const checked = p > 1 && fwd * 2 >= i;
        tag.text = checked ? perturbed[i] : reached && p <= 1 ? derivatives[i] : variables[i];
        halos[i].visible = (p === 0 || checked || (reached && p <= 1));
      }
      if (p === 0) return [["w", "1", c.blue], ["z", "3w + 1", c.mint], ["L", "z² = 16", c.mint]];
      if (p <= 1) return [["dL/dz", "8", c.amber], ["dz/dw", "3", c.amber], ["dL/dw", "24", c.white]];
      return [["Δw", "+0.001", c.blue], [t("一阶 ΔL", "Linear ΔL"), "0.024", c.amber],
        [t("精确 ΔL", "Exact ΔL"), "0.024009", c.mint]];
    },
  };
}

// The two sectors divide a single circle in exact proportion to the weights.
// Their arc lengths code normalized mass. The inner pointer reads the output
// on a 0–10 scale, because this example uses value vectors [10] and [0].
function attention({T, root, group, rod, ball, ring, label, shadow, colors: c, t}) {
  const w = Math.exp(1) / (Math.exp(1) + 1), split = 2 * Math.PI * w;
  const wheel = group();
  wheel.rotation.x = -.39;
  const inks = [c.mint, c.blue];
  rod([0, 0, -.19], [0, 0, -.01], 1.092, c.dark, wheel);
  ring(1.095, .022, [0, 0, -.02], c.slate, wheel);
  ring(.73, .013, [0, 0, .011], c.slate, wheel);
  const sectors = [], inputs = [], markers = [];
  for (const i of [0, 1]) {
    const side = i ? 1 : -1, x = 1.95 * side, ink = inks[i];
    const a = Math.PI / 2 + (i ? split : 0), size = i ? 2 * Math.PI - split : split;
    const shape = new T.Shape();
    shape.absarc(0, 0, 1.04, a, a + size, false);
    shape.absarc(0, 0, .789, a + size, a, true);
    shape.closePath();
    const geo = new T.ExtrudeGeometry(shape, {depth: .145, curveSegments: 48, bevelEnabled: false});
    const piece = new T.Mesh(geo, new T.MeshStandardMaterial({color: ink}));
    piece.position.z = .014;
    wheel.add(piece);
    sectors.push(piece);
    const input = label("", [x, .55, 0], ink);
    inputs.push(input);
    rod([x, -.32, 0], [x, -.15, 0], .336, c.dark);
    ring(.309, .025, [x, -.143, 0], ink).rotation.x = Math.PI / 2;
    ball(.167, [x, -.052, 0], ink);
    rod([x, -.08, 0], [side * 1.04, -.08, 0], .025, ink);
    markers.push(ball(.075, [x, -.08, 0], c.white));
    shadow([x, -.349, 0], 1.03, .91);
  }
  const middle = label("", [0, 0, .23], c.white);
  const needle = group(wheel);
  rod([.49, 0, .19], [.723, 0, .19], .026, c.amber, needle);
  ball(.053, [.723, 0, .19], c.amber, needle);
  for (let i = 0; i < 10; ++i) {
    const a = i * Math.PI * 2 / 10 + Math.PI / 2;
    ball(i ? .018 : .031, [.69 * Math.cos(a), .69 * Math.sin(a), .035], c.slate, wheel);
  }
  shadow([0, -1.18, 0], 2.6, .82);
  return {
    radius: 1.96, yaw: .14, pitch: .23, floor: -1.21,
    update(p) {
      const fill = ease(p), apply = ease(p - 1);
      for (const [i, slice] of sectors.entries()) {
        slice.visible = p > 0;
        slice.scale.setScalar(Math.max(.001, fill));
        markers[i].position.x = (i ? 1 : -1) * mix(1.95, 1.04, p <= 1 ? fill : apply);
        inputs[i].text = p < .8 ? ["2 ÷ 2 = 1", "0 ÷ 2 = 0"][i] :
          p <= 1 ? nice(i ? 1 - w : w, 4) : ["× 10", "× 0"][i];
      }
      needle.visible = p > 1;
      needle.rotation.z = Math.PI / 2 + split * apply;
      middle.text = p < .8 ? "÷ √4" : p <= 1 ? "Σ = 1" : p < 2 ? "Σ wᵢvᵢ" : "≈ 7.311";
      if (p < .8) return [["dₖ", "4", c.white], ["s₁", "2 → 1", c.mint], ["s₂", "0 → 0", c.blue]];
      if (p <= 1) return [["w₁", "≈ 0.7311", c.mint], ["w₂", "≈ 0.2689", c.blue], ["Σ wᵢ", "1", c.white]];
      return [["w₁ × 10", "≈ 7.311", c.mint], ["w₂ × 0", "0", c.blue],
        [t("输出", "Output"), "≈ 7.311", c.amber]];
    },
  };
}

// One chip stands for one value unit. Copying (not draining) V(s′) matters:
// the TD target is an estimate and the sample only updates the current state.
function bootstrap({group, rod, ball, ring, box, label, shadow, colors: c, t}) {
  const unit = .325, base = -.97, xs = [-1.72, 0, 1.72];
  const inks = [c.mint, c.amber, c.blue], chips = [];
  function chip(x, y, ink, value = 1) {
    const token = group();
    token.position.set(x, y, 0);
    token.scale.y = value;
    rod([0, .012, 0], [0, unit - .012, 0], .409, ink, token);
    ring(.41, .014, [0, .105, 0], c.dark, token).rotation.x = Math.PI / 2;
    rod([0, unit - .011, 0], [0, unit - .005, 0], .301, c.dark, token);
    return token;
  }
  shadow([0, -1.19, 0], 5.78, 1.82);
  box([4.81, .16, 1.52], [0, -1.10, 0], c.dark);
  for (const [i, x] of xs.entries()) {
    rod([x, -1.03, 0], [x, base, 0], .543, c.slate);
    ring(.49, .022, [x, base, 0], inks[i]).rotation.x = Math.PI / 2;
    for (let j = 0; j < [3, 1, 5][i]; j++) chip(x, base + unit * j, inks[i]);
  }
  for (let i = 0; i < 5; i++) chips.push(chip(xs[2], 0, c.blue));
  const credit = chip(0, 0, c.mint, .5);
  const amount = label("", [xs[0], .49, 0], c.mint);
  const target = label("", [0, .52, 0], c.amber);
  label("V(s′) = 5", [xs[2], 1.105, 0], c.blue);
  const diff = group();
  const h0 = base + 3 * unit, h1 = base + 5.5 * unit;
  rod([-.84, h0, 0], [-.84, h1, 0], .019, c.amber, diff);
  for (const h of [h0, h1]) {
    rod([-1, h, 0], [-.68, h, 0], .019, c.amber, diff);
    ball(.034, [-.84, h, 0], c.white, diff);
  }
  return {
    radius: 1.93, yaw: -.21, pitch: .31, floor: -1.2,
    update(p) {
      const copy = ease(p), apply = ease(p - 1);
      chips.forEach((coin, j) => {
        coin.visible = p > 0;
        coin.scale.y = 1 - .1 * copy;
        coin.position.set(mix(xs[2], 0, copy),
          base + unit * (copy + j * coin.scale.y) + .41 * Math.sin(copy * Math.PI), .67 * Math.sin(copy * Math.PI));
      });
      diff.visible = p >= 1;
      credit.visible = p > 1;
      credit.position.set(mix(-.84, xs[0], apply), h0, 0);
      amount.text = p < 2 ? "V(s) = 3" : "V(s) = 3.5";
      amount.position.y = .46 + .5 * unit * apply;
      target.position.y = mix(-.19, 1.235, copy);
      target.text = p < 1 ? "r = 1" : "y = 5.5";
      if (p < 1) return [["r", "1", c.amber], ["γ", "0.9", c.white], ["γ V(s′)", "4.5", c.blue]];
      if (p === 1) return [["y", "1 + 4.5 = 5.5", c.amber], ["δ", "5.5 − 3 = 2.5", c.white]];
      return [["α", "0.2", c.blue], ["αδ", "+0.5", c.amber],
        [t("新估值", "Updated"), "3.5", c.mint]];
    },
  };
}
