/* The camera is independent of lesson progress.  Every transform is a function
   of p, including wheel angle, so scrubbing backwards is deterministic. */
const unit = v => Math.max(0, Math.min(1, v));
const mix = (a, b, t) => a + (b - a) * unit(t);
const num = (v, digits = 2) => String(+(v + Number.EPSILON).toFixed(digits));

function table(kit, depth = 2.65, width = 4.7) {
  const { box, shadow, colors: c } = kit;
  shadow([0, -.42, 0], width * 1.22, depth * 1.25);
  box([width - .16, .14, depth - .14], [0, -.335, 0], '#0c1a30');
  const deck = box([width, .09, depth], [0, -.245, 0], '#13233a');
  deck.material.roughness = .96;
  deck.material.metalness = .05;
  for (const side of [-1, 1]) {
    box([width - .08, .018, .025], [0, -.197, side * (depth / 2 - .06)], c.slate);
    box([.24, .02, .018], [side * (width / 2 - .23), -.25, depth / 2], c.blue);
  }
}

// A progress ribbon can cover any fraction of the same track, without
// reallocating geometry as the time slider moves.
function track(kit, x, end, z, color, h = -.175, width = .062) {
  const { box } = kit;
  box([end - x, .015, width], [(end + x) / 2, h - .01, z], '#496586');
  const progress = box([1, .026, width], [x, h, z], color);
  return t => {
    const distance = (end - x) * unit(t);
    progress.visible = distance > 0;
    progress.position.x = x + distance / 2;
    progress.scale.x = distance;
  };
}

function beacon(kit, x, z, color, radius = .1, h = -.155) {
  const { ring, rod } = kit;
  ring(radius, .016, [x, h, z], color).rotation.x = Math.PI / 2;
  rod([x, h - .012, z], [x, h + .012, z], radius * .4, color);
}

// Four driven wheels, a roof lidar and a front stereo pair. Positive travel
// is local +X. The wheel phase is distance / radius (the whole rover scales).
function rover(kit, color, size = 1) {
  const { group, box, rod, shadow, colors: c } = kit;
  const car = group();
  car.scale.setScalar(size);
  shadow([0, .012, 0], .99, .8, car);
  box([.6, .18, .41], [0, .18, 0], '#132337', car);
  box([.69, .075, .48], [0, .292, 0], color, car);
  box([.62, .115, .455], [0, .385, 0], c.white, car);
  box([.034, .078, .34], [.314, .383, 0], '#102135', car);
  for (const z of [-.117, .117]) {
    rod([.33, .385, z], [.342, .385, z], .024, color, car);
  }
  rod([-.055, .44, 0], [-.055, .5, 0], .125, c.dark, car);
  rod([-.055, .5, 0], [-.055, .56, 0], .112, color, car);
  rod([-.055, .56, 0], [-.055, .592, 0], .126, c.white, car);
  const wheels = [];
  for (const x of [-.194, .194]) {
    for (const side of [-1, 1]) {
      const wheel = group(car);
      wheel.position.set(x, .125, side * .263);
      rod([0, 0, -.06], [0, 0, .06], .125, '#0a1627', wheel);
      rod([0, 0, .06 * side], [0, 0, .072 * side], .079, c.slate, wheel);
      box([.09, .03, .009], [.012, 0, .074 * side], color, wheel);
      wheels.push(wheel);
    }
  }
  return (x, z, distance, heading = 0) => {
    car.position.set(x, -.147, z);
    car.rotation.y = heading;
    for (const wheel of wheels) wheel.rotation.z = -distance / (.125 * size);
  };
}

