/* One WebGL context serves all lessons. Each 2D canvas retains its own last
   frame, so pausing and scrolling a long lesson uses no background render loop. */
import {makeKit,disposeScene} from "./kit.js";
let renderer;
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));

async function factory(id) {
  if (id==="pretrain-network") return (await import("./pretrain-scene.js")).pretrainScene;
  if (id==="training-action") return (await import("./training-arm.js")).trainingArm;
  if (id==="scan-grasp") return (await import("./grasp.js")).grasp;
  if (["kinematics-planar-fk","dex-filter-lag","locomotion-capture-point"].includes(id))
    return (await import("./mechanisms.js")).mechanisms;
  if (["episode-causal-alignment","action-chunk-horizon","vla-action-decoding-contract",
    "world-one-step-rollout","world-mpc","metric-success-efficiency"].includes(id))
    return (await import("./motion.js")).motion;
  return (await import("./maths.js")).maths;
}

function makeRenderer(T) {
  const canvas=document.createElement("canvas");
  const context=canvas.getContext("webgl2", { antialias:true,alpha:true,premultipliedAlpha:true });
  if (!context) throw new Error("WebGL 2 unavailable");
  return new T.WebGLRenderer({canvas,context,antialias:true,alpha:true});
}

function illuminate(stage,T,model) {
  const lamp=(pos,tone,power)=>{
    const l=new T.DirectionalLight(tone,power);
    l.position.set(...pos);
    stage.add(l);
  };
  stage.add(new T.HemisphereLight(0xdcecff,0x6b819e,1.55));
  lamp([3,6,4],0xfff6e8,2.05);
  lamp([-4,2,1],0x9acbff,.92);
  lamp([-1,3,-5],0x67ffec,2.35);
  if (Number.isFinite(model.floor)) {
    const grid=new T.GridHelper(model.radius*12,60,0x456c90,0x2d5377);
    grid.position.y=model.floor;
    grid.material.transparent=true;
    grid.material.opacity=.38;
    grid.material.depthWrite=false;
    stage.add(grid);
  }
}

function overlay(ctx,camera,kit,w,h) {
  const {T,labels,colors}=kit, pos=new T.Vector3();
  ctx.lineWidth=1;
  const size=w<380?10:w<550?11:13;
  ctx.font="600 "+size+"px ui-monospace, system-ui, sans-serif";
  ctx.textAlign="center";
  ctx.textBaseline="middle";
  const used=[];
  for(const anchor of labels) {
    let a=anchor;
    while(a && a.visible) a=a.parent;
    if(a || !anchor.text) continue;
    anchor.getWorldPosition(pos).project(camera);
    if(Math.abs(pos.x)>1 || Math.abs(pos.y)>1) continue;
    const x=w*(1+pos.x)/2, y=h*(1-pos.y)/2;
    const width=Math.min(w-10,Math.ceil(ctx.measureText(anchor.text).width+14));
    const cx=clamp(x,5+width/2,w-5-width/2);
    let cy;
    for(const dy of [0,-26,26,-52,52]) {
      const trial=clamp(y+dy,14,h-14);
      if(used.every(([ux,uy,uw])=>Math.abs(ux-cx)>(uw+width)/2+2 || Math.abs(uy-trial)>22)) {
        cy=trial; break;
      }
    }
    if(cy===undefined) continue;
    used.push([cx,cy,width]);
    ctx.strokeStyle=anchor.color||colors.white;
    ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(cx,cy); ctx.stroke();
    ctx.fillStyle="rgba(5,18,35,0.87)";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(cx-width/2,cy-10,width,20,5);
    else ctx.rect(cx-width/2,cy-10,width,20);
    ctx.fill();
    ctx.fillStyle=anchor.color||colors.white;
    ctx.fillText(anchor.text,cx,cy+.6,width-8);
  }
  // The small axis tripod follows the inspecting camera, not the mechanism.
  if (used.some(([x,y,l])=>x<64+l/2 && y>h-60)) return;
  const origin=[31,h-31];
  ctx.lineWidth=1.6;
  for(const [i,col] of [colors.amber,colors.mint,colors.blue].entries()) {
    pos.set(0,0,0).setComponent(i,1).transformDirection(camera.matrixWorldInverse);
    if(Math.hypot(pos.x,pos.y)<.28) continue;
    ctx.strokeStyle=ctx.fillStyle=col;
    ctx.beginPath();ctx.moveTo(...origin);
    ctx.lineTo(origin[0]+15*pos.x,origin[1]-15*pos.y);ctx.stroke();
    ctx.fillText("XYZ"[i],origin[0]+22*pos.x,origin[1]-22*pos.y);
  }
}

