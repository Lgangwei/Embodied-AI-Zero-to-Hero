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

  const views = new Map();
  function spatial(host,id,t,shell,art,poster,seek,current,setRate) {
    const demo=id==="scan-grasp";
    const stage=create("div","orbit");
    const toolbar=create("div","orbit-toolbar");
    const surface=create("canvas","orbit-surface");
    surface.tabIndex=0;
    surface.setAttribute("aria-label",(poster?.alt||id)+t("。拖动或用方向键旋转，用加减键缩放，Home 复位。",
      ". Drag or use arrow keys to orbit. Zoom with + and −. Press Home to reset."));
    const hud=create("div","orbit-readings");
    const mode=button(t("看二维图","2D diagram"),()=>toggle(!spatialMode),"orbit-mode");
    const viewButtons=create("div","orbit-views");
    const notice=create("small","orbit-note",t("正在加载三维模型…","Loading the 3D model…"));
    const rail=create("div","orbit-rail");
    const scrub=create("input","orbit-time");
    const stamp=create("output","orbit-stamp");
    const rate=create("select","orbit-rate");
    const speed=t("动画倍速","Playback speed");
    rate.setAttribute("aria-label",speed);
    for(const n of [.25,.5,1,1.5,2]) rate.add(new Option(n+"×",n,false,n===1));
    rate.addEventListener("change",()=>setRate(Number(rate.value)));
    Object.assign(scrub,{type:"range",min:"0",max:"2000",step:"1",value:"0"});
    scrub.setAttribute("aria-label",t("拖动教学时间轴","Scrub through the lesson"));
    scrub.addEventListener("input",()=>seek(Number(scrub.value)/1000));
    let view,spatialMode=true,disposed=false;
    for(const [action,zh,en] of [["front","正视","Front"],["top","俯视","Top"],
      ["reset","复位","Reset"],["out","−","−"],["in","+","+"]]){
      const b=button(t(zh,en),()=>view?.view(action),"orbit-"+action);
      if(action==="out"||action==="in")
        b.setAttribute("aria-label",action==="in"?t("放大","Zoom in"):t("缩小","Zoom out"));
      viewButtons.append(b);
    }
    toolbar.append(create("span","orbit-badge","4D"),viewButtons);
    if(!demo) toolbar.append(mode);
    stage.append(toolbar,surface,hud);
    rail.append(stamp,scrub,rate);
    shell.append(stage,art,notice,rail);
    stage.classList.add("orbit-loading");
    art.hidden=true;
    const checkpoints=[];
    const keyframes=create("div","orbit-keys");
    if(demo){
      const captions=host.closest(".scene-lesson").querySelector(".scene-caption");
      for(const [p,zh,en] of [[0,"相机采样","Depth samples"],[.56,"补全表面","Known surface"],
          [1,"三角网格","Mesh"],[1.5,"两侧接触","Contact"],[2,"抬升","Lift"]]) {
        const b=button(t(zh,en),()=>seek(p),"orbit-key");
        b.prepend(create("span","",Math.round(p*50)+"%"));
        checkpoints.push([b,p]);
        keyframes.append(b);
      }
      captions.append(keyframes);
    }
    function toggle(on) {
      spatialMode=on;
      mode.textContent=on?t("看二维图","2D diagram"):t("返回 4D","Back to 4D");
      viewButtons.hidden=surface.hidden=hud.hidden=!on;
      stage.classList.toggle("orbit-flat",!on);
      art.hidden=on;
      if(on) view.update(current());
      else art.innerHTML=window.stepScenes.frame(id,current());
    }
    function update(p) {
      scrub.value=Math.round(p*1000);
      const percent=Math.round(p*50)+"%";
      if(demo) {
        const active=checkpoints.filter(([,n])=>p>=n).pop()[0];
        for(const [b] of checkpoints) b.setAttribute("aria-current",b===active?"step":"false");
      }
      stamp.textContent=percent;
      scrub.setAttribute("aria-valuetext",percent);
      scrub.style.setProperty("--played",percent);
      if(view && spatialMode) view.update(p);
      else if(!demo && !art.hidden) art.innerHTML=window.stepScenes.frame(id,p);
    }
    async function load() {
      watch?.disconnect();
      try {
        const api=await import("./spatial/viewer.js");
        if(disposed) return;
        view=await api.createView(surface,hud,id,t);
        if(disposed) {view?.dispose();return;}
        if(!view) return;
        stage.classList.remove("orbit-loading");
        toggle(true);
        notice.hidden=true;
        host.dataset.spatial="ready";
      } catch(error) {
        if(disposed) return;
        host.dataset.spatial="fallback";
        stage.hidden=true;
        if(!demo) {
          art.hidden=false;
          update(current());
        }
        notice.textContent=t("当前无法显示三维模型，已切换为平面图。","3D unavailable. Showing the flat illustration.");
        console.warn("Spatial lesson",id,error);
        if(demo) {
          if(poster) poster.parentElement.hidden=false;
          rail.hidden=keyframes.hidden=true;
          shell.querySelector(".steps-play").hidden=true;
        }
      }
    }
    const watch=window.IntersectionObserver?new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)) load();
    },{rootMargin:"450px 0px"}):null;
    if(watch) watch.observe(host);
    else Promise.resolve().then(load);
    views.set(host,()=>{
      disposed=true;
      watch?.disconnect();
      view?.dispose();
      views.delete(host);
    });
    return update;
  }


  function attach(host) {
    const list = host.querySelector(":scope > ol");
    const items = list ? Array.from(list.children) :
      Array.from(host.closest(".scene-lesson")?.querySelectorAll(".scene-caption li") || []);
    const id = host.dataset.scene;
    const animated = id==="scan-grasp" || (id && window.stepScenes?.ids.includes(id));
    const isEnglish = host.dataset.lang === "en" || host.closest(".paper-english") ||
      document.querySelector('.paper-search[data-locale="en"]');
    const t = (zh, en) => isEnglish ? en : zh;
    const total = items.length || (animated ? 3 : 0);
    if (total < 2 || host.dataset.stepsReady) return;
    items.forEach((li,i)=> { li.dataset.index=String(i+1).padStart(2,"0"); });
    if(!list && items.length) items[0].parentElement.setAttribute("aria-live","polite");
    const paper = host.matches(".method-steps");
    let step = 0, all = paper, position = 0, running = false, raf, render, rate=1;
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
      render=spatial(host,id,t,shell,art,poster,p=>{
        pause();
        all=false;
        step=Math.floor(p);
        paint(p);
        refresh();
      },()=>position,n=>{ rate=n; });
      paint(0);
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
      if(animated) render(p);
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
      let last=performance.now(), hold=0;
      function tick(now) {
        if(!host.isConnected || document.hidden || host.closest("details:not([open])")) return pause();
        const interval=Math.max(0,now-last);
        last=now;
        if(hold>0) {
          hold-=interval*rate;
          raf=requestAnimationFrame(tick);
          return;
        }
        const p=Math.min(step+1,position+interval*rate/3000);
        if(!motion.matches || Math.floor(p)!==step) paint(p);
        else position=p;
        if (Math.floor(p)!==step) {
          step=Math.floor(p);
          hold=650;
          if(step===total-1) return pause();
          refresh();
        }
        raf=requestAnimationFrame(tick);
      }
      raf=requestAnimationFrame(tick);
    }
    refresh();
  }
  function init() {
    stopCurrent?.();
    for(const [host,dispose] of views) if(!host.isConnected) dispose();
    document.querySelectorAll(".worked-path,.motion-preview,.method-steps,.spatial-hero").forEach(attach);
    const panel=document.getElementById(location.hash.slice(1));
    if(panel?.matches(".scene-lesson")) {
      requestAnimationFrame(()=>panel.scrollIntoView({block:"start",behavior:"instant"}));
    }
  }
  document.addEventListener("visibilitychange",()=>{ if(document.hidden) stopCurrent?.(); });
  if(typeof document$!=="undefined") document$.subscribe(init);
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",init,{once:true});
  else init();
})();
