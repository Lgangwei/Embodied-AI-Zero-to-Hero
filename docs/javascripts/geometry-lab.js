/* A fixed calibrated camera captures the samples. Orbiting only changes the inspection view. */
(function (scope) {
  "use strict";

  // Camera frame in metres. X points right, Y down and Z forward.
  const vertices = [
    [-.05, -.05, .50], [.05, -.05, .50], [.05, .05, .50], [-.05, .05, .50],
    [-.05, -.05, .60], [.05, -.05, .60], [.05, .05, .60], [-.05, .05, .60],
  ];
  const faces = [
    [0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7],
    [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5],
    [0, 1, 5], [0, 5, 4], [3, 7, 6], [3, 6, 2],
  ];

  function samples(n, all) {
    // Visit the integer lattice once so adjacent faces share edges and corners.
    const points = [];
    const end = n - 1;
    for (let z = 0; z <= (all ? end : 0); z++) {
      for (let y = 0; y <= end; y++) {
        for (let x = 0; x <= end; x++) {
          if (z && z < end && y && y < end && x && x < end) continue;
          points.push([(100 * x / end - 50) / 1000, (100 * y / end - 50) / 1000, (500 + 100 * z / end) / 1000]);
        }
      }
    }
    return points;
  }

  function project([x, y, z]) {
    return [320 + 500 * x / z, 240 + 500 * y / z];
  }

  function orbit(yaw, pitch) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    return ([x, y, z]) => {
      const dx = cy * x + sy * (z - .55);
      const dz = cy * (z - .55) - sy * x;
      return [dx, cp * y - sp * dz, .55 + sp * y + cp * dz];
    };
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { vertices, faces, samples, project, orbit };
  }
  const document = scope.document;
  if (!document) return;

  const active = new Map();
  const initial = { yaw: .58, pitch: .39 };
  const modes = [["cloud", "点云"], ["mesh", "网格"], ["overlay", "叠加"]];
  const sampling = [["near", "单视角 · 近面"], ["all", "全表面"]];
  const buttons = (items, field) => items.map(([id, name]) =>
    `<button type="button" data-geo-${field}="${id}">${name}</button>`).join("");

  function mount(root) {
    if (active.has(root)) return;
    const defaultMode = root.dataset.mode === "mesh" ? "mesh" : "cloud";
    root.lang = "zh-CN";
    root.innerHTML = `
      <div class="geo-header">
        <strong>点云与三角网格</strong>
        <div role="group" aria-label="显示方式" class="geo-tabs">${buttons(modes, "mode")}</div>
      </div>
      <div class="geo-stage">
        <div class="geo-readouts" aria-live="polite" aria-atomic="true">
          <span>采样点 <b data-geo-points></b></span>
          <span>顶点 <b data-geo-vertices></b></span>
          <span>三角面 <b data-geo-faces></b></span>
        </div>
        <canvas data-geo-view tabindex="0" role="img"
          aria-label="方块三维视图。拖动或按方向键旋转，空格播放或暂停，Home 键回到相机正视图。"></canvas>
        <div class="geo-view-tools">
          <span>拖动或按方向键旋转</span>
          <button type="button" data-geo-front>正视</button>
          <button type="button" data-geo-play aria-pressed="false">播放</button>
          <button type="button" data-geo-reset>重置</button>
        </div>
      </div>
      <div class="geo-options">
        <div class="geo-tabs" role="group" aria-label="采样范围">${buttons(sampling, "sample")}</div>
        <label class="geo-hole"><input type="checkbox" data-geo-hole>移除近面三角形 (0, 2, 1)</label>
        <label class="geo-density">
          <span>每边采样 <b data-geo-n></b> 点</span>
          <input type="range" data-geo-density min="3" max="21" value="3" step="1">
          <span data-geo-grid></span>
        </label>
      </div>
      <div class="geo-notes">
        <b data-geo-trend></b>
        <span data-geo-note role="status"></span>
      </div>`;

    const find = selector => root.querySelector(selector);
    const preview = root.nextElementSibling;
    if (preview?.classList.contains("cube-preview")) preview.open = false;
    const canvas = find("[data-geo-view]");
    const ctx = canvas.getContext("2d");
    const density = find("[data-geo-density]");
    const hole = find("[data-geo-hole]");
    const play = find("[data-geo-play]");
    const modeButtons = root.querySelectorAll("[data-geo-mode]");
    const sampleButtons = root.querySelectorAll("[data-geo-sample]");
    let mode, all, points, yaw, pitch, pointer;
    let playing = false, last, frame = 0;

    function draw() {
      const width = canvas.clientWidth, height = canvas.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(scope.devicePixelRatio || 1, 2);
      const w = Math.round(width * ratio), h = Math.round(height * ratio);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.setTransform(w / width, 0, 0, h / height, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const transform = orbit(yaw, pitch);
      // Centre the crop on the principal point. The same zoom applies on both axes.
      const compact = width < 340;
      const zoom = Math.min(width, height) / (compact ? 220 : 192);
      function screen(p) {
        const rotated = transform(p);
        const [u, v] = project(rotated);
        return [width / 2 + (compact ? 6 : 0) + (u - 320) * zoom, height / 2 + (v - 240) * zoom, rotated[2]];
      }
      const corners = vertices.map(screen);
      function path(indices) {
        ctx.beginPath();
        indices.forEach((i, index) => {
          const [x, y] = corners[i];
          if (index) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        });
        ctx.closePath();
      }
      function dot([x, y], radius, fill) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, 2 * Math.PI);
        ctx.fillStyle = fill;
        ctx.fill();
      }
      // Outward winding in a Y-down image is clockwise on the far side.
      function front([i, j, k]) {
        const [x, y] = corners[i], [u, v] = corners[j], [r, s] = corners[k];
        return (u - x) * (s - y) - (v - y) * (r - x) < 0;
      }
      const visible = new Set();
      if (mode === "cloud") {
        // A faint wire box gives scale without inventing connections between samples.
        ctx.setLineDash([4, 5]);
        ctx.strokeStyle = "rgba(128, 172, 227, .4)";
        ctx.lineWidth = 1;
        for (const ring of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]]) {
          path(ring);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      } else {
        // For a convex cube, draw interior faces first. They show only through the hole.
        for (const outside of [false, true]) {
          faces.forEach((indices, i) => {
            if ((i === 0 && hole.checked) || front(indices) !== outside) return;
            path(indices);
            const lightness = [42, 46, 32, 36, 34, 38, 30, 34, 48, 52, 25, 29][i];
            ctx.fillStyle = outside ? `hsl(214 78% ${lightness}%)` : "#081b35";
            ctx.strokeStyle = outside ? "#87c1ff" : "#284973";
            ctx.lineWidth = outside ? 1.45 : 1;
            ctx.fill();
            ctx.stroke();
            if (outside) indices.forEach(index => visible.add(index));
          });
        }
        if (hole.checked && front(faces[0])) {
          // The open rim still has all three vertices, including the silhouette corner.
          faces[0].forEach(index => visible.add(index));
          path(faces[0]);
          ctx.setLineDash([5, 4]);
          ctx.strokeStyle = "#ffc075";
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.setLineDash([]);
        }
        for (const i of visible) {
          dot(corners[i], 5.2, "#f1f7ff");
          dot(corners[i], 3.2, "#0b3366");
        }
      }
      if (mode !== "mesh") {
        const radius = Math.max(1.25, Math.min(4.5, zoom * 21 / density.value));
        const projected = points.map(screen).sort((a, b) => b[2] - a[2]);
        for (const point of projected) {
          const depth = (.64 - point[2]) / .18;
          // Overlay is an X-ray view. Keep far samples dimmer, even behind the mesh.
          if (radius > 2) dot(point, 2.1 * radius, "rgba(53, 254, 230, .16)");
          dot(point, radius, `rgba(108, 255, 233, ${.2 + .8 * depth})`);
          if (radius > 2.8) dot(point, 1.45, "#eaffff");
        }
      }
      if (mode !== "cloud" && Math.cos(yaw) * Math.cos(pitch) > .34) {
        const [cx, cy] = screen([0, 0, .5]);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "bold 12px ui-monospace, monospace";
        for (let i = 0; i < 4; i++) {
          const [x, y] = corners[i];
          const length = Math.hypot(x - cx, y - cy) || 1;
          const label = [x + 17 * (x - cx) / length, y + 17 * (y - cy) / length];
          dot(label, 9, "#102847");
          ctx.fillStyle = "#e4f4ff";
          ctx.fillText(String(i), ...label);
        }
      }
      // Small orientation indicator follows the inspection view.
      const ax = compact ? 28 : 36, ay = height - (compact ? 27 : 34);
      const axisScale = compact ? 405 : 545;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "bold 11px ui-monospace, monospace";
      for (const [point, axis, color] of [
        [[.05, 0, .55], "X", "#ffb586"], [[0, .05, .55], "Y", "#5cf6de"], [[0, 0, .60], "Z", "#90bcff"],
      ]) {
        const [x, y] = transform(point);
        ctx.strokeStyle = ctx.fillStyle = color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(ax + x * axisScale * .7, ay + y * axisScale * .7);
        ctx.stroke();
        ctx.fillText(axis, ax + x * axisScale, ay + y * axisScale);
      }
    }

    function animate(time) {
      frame = 0;
      if (!root.isConnected || document.hidden) return pause();
      if (playing && last !== undefined) yaw += Math.min(80, time - last) * .00055;
      last = time;
      draw();
      if (playing) schedule();
    }
    function schedule() {
      if (!frame) frame = scope.requestAnimationFrame(animate);
    }
    function pause() {
      playing = false;
      last = undefined;
      play.textContent = "播放";
      play.setAttribute("aria-pressed", "false");
    }
    function toggle() {
      if (playing) return pause();
      playing = true;
      play.textContent = "暂停";
      play.setAttribute("aria-pressed", "true");
      schedule();
    }
    function update() {
      const n = Number(density.value);
      points = samples(n, all);
      for (const b of modeButtons) b.setAttribute("aria-pressed", String(b.dataset.geoMode === mode));
      for (const b of sampleButtons) b.setAttribute("aria-pressed", String((b.dataset.geoSample === "all") === all));
      find("[data-geo-n]").textContent = n;
      find("[data-geo-grid]").textContent = all ? "六面去重" : `${n} × ${n}`;
      find("[data-geo-points]").textContent = points.length;
      find("[data-geo-vertices]").textContent = vertices.length;
      find("[data-geo-faces]").textContent = faces.length - Number(hole.checked);
      const trend = find("[data-geo-trend]");
      const note = find("[data-geo-note]");
      if (hole.checked && mode !== "cloud") {
        trend.textContent = "12 → 11 个三角面";
        note.textContent = "按「正视」看右上角的缺口。移除面片保留了 8 个顶点，增加采样点也不会补上连接关系。";
      } else if (mode === "mesh") {
        trend.textContent = "6 面 × 2 个三角形";
        note.textContent = "正视时，近面沿 0 到 2 的对角线分成两个三角形。试着移除其中一个，观察顶点数。";
      } else {
        trend.textContent = all ? `六面去重 · ${points.length} 点` : `近面 · Z = 0.50 m`;
        note.textContent = all
          ? `每个面有 ${n * n} 个点，棱和角上的点由相邻面共享。加密采样会缩小同一面上的点间距。`
          : "相机只采到近面。旋转观察视角，点仍在同一平面上。切到「全表面」比较覆盖范围。";
        if (mode === "overlay") note.textContent += "叠加时，背面的点也会透出。";
        else note.textContent += "虚线仅标示方块范围。";
      }
      schedule();
    }
    function reset() {
      pause();
      mode = defaultMode;
      all = false;
      hole.checked = false;
      density.value = "3";
      ({ yaw, pitch } = initial);
      update();
    }
    function rotate(dx, dy) {
      pause();
      yaw += dx;
      pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, pitch + dy));
      schedule();
    }
    function frontView() {
      pause();
      yaw = pitch = 0;
      schedule();
    }
    for (const b of modeButtons) b.addEventListener("click", () => {
      mode = b.dataset.geoMode;
      update();
    });
    for (const b of sampleButtons) b.addEventListener("click", () => {
      all = b.dataset.geoSample === "all";
      if (mode === "mesh") mode = "overlay";
      update();
    });
    density.addEventListener("input", () => {
      if (mode === "mesh") mode = "overlay";
      update();
    });
    hole.addEventListener("change", () => {
      if (mode === "cloud") mode = "overlay";
      update();
    });
    play.addEventListener("click", toggle);
    find("[data-geo-reset]").addEventListener("click", reset);
    find("[data-geo-front]").addEventListener("click", frontView);
    canvas.addEventListener("pointerdown", event => {
      if (!event.isPrimary || event.button !== 0) return;
      pause();
      canvas.setPointerCapture(event.pointerId);
      pointer = event;
    });
    canvas.addEventListener("pointermove", event => {
      if (pointer?.pointerId !== event.pointerId) return;
      rotate((pointer.clientX - event.clientX) * .012, (event.clientY - pointer.clientY) * .012);
      pointer = event;
    });
    canvas.addEventListener("lostpointercapture", () => { pointer = undefined; });
    canvas.addEventListener("keydown", event => {
      const steps = { ArrowUp: [0, -.1], ArrowDown: [0, .1], ArrowRight: [-.1, 0], ArrowLeft: [.1, 0] };
      if (steps[event.key]) rotate(...steps[event.key]);
      else if (event.key === "Home") frontView();
      else if (event.key === " ") { if (!event.repeat) toggle(); }
      else return;
      event.preventDefault();
      event.stopPropagation();
    });
    const observer = new ResizeObserver(schedule);
    observer.observe(canvas);
    active.set(root, {
      pause,
      dispose() {
        pause();
        observer.disconnect();
        scope.cancelAnimationFrame(frame);
      },
    });
    reset();
    root.dataset.geoReady = "true";
  }

  function initialize() {
    for (const [root, instance] of active) {
      if (!root.isConnected) {
        instance.dispose();
        active.delete(root);
      }
    }
    document.querySelectorAll(".geometry-lab").forEach(mount);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) active.forEach(instance => instance.pause());
  });
  if (typeof document$ !== "undefined") document$.subscribe(initialize);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialize, { once: true });
  else initialize();
})(typeof window === "undefined" ? globalThis : window);
