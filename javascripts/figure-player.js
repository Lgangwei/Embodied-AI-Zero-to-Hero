/* Offline reading aid. Each frame refers to authored data, never an interpolated sample. */
(() => {
  "use strict";

  const labels = {
    bars: "逐项比较", timeline: "查看时段", flow: "查看节点", compare: "对照阅读",
    matrix: "逐行读数", plot: "逐点读数", vectors: "查看向量"
  };

  function frames(v) {
    switch (v.kind) {
      case "bars":
        return v.values.map((n, i) => [v.labels[i], v.axis_label + " = " + n]);
      case "timeline":
        return v.events.map(e => [e.label, e.start + " → " + e.end + " " + v.unit]);
      case "matrix":
        if (v.values.length === 1)
          return v.values[0].map((n, i) => [v.row_labels[0], v.column_labels[i] + " = " + n]);
        return v.values.map((row, i) => [v.row_labels[i],
          row.map((n, j) => v.column_labels[j] + " = " + n).join("  ·  ")]);
      case "flow":
        return v.nodes.map(n => [n.label, n.detail]);
      case "compare":
        return v.panels.map(p => [p.title, p.lines.join("  ·  ")]);
      case "plot":
        return v.series.flatMap(s => s.points.map(([x, y]) => [s.label,
          v.x_label + " = " + x + "  ·  " + v.y_label + " = " + y]));
      case "vectors":
        return v.vectors.map(a => [a.label, "(" + a.x + ", " + a.y + ") " + v.unit]);
      default:
        return [];
    }
  }

  // Bars share a zero baseline. Intervals, even overlapping ones, share a single clock.
  function spans(v) {
    const intervals = v.kind === "bars" ? v.values.map(n => [0, n]) : v.events.map(e => [e.start, e.end]);
    const low = Math.min(0, ...intervals.flat());
    const high = Math.max(...intervals.flat());
    const percent = n => (n - low) * 100 / (high - low || 1);
    return { low, high, zero: percent(0), rows: intervals.map(([a, b]) => ({
      start: percent(Math.min(a, b)), width: Math.abs(percent(b) - percent(a))
    })) };
  }

  // Vectors use equal scales. Plots keep repeated x-coordinates and series order.
  function geometry(v) {
    const vectors = v.kind === "vectors";
    const series = vectors ? v.vectors.map(a => [[a.x, a.y]]) : v.series.map(s => s.points);
    const samples = series.flat();
    let x0 = Math.min(...samples.map(p => p[0])), x1 = Math.max(...samples.map(p => p[0]));
    let y0 = Math.min(0, ...samples.map(p => p[1])), y1 = Math.max(0, ...samples.map(p => p[1]));
    if (vectors) {
      const bound = 1.2 * (Math.max(Math.abs(x0), Math.abs(x1), Math.abs(y0), Math.abs(y1)) || 1);
      x0 = y0 = -bound;
      x1 = y1 = bound;
    }
    if (x1 === x0) x1++;
    if (y1 === y0) y1++;
    const w = vectors ? 220 : 288, h = vectors ? 220 : 156;
    const x = n => 49 + (n - x0) * w / (x1 - x0);
    const y = n => 14 + (y1 - n) * h / (y1 - y0);
    return {series, x0, x1, y0, y1, w, h, x, y};
  }

  if (typeof module !== "undefined" && module.exports) module.exports = {frames, spans, geometry};
  if (typeof document === "undefined") return;

  function el(parent, tag, name, text) {
    const n = document.createElement(tag);
    if (name) n.className = name;
    if (text != null) n.textContent = text;
    parent.appendChild(n);
    return n;
  }

  function svg(parent, tag, attrs) {
    const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, value] of Object.entries(attrs)) n.setAttribute(k, value);
    parent.appendChild(n);
    return n;
  }

  function button(parent, name, label) {
    const b = el(parent, "button", name, label);
    b.type = "button";
    return b;
  }

  function item(parent, name, i, label) {
    const b = button(parent, name, label);
    b.dataset.fpIndex = i;
    return b;
  }

  function drawSpans(chart, v) {
    const bars = v.kind === "bars";
    const scale = spans(v);
    el(chart, "div", "fp-axis", bars ? v.axis_label : "共同时间轴  ·  " + v.unit);
    scale.rows.forEach(({start, width}, i) => {
      const b = item(chart, "fp-bar", i);
      const row = el(b, "span", "fp-pair");
      el(row, "span", "", bars ? v.labels[i] : v.events[i].label);
      el(row, "b", "", bars ? v.values[i] : v.events[i].start + " → " + v.events[i].end);
      const track = el(b, "span", "fp-track");
      if (bars) el(track, "span", "fp-zero").style.left = scale.zero + "%";
      const fill = el(track, "span", "fp-fill");
      fill.style.left = start + "%";
      fill.style.width = width + "%";
      if (width === 0) fill.classList.add("fp-instant");
    });
    const axis = el(chart, "div", "fp-pair fp-ends");
    el(axis, "span", "", scale.low);
    el(axis, "span", "", scale.high);
  }

  function drawMatrix(chart, v) {
    const grid = el(chart, "div", "fp-matrix");
    const single = v.values.length === 1;
    const max = Math.max(...v.values.flat().map(Math.abs)) || 1;
    grid.style.gridTemplateColumns = "minmax(48px,1.15fr) repeat(" + v.column_labels.length + ",minmax(52px,1fr))";
    el(grid, "span", "fp-axis", "行 / 列");
    v.column_labels.forEach(label => el(grid, "span", "", label));
    v.values.forEach((row, i) => {
      el(grid, "b", "", v.row_labels[i]);
      row.forEach((value, j) => {
        const b = item(grid, "fp-cell", single ? j : i, value);
        b.setAttribute("aria-label", [v.row_labels[i], v.column_labels[j], value].join("，"));
        b.style.setProperty("--tone", value < 0 ? "var(--fp-warm)" : "var(--fp-blue)");
        b.style.setProperty("--strength", (Math.abs(value) / max * 32) + "%");
      });
    });
  }

  function drawFlow(chart, v) {
    const edges = v.edges || v.nodes.slice(1).map((_, i) => ({from:i, to:i+1}));
    const edgeLabel = (edge, direct) => {
      const link = el(chart, "div", direct ? "fp-edge" : "fp-edge fp-branch");
      link.dataset.fpTo = edge.to;
      el(link, "b", "", direct ? "↓" : (edge.from+1) + " → " + (edge.to+1));
      if (edge.label) el(link, "span", "", edge.label);
    };
    v.nodes.forEach((n, i) => {
      edges.filter(e => e.to === i && e.from === i-1).forEach(e => edgeLabel(e, true));
      const b = item(chart, "fp-node", i);
      el(b, "span", "fp-index", i+1);
      el(b, "b", "", n.label);
      el(b, "span", "", n.detail);
    });
    edges.filter(e => e.to !== e.from+1).forEach(e => edgeLabel(e, false));
  }

  function drawCompare(chart, v) {
    const group = el(chart, "div", "fp-compare");
    v.panels.forEach((p, i) => {
      const b = item(group, "fp-panel", i);
      el(b, "b", "", p.title);
      p.lines.forEach(line => el(b, "span", "", line));
    });
  }

  function drawPlot(chart, v) {
    const vectors = v.kind === "vectors";
    const {series, x0, x1, y0, y1, w, h, x, y} = geometry(v);
    const names = vectors ? v.vectors : v.series;
    const legend = el(chart, "div", "fp-legend");
    el(chart, "div", "fp-axis", vectors ? "y (" + v.unit + ")" : v.y_label);
    const plot = svg(chart, "svg", {viewBox:"0 0 " + (w+74) + " " + (h+44), "aria-hidden":true, class:"fp-plot"});
    const line = (p,x1,y1,x2,y2,cls) => svg(p,"line",{x1,y1,x2,y2,class:cls});
    const tick = (px, py, n, anchor) => {
      const t = svg(plot, "text", {x:px, y:py, "text-anchor":anchor});
      t.textContent = Math.abs(n) < 1e-12 ? "0" : String(+n.toPrecision(3));
    };
    for (let i = 0; i <= 4; i++) {
      const vx = x0+(x1-x0)*i/4, vy = y0+(y1-y0)*i/4;
      line(plot,x(vx),y(y0),x(vx),y(y1),"fp-grid");
      line(plot,x(x0),y(vy),x(x1),y(vy),"fp-grid");
      tick(x(vx),y(y0)+20,vx,"middle");
      tick(x(x0)-7,y(vy)+4,vy,"end");
    }
    if (x0 <= 0 && x1 >= 0) line(plot,x(0),y(y0),x(0),y(y1),"fp-origin");
    line(plot,x(x0),y(0),x(x1),y(0),"fp-origin");
    let index = 0;
    series.forEach((points, s) => {
      const group = svg(plot, "g", {class:"fp-curve fp-tone-" + s});
      const key = item(legend, "fp-key fp-tone-" + s, index, names[s].label);
      key.dataset.fpSeries = s;
      if (!vectors) svg(group, "polyline", {
        points:points.map(([px, py]) => x(px) + "," + y(py)).join(" "), fill:"none"
      });
      points.forEach(([px,py]) => {
        const a = x(px), b = y(py);
        const g = svg(group, "g", {"data-fp-index":index++, class:"fp-sample"});
        if (vectors) {
          line(g,x(0),y(0),a,b,"fp-arrow");
          const angle = Math.atan2(b-y(0),a-x(0));
          const len = Math.min(11,Math.hypot(a-x(0),b-y(0)));
          for (const side of [-.46,.46])
            line(g,a,b,a-len*Math.cos(angle+side),b-len*Math.sin(angle+side),"fp-arrow");
        }
        svg(g, "circle", {cx:a,cy:b,r:4,class:"fp-dot"});
        svg(g, "circle", {cx:a,cy:b,r:11,class:"fp-ring"});
        svg(g, "circle", {cx:a,cy:b,r:13,fill:"transparent",stroke:"none"});
      });
    });
    el(chart, "div", "fp-axis fp-xlabel", vectors ? "x (" + v.unit + ")" : v.x_label);
  }

  const renderers = {bars:drawSpans,timeline:drawSpans,plot:drawPlot,vectors:drawPlot,
    matrix:drawMatrix,flow:drawFlow,compare:drawCompare};
  const icons = {
    prev:"M6 5v14 M18 5 9 12l9 7Z", next:"M18 5v14 M6 5l9 7-9 7Z",
    play:"M6 4l13 8-13 8Z", pause:"M7 5h3v14H7z M14 5h3v14h-3z",
    replay:"M4 10a8 8 0 1 1 2 8 M4 4v6h6"
  };
  let pauseActive = null;

  function mount(host, v) {
    const steps = frames(v);
    if (!steps.length) return;
    // Accept either a sibling of the figure or a slot between picture and caption.
    const before = host.previousElementSibling;
    if (before && before.matches("figure.atlas-visual")) {
      const source = before.querySelector("picture");
      if (source) source.after(host);
    }
    const picture = host.previousElementSibling;
    const hasImage = picture && picture.matches("picture");
    const header = el(host, "div", "fp-header");
    const heading = el(header, "div", "fp-title");
    el(heading, "span", "", v.kind === "matrix" && v.values.length === 1 ? "逐格读数" : labels[v.kind]);
    el(heading, "strong", "", v.title);
    const body = el(host, "div", "fp-body");
    const chart = el(body, "div", "fp-chart");
    renderers[v.kind](chart, v);
    if (v.note) el(chart,"div","fp-note",v.note);

    const footer = el(body, "div", "fp-footer");
    const toolbar = el(footer, "div", "fp-toolbar");
    const control = (action, title) => {
      const b = button(toolbar, "fp-control");
      b.dataset.fpAction = action;
      b.setAttribute("aria-label", title);
      b.title = title;
      const icon = svg(b, "svg", {viewBox:"0 0 24 24", "aria-hidden":true, width:20,height:20});
      svg(icon, "path", {d:icons[action]});
      return b;
    };
    const prev = control("prev","上一项");
    const play = control("play","播放");
    const playText = el(play, "span");
    const next = control("next","下一项");
    const replay = control("replay","重播");
    const seek = el(toolbar,"div","fp-seek");
    const range = el(seek, "input");
    range.type = "range";
    range.min = 1;
    range.max = steps.length;
    range.setAttribute("aria-label", "读图进度");
    const count = el(seek, "span");
    const status = el(footer,"div","fp-readout");
    status.setAttribute("role","status");
    status.setAttribute("aria-atomic","true");
    const title = el(status,"b"), value = el(status,"span");
    const marks = chart.querySelectorAll("[data-fp-index]");
    let step = 0, timer = null;

    function refresh() {
      host.dataset.step = range.value = step+1;
      host.dataset.playing = String(timer !== null);
      count.textContent = (step+1) + " / " + steps.length;
      const [name, detail] = steps[step];
      range.setAttribute("aria-valuetext", count.textContent + "，" + name + "，" + detail);
      if (title.textContent !== name) title.textContent = name;
      if (value.textContent !== detail) value.textContent = detail;
      prev.disabled = step === 0;
      next.disabled = step === steps.length-1;
      const label = timer === null ? "播放" : "暂停";
      playText.textContent = play.title = label;
      play.setAttribute("aria-label",label);
      play.querySelector("path").setAttribute("d", timer === null ? icons.play : icons.pause);
      let activeCurve;
      marks.forEach(mark => {
        const on = Number(mark.dataset.fpIndex) === step;
        mark.setAttribute("aria-current", String(on));
        if (on && mark.classList.contains("fp-sample")) activeCurve = mark.parentNode;
      });
      chart.querySelectorAll("[data-fp-to]").forEach(link => {
        link.classList.toggle("fp-linked", Number(link.dataset.fpTo) === step);
      });
      if (activeCurve) {
        // Bring a coincident point or shorter collinear vector to the front.
        activeCurve.parentNode.appendChild(activeCurve);
        chart.querySelectorAll("[data-fp-series]").forEach(key =>
          key.classList.toggle("fp-selected",activeCurve.classList.contains("fp-tone-"+key.dataset.fpSeries)));
      }
    }

    function pause() {
      if (timer === null) return;
      clearInterval(timer);
      timer = null;
      if (pauseActive === pause) pauseActive = null;
      refresh();
    }
    function select(i) {
      pause();
      step = Math.max(0, Math.min(steps.length-1,i));
      refresh();
    }
    function start() {
      if (pauseActive) pauseActive();
      if (step === steps.length-1) step = 0;
      pauseActive = pause;
      timer = setInterval(() => {
        if (!host.isConnected || document.hidden) return pause();
        step++;
        if (step >= steps.length-1) pause();
        else refresh();
      }, 2400);
      refresh();
    }

    prev.onclick = () => select(step-1);
    next.onclick = () => select(step+1);
    play.onclick = () => timer === null ? start() : pause();
    replay.onclick = () => { select(0); start(); };
    range.oninput = () => select(Number(range.value)-1);
    chart.onclick = e => {
      const mark = e.target.closest("[data-fp-index]");
      if (mark) select(Number(mark.dataset.fpIndex));
    };
    if (hasImage) {
      const toggle = button(header, "fp-original", "查看原图");
      toggle.dataset.fpAction = "original";
      const original = el(host,"div","fp-static");
      original.hidden = true;
      original.appendChild(picture);
      toggle.onclick = () => {
        pause();
        original.hidden = !original.hidden;
        body.hidden = !original.hidden;
        toggle.textContent = original.hidden ? "查看原图" : "返回互动";
      };
    }
    refresh();
    host.dataset.kind = v.kind;
    host.setAttribute("role", "group");
    host.setAttribute("aria-label", v.title + " · 交互图解");
  }

  function initialize() {
    if (pauseActive) pauseActive();
    document.querySelectorAll(".figure-player[data-visual]:not([data-kind])").forEach(host => {
      try {
        mount(host, JSON.parse(host.dataset.visual));
      } catch {
        // A malformed figure must not hide its static fallback or affect other lessons.
        const picture = host.querySelector("picture");
        if (picture) host.before(picture);
        host.replaceChildren();
      }
    });
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden && pauseActive) pauseActive(); });
  window.addEventListener("pagehide", () => { if (pauseActive) pauseActive(); });
  if (typeof document$ !== "undefined") document$.subscribe(initialize);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialize, {once:true});
  else initialize();
})();