export async function createView(canvas,hud,id,t) {
  const build=await factory(id);
  if(!canvas.isConnected) return;
  const kit=makeKit(t), {T}=kit;
  if(!renderer) renderer=makeRenderer(T);
  const stage=new T.Scene();
  const model=build(id,kit);
  if (!model) throw new Error("Missing scene "+id);
  stage.add(kit.root);
  illuminate(stage,T,model);
  const camera=new T.OrthographicCamera(-1,1,1,-1,.001,model.radius*80);
  const ctx=canvas.getContext("2d");
  let yaw=model.yaw,pitch=model.pitch,zoom=1,p,queued=0,dirty=true,dead=false;
  const fields=Array.from({length:3},()=>{
    const slot=document.createElement("span");
    const name=document.createElement("small"),value=document.createElement("b");
    slot.append(name,value);hud.append(slot);
    return {slot,name,value};
  });
  function draw() {
    queued=0;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    // ResizeObserver can fire while a second scene is still loading. The
    // first update supplies either a scalar progress value or a full frame.
    if(dead || p===undefined || !w || !h || !canvas.isConnected) return;
    const scale=Math.min(2,Math.max(1,window.devicePixelRatio||1),1800/w);
    const W=Math.round(w*scale),H=Math.round(h*scale);
    if(canvas.width!==W||canvas.height!==H) {canvas.width=W;canvas.height=H;}
    if(renderer.domElement.width!==W||renderer.domElement.height!==H) renderer.setSize(W,H,false);
    if(dirty) {
      const values=model.update(p);
      fields.forEach(({slot,name,value},i)=>{
        slot.hidden=!values[i];
        if(slot.hidden) return;
        const [k,v,color]=values[i];
        if(name.textContent!==String(k)) name.textContent=k;
        if(value.textContent!==String(v)) value.textContent=v;
        value.style.color=color||kit.colors.white;
      });
      dirty=false;
    }
    const r=model.radius, aspect=w/h;
    const half=r*Math.max(1,1.52/aspect)/zoom;
    camera.top=half; camera.bottom=-half;
    camera.left=-half*aspect; camera.right=half*aspect;
    camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),
      Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(20*r);
    camera.lookAt(0,0,0);
    camera.updateProjectionMatrix();
    renderer.render(stage,camera);
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.clearRect(0,0,w,h);
    ctx.drawImage(renderer.domElement,0,0,w,h);
    overlay(ctx,camera,kit,w,h);
  }
  function paint() {
    if (!queued && !dead) queued=requestAnimationFrame(draw);
  }
  function turn(dx,dy) {
    yaw-=dx; pitch=clamp(pitch+dy,-1.565,1.565);
    paint();
  }
  function magnify(by) {
    zoom=clamp(zoom*by,.55,3); paint();
  }
  function view(mode) {
    if(mode==="in" || mode==="out") return magnify(mode==="in"?1.2:1/1.2);
    zoom=1; yaw=mode==="reset"?model.yaw:0;
    pitch=mode==="reset"?model.pitch:mode==="top"?1.565:0;
    paint();
  }
  const pointers=new Map();
  function distance(){
    const [a,b]=pointers.values();
    return Math.hypot(a.x-b.x,a.y-b.y);
  }
  const events=new AbortController(), bind=(name,fn)=>canvas.addEventListener(name,fn,{signal:events.signal});
  bind("pointerdown",e=>{
    if(e.button!==0) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  });
  bind("pointermove",e=>{
    const prev=pointers.get(e.pointerId);
    if(!prev) return;
    const before=pointers.size===2?distance():0;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if (pointers.size===1) turn((e.clientX-prev.x)*.009,(e.clientY-prev.y)*.009);
    else if(before>0) magnify(distance()/before);
  });
  for(const event of ["pointercancel","pointerup","lostpointercapture"])
    bind(event,e=>pointers.delete(e.pointerId));
  bind("keydown",e=>{
    const fn={ArrowLeft:()=>turn(-.13,0),ArrowRight:()=>turn(.13,0),ArrowUp:()=>turn(0,.13),
      ArrowDown:()=>turn(0,-.13),Home:()=>view("reset"),"+":()=>view("in"),"-":()=>view("out")}[e.key];
    if (typeof fn==="function"){e.preventDefault();fn();}
  });
  const resize=new ResizeObserver(paint);
  resize.observe(canvas);
  return {
    view,
    update(progress) {p=progress;dirty=true;paint();},
    dispose() {
      dead=true; cancelAnimationFrame(queued); events.abort(); resize.disconnect();
      disposeScene(stage);
      renderer.renderLists.dispose();
      hud.replaceChildren();
    }
  };
}
