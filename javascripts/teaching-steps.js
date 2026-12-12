/* All teaching text stays in Markdown. Controls only change how much is shown. */
(function () {
  "use strict";
  const create = (tag, cls, text) => {
    const el = document.createElement(tag);
    el.className = cls;
    if (text) el.textContent = text;
    return el;
  };
  let stopCurrent;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const button = (label, action, cls) => {
    const b = create("button", cls, label);
    b.type = "button";
    b.addEventListener("click", action);
    return b;
  };

  function attach(host) {
    const list = host.querySelector(":scope > ol");
    const items = list ? Array.from(list.children) :
      Array.from(host.closest(".scene-lesson")?.querySelectorAll(".scene-caption li") || []);
    const id = host.dataset.scene;
    const animated = id && window.stepScenes?.ids.includes(id);
    const isEnglish = host.dataset.lang === "en" || host.closest(".paper-english") ||
      document.querySelector('.paper-search[data-locale="en"]');
    const t = (zh, en) => isEnglish ? en : zh;
    const total = items.length || (animated ? 3 : 0);
    if (total < 2 || host.dataset.stepsReady) return;
    items.forEach((li,i)=> { li.dataset.index=String(i+1).padStart(2,"0"); });
    if(!list && items.length) items[0].parentElement.setAttribute("aria-live","polite");
    const paper = host.matches(".method-steps");
    let step = 0, all = paper, position = 0, running = false, raf;
    const shell = create("div", "steps-panel");
    const nav = create("div", "steps-controls");
    const progress = create("span","steps-pos");
    progress.setAttribute("role","status");
    const prev = button(t("上一步","Back"), () => move(step-1), "steps-prev");
    const next = button(t("下一步","Next"), () => move(step+1), "steps-next");
    const toggle = button("", () => { pause(); all=!all; refresh(); }, "steps-toggle");
    const play = button("", () => running ? pause() : start(), "steps-play");
    const art = create("div", "steps-art");
    const track = create("div","steps-track");
    const jumps = [];
    for (let i=0; i<total; i++) {
      const jump=button("",() => move(i), "step-tick");
      jump.setAttribute("aria-label",t("第 "+(i+1)+" 步","Step "+(i+1)));
      jumps.push(jump);
      track.append(jump);
    }
    if (animated) {
      const poster=host.querySelector(":scope > p img");
      art.setAttribute("role","img");
      art.setAttribute("aria-label",poster?.alt || id);
      paint(0);
      shell.append(art);
      if (poster) poster.parentElement.hidden = true;
    }
    nav.append(progress,prev);
    if(animated) nav.append(play);
    nav.append(next);
    if(list) nav.append(toggle);
    shell.append(nav,track);
    if(list) list.before(shell);
    else host.append(shell);
    host.dataset.stepsReady = "true";

    function paint(p) {
      position=p;
      // The renderer accepts only fixed scene IDs and finite numbers from this player.
      if(animated) art.innerHTML=window.stepScenes.frame(id, p);
    }
    function refresh() {
      host.dataset.step=String(step+1);
      host.dataset.playing=String(running);
      host.classList.toggle("steps-all",all);
      progress.textContent=all?t("共 "+total+" 步",total+" steps"):(step+1)+" / "+total;
      prev.disabled = step===0;
      next.disabled = step===total-1;
      toggle.textContent=all?t("逐步看","One step"):t("看全部","Show all");
      play.textContent=running?t("暂停","Pause"):(step===total-1?t("重播","Replay"):t("播放","Play"));
      for (let i=0; i<total; i++) {
        jumps[i].setAttribute("aria-current",i===step?"step":"false");
        jumps[i].classList.toggle("past",i<=step);
        if(items[i]) items[i].hidden = !all && step!==i;
      }
    }
    function pause() {
      cancelAnimationFrame(raf);
      if(stopCurrent===pause) stopCurrent=null;
      running=false;
      refresh();
    }
    function move(target) {
      pause();
      all=false;
      step=Math.max(0,Math.min(target,total-1));
      paint(step);
      refresh();
    }
    function start() {
      stopCurrent?.();
      if(step===total-1) move(0);
      running=true;
      all=false;
      stopCurrent=pause;
      refresh();
      let from=position, time=performance.now();
      function tick(now) {
        if(!host.isConnected || document.hidden || host.closest("details:not([open])")) return pause();
        const p = Math.min(1,Math.max(0,(now-time-1900)/1100));
        if (p>0 && !motion.matches) paint(from+(step+1-from)*(p*p*(3-2*p)));
        if (p>=1) {
          step++; paint(step);
          if (step===total-1) return pause();
          from=step; time=now; refresh();
        }
        raf=requestAnimationFrame(tick);
      }
      raf=requestAnimationFrame(tick);
    }
    refresh();
  }
  function init() {
    stopCurrent?.();
    document.querySelectorAll(".worked-path,.motion-preview,.method-steps").forEach(attach);
  }
  document.addEventListener("visibilitychange",()=>{ if(document.hidden) stopCurrent?.(); });
  if(typeof document$!=="undefined") document$.subscribe(init);
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",init,{once:true});
  else init();
})();