function capture(kit) {
  const { box, rod, ball, label, group, colors: c, t } = kit;
  table(kit, 2.85, 4.94);
  const X = ms => (ms - 95) * .124;
  const cutoff = X(100);
  // Clock marks on the edge, with an orange decision gate spanning both lanes.
  for (let ms = 80; ms <= 110; ms += 5) {
    box([.02, .02, .18], [X(ms), -.187, 1.21], ms === 100 ? c.amber : c.slate);
  }
  for (const side of [-1, 1]) {
    box([.035, .92, .035], [cutoff, .26, side * 1.05], c.amber);
  }
  box([.035, .035, 2.13], [cutoff, .72, 0], c.amber);
  box([.028, .018, 2.1], [cutoff, -.18, 0], c.amber);
  const cursor = box([.028, .026, 2.35], [0, -.145, 0], c.white);
  label('100 ms', [cutoff, 1.17, 0], c.amber);
  function channel(name, start, end, z, color) {
    const x = X(start), y = .24, arrival = X(end);
    // Camera, capture dot, transmission path, square receiver.
    const camera = group();
    camera.position.set(x - .29, y, z);
    box([.46, .31, .25], [0, 0, 0], c.white, camera);
    box([.39, .225, .05], [0, 0, .13], c.dark, camera);
    rod([0, 0, .145], [0, 0, .23], .101, '#0b1524', camera);
    rod([0, 0, .23], [0, 0, .24], .065, color, camera);
    box([.18, .06, .13], [0, .18, 0], color, camera);
    rod([0, -.16, 0], [0, -.44, 0], .044, c.slate, camera);
    ball(.073, [x, y, z], color);
    const path = track(kit, x, arrival, z, color, y, .039);
    const packet = ball(.101, [x, y, z], color);
    box([.28, .28, .28], [arrival, y, z], c.slate);
    rod([arrival, -.2, z], [arrival, .12, z], .056, c.slate);
    const led = box([.19, .19, .015], [arrival, y, z + .147], color);
    label(name + '  ' + start + ' → ' + end, [x - .09, .84, z], color);
    return now => {
      const u = unit((now - start) / (end - start));
      packet.visible = now >= start && now < end;
      packet.position.x = mix(x, arrival, u);
      led.visible = now >= end;
      path(u);
    };
  }
  const a = channel('A', 90, 105, -.78, c.blue);
  const b = channel('B', 80, 95, .78, c.mint);
  const decision = track(kit, X(95), cutoff, .78, c.mint, .24, .061);
  const accepted = ball(.113, [cutoff, .24, .78], c.mint);
  return {
    radius: 1.93, floor: -.43, pitch: .52, yaw: .33,
    update(p) {
      const now = 80 + 20 * unit(p);
      cursor.position.x = X(now);
      a(now);
      b(now);
      // The last interval explains a selection at the fixed 100 ms deadline.
      decision(p - 1);
      accepted.visible = p > 1;
      accepted.position.x = mix(X(95), cutoff, p - 1);
      const transit = t('传输中', 'In transit'), wait = t('未采集', 'Pending');
      return [[t('时刻', 'Clock'), num(now, 1) + ' ms', c.white],
        ['A', now < 90 ? wait : transit, c.blue],
        ['B', now < 95 ? transit : p === 2 ? t('已选中', 'Selected') : t('已到达', 'Ready'), c.mint]];
    }
  };
}

