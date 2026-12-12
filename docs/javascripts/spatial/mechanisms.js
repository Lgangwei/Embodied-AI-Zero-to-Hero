/* Three mechanical demonstrations. p is the lesson cursor, not hardware time. */
const TAU = 2 * Math.PI;
const clamp = x => Math.max(0, Math.min(1, x));
const smooth = x => x * x * (3 - 2 * x);
const fmt = (x, digits = 3) => String(+x.toFixed(digits));
const graphite = "#162739";
const alloy = "#a2bad3";
const ivory = "#dfebf7";

// Rounded housings retain their profile and small bevels even in side views.
function workshop({ T, root, rod }) {
  function shell([w, h, d], at, color, parent = root, rounding = .2) {
    const bevel = Math.min(w, h, d) * .095;
    const x = w / 2 - bevel, y = h / 2 - bevel;
    const r = Math.min(Math.min(w, h) * rounding, x, y);
    const s = new T.Shape();
    s.moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r)
      .lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y)
      .lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r)
      .lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
    const geo = new T.ExtrudeGeometry(s, {
      depth: d - 2 * bevel, bevelThickness: bevel, bevelSize: bevel,
      bevelSegments: 2, curveSegments: 4,
    });
    geo.translate(0, 0, bevel - d / 2);
    const mat = new T.MeshStandardMaterial({ color, roughness: .35, metalness: .19 });
    const body = new T.Mesh(geo, mat);
    body.position.set(...at);
    parent.add(body);
    return body;
  }

  // Draw a growing circular stroke by revealing existing triangles.
  function stroke(parent, radius, thickness, start, span, color, at = [0, 0, 0]) {
    const geo = new T.TorusGeometry(radius, thickness, 8, 100, span);
    const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({color}));
    mesh.position.set(...at);
    mesh.rotation.z = start;
    parent.add(mesh);
    // TorusGeometry stores one strip per cross-section. Rewrite once in angle order.
    const ordered = [];
    for (let i = 0; i < 100; i++) {
      for (let j = 0; j < 8; j++) {
        const offset = 6 * (100 * j + i);
        for (let k = 0; k < 6; k++) ordered.push(geo.index.getX(offset + k));
      }
    }
    geo.setIndex(ordered);
    return fraction => geo.setDrawRange(0, 48 * Math.round(100 * clamp(fraction)));
  }

  function disc(radius, y0, y1, color, parent, x = 0, z = 0) {
    return rod([x, y0, z], [x, y1, z], radius, color, parent);
  }
  return { shell, stroke, disc };
}

