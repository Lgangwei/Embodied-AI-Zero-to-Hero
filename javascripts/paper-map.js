/* Paper links are also generated as ordinary Markdown for offline/GitHub readers. */
(function (scope) {
  "use strict";
  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    el.className = cls;
    if (text) el.textContent = text;
    return el;
  };
  const button = (cls, text) => {
    const el = make("button", cls, text);
    el.type = "button";
    return el;
  };
  const normalize = s => s.normalize("NFKC").toLowerCase().replace(/[-_]/g, " ").trim();
  const matchWords = (text, input) => normalize(input).split(/\s+/).every(w => text.includes(w));
  function filterGuide() {
    const form = document.querySelector(".paper-search");
    if (!form || !form.hidden) return;
    const zh = form.dataset.locale === "zh";
    const input = form.querySelector("input"), status = form.querySelector("span");
    const groups = Array.from(document.querySelectorAll(".paper-group"));
    const chapters = Array.from(document.querySelectorAll(".paper-chapter"));
    const entries = Array.from(document.querySelectorAll(".paper-entry"), card => ({
      card, text: normalize([
        card.closest(".paper-group").querySelector("h2").textContent,
        card.closest(".paper-chapter").querySelector("h3").textContent, card.textContent
      ].join(" ")), prompts: card.querySelector(".paper-prompts")
    }));
    const update = () => {
      const query = input.value.trim();
      let matches = 0;
      for (const {card, text, prompts} of entries) {
        card.hidden = !matchWords(text, query);
        if (!card.hidden) matches++;
        if (prompts) prompts.open = !!query && !card.hidden;
      }
      for (const ch of chapters) ch.hidden = !ch.querySelector(".paper-entry:not([hidden])");
      for (const g of groups) g.hidden = !g.querySelector(".paper-chapter:not([hidden])");
      status.textContent = matches ? (zh ? matches + " 条导读" : matches + " readings")
        : (zh ? "没有匹配项，请换一个关键词。" : "No matches. Try another keyword.");
    };
    input.addEventListener("input", update);
    const clear = () => { input.value = ""; update(); };
    form.querySelector("button").addEventListener("click", () => { clear(); input.focus(); });
    form.closest("article")?.addEventListener("click", e => {
      if (e.target.closest('a[href^="#papers-"]')) clear();
    });
    form.hidden = false;
    update();
  }

  scope.coursePapers = (home, t, reveal) => {
    const data = home.querySelector("#map-readings");
    if (!data) return;
    const catalog = JSON.parse(data.dataset.catalog);
    const byTopic = new Map();
    for (const [key, chapter] of Object.entries(catalog)) {
      for (const topic of chapter.topics) byTopic.set(topic[0], {key, chapter, topic});
    }
    const lookup = id => document.getElementById("read-" + id);
    const guide = home.querySelector(".stage-guide");
    const jump = home.querySelector(".map-tools > a");
    const guideURL = home.querySelector('.study-first a[href*="paper-guide"]');
    const tab = button("paper-tab", t("范式论文 ↗", "Read paper ↗"));
    guide.querySelector(".stage-controls span").after(tab);
    const dock = make("div", "paper-dock");
    const back = button("paper-back", t("← 阶段练习", "← Practice"));
    const backRow = make("div", "paper-actions");
    const chapterLink = make("a", "", t("本章导读 ↗", "Reading guide ↗"));
    backRow.append(back, chapterLink);
    const label = make("label", "paper-pick", t("当前知识点", "Selected concept"));
    const select = make("select", "");
    select.setAttribute("aria-label", t("切换知识点", "Choose concept"));
    label.append(select);
    const body = make("div", "paper-body");
    body.setAttribute("aria-live", "polite");
    dock.append(backRow, label, body);
    dock.hidden = true;
    guide.append(dock);
    let current;
    let lessonMode = false;
    const modes = make("div","dock-modes");
    const learn = button("",t("学原理", "Lesson"));
    const extend = button("",t("课后论文","Paper"));
    modes.append(learn,extend);
    body.before(modes);
    learn.addEventListener("click",()=>show(select.value,true));
    extend.addEventListener("click",()=>show(select.value,false));
    const hash = id => {
      if (location.protocol !== "file:") history.replaceState(history.state, "", "#" + id);
    };
    function clear() {
      current?.classList.remove("is-reading");
      current = null;
      dock.hidden = true;
      guide.classList.remove("reading-mode");
      jump.textContent = t("阶段练习 ↓", "Practice ↓");
    }
    function show(id, asLesson=false) {
      const entry = byTopic.get(id) || byTopic.get(catalog[id]?.topics[0][0]);
      if (!entry || !lookup(id)) return false;
      const {key, chapter, topic} = entry;
      const paper = chapter.papers[topic[2]];
      current?.classList.remove("is-reading");
      current = lookup(id);
      current.classList.add("is-reading");
      chapterLink.href = guideURL.href + "#papers-" + key;
      select.replaceChildren(...chapter.topics.map(([value, title]) => new Option(title, value)));
      select.value = topic[0];
      label.hidden = chapter.topics.length === 1;
      const source = make("a", "paper-title", paper.title + " ↗");
      source.href = paper.url;
      source.target = "_blank";
      source.rel = "noopener noreferrer";
      const exercise = make("div", "field-task");
      exercise.append(make("b", "", t("迁移练习", "Try it")), make("p", "", topic[3]));
      const lesson = make("a", "paper-lesson", t("进入本节 →", "Open lesson →"));
      const target = lookup(topic[0]);
      lesson.href = target.querySelector("a").href;
      body.replaceChildren(
        make("div", "field-code", "PAPER  /  " + paper.year),
        source,
        make("b", "paper-label", t("原文看哪里", "Where to look")),
        make("p", "", paper.focus), exercise,
        make("b", "paper-label", t("结论边界", "What the results cover")),
        make("p", "", paper.boundary), lesson
      );
      const isLesson = !key.startsWith("lab-");
      lessonMode = asLesson && isLesson;
      modes.hidden = !isLesson;
      learn.setAttribute("aria-pressed",String(lessonMode));
      extend.setAttribute("aria-pressed",String(!lessonMode));
      if (lessonMode) {
        const diagram = make("img","dock-diagram");
        diagram.src = new URL("../../../assets/knowledge-atlas/"+topic[0]+"-mobile.svg",lesson.href).href;
        diagram.alt = topic[1];
        const worked = make("a","paper-lesson",t("跟着算一遍 →","Worked example →"));
        worked.href = lesson.href.split("#")[0]+"#lesson-example";
        lesson.className="dock-start";
        lesson.textContent=t("从原理开始 →","Start with the concept →");
        body.replaceChildren(make("p","",chapter.introductions?.[topic[0]] || topic[1]),diagram,worked,lesson);
      }
      if (label.hidden) body.prepend(make("strong", "paper-topic", topic[1]));
      dock.hidden = false;
      guide.classList.add("reading-mode");
      jump.textContent = lessonMode ? t("看例题 ↓","Lesson ↓") : t("看论文 ↓", "Paper ↓");
      hash((lessonMode?"learn-":"read-") + id);
      return true;
    }
    function open(id, asLesson=false) {
      const item = lookup(id);
      if (!item) return false;
      const node = item.querySelector("summary, a");
      reveal(node,asLesson);
      return true;
    }
    select.addEventListener("change", () => {
      const y = window.scrollY;
      open(select.value,lessonMode);
      select.focus({preventScroll: true});
      window.scrollTo({top: y, behavior: "instant"});
    });
    tab.addEventListener("click", () => {
      const stage = guide.querySelector(".stage-card:not([hidden])");
      if (open(stage.dataset.topic)) {
        back.focus({preventScroll: true});
        guide.scrollIntoView({block: "nearest", behavior: "instant"});
      }
    });
    back.addEventListener("click", () => {
      clear();
      const stage = guide.querySelector(".stage-card:not([hidden])").dataset.stage;
      hash(stage);
      tab.focus({preventScroll: true});
    });
    return {clear, show, open, keywords(node) {
      if (node.tagName !== "SUMMARY" && node.closest("li")?.querySelector("summary")) return "";
      const entry = byTopic.get(node.closest("li")?.dataset.reading);
      return entry ? entry.chapter.papers[entry.topic[2]].title : "";
    }};
  };
  if (typeof document$ !== "undefined") document$.subscribe(filterGuide);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", filterGuide, {once:true});
  else filterGuide();
})(window);