function horizon(kit) {
  const { box, label, colors: c, t } = kit;
  table(kit, 2.86);
  const X = n => -1.88 + n * .47;
  const move = rover(kit, c.mint, 1.04);
  const queue = [];
  // The second row extends the plan only. It never touches the executed path.
  for (let i = 0; i < 16; ++i) {
    const x = X(i % 8 + .5), z = i < 8 ? 0 : 1;
    const color = i < 2 ? c.mint : c.slate;
    const tile = box([.43, .065, .55], [x, -.185, z], i < 2 ? '#13615e' : '#375373');
    const strip = box([.35, .012, .058], [x, -.149, z + .2], color);
    queue.push([tile, strip]);
  }
  const selected = box([.94, .016, .033], [X(1), -.133, .35], c.mint);
  const wait = track(kit, -1.88, 0, -.96, c.blue, -.15, .105);
  const execute = track(kit, 0, 1.88, -.96, c.mint, -.15, .105);
  for (const x of [-1.88, 0, .94, 1.88]) {
    box([.034, .048, .28], [x, -.155, -.96], x === .94 ? c.amber : c.white);
  }
  const clock = box([.072, .38, .16], [0, .025, -.96], c.white);
  label(t('推理 100 ms', 'Infer 100 ms'), [-.94, .39, -.96], c.blue);
  label(t('执行 2 × 50 ms', 'Run 2 × 50 ms'), [.94, .39, -.96], c.mint);
  const plan = label('H = 8', [.74, .17, 0], c.white);
  const travel = track(kit, X(0), X(2), 0, c.mint, -.131);
  const start = box([.032, .04, .38], [.94, -.14, -.96], c.amber);
  return {
    radius: 1.87, floor: -.43, pitch: .76, yaw: .26,
    update(p) {
      const ms = unit(p) * 200, k = 2 * unit((ms - 100) / 100);
      const extended = unit(p - 1);
      wait(ms / 100);
      execute(k / 2);
      travel(k / 2);
      move(X(k), 0, X(k) - X(0));
      selected.scale.z = 1 + 1.25 * unit(ms / 200);
      clock.position.x = mix(-1.88, 1.88, ms / 200);
      start.scale.y = 1 + 9 * extended;
      start.position.y = -.14 + .18 * extended;
      for (let i = 8; i < 16; ++i) {
        const reveal = unit(extended * 9 - (i - 8));
        for (const item of queue[i]) {
          item.visible = reveal > 0;
          item.scale.z = reveal;
        }
      }
      plan.position.z = extended;
      plan.text = extended > 0 ? 'H = 16' : 'H = 8';
      return [[t('周期内', 'Clock'), num(ms, 1) + ' ms', c.white],
        [t('执行', 'Execute'), ms < 100 ? '—' : ms < 150 ? 'a₀' : ms < 200 ? 'a₁' : '2 / ' + (extended > 0 ? 16 : 8), c.mint],
        [t('第二步开始', 'a₁ starts'), '150 ms', c.amber]];
    }
  };
}

function decode(kit) {
  const { box, rod, group, shadow, label, colors: c, t } = kit;
  table(kit, 2.82, 4.88);
  const origin = -1.48, unitsPerMeter = 11.84;
  // Identical rails, jaws and tick pitch. Only the inverse scale changes.
  function rail(z, scale, color) {
    for (const side of [-1, 1]) {
      const x = 2.17 * side;
      box([.21, .12, .43], [x, -.14, z], c.slate);
      box([.105, .9, .195], [x, .36, z], c.slate);
      box([.17, .21, .27], [x, .77, z], c.white);
      rod([-2.16, .77, z + side * .075], [2.16, .77, z + side * .075], .037, c.slate);
    }
    box([3.8, .045, .78], [0, -.175, z], '#1c3551').material.roughness = .92;
    for (let i = 0; i <= 10; ++i) {
      const x = origin + unitsPerMeter * .025 * i;
      box([.018, .012, i % 5 === 0 ? .22 : .115], [x, -.145, z + .24], c.slate);
    }
    box([.025, .012, .54], [origin, -.141, z], c.white);
    const head = group();
    box([.48, .245, .36], [0, .77, 0], c.white, head);
    box([.358, .074, .021], [0, .77, .184], color, head);
    rod([0, .5, 0], [0, .66, 0], .096, c.slate, head);
    box([.28, .15, .53], [0, .45, 0], c.dark, head);
    for (const side of [-1, 1]) {
      box([.155, .13, .16], [0, .335, .167 * side], color, head);
      box([.147, .275, .068], [0, .164, .196 * side], c.white, head);
      box([.108, .085, .044], [0, .064, .143 * side], c.slate, head);
    }
    shadow([0, -.129, 0], .69, .53, head);
    const distance = .5 * scale;
    const ribbon = track(kit, origin, origin + unitsPerMeter * distance, z, color, -.109, .086);
    const value = label('±' + scale + ' m', [0, 1.32, z], color);
    return progress => {
      ribbon(progress);
      head.position.set(origin + unitsPerMeter * distance * progress, 0, z);
      value.position.x = head.position.x;
      return num(distance * progress, 4) + ' m';
    };
  }
  const matched = rail(-.75, .05, c.mint);
  const wrong = rail(.75, .5, c.amber);
  return {
    radius: 2.17, floor: -.43, yaw: .29, pitch: .815,
    update(p) {
      return [[t('归一化', 'Input'), '0.5', c.white],
        ['±0.05 m', matched(unit(p)), c.mint],
        ['±0.5 m', wrong(unit(p - 1)), c.amber]];
    }
  };
}

