import {initial,updates,rollout,pose,duration} from "./training-policy.js";
import {trainingIK} from "./training-arm.js";
import {createView} from "./viewer.js";

const fmt=(n,d=2)=>String(+n.toFixed(d));
const signed=n=>(n>0?"+":"")+fmt(n,1);
const vector=a=>"["+a.map(x=>fmt(x,3)).join(", ")+"]";
const methodName={act:"ACT",dp:"DP",flow:"Flow"};
const choices=(items,selected)=>items.map(([v,k])=>
  `<option value="${v}" ${v===selected?"selected":""}>${k}</option>`).join("");

export function mount(root) {
  const t=(zh,en)=>root.lang==="en"?en:zh;
  const $=s=>root.querySelector(s);
  const $$=s=>Array.from(root.querySelectorAll(s));
  const times=[0,1,2,3,4,5,6,7,8,9,10,11];
  const stages=[
    [0,t("预训练","Pre-training"),t("找到目标","Find the target")],
    [1,t("中训练","Mid-training"),t("学习位移","Learn displacement")],
    [2,t("后训练","Post-training"),t("适配任务","Adapt to the task")],
    [3,t("部署","Deployment"),t("生成与执行","Act and observe")],
  ];
  const stops=[
    [0,t("从头看","Start")],[.9,t("目标识别","Recognition")],[1.9,t("通用动作","General motion")],
    [2.9,t("任务适配","Adaptation")],[3.49,t("内部生成","Sampling")],[4,t("发出动作","Command")],
    [6,t("再次观测","Observe")],[7,t("第二步","Step 2")],[8,t("对准检查","Alignment")],[11,t("结果","Result")]
  ];
  const select=(key,name,items,selected)=>`<label>${name}<select data-opt="${key}">${choices(items,selected)}</select></label>`;
  // The labels in this template are fixed bilingual strings. Model outputs go through textContent.
  root.innerHTML=`
    <div class="train-phases">${stages.map(([start,title,desc],i)=>
      `<button type="button" data-seek="${start}"><span>0${i+1}</span><strong>${title}</strong><small>${desc}</small></button>`).join("")}</div>
    <div class="train-options">
      ${select("checkpoint",t("部署权重","Deploy"),[["mid",t("中训练后","Mid-trained")],["post",t("后训练后","Post-trained")]],"post")}
      ${select("method",t("动作生成","Generator"),[["act",t("ACT 式直接预测","ACT-style")],["dp","Diffusion"],["flow","Flow Matching"]],"flow")}
      ${select("shift",t("方块移动","Block shift"),[["-30","−30 mm"],["0","0 mm"],["30","+30 mm"]],"30")}
      ${select("loop",t("再观察","Feedback"),[["open",t("关 · 沿用原计划","Off · replay")],["closed",t("开 · 重新计算","On · replan")]],"closed")}
    </div>
    <div class="train-main">
      <div class="train-model">
        <div class="orbit">
          <div class="orbit-toolbar">
            <span class="orbit-badge">4D</span>
            <span class="train-view-hint">${t("拖动旋转","Drag to orbit")}</span>
            <div class="orbit-views">
              ${[["front",t("正视","Front")],["top",t("俯视","Top")],["reset",t("复位","Reset")],
                ["out","−",t("缩小","Zoom out")],["in","+",t("放大","Zoom in")]].map(([k,v,a])=>
                `<button type="button" data-view="${k}" aria-label="${a||v}">${v}</button>`).join("")}
            </div>
          </div>
          <canvas class="orbit-surface" tabindex="0" aria-label="${t("机械臂与方块，方向键旋转，Home 复位","Arm and block. Arrow keys orbit, Home resets.")}"></canvas>
          <div class="train-backup" hidden></div>
          <div class="orbit-readings"></div>
        </div>
        <div class="train-transport">
          <button type="button" data-play></button>
          <button type="button" data-prev aria-label="${t("上一步","Previous")}">‹</button>
          <input class="orbit-time" aria-label="${t("拖动讲解时间轴","Scrub lesson")}" type="range" min="0" max="1100" step="1" value="0">
          <button type="button" data-next aria-label="${t("下一步","Next")}">›</button>
          <select aria-label="${t("播放速度","Speed")}" data-speed>${choices([.25,.5,1,1.5,2].map(n=>[n,n+"×"]),1)}</select>
        </div>
      </div>
      <section class="train-story">
        <div class="train-state"><span data-state></span><span data-count></span></div>
        <strong class="train-prompt" aria-live="polite"></strong>
        <div class="train-note"></div>
        <div class="train-trace">
          ${[0,1,2].map(()=>'<div><small></small><b></b></div>').join("")}
          <span></span>
        </div>
        <div class="train-calc">
          <div data-calc></div>
          <strong data-math></strong>
          <div class="train-gauges">${[0,1].map(()=>
            '<div><span></span><i><em></em></i><b></b></div>').join("")}</div>
        </div>
        <div class="train-out"><span></span><strong></strong></div>
      </section>
    </div>
    <div class="train-chain">
      ${[t("观测 · 水平差","Observed Δx"),t("位移权重","Gain"),t("动作块 · 归一化","Normalized plan"),
        t("本段控制目标","Command"),t("关节角 · 实时","Joint angles")].map(v=>`<div><small>${v}</small><strong></strong></div>`).join("")}
    </div>
    <div class="train-stops">${stops.map(([n,v])=>`<button type="button" data-seek="${n}">${v}</button>`).join("")}</div>
    <div class="train-compare">
      <span>${t("直接对比结果","Compare outcomes")}</span>
      <button type="button" data-case="mid">${t("中训练 · 未对准","Mid · miss")}</button>
      <button type="button" data-case="open">${t("后训练 · 不重看","Post · open")}</button>
      <button type="button" data-case="closed">${t("后训练 · 重看","Post · replan")}</button>
      <button type="button" data-case="replay">${t("重播部署","Replay deployment")}</button>
    </div>`;
  const slider=$(".orbit-time"), play=$("[data-play]"), gaugeRows=$$(".train-gauges > div");
  const outputs=$$(".train-chain strong");
  const story=$(".train-prompt"), note=$(".train-note"), calc=$("[data-calc]"), math=$("[data-math]");
  const out=$(".train-out strong"),outTitle=$(".train-out span"),state=$("[data-state]"), count=$("[data-count]");
  const setup=$$("[data-opt]"),buttons=$$("[data-seek]"),back=$("[data-prev]"),next=$("[data-next]");
  const canvas=$("canvas"),hud=$(".orbit-readings"),backup=$(".train-backup");
  let view,disposed=false,run=rollout(initial),p=0,running=false,raf=0,rate=1,last=0;
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
  const controller=new AbortController();
  const write=(el,value)=>{if(el.textContent!==String(value)) el.textContent=value;};
  function updateOptions(){
    const values=Object.fromEntries(setup.map(el=>[el.dataset.opt,el.value]));
    run=rollout({method:values.method,shift:Number(values.shift),closed:values.loop==="closed",checkpoint:values.checkpoint});
  }
  function gauge(i,name,n,range=1,unit="") {
    const row=gaugeRows[i];
    row.hidden=n===undefined;
    if(row.hidden) return;
    write(row.children[0],name);
    write(row.children[2],fmt(n,unit?1:3)+unit);
    const mark=row.querySelector("em");
    mark.style.left=Math.min(50,50+50*n/range)+"%";
    mark.style.width=Math.min(50,Math.abs(n)*50/range)+"%";
    mark.style.background=n<0?"#ee9663":i?"#34d6c4":"#79afff";
  }
  function explain(f) {
    const {phase,section,row,batch}=f;
    const training=section<3;
    write(count,String(section+1).padStart(2,"0")+" / 11");
    write(state,training?t("训练 · 更新参数","Training · update"):
      f.pending?t("推理 · 参数固定","Inference · fixed weights"):t("执行 · 参数固定","Control · fixed weights"));
    const tell=(title,detail)=>{write(story,title);write(note,detail);};
    const equation=(label,formula)=>{write(calc,label);write(math,formula);};
    const send=(label,value)=>{write(outTitle,label);write(out,value);};
    if(training) {
      const a=updates[section],key=section===0?"φ":"w";
      if(phase==="pre") tell(t("“青色方块”指哪个？","Which block is teal?"),
        t("用图文配对更新匹配分数。两块起初同分，更新后青色胜出。此时还没有动作输出。","A labelled image moves the teal score above the orange score. No action head is active yet."));
      if(phase==="mid") tell(t("看到距离，应该移动多少？","How far should the arm move?"),
        t("相距 100 mm。两条示范分别移动 40 和 80 mm。用平方误差训练一个共享比例，得到 0.6。","At a gap of 100 mm, two demonstrations move 40 and 80 mm. A shared least-squares gain becomes 0.6."));
      if(phase==="post") tell(t("这台机械臂要完整对准","Adapt to this arm"),
        t("目标任务示范走满 100 mm。接着中训练的权重更新一次，水平位移从 60 修正为 100 mm。","The target demonstration covers the full 100 mm. One more update changes the predicted travel from 60 to 100 mm."));
      equation(t("参数更新 · 学习率 1","Weight update · learning rate 1"),
        key+" = "+fmt(a.before)+" − ("+fmt(a.gradient)+") = "+fmt(a.after));
      gauge(0,t("更新前损失","Loss before"),a.loss);
      gauge(1,t("当前损失","Current loss"),f.updated?a.nextLoss:a.loss);
      send(t("当前参数 · 机械臂静止","Weights · arm at rest"),key+" = "+fmt(f.updated?a.after:a.before)+
        (phase==="pre"?"   P = "+fmt(f.updated?a.prob:.5,3):"   Δx̂ = "+fmt(f.weight*100)+" mm"));
      return;
    }
    if(f.pending) {
      const n=run.method==="act"?1:4;
      const msg={
        act:t("一次给出整个动作块。这里演示直接输出，省略原版 ACT 的潜变量训练和重叠块融合。","Predict the whole chunk in one pass. This illustrates direct output, omitting ACT’s latent training and temporal ensemble."),
        dp:t("用条件估计推算噪声，再按新噪声水平重组整段。中间数组留在模型中。","Infer noise from a conditional estimate. Recombine at the next noise level. Intermediate samples remain inside the model."),
        flow:t("预测动作数组的变化率，每次沿该方向前进 ¼ 个生成区间。它不代表手臂速度。","Integrate an action-space velocity over four equal intervals. The vector describes changes in the estimate, not arm speed.")
      };
      tell(phase==="feedback"?t("重看方块，替换第二步","Observe and replace step 2"):
        t("从观察生成两步动作","Predict a two-step action"),phase==="feedback"?
        t("已执行第一步 "+fmt(run.first.mm[0]/100)+"，新距离 "+fmt(f.error)+" mm。固定 w = "+run.w+"，重新生成剩余的一步。旧的第二步被丢弃。",
          "After action "+fmt(run.first.mm[0]/100)+", gap "+fmt(f.error)+" mm. Keep w = "+run.w+" fixed and replace the queued second command."):msg[run.method]);
      equation(methodName[run.method]+" · "+(run.method==="act"?"1 / 1":row.iteration+" / "+n)+
        (row.prediction?"   "+(run.method==="flow"?"v":"ε̂")+" = "+vector(row.prediction):""),
        "A = "+vector(row.sample));
      gauge(0,phase==="feedback"?"a₂′":"a₁",row.sample[0]);gauge(1,"a₂",row.sample[1]);
      send(t("下发给控制器","Command sent"),t("无 · 保持姿态","None · hold"));
      return;
    }
    const second=phase==="second";
    const dx=second?run.dx2:run.first.mm[0];
    const end=second?run.finish:run.afterFirst;
    if(phase==="first"||second) {
      tell(second?t("执行第二步","Execute step 2"):t("只执行第一步","Execute step 1"),
        t("归一化增量乘 100 mm，得到桌面坐标系中的水平位移。控制器把目标位置转换成关节角。","Multiply the normalized increment by 100 mm in the table frame. Inverse kinematics converts the target into joint angles."));
      equation(t("反归一化","Decode"),fmt(dx/100,3)+" × 100 = "+fmt(dx)+" mm");
      send(t("目标横坐标","Target X"),fmt(end)+" mm");
    } else if(phase==="shift"||phase==="open") {
      tell(phase==="open"?t("继续用原动作块","Keep the old plan"):t("方块移动，机械臂等待","Object shift · hold"),
        phase==="open"?t("关闭反馈后，第二步沿用第一次生成的数值。最后的独立对准检查仍会读取方块位置。","Without feedback, action 2 stays unchanged. A separate alignment check still reads the block position."):
        t("这是外部扰动。观察青色方块和橙色计划标记是否重合。","This is an external disturbance. Compare the teal block with the amber plan marker."));
      equation(t("原计划终点 / 实际方块","Planned X / actual block X"),fmt(run.intended)+" / "+fmt(f.blockX,1)+" mm");
      send(t("夹爪位置保持","Hold X"),fmt(f.x)+" mm");
    } else if(phase==="miss") {
      tell(t("未对准，停止下降","Misaligned · stop"),
        t("本例要求中心对齐才允许下降。切换部署权重和反馈开关，在相同扰动下再试。","This example requires centre alignment. Change the checkpoint or feedback while keeping the disturbance fixed."));
      equation(t("目标减去夹爪位置","Block X minus tool X"),fmt(run.shifted)+" − ("+fmt(run.finish)+") = "+fmt(run.error)+" mm");
      send(t("控制器","Controller"),t("保持张开","Hold open"));
    } else {
      const lift=phase==="lift",lower=phase==="lower";
      tell(lower?t("中心对齐，垂直下降","Aligned · descend"):lift?t("夹住后一起抬升","Lift the block"):t("闭合至方块宽度","Close to block width"),
        t("水平定位由示例策略给出。下降、闭合和抬升由固定程序执行，夹持后假设不打滑。","The example policy controls horizontal placement. A fixed routine descends, closes and lifts, assuming a no-slip grasp."));
      equation(t("固定控制程序","Scripted control"),lower?"Y   115 → 25 mm":lift?"Y   25 → 110 mm":"g   90 → 50 mm");
      send(t("方块已抬升","Block lift"),fmt(f.blockY-25,1)+" mm");
    }
    gauge(0,t("方块 X","Block X"),f.blockX,100," mm");
    gauge(1,"TCP X",f.x,100," mm");
  }

  // Connect the value being updated to its source and destination.
  const trace=$(".train-trace"), nodes=$$(".train-trace > div");
  function route(f) {
    const i=f.section;
    const fields=(items,lit,caption)=>{
      nodes.forEach((node,j)=>{
        write(node.children[0],items[j][0]);
        write(node.children[1],items[j][1]);
        node.classList.toggle("current",lit===j);
      });
      write(trace.lastElementChild,caption);
    };
    if(i<3) {
      const label=i===0?t("青色 / 1","Teal / 1"):i===1?"0.4, 0.8":"1.0";
      const value=i===0?(f.updated?"0.622":"0.500"):fmt(f.weight);
      fields([[t("输入","Input"),i===0?t("图＋文","Image + text"):"r = 1"],
        [i===0?t("匹配概率","Probability"):t("预测总量","Prediction"),value],
        [t("训练标签","Labels"),label]],f.updated?1:2,
        f.updated?t("已更新权重，保存这一阶段的结果。","Weights updated. Save this checkpoint."):
        t("比较预测与标签，沿负梯度更新权重。","Compare output and label. Step against the gradient."));
    } else if(f.pending) {
      const d=i===3?100:run.shifted-run.afterFirst;
      fields([[t("距离","Gap"),fmt(d)+" mm"],[t("条件估计","Estimate"),vector(f.batch.estimate)],
        [t("内部迭代","Iteration"),run.method==="act"?"1 / 1":f.iteration+" / 4"]],2,
        t("控制器等待最终结果，横坐标保持 "+fmt(f.x)+" mm。","Controller waiting. Tool X stays at "+fmt(f.x)+" mm."));
    } else if(i===5 || i===6) {
      fields([[t("原目标","Old goal"),"30 mm"],[t("方块位置","Block X"),fmt(f.blockX,1)+" mm"],
        [t("旧计划","Old plan"),fmt(run.intended)+" mm"]],1,run.closed?
        t("下一步将读取移动后的方块位置。","The next step will use a fresh observation."):
        t("水平策略只使用第一次的观察。","The horizontal policy keeps its initial observation."));
    } else if(i<8) {
      const start=i===4?run.start:run.afterFirst,dx=i===4?run.first.mm[0]:run.dx2;
      fields([[t("起点","Start"),fmt(start)+" mm"],[t("水平增量","Move"),signed(dx)+" mm"],
        [t("终点","End"),fmt(start+dx)+" mm"]],1,
        t("逆运动学把末端位置转换成下方三个关节角。","Inverse kinematics yields the three joint angles below."));
    } else {
      fields([[t("方块","Block X"),fmt(f.blockX)+" mm"],["TCP X",fmt(f.x)+" mm"],
        [t("偏差","Error"),fmt(f.error)+" mm"]],2,
        f.aligned?t("中心已对齐，启动固定抓取程序。","Centres aligned. Run the grasp routine."):
          t("中心存在偏差，不发送下降指令。","Offset detected. No descent command."));
    }
  }


  function draw(){
    const f=pose(run,p);
    const step=Math.min(3,f.section);
    root.dataset.phase=f.phase;
    slider.value=Math.round(f.p*100);
    slider.style.setProperty("--played",f.p/duration*100+"%");
    buttons.forEach((b,i)=>{
      const index=Number(b.dataset.seek);
      const active=i<4?step===i:p>=index&&(!buttons[i+1]||p<Number(buttons[i+1].dataset.seek));
      b.setAttribute("aria-current",active?"step":"false");
    });
    back.disabled=p===0; next.disabled=p>=duration;
    write(play,running?t("暂停","Pause"):p>=duration?t("重播","Replay"):t("播放","Play"));
    explain(f);
    route(f);
    const sent=p>=4;
    const display=run.closed && p>=6?
      (p<7?t("重算中","Replanning"):vector([run.dx2/100])):vector(run.first.estimate);
    const command={first:"ΔX "+signed(run.first.mm[0]),second:"ΔX "+signed(run.dx2),
      lower:"Y 25",close:"g 50",lift:"Y 110"}[f.phase];
    const inputs=[p<3?"—":p>=6&&run.closed?fmt(run.shifted-run.afterFirst)+" mm":"100 mm",
      f.weight===null?"—":"w = "+fmt(f.weight),
      sent?display:"—",command?command+" mm":t("保持","Hold"),
      trainingIK(f.x,f.y).map(n=>fmt(n*180/Math.PI,1)+"°").join(" · ")];
    inputs.forEach((value,i)=>write(outputs[i],value));
    if(view) view.update(f);
    if(!backup.hidden) write(backup,t("当前浏览器无法显示三维场景。仍可拖动时间轴核对数值。","3D unavailable. Scrub the timeline to inspect the values.")+"   TCP ("+fmt(f.x,1)+", "+fmt(f.y,1)+") mm   g = "+fmt(f.gap,1)+" mm");
  }

  function pause(){running=false;cancelAnimationFrame(raf);}
  function seek(value){pause();p=value;draw();}
  function tick(now){
    if(!root.isConnected||document.hidden){pause();draw();return;}
    const prev=p;
    p=Math.min(duration,p+Math.max(0,now-last)*rate/2150);
    last=now;
    if(p===duration) pause();
    if(!reduced.matches || Math.floor(prev*4)!==Math.floor(p*4) || !running) draw();
    if(running) raf=requestAnimationFrame(tick);
  }
  function start(){
    if(p>=duration)p=0;
    last=performance.now();running=true;draw();raf=requestAnimationFrame(tick);
  }
  buttons.forEach(b=>b.onclick=()=>seek(+b.dataset.seek));
  play.onclick=()=>running?seek(p):start();
  back.onclick=()=>seek(times.filter(n=>n<p-.005).at(-1)??0);
  next.onclick=()=>seek(times.find(n=>n>p+.005)??duration);
  slider.oninput=()=>seek(+slider.value/100);
  $("[data-speed]").onchange=e=>{rate=+e.target.value;};
  setup.forEach(el=>el.onchange=()=>{
    updateOptions();
    seek(el.dataset.opt==="method"?3.49:p<3?3:p);
  });
  $$("[data-case]").forEach(b=>b.onclick=()=>{
    const name=b.dataset.case;
    if(name==="replay"){seek(3);start();return;}
    $('[data-opt="checkpoint"]').value=name==="mid"?"mid":"post";
    $('[data-opt="loop"]').value=name==="open"?"open":"closed";
    $('[data-opt="shift"]').value="30";
    updateOptions();
    seek(11);
  });
  $$("[data-view]").forEach(b=>b.onclick=()=>view?.view(b.dataset.view));
  document.addEventListener("visibilitychange",()=>{if(document.hidden)seek(p);},{signal:controller.signal});
  draw();
  createView(canvas,hud,"training-action",t).then(v=>{
    if(disposed){v?.dispose();return;}
    view=v;
    if(v){draw();root.dataset.ready="3d";}
  }).catch(error=>{
    if(disposed)return;
    console.warn("Training 3D",error);
    canvas.hidden=hud.hidden=$(".orbit-toolbar").hidden=true;
    backup.hidden=false;
    root.dataset.ready="numbers";draw();
  });
  return ()=>{disposed=true;pause();controller.abort();view?.dispose();};
}