function planar(kit) {
  const { group, box, ball, rod, line, ring, label, shadow, colors: c, t } = kit;
  const { shell, stroke, disc } = workshop(kit);
  const frame = group();
  frame.position.set(-.09, -.39, 0);

  // A vertical XY teaching plane. The spindle offsets separate the two arms in Z.
  shadow([0, -.39, 0], 1.35, 1.02, frame);
  disc(.325, -.39, -.336, graphite, frame);
  disc(.31, -.336, -.303, alloy, frame);
  disc(.251, -.303, -.285, c.blue, frame);
  disc(.238, -.285, -.198, graphite, frame);
  for (let n = 0; n < 6; n++) {
    const a = n * TAU / 6;
    disc(.021, -.31, -.29, graphite, frame, .28 * Math.cos(a), .28 * Math.sin(a));
  }
  shell([.334, .375, .20], [0, -.102, -.172], ivory, frame);
  shell([.246, .149, .10], [0, -.153, -.043], c.dark, frame);
  box([.128, .015, .01], [0, -.193, .012], c.mint, frame);

  function motor(parent, x, radius, z, color) {
    const spindle = (r, a, b, tint) => rod([x, 0, a], [x, 0, b], r, tint, parent);
    spindle(radius, z, .173, graphite);
    spindle(.93 * radius, .174, .207, alloy);
    spindle(.79 * radius, .207, .216, color);
    spindle(.62 * radius, .216, .222, c.dark);
    spindle(.32 * radius, .222, .228, ivory);
    ring(.5 * radius, .005, [x, 0, .224], color, parent);
    for (let i = 0; i < 4; i++) {
      const a = (i + .5) * TAU / 4;
      const u = x + .722 * radius * Math.cos(a), v = .722 * radius * Math.sin(a);
      rod([u, v, .216], [u, v, .22], .01, graphite, parent);
    }
  }

  // The second hinge inherits the shoulder transform, so its local angle stays π/2.
  const shoulder = group(frame), elbow = group(shoulder);
  elbow.position.x = 1;
  elbow.rotation.z = Math.PI / 2;
  motor(shoulder, 0, .166, -.267, c.blue);
  motor(elbow, 0, .13, -.145, c.mint);
  shell([.963, .202, .21], [.5, 0, -.034], graphite, shoulder);
  shell([.849, .175, .222], [.51, 0, -.033], "#378aff", shoulder);
  shell([.564, .071, .012], [.516, 0, .08], c.dark, shoulder);
  box([.467, .018, .012], [.5, 0, .087], c.blue, shoulder);
  for (const x of [.216, .81]) rod([x, 0, .078], [x, 0, .089], .017, ivory, shoulder);
  shell([.51, .149, .151], [.272, 0, .101], graphite, elbow);
  shell([.395, .127, .16], [.279, 0, .101], c.mint, elbow);
  box([.205, .022, .011], [.29, 0, .181], c.dark, elbow);

  // The amber bead at 0.7 m is the tool centre point, between the two jaws.
  shell([.10, .255, .154], [.533, 0, .102], alloy, elbow);
  for (const s of [-1, 1]) {
    shell([.19, .049, .106], [.657, s * .096, .102], graphite, elbow);
    box([.094, .023, .084], [.705, s * .061, .102], c.mint, elbow);
  }
  ball(.038, [.7, 0, .102], c.amber, elbow);
  const tool = label(t("末端", "TCP"), [0, 0, 0], c.mint, frame);
  const cursor = ball(.035, [0, 0, .27], c.amber, frame);
  const revealTip = stroke(frame, Math.hypot(1, .7), .009, Math.atan2(.7, 1),
    Math.PI / 2, c.mint, [0, 0, .102]);
  const revealShoulder = stroke(frame, .273, .011, 0, Math.PI / 2, c.amber, [0, 0, .25]);
  line([[-1.11, 0, -.026], [1.36, 0, -.026]], c.slate, frame);
  line([[0, -.31, -.026], [0, 1.39, -.026]], c.slate, frame);
  for (let i = -4; i < 6; i++) {
    line([[i / 4, -.02, -.026], [i / 4, .02, -.026]], c.slate, frame);
    if (i > 0) line([[-.02, i / 4, -.026], [.02, i / 4, -.026]], c.slate, frame);
  }
  label("x", [1.46, 0, -.026], c.blue, frame);
  label("y", [0, 1.47, -.026], c.blue, frame);
  return {
    radius: 1.24, yaw: .33, pitch: .23, floor: -.79,
    update(p) {
      const q = smooth(clamp(p - 1));
      const angle = Math.PI * q / 2;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const x = cos - .7 * sin, y = sin + .7 * cos;
      shoulder.rotation.z = angle;
      cursor.visible = p < 1;
      cursor.position.set(clamp(2 * p), .7 * clamp(2 * p - 1), .27);
      tool.position.set(x + .20 * (cos - sin), y + .182, .102);
      revealTip(q);
      revealShoulder(q);
      return [
        ["q₁", fmt(90 * q, 1) + "°", c.blue],
        ["q₂", "90°", c.mint],
        ["(x, y)", "(" + fmt(x) + ", " + fmt(y) + ") m", c.amber],
      ];
    },
  };
}