function rollout(kit) {
  const { box, label, colors: c, t } = kit;
  table(kit);
  const X = n => (n - 1.65) * 1.08;
  const state = rover(kit, c.mint);
  const prediction = rover(kit, c.blue);
  const a = track(kit, X(0), X(3), -.72, c.mint);
  const b = track(kit, X(0), X(3.3), .72, c.blue);
  for (let n = 0; n <= 3; ++n) {
    box([.016, .015, 2.35], [X(n), -.194, 0], c.slate);
    beacon(kit, X(n), -.72, c.mint);
    beacon(kit, X(1.1 * n), .72, c.blue);
  }
  const observed = label(t('系统', 'System'), [0, .93, -.72], c.mint);
  const predicted = label(t('模型', 'Model'), [0, .21, 1.47], c.blue);
  const bracket = track(kit, X(3), X(3.3), 0, c.amber, .016, .046);
  const fins = [3, 3.3].map(n => box([.027, .04, .36], [X(n), .016, 0], c.amber));
  return {
    radius: 1.91, floor: -.43, pitch: .68, yaw: .26,
    update(p) {
      const k = 3 * unit(p), reality = X(k), model = X(1.1 * k);
      state(reality, -.72, reality - X(0));
      prediction(model, .72, model - X(0));
      observed.position.x = reality;
      predicted.position.x = model;
      a(k / 3);
      b(k / 3);
      bracket(p - 1);
      for (const fin of fins) fin.visible = p > 1;
      fins[1].position.x = mix(X(3), X(3.3), p - 1);
      return [[t('系统', 'System'), num(k, 3), c.mint],
        [t('模型', 'Model'), num(1.1 * k, 3), c.blue],
        [t('累计偏差', 'Bias'), '+' + num(.1 * k, 3), c.amber]];
    }
  };
}

function planning(kit) {
  const { box, ball, label, colors: c, t } = kit;
  table(kit, 3.05);
  const X = x => (x - 1) * 1.78;
  // Flat candidate lanes are calculations. Only the third lane has a rover.
  function candidate(name, z, dx, color) {
    const end = 2 * dx;
    const cost = (2 - end) ** 2 + .1 * (dx ** 2 + dx ** 2);
    box([4, .032, .52], [0, -.183, z], '#1c3551').material.roughness = .92;
    const path = track(kit, X(0), X(end), z, color, -.135);
    for (let i = 0; i <= 2; ++i) beacon(kit, X(dx * i), z, color, .105, -.117);
    const cursor = ball(.139, [X(0), .032, z], color);
    const tag = label(name, [X(0) + .18, .47, z], color);
    return p => {
      path(p);
      cursor.position.x = mix(X(0), X(end), p);
      tag.text = p < 1 ? name + '  +' + dx : 'J(' + name + ') = ' + num(cost);
      return p < 1 ? ['x ' + name, num(end * p), color] : ['J(' + name + ')', cost.toFixed(2), color];
    };
  }
  const a = candidate('A', -1.02, 1, c.mint);
  const b = candidate('B', -.04, .5, c.blue);
  const move = rover(kit, c.amber, .94);
  const real = track(kit, X(0), X(.8), 1, c.amber);
  const error = track(kit, X(.8), X(1), .52, c.amber);
  box([.025, .014, 2.65], [X(2), -.154, 0], c.amber);
  const goal = label(t('目标 2', 'Goal 2'), [X(2), .71, -.23], c.amber);
  for (const z of [-.75, .48]) {
    box([.015, .012, .51], [X(1), -.154, z], c.mint);
  }
  beacon(kit, X(1), 1, c.mint, .111);
  return {
    radius: 2.01, floor: -.43, pitch: .76, yaw: .22,
    update(p) {
      const executed = unit(p - 1);
      const x = .8 * executed;
      real(executed);
      move(X(x), 1, X(x) - X(0));
      error(unit((executed - .9) * 10));
      goal.position.set(p <= 1 ? X(2) : X(1.35), .71, p <= 1 ? -.23 : 1.22);
      goal.text = p <= 1 ? t('目标 2', 'Goal 2') :
        p < 2 ? t('执行第一步', 'First action') : t('实测 0.8', 'State 0.8');
      return [a(p), b(p), [p > 1 && p < 2 ? t('示意位置', 'Illustration') : t('实测', 'State'), num(x), c.amber]];
    }
  };
}

