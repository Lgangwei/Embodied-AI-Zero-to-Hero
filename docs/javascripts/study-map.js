/* Native details and the six practice guides remain readable without JavaScript. */
(function (scope) {
  "use strict";
  const key = "embodied-stage-exercises-v1";
  const normalize = text => text.normalize("NFKC").toLowerCase().replace(/[-_]/g, " ").trim();
  function rank(items, term) {
    const words = normalize(term).split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return items.filter(item => words.every(word => item.keywords.includes(word)))
      .sort((a, b) => b.title.includes(normalize(term)) - a.title.includes(normalize(term)) ||
        a.depth - b.depth);
  }
  function completed(values, ids) {
    return new Set(Array.isArray(values) ? values.filter(value => ids.includes(value)) : []);
  }
  if (typeof module === "object" && module.exports) module.exports = { rank, normalize, completed };
  if (!scope.document) return;
  let release;
  function init() {
    const home = document.querySelector(".study-home");
    if (home?.dataset.active) return;
    release?.();
    if (!home) return;
    const controller = new AbortController();
    release = () => controller.abort();
    const listen = (node, type, fn) => node.addEventListener(type, fn, {signal: controller.signal});
    const get = selector => home.querySelector(selector);
    const all = selector => Array.from(home.querySelectorAll(selector));
    const zh = home.dataset.language === "zh";
    const t = (cn, en) => zh ? cn : en;
    const root = get(".project-tree");
    const branches = all(".project-tree__branches > li");
    const cards = all(".stage-card");
    const ids = cards.map(card => card.dataset.stage);
    const progress = get(".stage-progress");
    const input = get(".map-find input");
    const results = get(".map-results");
    const outline = get("[data-map-list]");
    const prev = get('[data-move="-1"]'), next = get('[data-move="1"]');
    let stage = 0, checked = new Set(), stored = true;
    try { checked = completed(JSON.parse(localStorage.getItem(key)), ids); }
    catch { stored = false; }

    function renderProgress() {
      const status = checked.size + " / " + ids.length;
      progress.textContent = t("自评完成 " + status, "Self-reported " + status) +
        (stored ? t(" · 仅记录在此设备", " · Stored on this device") : t(" · 仅本次有效", " · Session only"));
      for (const id of ids) get("#" + id).classList.toggle("is-checked", checked.has(id));
      progress.hidden = false;
    }
    for (const checkbox of all(".stage-complete input")) {
      checkbox.checked = checked.has(checkbox.value);
      checkbox.parentElement.hidden = false;
      listen(checkbox, "change", () => {
        if (checkbox.checked) checked.add(checkbox.value);
        else checked.delete(checkbox.value);
        try { localStorage.setItem(key, JSON.stringify([...checked])); stored = true; }
        catch { stored = false; }
        renderProgress();
      });
    }
    const papers = scope.coursePapers?.(home, t, (node, learn) => reveal({node, learn}));
    function select(id) {
      papers?.clear();
      if (!ids.includes(id)) return;
      stage = ids.indexOf(id);
      cards.forEach((card, i) => { card.hidden = i !== stage; });
      prev.disabled = stage === 0;
      next.disabled = stage === ids.length - 1;
      branches.forEach(branch => branch.classList.toggle("is-current", branch.id === id));
      get(".map-tools a").textContent = "L" + stage + t(" 练习 ↓", " practice ↓");
    }
    const hash = id => {
      if (location.protocol !== "file:") history.replaceState(history.state, "", id ? "#" + id : location.pathname + location.search);
    };
    function collapse() {
      root.querySelectorAll("details[open]").forEach(node => { node.open = false; });
      root.scrollLeft = 0;
      root.scrollTop = 0;
    }
    function activate(id) {
      const branch = branches.find(node => node.id === id);
      if (!branch) return;
      collapse();
      select(id);
      branch.querySelector("details").open = true;
    }
    function followHash() {
      const id = location.hash.slice(1);
      if (/^(read|learn)-/.test(id) && papers?.open(id.split("-").slice(1).join("-"), id.startsWith("learn-"))) {
        requestAnimationFrame(() => {
          if (home.isConnected && location.hash === "#" + id) {
            get(".map-layout").scrollIntoView({block: "start", behavior: "instant"});
          }
        });
        return;
      }
      const exercise = cards.find(card => card.querySelector("h3").id === id);
      if (exercise) activate(exercise.dataset.stage);
      else if (branches.some(node => node.id === id)) activate(id);
      else return;
      const branch = get("#" + ids[stage]);
      if (exercise || id === ids[stage]) {
        requestAnimationFrame(() => {
          if (!home.isConnected) return;
          const target = exercise || (scope.innerWidth < 864 ? branch : get(".map-layout"));
          target.scrollIntoView({ block: "start", behavior: "instant" });
          if (!exercise && scope.innerWidth >= 864) {
            const box = branch.querySelector("summary").getBoundingClientRect();
            root.scrollTop += box.top - root.getBoundingClientRect().top - root.clientHeight / 2;
          }
        });
      }
    }
    listen(scope, "hashchange", followHash);
    for (const control of [prev, next]) {
      listen(control, "click", () => {
        const id = ids[stage + Number(control.dataset.move)];
        if (!id) return;
        activate(id);
        hash(id);
        if (control.disabled) (control === prev ? next : prev).focus({preventScroll: true});
      });
    }
    function listMode(on) {
      root.classList.toggle("is-outline", on);
      outline.setAttribute("aria-pressed", String(on));
      outline.textContent = on ? t("横向图", "Map") : t("列表", "Outline");
      root.scrollLeft = 0;
    }
    listen(outline, "click", () => listMode(!root.classList.contains("is-outline")));
    listen(get("[data-map-reset]"), "click", () => {
      collapse();
      select(ids[stage]);
      input.value = "";
      results.hidden = true;
      hash("");
    });
    listen(root, "click", e => {
      const summary = e.target.closest("summary");
      if (!summary) return;
      const branch = summary.closest(".project-tree__branches > li");
      select(branch.id);
      const node = summary.closest("[data-reading]");
      const paper = summary.parentElement.open ? node?.parentElement.closest("[data-reading]") : node;
      if (!papers?.show(paper?.dataset.reading, true)) hash(branch.id);
      // Keep the clicked fork and its next column in view without moving the page.
      requestAnimationFrame(() => {
        if (!summary.parentElement.open || root.classList.contains("is-outline")) return;
        const child = summary.nextElementSibling?.querySelector("summary, a");
        if (!child) return;
        const right = child.getBoundingClientRect().right - root.getBoundingClientRect().right;
        if (right > 0) root.scrollLeft += right + 12;
      });
    });
    let index;
    function collect() {
      return [...root.querySelectorAll("summary, a")].map(node => {
        const path = [];
        let parent = node.parentElement.closest("li");
        while (parent) {
          const title = parent.querySelector(":scope > details > summary .project-tree__title");
          if (title) path.unshift(title.textContent.trim());
          parent = parent.parentElement.closest("li");
        }
        const title = node.textContent.trim();
        if (node.tagName === "SUMMARY") path.pop();
        const href = node.getAttribute("href") || "";
        const alias = node.closest("li")?.dataset.alias || "";
        const paper = papers?.keywords(node) || "";
        return {node, title: normalize(title), path, paper, depth: path.length, keywords: normalize(title + " " + alias + " " + href + " " + paper)};
      });
    }
    const close = () => { results.hidden = true; };
    function reveal(item) {
      close();
      collapse();
      let detail = item.node.closest("details");
      while (detail) { detail.open = true; detail = detail.parentElement.closest("details"); }
      const id = item.node.closest(".project-tree__branches > li").id;
      select(id);
      const reading = item.node.closest("[data-reading]");
      if (!papers?.show(reading?.dataset.reading, item.learn ?? !item.paper?.toLowerCase().includes(input.value.toLowerCase()))) hash(id);
      item.node.focus({preventScroll: true});
      item.node.scrollIntoView({block: "nearest", inline: "center", behavior: "instant"});
      const box = item.node.getBoundingClientRect();
      root.scrollTop += box.top + box.height/2 - root.getBoundingClientRect().top - root.clientHeight/2;
    }
    function search() {
      if (!input.value.trim()) { close(); return; }
      index ||= collect();
      const matches = rank(index, input.value);
      const hint = document.createElement("span");
      hint.setAttribute("role", "status");
      hint.textContent = matches.length
        ? t("匹配 " + matches.length + " 项，选择后展开路径", matches.length + " matches · Select to reveal")
        : t("没有匹配的节点，试试更短的词。", "No matching node. Try a shorter term.");
      results.replaceChildren(hint);
      let shown = 0;
      function more() {
        for (const match of matches.slice(shown, shown + 12)) {
          const button = document.createElement("button");
          button.type = "button";
          const path = document.createElement("small");
          path.textContent = match.path.join(" › ");
          if (match.paper && !match.title.includes(normalize(input.value))) path.textContent += " · " + match.paper;
          button.append(match.node.textContent.trim(), path);
          button.addEventListener("click", () => reveal(match));
          results.append(button);
        }
        shown += 12;
        if (shown < matches.length) {
          const button = document.createElement("button");
          button.type = "button";
          button.textContent = t("更多匹配项", "More matches");
          button.addEventListener("click", () => {
            const previous = button.previousElementSibling;
            button.remove();
            more();
            previous.nextElementSibling?.focus();
          });
          results.append(button);
        }
      }
      more();
      results.hidden = false;
    }
    listen(input, "input", search);
    listen(input, "focus", search);
    listen(document, "pointerdown", e => { if (!e.target.closest(".map-find")) close(); });
    listen(get(".map-find"), "focusout", e => {
      if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) close();
    });
    listen(get(".map-find"), "keydown", e => {
      if (e.isComposing) return;
      if (e.key === "Escape") { input.focus(); close(); }
      if (e.key === "Enter" && e.target === input && !results.hidden) {
        e.preventDefault(); results.querySelector("button")?.click();
      }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      if (results.hidden) search();
      const options = [input, ...results.querySelectorAll("button")];
      const n = options.indexOf(e.target) + (e.key === "ArrowDown" ? 1 : -1);
      e.preventDefault();
      options[(n + options.length) % options.length]?.focus();
    });
    select(ids[0]);
    renderProgress();
    followHash();
    get(".map-tools").hidden = false;
    get(".stage-controls").hidden = false;
    home.dataset.active = "true";
  }
  if (typeof document$ !== "undefined") document$.subscribe(init);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, {once:true});
  else init();
})(typeof window !== "undefined" ? window : globalThis);