function hand(kit) {
  const { group, box, rod, ball, label, shadow, colors: c, t } = kit;
  const { shell, stroke, disc } = workshop(kit);
  const palm = group();
  palm.position.set(-.28, 0, -.31);
  shadow([0, -1.54, 0], 1.9, 1.22, palm);
  disc(.428, -1.54, -1.478, graphite, palm);
  disc(.406, -1.478, -1.431, alloy, palm);
  disc(.37, -1.431, -1.326, graphite, palm);
  disc(.379, -1.397, -1.376, c.mint, palm);
  disc(.337, -1.326, -1.175, ivory, palm);
  disc(.345, -1.255, -1.207, c.dark, palm);
  disc(.29, -1.175, -1.035, graphite, palm);
  shell([.924, .593, .421], [0, -.864, 0], alloy, palm, .29);
  shell([1.165, 1.089, .402], [0, -.416, -.034], ivory, palm);
  shell([1.1, .802, .107], [0, -.457, .144], graphite, palm);
  shell([.93, .628, .075], [0, -.49, .185], c.dark, palm, .26);
  for (let i = 0; i < 4; i++) {
    shell([.17, .368, .055], [-.341 + .228 * i, -.424, .219],
      i === 3 ? "#217c7a" : graphite, palm, .33);
  }
  for (const x of [-.414, .414]) {
    for (const y of [-.77, -.164]) {
      rod([x, y, .174], [x, y, .228], .028, alloy, palm);
    }
  }
  box([.29, .018, .012], [0, -.688, .224], c.mint, palm);

  // Every phalanx rotates about a local X spindle at its proximal end.
  function hinge(base, w, accent) {
    rod([-w * .48, 0, 0], [w * .48, 0, 0], w * .42, graphite, base);
    for (const s of [-1, 1]) {
      rod([s * w * .452, 0, 0], [s * w * .50, 0, 0], w * .30, accent, base);
      rod([s * w * .50, 0, 0], [s * w * .525, 0, 0], w * .158, c.dark, base);
    }
  }

  function digit(origin, width, lengths, flex, active = false) {
    let base = origin;
    lengths.forEach((l, i) => {
      const w = width * (1 - i * .08);
      const distal = i === lengths.length - 1;
      hinge(base, w, active ? c.mint : alloy);
      const link = group(base);
      link.rotation.x = flex[i];
      const span = l - (distal ? .21 : .32) * w;
      shell([w * .93, span, w * .85], [0, l / 2, 0],
        active ? c.mint : ivory, link, distal ? .414 : .265);
      // A recessed friction pad faces the object and an exposed pin sits at each joint.
      shell([w * .70, span * .69, w * .205], [0, l * .514, w * .398],
        active ? "#116663" : "#344b64", link, .33);
      base = group(link);
      base.position.y = l;
    });
    return base;
  }

  // Three fingers at rest with slight flexion and an opposed three-part thumb.
  const rest = [
    [-.453, .07, .223, [.457, .313, .257], [.147, .27, .121], .075],
    [-.151, .15, .246, [.57, .406, .305], [.087, .167, .11], .034],
    [.153, .18, .246, [.61, .437, .331], [.025, .084, .064], 0],
  ];
  for (const [x, y, w, lengths, flex, splay] of rest) {
    const mount = group(palm);
    mount.position.set(x, y, 0);
    mount.rotation.z = splay;
    digit(mount, w, lengths, flex);
  }
  const thumb = group(palm);
  thumb.position.set(.476, -.739, .126);
  thumb.rotation.set(0, -1, -1.06, "ZYX");
  digit(thumb, .287, [.46, .365, .315], [.075, .61, .582]);

  // Only the index knuckle angle changes. Zero PIP and DIP flexion keeps the
  // fingertip on a circular arc, matching the scalar example exactly.
  const mcp = group(palm);
  mcp.position.set(.455, .137, 0);
  const lengths = [.547, .394, .304];
  const reach = lengths.reduce((a, b) => a + b, 0);
  const index = group(mcp);
  const tip = digit(index, .256, lengths, [0, 0, 0], true);
  ball(.05, [0, 0, 0], c.mint, tip);
  const target = group(mcp);
  target.rotation.x = 1;
  let distance = 0;
  for (const length of lengths) {
    const ghost = shell([.212, length - .047, .208], [0, distance + length / 2, 0],
      alloy, target, .35);
    Object.assign(ghost.material, {transparent: true, opacity: .32, depthWrite: false});
    distance += length;
    ball(.047, [0, distance, 0], alloy, target);
  }

  const sweep = group(mcp);
  sweep.rotation.y = Math.PI / 2;
  const out = reach + .117;
  const trace = stroke(sweep, out, .012, Math.PI / 2, .488, c.mint);
  const error = stroke(sweep, out, .018, Math.PI / 2 + .488, .512, c.amber);
  stroke(sweep, out, .005, Math.PI / 2, 1, c.slate);
  for (const tick of [0, .2, .36, .488, 1]) {
    ball(.027, [0, out * Math.cos(tick), out * Math.sin(tick)], tick === 1 ? alloy : c.mint, mcp);
  }
  const pointer = ball(.035, [0, out, 0], ivory, mcp);
  label(t("目标 1 rad", "Target 1 rad"), [.80, .711, 1.232], c.white, mcp);
  const live = label("", [0, 0, 0], c.mint, mcp);
  const values = [0, .2, .36, .488];
  return {
    radius: 1.978, yaw: -.59, pitch: .121, floor: -1.548,
    update(p) {
      // Interpolation only illustrates movement between discrete filter samples.
      const k = 3 * clamp(p), i = Math.min(2, Math.floor(k));
      const a = values[i] + (k - i) * (values[i + 1] - values[i]);
      index.rotation.x = a;
      pointer.position.set(0, out * Math.cos(a), out * Math.sin(a));
      trace(a / .488);
      error(p - 1);
      live.text = fmt(a) + " rad";
      live.position.set(.203, 1.607 * Math.cos(a), 1.607 * Math.sin(a));
      return [
        ["α", "0.2", c.blue],
        [t("食指", "Index"), fmt(a) + " rad", c.mint],
        [t("剩余", "Gap"), fmt(1 - a) + " rad", c.amber],
      ];
    },
  };
}


