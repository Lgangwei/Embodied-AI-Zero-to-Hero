import {actions,network,makeSample,forward,train,evaluate,validationSet,transfer} from "./pretrain-model.js";
import {lessons} from "./pretrain-stages.js";
import {createView} from "./viewer.js";

const short=n=>n!==0&&Math.abs(n)<.001?n.toExponential(2):String(+n.toFixed(4));
const mm=x=>(x>0?"+":"")+x+" mm";
const pad=n=>String(n).padStart(2,"0");
const set=(el,value)=>{ if(el.textContent!==String(value))el.textContent=value; };
const labelAction=(f,t)=>f===1?t("保持","Hold"):mm(actions[f]);
const progress=(k,v)=>Math.min(k,Math.max(0,v));

export function mount(root) {
  const t=(cn,en)=>root.lang==="en"?en:cn,steps=lessons(t);
  const $=s=>root.querySelector(s),$$=s=>Array.from(root.querySelectorAll(s));
  const select=(k,title,items)=>`<label>${title}<select data-config="${k}">${items.map(([key,name])=>`<option value="${key}">${name}</option>`).join("")}</select></label>`;
  root.innerHTML=`
  <section class="pt-work">
    <div class="pt-sample">
      ${select("color",t("指令 · 选择","Pick"),[["teal",t("青色","Teal")],["orange",t("橙色","Orange")]])}
      ${select("side",t("青色位置","Teal side"),[["right",t("右边","Right")],["left",t("左边","Left")]])}
      ${select("x",t("夹爪 X","Tool X"),[[-10,"−10 mm"],[-50,"−50 mm"],[30,"+30 mm"]])}
      ${select("sample",t("画面","Scene"),[["train",t("训练配色","Train")],["lower",t("训练配色 · 下排","Train · lower")],["val",t("验证配色","Validation")],["val-low",t("验证配色 · 下排","Val · lower")]])}
    </div>
    <div class="pt-road" aria-label="${t("选择计算步骤","Select operation")}">
      ${steps.map((s,i)=>`<button type="button" data-stage="${i}"><span>${pad(i+1)}</span>${s.name}</button>`).join("")}
    </div>
    <div class="pt-split">
      <div class="pt-visual">
        <div class="orbit-toolbar">
          <span class="orbit-badge">4D</span>
          <button type="button" data-move>${t("试走一步","Try a move")}</button>
          <div class="orbit-views">${[["top",t("俯视","Top")],["reset",t("复位","Reset")],["out","−",t("缩小","Zoom out")],["in","+",t("放大","Zoom in")]].map(([id,title,alt])=>`<button type="button" data-view="${id}" aria-label="${alt||title}">${title}</button>`).join("")}</div>
        </div>
        ${["pretrain-network","training-action"].map((id,i)=>`<div class="orbit" data-view-id="${id}" ${i?"hidden":""}>
        <canvas class="orbit-surface" tabindex="0" aria-label="${t("拖动或用方向键旋转，Home 复位","Drag or press arrow keys to orbit. Home resets.")}"></canvas>
        <div class="orbit-readings"></div></div>`).join("")}
        <div class="pt-fallback" hidden>${t("当前无法使用 WebGL。下方动图可预览结构，数值训练和参数表仍可用。","WebGL unavailable. The animated preview, training and parameter table remain available.")}</div>
        <div class="pt-transport">
          <button type="button" data-play></button>
          <button type="button" data-prev aria-label="${t("上一步","Previous")}">‹</button>
          <input class="orbit-time" type="range" min="0" max="900" step="1" value="0" aria-label="${t("计算流程","Pass through the network")}">
          <button type="button" data-next aria-label="${t("下一步","Next")}">›</button>
          <span data-counter></span>
        </div>
      </div>
      <div class="pt-card">
        <div class="pt-topline"><b data-name></b><span data-shape></span></div>
        <strong class="pt-title" aria-live="polite"></strong>
        <div class="pt-words"></div>
        <div class="pt-read"></div>
        <div class="pt-check"></div>
        <div class="pt-swap">
          <div class="pt-head"><b>${t("同一画面 · 两条指令","Same scene · two prompts")}</b>
          <button type="button" data-swap>${t("只换指令","Swap prompt")}</button></div>
          <div data-other></div>
        </div>
        <div class="pt-scores">${actions.map(v=>`<div><small>${mm(v)}</small><strong></strong><i><em></em></i></div>`).join("")}</div>
        <div class="pt-result"></div>
      </div>
    </div>
    <div class="pt-bottom">
      <div class="pt-head"><strong>${t("实际训练","Train the model")}</strong>
        <span data-budget></span></div>
      <div class="pt-config">
        ${select("scope",t("更新范围","Update"),[["all",t("全部参数","Full model")],["head",t("仅动作头","Head only")]])}
        ${select("lr",t("学习率","Learning rate"),[.003,.001,.01].map(n=>[n,n]))}
        ${select("seed",t("种子","Seed"),[41,1,7,42].map(n=>[n,n]))}
        <button type="button" data-train="1">${t("训练 1 步","Train 1")}</button>
        <button type="button" data-train="25">+25</button>
        <button type="button" class="pt-primary" data-train="150">${t("训练到 150 步","Train to 150")}</button>
        <button type="button" data-restart>${t("重置","Reset")}</button>
      </div>
      <div class="pt-metrics">
        <div class="pt-chart"></div>
        <div class="pt-measures">
          <div class="pt-line"><strong>${t("批量指标","Batch metrics")}</strong><b>${t("训练","Train")}</b><b>${t("验证","Val")}</b></div>
          <div class="pt-line"><span>${t("交叉熵","Cross-entropy")}</span><b data-loss></b><b data-valid-loss></b></div>
          <div class="pt-line"><span>${t("预测正确","Correct")}</span><b data-acc></b><b data-valid-acc></b></div>
          <small data-slices></small>
        </div>
      </div>
      <div class="pt-info">${t("播放只展示计算。训练使用固定的 24 条样本。换训练设置会从初始值重算至当前步，换画面只影响单例读数。",
        "Playback only illustrates the pass. Training uses the same 24 examples. Configuration changes replay from initialization to the current step. The scene controls only select the example.")}</div>
      <div class="pt-transfer">
        <div class="pt-head"><strong>${t("换一个控制器","Transfer to a new controller")}</strong>
          <button type="button" data-probe>${t("对照训练 100 步","Compare for 100 steps")}</button>
        </div>
        <div class="pt-info">${t("新控制器的正方向朝左。丢掉原来的动作头，冻结其余层。两组用相同的新动作头，只看上排的 12 条示范。","Positive now means left. Replace the action head and freeze the rest. Fit identical fresh heads using only the 12 upper-row examples.")}</div>
        <div data-probe-results hidden>
          <div class="pt-line"><span data-target></span><b>${t("当前主干","Current")}</b><b>${t("随机主干","Random")}</b></div>
          <div class="pt-line"><span>${t("训练 · 上排","Train · upper")}</span><b></b><b></b></div>
          <div class="pt-line"><span>${t("验证 · 两排","Val · both")}</span><b></b><b></b></div>
          <div class="pt-line"><span>${t("其中 · 下排","Of which lower")}</span><b></b><b></b></div>
          <div class="pt-info" role="status" data-pair></div>
        </div>
      </div>
      <details class="pt-params"><summary>${t("展开 45 个参数张量 · 查看梯度、冻结范围与下一步变化","Inspect 45 parameter tensors · gradients, freezing and proposed changes")}</summary>
        <p>${t("下表以整批平均损失求导。即使参数冻结也计算它的导数，但优化器不会改变它。点参数名，再选择行、列，查看该元素的值、梯度和拟更新量。下标从 0 开始。",
          "These derivatives use the batch mean. Frozen tensors still have derivatives, but receive no update. Select a tensor and a zero-based row and column to inspect any element.")}</p>
        <div class="pt-pick">
          <label>${t("行","Row")}<select data-index="r"></select></label>
          <label>${t("列","Col")}<select data-index="c"></select></label>
          <div class="pt-inspect" aria-live="polite"></div>
        </div>
        <div class="pt-scroll"><table><thead><tr><th>${t("参数","Parameter")}</th><th>${t("形状","Shape")}</th><th>${t("数量","Count")}</th><th>‖g‖₂</th><th>‖Δθ‖₂</th><th>${t("状态","Status")}</th></tr></thead><tbody></tbody></table></div>
      </details>
    </div>
  </section>`;
  const config=k=>$('[data-config="'+k+'"]');
  const controls=$$(".pt-road button"),visuals=$$(".orbit"),views=[];
  const slider=$(".orbit-time"), play=$("[data-play]"), action=$("[data-move]");
  const abort=new AbortController();
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let net=network(),opt={scope:"all",lr:.003},preview,analyzed,sample;
  let clock=0,moving=false,playing=false,raf=0,alive=true,generation=0,history=[],selected="head.b";
  let ready=false;
  function stats() {
    return {step:net.step,train:train(net,opt),val:evaluate(net,validationSet)};
  }
  function inspect(){
    const r=preview.stats.find(x=>x.name===selected);
    const [i,j]=["r","c"].map(axis=>{
      const control=$('[data-index='+axis+']');
      if(control.length!==r[axis]){
        control.replaceChildren(...Array.from({length:r[axis]},(_,n)=>new Option(n,n)));
      }
      return +control.value;
    });
    const idx=i*r.c+j,w=net.params[selected],weight=w.v[idx],delta=r.changes[idx];
    set($(".pt-inspect"),selected+"["+i+","+j+"]   θ = "+short(weight)+"   ·   g = "+short(w.d[idx])+"   ·   Δθ = "+short(delta)+"   →   "+short(weight+delta));
    for(const b of $$(".pt-scroll button"))b.setAttribute("aria-pressed",String(b.textContent===selected));
  }
  function table(){
    const tbody=$(".pt-scroll tbody");
    if(!tbody.children.length) for(const w of preview.stats) {
      const r=tbody.insertRow();
      for(let k=0;k<6;k++)r.insertCell();
      const b=document.createElement("button");b.type="button";b.textContent=w.name;
      b.onclick=()=>{selected=w.name;for(const c of $$("[data-index]"))c.selectedIndex=0;inspect();};r.cells[0].append(b);
    }
    preview.stats.forEach((w,i)=>{
      const values=[w.r+" × "+w.c,w.r*w.c,short(w.grad),short(w.change),w.enabled?t("更新","Active"):t("冻结","Frozen")];
      const r=tbody.rows[i];
      values.forEach((v,j)=>set(r.cells[j+1],v));r.dataset.frozen=String(!w.enabled);
    });
    inspect();
  }
  function chart(){
    const high=Math.max(1.5,...history.flatMap(h=>[h.loss,h.val]));
    const p=history.at(-1),maxX=Math.max(10,p.step);
    const line=(key,color)=>`<polyline fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" points="${history.map(h=>
      (36+h.step*333/maxX)+","+(96-h[key]*82/high)).join(" ")}"/><circle fill="${color}" r="3.3" cx="${36+p.step*333/maxX}" cy="${96-p[key]*82/high}"/>`;
    $(".pt-chart").innerHTML=`<svg viewBox="0 0 394 120" role="img" aria-label="${t("随训练步数变化的训练和验证损失","Training and validation loss by optimizer step")}">
      <g stroke="currentColor" opacity=".22"><path d="M36 14H369M36 55H369M36 96H369"/></g>
      <g fill="currentColor" font-size="11"><text x="5" y="18">${high.toFixed(2)}</text><text x="20" y="98">0</text>
      <text x="31" y="113">0</text><text x="170" y="114">${t("训练步","Step")}</text><text x="356" y="113">${maxX}</text></g>
      ${line("loss","#3585ed")}${line("val","#0aab92")}</svg>`;
  }
  function refreshTraining(record){
    const {train:batch,val}=record;
    preview=batch;
    set($("[data-budget]"),t("已训练 ","Step ")+net.step+t(" 步 · 可更新 "," · Active ")+batch.active+" / "+batch.total);
    set($("[data-loss]"),short(batch.loss));set($("[data-valid-loss]"),short(val.loss));
    set($("[data-acc]"),batch.correct+" / 24");set($("[data-valid-acc]"),val.correct+" / 24");
    set($("[data-slices]"),t("验证集 · 左 / 停 / 右各 8 条，答对 ","Validation · correct per 8 left / hold / right: ")+val.hits.join(" / "));
    chart();table();analyze();
  }
  function record(h){history.push({step:h.step,loss:h.train.loss,val:h.val.loss});}
  function runTo(target,restart=false){
    const serial=++generation;
    stop(); moving=false;
    for(const b of $$("[data-train], [data-probe]"))b.disabled=true;
    $("[data-probe-results]").hidden=true;
    if(restart){
      net=network(+config("seed").value);
      opt={scope:config("scope").value,lr:+config("lr").value};
      history=[];record(stats());
    }
    root.setAttribute("aria-busy","true");
    const batch=()=>{
      if(!alive||serial!==generation)return;
      let current;
      const end=Math.min(target,net.step+8);
      while(net.step<end) {
        train(net,opt,true);
        current=stats();record(current);
      }
      refreshTraining(current||stats());
      if(net.step<target) requestAnimationFrame(batch);
      else {
        root.setAttribute("aria-busy","false");
        $("[data-probe]").disabled=false;
        for(const b of $$("[data-train]")) b.disabled=net.step>=(+b.dataset.train===150?150:300);
      }
    };
    batch();
  }
  $("[data-probe]").onclick=()=>{
    const serial=generation;
    const {warm,cold}=transfer(net,+config("seed").value);
    const results=$("[data-probe-results]");
    const button=$("[data-probe]");
    button.disabled=true;results.hidden=false;
    set($("[data-pair]"),"");
    function compare(){
      if(!alive||serial!==generation)return;
      const a=warm.advance(5),b=cold.advance(5);
      set($("[data-target]"),t("新头 ","Head ")+a.step+" / 100");
      for(const [i,k] of ["train","val","lower"].entries()){
        const cells=results.children[i+1].querySelectorAll("b");
        [a,b].forEach((m,j)=>set(cells[j],m[k].correct+" / "+m[k].n));
      }
      if(a.step<100) requestAnimationFrame(compare);
      else {
        button.disabled=false;
        const gap=a.val.correct-b.val.correct;
        set($("[data-pair]"),t("验证答对数之差（当前 − 随机）为 ","Validation difference (current − random) is ")+
          (gap>0?"+":"")+gap+t("。原模型不变。换种子再比较。",". The source model is unchanged. Try another seed."));
      }
    }
    compare();
  };
  function analyze(){
    const source=config("sample").value;
    sample=makeSample({color:config("color").value,x:+config("x").value,tealLeft:config("side").value==="left",
      lower:source==="lower"||source==="val-low",validation:source.startsWith("val")});
    analyzed={...preview,...forward(net,sample,{inspect:true})};
    const names={teal:t("青色","Teal"),orange:t("橙色","Orange")};
    const other=forward(net,makeSample({...sample,color:sample.color==="teal"?"orange":"teal"}),{inspect:true});
    const brief=f=>names[f.color]+" → "+labelAction(f.choice,t)+(f.choice===f.label?" ✓":" ×");
    set($("[data-other]"),brief(analyzed)+"     /     "+brief(other));
    $$(".pt-scores > div").forEach((el,i)=>{
      const pct=(analyzed.probs[i]*100).toFixed(1)+"%";
      el.querySelector("em").style.width=pct;
      set(el.querySelector("strong"),pct);el.dataset.chosen=String(i===analyzed.choice);
    });
    set($(".pt-result"),t("模型 ","Model ")+labelAction(analyzed.choice,t)+"   ·   "+t("标签 ","Label ")+labelAction(sample.label,t)+
      "   ·   "+t("单例损失 ","Example CE ")+short(analyzed.loss));
    draw();
  }
  function draw(){
    const f=analyzed,i=Math.round(clock),s=steps[i];
    const label=labelAction(f.choice,t);
    const end=f.x+actions[f.choice];
    const pct=clock/9;
    const armX=f.x+(end-f.x)*pct*pct*(3-2*pct);
    const total=f.stats.filter(w=>w.group===i).reduce((n,w)=>n+w.r*w.c,0);
    set($("[data-name]"),moving?t("动作回放","Motion"):pad(i+1)+" / 10 · "+s.name);
    set($("[data-shape]"),moving?"ΔX = "+label:s.shape);
    set($(".pt-title"),moving?t("按预测试走一步","Execute the prediction"):s.goal);
    set($(".pt-words"),moving?t("只演示水平定位。青框标示指令目标，橙圈标示预测的终点。若预测错误，夹爪也会走错。","Horizontal positioning only. Teal marks the requested object. Amber marks the planned endpoint. The tool follows even an incorrect prediction."):s.body);
    set($(".pt-read"),moving?"X = "+short(armX)+" mm   →   "+end+" mm":s.read(f));
    set($(".pt-check"),moving?t("目标 X = ","Goal X = ")+f.goal+t(" mm · 本步结束还差 "," mm · Remaining distance ")+Math.abs(f.goal-end)+" mm":
      (total?t("本组 "+total+" 个参数。",total+" parameters here. "):"")+s.check);
    controls.forEach((b,j)=>b.setAttribute("aria-current",!moving&&j===i?"step":"false"));
    set(action,moving?t("回到网络","Network"):t("试走一步","Try a move"));
    set(play,playing?t("暂停","Pause"):clock>=9?t("重播","Replay"):t("播放","Play"));
    slider.value=Math.round(clock*100);slider.style.setProperty("--played",pct*100+"%");
    set($("[data-counter]"),moving?Math.round(pct*100)+"%":pad(i+1)+"/10");
    $("[data-prev]").disabled=clock<=0;$("[data-next]").disabled=clock>=9;
    visuals[0].hidden=moving;visuals[1].hidden=!moving;
    if(!ready)return;
    if(moving) views[1].update({origin:f.x,x:armX,y:115,gap:90,blockX:f.tealLeft?-50:30,
      blockY:25,orangeX:f.tealLeft?30:-50,goal:f.goal,highlight:true,held:false,planX:end});
    else views[0].update({...f,p:clock});
  }
  function stop(){cancelAnimationFrame(raf);playing=false;}
  function seek(n){stop();clock=progress(9,n);draw();}
  function start(){
    if(clock>=9)clock=0;
    playing=true;let last=performance.now();
    function tick(now){
      if(!alive||!root.isConnected||document.hidden){stop();return;}
      const before=clock;
      clock=Math.min(9,clock+Math.max(0,now-last)/(moving?230:2100));
      last=now;
      if(clock>=9)stop();
      if(!reduced.matches||Math.floor(before)!==Math.floor(clock)||!playing)draw();
      if(playing)raf=requestAnimationFrame(tick);
    }
    draw();raf=requestAnimationFrame(tick);
  }
  controls.forEach((b,i)=>b.onclick=()=>{moving=false;seek(i);});
  action.onclick=()=>{
    stop();moving=!moving;
    if(!moving)seek(7);
    else {clock=0;start();}
  };
  for(const c of $$("[data-index]"))c.onchange=inspect;
  $("[data-swap]").onclick=()=>{
    config("color").value=sample.color==="teal"?"orange":"teal";
    stop();analyze();
  };
  slider.oninput=()=>seek(+slider.value/100);
  play.onclick=()=>playing?seek(clock):start();
  $("[data-prev]").onclick=()=>seek(Math.ceil(clock)-1);
  $("[data-next]").onclick=()=>seek(Math.floor(clock)+1);
  for(const b of $$("[data-view]"))b.onclick=()=>views[+moving]?.view(b.dataset.view);
  for(const key of ["scope","lr","seed"])config(key).onchange=()=>runTo(net.step,true);
  for(const key of ["color","x","side","sample"])config(key).onchange=()=>{stop();analyze();};
  for(const b of $$("[data-train]"))b.onclick=()=>{
    if(root.getAttribute("aria-busy")==="true")return;
    const n=+b.dataset.train;runTo(n===150?150:Math.min(300,net.step+n));
  };
  $("[data-restart]").onclick=()=>{clock=0;runTo(0,true);};
  document.addEventListener("visibilitychange",()=>{if(document.hidden)seek(clock);},{signal:abort.signal});
  runTo(0,true);
  async function attach(){
    try{
      for(const el of visuals){
        const v=await createView(el.querySelector("canvas"),el.querySelector(".orbit-readings"),el.dataset.viewId,t);
        if(!alive){v?.dispose();return;}
        views.push(v);
      }
      ready=true;root.dataset.ready="3d";draw();
    }catch(error){
      console.warn("3D preview unavailable",error);
      root.dataset.ready="numbers";
      $(".pt-fallback").hidden=false;
      for(const b of $$(".orbit-views,.orbit-badge"))b.hidden=true;
    }
  }
  attach();
  return ()=>{alive=false;abort.abort();stop();for(const v of views)v?.dispose();};
}
