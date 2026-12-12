/* Tiny VLA walkthrough. p is lesson progress, not a parameter update.
   Tensor values are read from one forward/backward pass. Repositioning
   a panel never recomputes, interpolates or mutates its data. */
const clamp=x=>Math.max(0,Math.min(1,x));
function smooth(x) {
  const a=clamp(x);
  return a*a*(3-2*a);
}
const mix=(a,b,u)=>a+(b-a)*u;
const pct=x=>(100*x).toFixed(1)+"%";
const number=n=>n!==0 && Math.abs(n)<.001 ? n.toExponential(1) : String(+n.toFixed(3));

export function pretrainScene(id,kit) {
  if(id!=="pretrain-network") return null;
  const {T,root,colors:c,t,group,box,ball,rod,ring,line,label,shadow}=kit;
  const violet="#c7a2ff", ink="#102641", aqua="#2be8d4", steel="#668caf";
  const tag=Array.from({length:3},()=>label("",[0,0,0],c.white));
  function caption(i,s,x,y,color=c.white,z=0) {
    tag[i].position.set(x,y,z);
    tag[i].text=s;
    tag[i].color=color;
    tag[i].visible=true;
  }
  // One draw call per matrix. For activations, depth encodes relative
  // magnitude within a panel. Blue is positive and amber is negative.
  // Attention uses absolute probabilities, with a blank masked triangle.
  const tile=new T.BoxGeometry(1,1,1);
  const scratch=new T.Matrix4(), pixel=new T.Color();
  const baseColor=new T.Color("#102744"), positive=new T.Color(c.blue);
  const negative=new T.Color(c.amber), dark=new T.Color("#0b192e");
  function array(n,parent,photo=false) {
    const mat=photo ? new T.MeshBasicMaterial() :
      new T.MeshStandardMaterial({roughness:.5,metalness:.13});
    const mesh=new T.InstancedMesh(tile,mat,n);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled=false;
    parent.add(mesh);
    function put(i,x,y,z,w,h,d,color) {
      scratch.makeScale(w,h,d);
      scratch.setPosition(x,y,z);
      mesh.setMatrixAt(i,scratch);
      mesh.setColorAt(i,color);
    }
    function flush() {
      mesh.instanceMatrix.needsUpdate=true;
      mesh.instanceColor.needsUpdate=true;
    }
    return {put,flush};
  }

  const parts=[];
  function part(name) {
    const obj=group(root);
    obj.name=name; parts.push(obj);
    return obj;
  }
  function place(obj,x,y,z,scale=1) {
    obj.visible=scale>.001;
    obj.position.set(x,y,z);
    obj.scale.setScalar(Math.max(.001,scale));
  }
  function panel(name,rows,cols,tint,causal=false) {
    const obj=part(name),cells=array(rows*cols,obj);
    box([1.06,1.06,.055],[0,0,-.04],ink,obj);
    const strip=box([1.02,.016,.028],[0,-.51,0],tint,obj);
    const highlight=group(obj);
    for(const s of [-1,1]) {
      box([1.03,.014,.024],[0,s*.51/rows,.118],c.white,highlight);
    }
    const peak=box([.87/cols,.029,.032],[0,-.5/rows,.29],c.white,highlight);
    highlight.position.y=(1-rows)/(2*rows);
    const accent=new T.Color(tint);
    return (data,x,y,w,h,k=1,attn=false,last=false)=>{
      place(obj,x,y,0,k);
      obj.scale.x*=w;obj.scale.y*=h;
      strip.visible=!last;
      highlight.visible=last;
      peak.visible=attn;
      if(attn) {
        const q=data[rows-1], index=q.indexOf(Math.max(...q));
        peak.position.x=(index+.5)/cols-.5;
      }
      let max=1e-8;
      if(!attn) for(const row of data)
        for(const a of row) max=Math.max(max,Math.abs(a));
      for(let i=0;i<rows;i++) for(let j=0;j<cols;j++) {
        const a=data[i][j], hidden=causal&&j>i;
        const rel=hidden?0:attn?Math.sqrt(clamp(a)):Math.abs(a)/max;
        const d=.025+.26*rel;
        if(hidden) pixel.copy(dark);
        else pixel.copy(baseColor).lerp(attn?accent:(a>=0?positive:negative),rel);
        cells.put(i*cols+j,(j+.5)/cols-.5,.5-(i+.5)/rows,d/2,
          .88/cols,.87/rows,d,pixel);
      }
      cells.flush();
    };
  }

  const photo=part("image"), rgb=array(64,photo,true);
  const frames=Array.from({length:4},()=>{
    const card=group(photo);
    box([1.036,1.036,.076],[0,0,-.047],c.slate,card);
    box([1.016,1.016,.061],[0,0,-.024],"#355477",card);
    return card;
  });
  function patches(frame,p) {
    const open=travel(p), stack=travel(p-1);
    const k=1-smooth((p-2)/.32);
    place(photo,0,0,0,k);
    const width=mix(1.16,.548,stack);
    for(let i=0;i<4;i++) {
      const column=i%2,row=i>>1;
      const x=mix(-.92*(1-open)+(column-.5)*(1.21+.69*open),-2.38,stack);
      const y=mix((.5-row)*(1.21+.45*open),(.5-i/3)*1.97,stack);
      const z=(column-.5)*.49*open*(1-stack);
      place(frames[i],x,y,z,width);
      for(let r=0;r<4;r++) for(let q=0;q<4;q++) {
        const index=8*(row*4+r)+(column*4+q), off=3*index;
        pixel.setRGB(frame.image[off],frame.image[off+1],frame.image[off+2],T.SRGBColorSpace);
        rgb.put(index,x+(q-1.5)*width/4,y+(.375-r*.25)*width,z+.03*width,
          width*.216,width*.216,width*.041,pixel);
      }
    }
    rgb.flush();
  }

  const command=part("instruction-and-state");
  const block=box([.64,.64,.64],[0,.57,0],aqua,command);
  block.rotation.y=-.7;
  ring(.56,.018,[0,.14,0],c.slate,command).rotation.x=Math.PI/2;
  rod([0,.03,0],[0,.12,0],.59,ink,command);
  box([1.66,.093,.20],[0,-.59,0],c.slate,command);
  for(const x of [-.64,0,.64]) box([.04,.112,.24],[x,-.59,0],c.white,command);
  const cursor=box([.24,.24,.33],[0,-.59,.04],c.blue,command);

  // Four independent projection paths and the token insertion bus.
  function bus(name,n,color) {
    const obj=part(name);
    const lanes=Array.from({length:n},(_,i)=>{
      const tube=box([1,.016,.022],[0,0,0],color,obj);
      const token=ball(.052,[0,0,0],i<4?c.mint:i===4?c.amber:violet,obj);
      return {tube,token};
    });
    return (x1,x2,height,u,k)=>{
      place(obj,0,0,-.07,k);
      lanes.forEach(({tube,token},i)=>{
        const y=(.5-(i+.5)/n)*height;
        tube.scale.x=x2-x1;tube.position.set((x1+x2)/2,y,0);
        token.position.set(mix(x1,x2,smooth(u)),y,.04);
      });
    };
  }
  const patchBus=bus("patches-to-tokens",4,steel);
  const fusionBus=bus("concatenate-and-position",8,steel);
  const patchMap=panel("patch-embeddings",4,8,c.blue);
  const visionMap=panel("vision-block-output",4,8,c.blue);
  const translated=panel("projected",4,8,c.mint);
  const mixed=panel("fusion-input",8,8,violet);
  const context=panel("fusion-output",8,8,c.mint);
  const visual=[panel("vision-H1",4,4,c.mint),panel("vision-H2",4,4,violet)];
  const causal=[panel("fusion-H1",8,8,c.mint,true),panel("fusion-H2",8,8,violet,true)];

  const chip=part("linear");
  box([.52,2.56,.52],[0,0,0],c.dark,chip);
  for(let i=0;i<8;i++) {
    const y=(3.5-i)*.302;
    box([.62,.206,.48],[0,y,.1],i%2===0?steel:c.blue,chip);
    box([.1,.106,.049],[0,y,.35],aqua,chip);
  }
  const added=panel("state-and-text",4,8,violet);

  // Each action bar starts at a shared baseline. The relative lengths,
  // including small probabilities, are directly proportional to softmax.
  const decision=part("action-probabilities");
  const action=panel("readout-token",1,8,c.blue);
  const barColors=[c.blue,c.white,c.mint];
  const bins=barColors.map((color,i)=>{
    const x=-.52+i*1.16;
    box([.94,.105,.74],[x,-1.16,0],c.dark,decision);
    box([.85,.031,.045],[x,-1.15,.376],color,decision);
    const bar=box([.58,1,.52],[x,0,0],color,decision);
    for(let k=0;k<=4;k++) line([[x-.38,-1.1+k*.547,-.38],[x+.38,-1.1+k*.547,-.38]],steel,decision);
    return bar;
  });
  const outputBus=bus("readout",1,c.slate);
  const engine=part("decoder");
  box([.27,1.52,.37],[0,0,0],c.dark,engine);
  for(let i=0;i<3;i++) box([.31,.316,.39],[0,(i-1)*.49,.07],[c.mint,c.white,c.blue][i],engine);
  // Six plinths follow groups 2…7 of the parameter inspector, left to right.
  // Frozen groups remain visible with zero proposed displacement. The
  // lengths reflect group L2 norms divided by this frame's largest norm.
  const bank=part("optimizer-preview");
  const probes=Array.from({length:6},(_,i)=>{
    const x=(i-2.5)*.90;
    shadow([x,-1.34,0],1.32,1.64,bank);
    box([.78,.18,.96],[x,-1.19,0],c.dark,bank);
    box([.615,.14,.76],[x,-1.031,0],steel,bank);
    const lamp=box([.48,.042,.012],[x,-1.21,.49],c.amber,bank);
    const bar=box([.46,1,.42],[x,0,0],c.mint,bank);
    const lid=box([.54,.04,.47],[x,0,0],c.white,bank);
    const trace=rod([x,-.95,-.36],[x,.96,-.36],.012,steel,bank);
    return {bar,lid,lamp,trace};
  });
  box([4.54,.021,.037],[0,-.54,.52],c.slate,bank);
  const arrow=group(bank);
  for(const sign of [-1,1]) rod([0,0,0],[.24,sign*.146,0],.05,c.amber,arrow);
  ball(.066,[0,0,0],c.white,arrow);
  box([.43,.065,.045],[.23,0,0],c.amber,arrow);
  function changes(f,p) {
    const stats=f.stats||[];
    // Clear the gradient scale before drawing update magnitudes.
    const growth=p<8.5 ? 1-smooth((p-8.22)/.28) : smooth((p-8.5)/.32);
    const update=p>=8.5, onlyHead=f.scope==="head";
    const lengths=probes.map((_,i)=>{
      const rows=stats.filter(a=>a.group===i+2&&a.enabled);
      return Math.hypot(...rows.map(a=>update?a.change:a.grad));
    });
    const peak=Math.max(1e-12,...lengths);
    place(bank,0,.06,0,smooth((p-7.19)/.35));
    probes.forEach(({bar,lid,lamp,trace},i)=>{
      const active=!onlyHead||i===5;
      const h=lengths[i]/peak*1.87;
      const rank=(5-i)*.046;
      const drawn=h*growth*smooth((p-7.46-rank)/.25);
      bar.visible=drawn>1e-6;
      bar.scale.y=Math.max(.0001,drawn);
      bar.position.y=-.948+drawn/2;
      lid.position.y=-.924+drawn;
      lamp.material.color.set(active?(update?c.mint:c.amber):c.slate);
      lid.material.color.set(active?c.white:c.slate);
      bar.material.color.set(update?c.mint:c.amber);
      trace.visible=active;
    });
    const backwards=clamp((p-7.46)/.48);
    arrow.position.set(mix(2.25,-2.25,backwards),-.54,.57);
    arrow.visible=p>=7.46&&p<=8.22&&!onlyHead;
  }

  // Four-to-eight tokens. The two heads process the same query positions
  // in parallel. The white rails identify the final query in each head.
  function heads(data,panels,k) {
    for(const i of [0,1]) panels[i](data[i],(i-.5)*1.68,.04,1.39,1.69,k,true,true);
  }
  const rowBus=bus("attention-in",4,steel);
  const fusionFlow=bus("attention-in-fused",8,steel);
  const relay=part("attention-links");
  for(const side of [-1,1]) {
    const x=side*.84;
    line([[-2.31,.87,-.07],[-2.31,1.1,-.37],[x,1.1,-.37],[x,.87,-.07]],steel,relay);
    line([[x,-.87,-.07],[x,-1.1,-.37],[2.31,-1.1,-.37],[2.31,-.87,-.07]],steel,relay);
  }

  shadow([0,-1.39,0],6.2,2.8);
  // Shift each output into the next input slot, then reveal the new block.
  const travel=u=>smooth((u-.035)/.56);
  const layer=(p,n)=>smooth((p-n+.68)/.43)*(1-smooth((p-n-.02)/.31));
  function render(f,p) {
    // Each displayed pose is defined by (frame, p), including reverse seeks.
    parts.forEach(o=>{o.visible=false;});
    if(p<2.44) patches(f,p);
    if(p<.7) {
      place(command,1.35,0,0,1-smooth(p/.68));
      block.material.color.set(f.color==="teal"?c.mint:c.amber);
      cursor.position.x=.64*(f.x+10)/40;
    }
    if(p>1.15&&p<2.55) {
      const size=layer(p,2);
      place(chip,-.72,0,0,size);
      patchBus(-2.09,.37,2.63,p-1,smooth((p-1.15)/.44)*(1-smooth((p-2)/.38)));
    }
    if(p>1.42&&p<3.56){
      const u=travel(p-2);
      patchMap(f.patches,mix(1.61,-2.31,u),0,mix(2.30,1.04,u),mix(2.56,1.70,u),
        smooth((p-1.42)/.46)*(1-smooth((p-3)/.33)));
    }
    for(const i of [3,6]) {
      const k=layer(p,i);
      if(k>.001) {
        const vis=i===3;
        heads(vis?f.visualAttn:f.fusionAttn,vis?visual:causal,k);
        place(relay,0,0,0,k);
        if(vis) rowBus(-1.91,-1.56,1.67,p-2,k);
        else fusionFlow(-1.91,-1.56,1.67,p-5,k);
      }
    }
    if(p>2.42&&p<4.58) {
      const u=travel(p-3);
      visionMap(f.vision,mix(2.31,-1.84,u),0,mix(1.04,1.74,u),1.7,
        smooth((p-2.42)/.46)*(1-smooth((p-4)/.33)));
    }
    if(p>3.32&&p<4.56) {
      const k=layer(p,4);
      place(chip,0,0,0,k);
      patchBus(-.96,.95,1.7,p-3,k);
    }
    if(p>3.42&&p<5.5) {
      const u=travel(p-4);
      translated(f.projected,mix(1.84,-1.66,u),.62*u,1.74,mix(1.7,1.21,u),
        smooth((p-3.42)/.46)*(1-smooth((p-5)/.33)));
    }
    if(p>4.32&&p<5.5) {
      added(f.tokens.slice(4),-1.66,-.62,1.74,1.21,layer(p,5));
      fusionBus(-.77,.31,2.48,p-4,layer(p,5));
    }
    if(p>4.42&&p<6.5) {
      const u=travel(p-5);
      mixed(f.fused,mix(1.55,-2.31,u),0,mix(2.26,1.04,u),mix(2.48,1.70,u),
        smooth((p-4.42)/.46)*(1-smooth((p-6)/.33)));
    }
    if(p>5.42&&p<6.6) {
      context(f.hidden,2.31,0,1.04,1.70,layer(p,6),false,true);
    }
    if(p>6.08&&p<7.5) {
      const u=travel(p-6);
      action([f.normalized||f.hidden[7]],mix(2.31,-2.15,u),-.75*(1-u),mix(1.04,1.40,u),.21,
        smooth((p-6.08)/.18)*(1-smooth((p-7)/.45)));
      const k=layer(p,7);
      place(engine,-1.12,0,0,k);
      outputBus(-1.46,-.91,0,p-6,k);
    }
    if(p>6.42&&p<7.68) {
      const k=smooth((p-6.42)/.46)*(1-smooth((p-7)/.40));
      place(decision,0,0,0,k);
      bins.forEach((bar,i)=>{
        const h=2.19*f.probs[i];
        bar.scale.y=Math.max(1e-6,h);
        bar.position.y=-1.1+h/2;
      });
    }
    if(p>7.19) changes(f,p);
  }

  const keys=[t("左移","Left"),t("保持","Hold"),t("右移","Right")];
  const signs=()=>[t("蓝正 · 橙负","Blue + / gold −"),t("激活值","Features"),c.white];
  function legend(f,n){
    tag.forEach(o=>{o.visible=false;});
    const teal=f.color==="teal",word=teal?t("青色","Teal"):t("橙色","Orange");
    const target=teal?c.mint:c.amber;
    if(n===0){
      caption(0,"RGB",-.92,1.48,c.white);
      caption(1,word,1.35,1.25,target);
      caption(2,"X = "+f.x+" mm",1.35,-1.07,c.blue);
      return [[t("图像","Image"),"8 × 8",c.blue],[t("指令","Pick"),word,target],["TCP X",f.x+" mm",c.white]];
    }
    if(n===1){
      caption(0,"4 × 4 × 3",0,1.76,c.white);
      return [[t("图块","Patches"),"4",c.blue],[t("每块像素","Pixels / tile"),"16",c.mint],[t("每块数值","Values / tile"),"48",c.white]];
    }
    if(n===2){
      caption(0,"4 × 48",-2.38,1.54,c.white);
      caption(1,"XW + b",-.72,1.54,c.blue);
      caption(2,"+ E → 4 × 8",1.61,1.54,c.mint);
      return [[t("图块投影","Projection"),"48 → 8",c.blue],[t("位置表","Positions"),"4 × 8",c.mint],signs()];
    }
    if(n===3||n===6){
      const vis=n===3;
      const a=vis?f.visualAttn:f.fusionAttn, last=vis?3:7;
      const focus=vis?"P4":"ACT";
      const best=i=>{
        const q=a[i][last],v=Math.max(...q),k=q.indexOf(v);
        return (k<4?"P"+(k+1):["S","pick",word,"ACT"][k-4])+" "+pct(v);
      };
      caption(0,"H1",-.84,1.44,c.mint);
      caption(1,"H2",.84,1.44,violet);
      caption(2,t("末行查询 ","Last query ")+focus,0,-1.40,c.white);
      return [["H1 · max",best(0),c.mint],["H2 · max",best(1),violet],
        [t("输出","Output"),vis?"4 × 8":"8 × 8",c.white]];
    }
    if(n===4){
      caption(0,t("视觉","Vision"),-1.84,1.16,c.blue);
      caption(1,t("投影","Project"),0,1.56,c.white);
      caption(2,t("对齐后","Projected"),1.84,1.16,c.mint);
      return [["W","8 × 8",c.blue],["b","8",c.mint],signs()];
    }
    if(n===5){
      caption(0,t("视觉 × 4","Vision × 4"),-1.66,1.53,c.blue);
      caption(1,t("状态 + 3 词元","State + 3 tokens"),-1.66,-1.56,violet);
      caption(2,"+ E → 8 × 8",1.55,1.52,c.mint);
      return [[t("视觉","Vision"),"4",c.blue],[t("状态","State"),"1",c.amber],["pick · "+word+" · ACT","3",violet]];
    }
    if(n===7){
      const predicted=f.probs.indexOf(Math.max(...f.probs));
      caption(0,"ACT · LN",-2.05,.46,c.white);
      caption(1,"8 → 3",-1.19,-1.13,c.blue);
      caption(2,t("预测 ","Argmax ")+keys[predicted],.65,1.41,barColors[predicted]);
      return keys.map((name,i)=>[name,pct(f.probs[i]),barColors[i]]);
    }
    const head=f.scope==="head";
    const loss=Number.isFinite(f.logits?.[0])?
      Math.log(f.logits.reduce((s,x)=>s+Math.exp(x-Math.max(...f.logits)),0))+
        Math.max(...f.logits)-f.logits[f.label] : -Math.log(f.probs[f.label]);
    caption(0,t("图块投影","Patch"),-2.25,1.33,head?steel:c.blue);
    caption(1,n===8?t("← 反向传播","← Backprop"):t("更新预览","Preview"),0,1.48,n===8?c.amber:c.mint);
    caption(2,t("动作头","Head"),2.25,1.33,c.white);
    return n===8?
      [[t("示范标签","Label"),keys[f.label],c.white],[t("单例损失","Example CE"),number(loss),c.amber],
        [t("批梯度范数","Batch ‖g‖"),number(f.gradNorm),c.blue]]:
      [[t("当前步","Current step"),String(f.step),c.white],[t("可更新参数","Trainable"),String(f.active??(head?27:t("全部","All"))),c.blue],
        [t("拟更新范数","Proposed ‖Δθ‖"),number(f.updateNorm),c.mint]];
  }
  return {radius:2.08,yaw:.28,pitch:.275,floor:-1.41,
    update(frame) {
      const p=Math.max(0,Math.min(9,frame.p));
      render(frame,p);
      return legend(frame,Math.round(p));
    }
  };
}