function balance(kit) {
  const { T, group, box, rod, ball, ring, label, shadow, colors: c, t } = kit;
  const { shell, disc } = workshop(kit);
  const origin = group();
  origin.position.set(-.71, -.57, 0);
  const x = .05, v = .3, h = 1.09, omega = Math.sqrt(9.81 / h);
  const edge = .1, xi = x + v / omega;
  shadow([0, .002, 0], .48, .32, origin);

  // One pose at actual metre scale. The pendulum model keeps its height fixed.
  const foot = group(origin);
  const sole = shell([.2, .094, .018], [0, .009, 0], c.blue, foot);
  sole.rotation.x = -Math.PI / 2;
  shell([.163, .051, .087], [-.007, .037, 0], alloy, foot);
  shell([.076, .059, .073], [-.023, .063, 0], graphite, foot);
  const ankle = [-.023, .092, 0], knee = [.098, .548, 0], hip = [x, h - .107, 0];
  function part(a, b, tint) {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    const bone = group(origin);
    bone.position.fromArray(a);
    bone.rotation.z = -Math.atan2(dx, dy);
    disc(.029, 0, len, graphite, bone);
    shell([.085, len * .73, .08], [0, len / 2, 0], ivory, bone);
    shell([.046, len * .48, .008], [0, len / 2, .041], tint, bone);
    for (let i = 0; i < 3; i++) {
      box([.026, .009, .004], [0, len * .44 + i * .025, .046], c.dark, bone);
    }
  }
  part(ankle, knee, c.blue);
  part(knee, hip, c.dark);
  for (const [u, y] of [ankle, knee, hip]) {
    rod([u, y, -.058], [u, y, .058], .055, graphite, origin);
    rod([u, y, .058], [u, y, .064], .042, c.blue, origin);
    rod([u, y, .064], [u, y, .069], .026, alloy, origin);
  }
  disc(.022, hip[1], h, graphite, origin, x);
  ball(.069, [x, h, 0], c.mint, origin);
  ring(.085, .005, [x, h, 0], c.mint, origin);
  rod([x + .096, h, 0], [x + .332, h, 0], .009, c.mint, origin);
  const arrow = new T.Mesh(new T.ConeGeometry(.032, .068, 20),
    new T.MeshBasicMaterial({ color: c.mint }));
  arrow.position.set(x + .363, h, 0);
  arrow.rotation.z = -Math.PI / 2;
  origin.add(arrow);
  label("0.3 m/s", [x + .259, h + .093, 0], c.mint, origin);
  for (let y = .036; y < h; y += .049) {
    rod([x, y, .075], [x, y + .023, .075], .003, c.mint, origin);
  }
  ball(.019, [x, .015, .075], c.mint, origin);
  const groundMark = ball(.017, [x, .015, .075], c.amber, origin);

  // The enlarged sole uses its own local metre coordinates. The two dots share
  // the same x values as the projection and capture point in the full view.
  const inset = group();
  inset.position.set(.295, -.041, -.02);
  inset.rotation.x = .762;
  inset.scale.setScalar(4);
  const plate = shell([.309, .217, .012], [.029, -.013, 0], graphite, inset, .076);
  plate.rotation.x = -Math.PI / 2;
  const footprint = shell([.2, .094, .011], [0, -.001, 0], c.blue, inset, .22);
  footprint.rotation.x = -Math.PI / 2;
  for (let i = -4; i < 5; i++) {
    box([.008, .002, .064], [i * .02, .004, 0], "#4274af", inset);
  }
  for (let i = -10; i <= 16; i++) {
    const tick = i % 5 ? .005 : .013;
    box([.0013, .002, tick], [i / 100, 0, .087 - tick / 2], alloy, inset);
  }
  box([.002, .003, .167], [edge, .007, 0], c.white, inset);
  label(t("边界 0.10 m", "Edge 0.10 m"), [edge, .01, -.119], c.white, inset);
  const reach = box([xi - x, .006, .007], [x, .011, 0], c.amber, inset);
  const gap = box([xi - edge, .004, .009], [edge, .01, .06], c.amber, inset);
  ball(.009, [x, .013, 0], c.mint, inset);
  const mark = ball(.009, [x, .013, 0], c.amber, inset);
  label(t("足底放大 4 倍", "Sole · 4× zoom"), [.026, .011, .129], c.blue, inset);

  return {
    radius: .813, pitch: .23, yaw: .212, floor: -.578,
    update(p) {
      const f = smooth(clamp(p)), g = smooth(clamp(p - 1));
      const u = x + f * (xi - x);
      groundMark.visible = mark.visible = p > .01;
      groundMark.position.x = mark.position.x = u;
      reach.scale.x = f;
      reach.position.x = (x + u) / 2;
      gap.scale.x = g;
      gap.position.x = edge + g * (xi - edge) / 2;
      return [
        ["x", "0.05 m", c.mint],
        [p < 1 ? "v / ω" : "ξ", p < 1 ? "0.10 m" : "0.15 m", c.amber],
        p < 1.5 ? ["h", "1.09 m", c.blue] : [t("超出", "Beyond"), "0.05 m", c.amber],
      ];
    },
  };
}

export function mechanisms(id, kit) {
  switch (id) {
    case "kinematics-planar-fk": return planar(kit);
    case "dex-filter-lag": return hand(kit);
    case "locomotion-capture-point": return balance(kit);
    default: return null;
  }
}