function efficiency(kit) {
  const { box, label, colors: c, t } = kit;
  table(kit, 3.47, 4.39);
  const scale = 1.34;
  const xa = -scale, xb = scale;
  const top = -1.12, bottom = 1.28, bend = bottom - scale;
  // Equal start–goal displacements in two different episodes. The lower
  // rover pivots in place at each corner, contributing no translation.
  const direct = track(kit, xa, xb, top, c.mint);
  const long = track(kit, xa, xb, bend, c.blue);
  const robotA = rover(kit, c.mint, .93), robotB = rover(kit, c.blue, .93);
  function sidePath(x, from, to) {
    box([.06, .016, scale], [x, -.186, (from + to) / 2], c.slate);
    const path = box([.06, .024, 1], [x, -.17, from], c.blue);
    return u => {
      path.visible = u > 0;
      path.scale.z = scale * u;
      path.position.z = mix(from, to, u / 2);
    };
  }
  const ascent = sidePath(xa, bottom, bend);
  const descent = sidePath(xb, bend, bottom);
  for (let i = 1; i <= 8; ++i) {
    box([.15, .014, .036], [mix(xa, xb, (i - .5) / 8), -.18, bottom], c.slate);
  }
  for (const [z, col] of [[top, c.mint], [bottom, c.blue]]) {
    beacon(kit, xa, z, col, .23);
    beacon(kit, xb, z, col, .32);
    for (let i = 0; i < 4; ++i) {
      box([.11, .018, .11], [xb + .432 + (i % 2) * .11, -.18, z + (i - 1.5) * .11], c.white);
    }
  }
  const scoreA = label('A', [0, .97, top], c.mint);
  const scoreB = label('B', [0, .97, bottom], c.blue);
  const average = label('SPL = 0.75', [0, .14, .67], c.amber);
  return {
    radius: 2.1, floor: -.43, pitch: .83, yaw: .28,
    update(p) {
      const s = unit(p), up = unit(s / .22), across = unit((s - .28) / .44);
      const down = unit((s - .78) / .22);
      const turn = Math.PI / 2 * (1 - unit((s - .22) / .06) - unit((s - .72) / .06));
      const distance = up + 2 * across + down;
      const ax = mix(xa, xb, s), bx = mix(xa, xb, across);
      const bz = bottom + scale * (down - up);
      direct(s);
      ascent(up);
      long(across);
      descent(down);
      robotA(ax, top, scale * 2 * s);
      robotB(bx, bz, scale * distance, turn);
      scoreA.position.x = ax;
      scoreB.position.set(bx, .97, bz);
      scoreA.text = p >= 1 ? '2/2 = 1' : 'A';
      scoreB.text = p >= 1 ? '2/4 = 0.5' : 'B';
      average.visible = p >= 1.5;
      average.position.y = mix(.14, .54, 2 * p - 3);
      return [['A', num(2 * s) + ' m', c.mint], ['B', num(distance) + ' m', c.blue],
        p < 1.5 ? [t('最短', 'Optimal'), '2 m', c.white] : ['SPL', '0.75', c.amber]];
    }
  };
}

export function motion(id, kit) {
  switch (id) {
    case 'episode-causal-alignment': return capture(kit);
    case 'action-chunk-horizon': return horizon(kit);
    case 'vla-action-decoding-contract': return decode(kit);
    case 'world-one-step-rollout': return rollout(kit);
    case 'world-mpc': return planning(kit);
    case 'metric-success-efficiency': return efficiency(kit);
    default: return null;
  }
}
