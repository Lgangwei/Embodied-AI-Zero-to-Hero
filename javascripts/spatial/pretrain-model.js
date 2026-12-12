/* A small, real classifier for the lesson. No framework, pretrained weights or
   remote data. Each forward pass records vector-Jacobian products in a tape. */
export const actions = [-40, 0, 40];
export const defaults = {lr:0.003, scope:"all"};
const row=(a,i,d=8)=>Array.from(a.subarray(i*d,(i+1)*d));
const rows=(a,d=8)=>Array.from({length:a.length/d},(_,i)=>row(a,i,d));
const square=x=>x*x;
const zeros=n=>new Float64Array(n);
const argmax=x=>x.indexOf(Math.max(...x));

// Each synthetic scene appears with both commands and all three arm states.
// Validation changes the palette and background, keeping the geometry fixed.
export function makeSample({color="teal",x=-10,tealLeft=false,lower=false,validation=false}={}) {
  if(![-50,-10,30].includes(x)||!["teal","orange"].includes(color)) throw new RangeError("Unknown input");
  const palette=validation?[[.15,.76,.68],[.94,.47,.16],[.12,.18,.24]]:
    [[.05,.85,.75],[1,.55,.08],[.04,.09,.16]];
  const image=[], flat=zeros(192);
  for(let y=0;y<8;y++) for(let u=0;u<8;u++){
    const occupied=(y>=4)===lower && y%4<3 && u%4<3;
    const rgb=palette[occupied?((u<4)===tealLeft?0:1):2];
    image.push(...rgb);
    const patch=Math.floor(y/4)*2+Math.floor(u/4);
    flat.set(rgb,48*patch+12*(y%4)+3*(u%4));
  }
  const goal=(color==="teal")===tealLeft?-50:30;
  return {color,x,image,flat,goal,tealLeft,lower,validation,
    label:1+Math.sign(goal-x), prompt:[0,color==="teal"?1:2,3],state:[(x+10)/40,1]};
}
function collection(validation) {
  const samples=[];
  for(const tealLeft of [false,true]) for(const lower of [false,true])
    for(const color of ["teal","orange"]) for(const x of [-50,-10,30])
      samples.push(makeSample({color,x,tealLeft,lower,validation}));
  return samples;
}
export const trainSet=collection(false),validationSet=collection(true);

function tensor(n,data) {
  return {v:data||zeros(n),d:zeros(n)};
}
function softmax(a,start,n,out) {
  let hi=-Infinity,sum=0;
  for(let i=start;i<start+n;i++) hi=Math.max(hi,a[i]);
  for(let i=start;i<start+n;i++) sum+=(out[i]=Math.exp(a[i]-hi));
  for(let i=start;i<start+n;i++) out[i]/=sum;
  return hi+Math.log(sum);
}

export function network(seed=41) {
  const params={};
  function weight(name,group,r,c,init="random") {
    const a=tensor(r*c);
    Object.assign(a,{name,group,r,c,m:zeros(r*c),s:zeros(r*c),decay:name.endsWith(".W")});
    const range=Math.sqrt(6/(r+c));
    for(let i=0;i<r*c;i++) {
      if(init==="random") {
        seed=(Math.imul(1664525,seed)+1013904223)>>>0;
        a.v[i]=(2*seed/4294967296-1)*range;
      } else a.v[i]=init;
    }
    params[name]=a;
  }
  const dense=(name,g,a,b)=>{weight(name+".W",g,a,b); weight(name+".b",g,1,b,0);};
  const norm=(name,g)=>{weight(name+".gain",g,1,8,1);weight(name+".bias",g,1,8,0);};
  function block(name,g) {
    norm(name+".ln1",g);
    for(const k of ["Q","K","V","O"])dense(name+"."+k,g,8,8);
    norm(name+".ln2",g);
    dense(name+".up",g,8,16);
    dense(name+".down",g,16,8);
  }
  dense("patch",2,48,8);
  weight("vision.pos",2,4,8);
  block("vision",3);
  dense("bridge",4,8,8);
  dense("state",5,2,8);
  weight("vocab",5,4,8);
  weight("fusion.pos",5,8,8);
  block("fusion",6);
  norm("readout",7);
  dense("head",7,8,3);
  return {params,step:0};
}

export function forward(net,sample,{backward=0,inspect=false}={}) {
  const P=net.params,tape=[];
  const record=f=>{if(backward)tape.push(f);};
  function linear(x,name) {
    const w=P[name+".W"],b=P[name+".b"],a=w.r,c=w.c,n=x.v.length/a;
    const y=tensor(n*c);
    for(let i=0;i<n;i++)for(let j=0;j<c;j++){
      let v=b.v[j];
      for(let k=0;k<a;k++)v+=x.v[i*a+k]*w.v[k*c+j];
      y.v[i*c+j]=v;
    }
    record(()=>{
      for(let i=0;i<n;i++)for(let j=0;j<c;j++) {
        const g=y.d[i*c+j];
        b.d[j]+=g;
        for(let k=0;k<a;k++) {
          x.d[i*a+k]+=w.v[k*c+j]*g;
          w.d[k*c+j]+=x.v[i*a+k]*g;
        }
      }
    });
    return y;
  }
  function add(a,b) {
    const y=tensor(a.v.length);
    for(let i=0;i<y.v.length;i++)y.v[i]=a.v[i]+b.v[i];
    record(()=>{for(let i=0;i<y.v.length;i++){a.d[i]+=y.d[i];b.d[i]+=y.d[i];}});
    return y;
  }
  function ln(x,name) {
    const gain=P[name+".gain"],bias=P[name+".bias"];
    const n=x.v.length,y=tensor(n),z=zeros(n),inverse=zeros(n/8);
    for(let i=0;i<n;i+=8) {
      let mean=0,variance=0;
      for(let j=0;j<8;j++)mean+=x.v[i+j]/8;
      for(let j=0;j<8;j++)variance+=square(x.v[i+j]-mean)/8;
      const inv=inverse[i/8]=1/Math.sqrt(variance+1e-5);
      for(let j=0;j<8;j++) {
        z[i+j]=(x.v[i+j]-mean)*inv;
        y.v[i+j]=gain.v[j]*z[i+j]+bias.v[j];
      }
    }
    record(()=>{
      for(let i=0;i<n;i+=8){
        let mean=0,dot=0;
        for(let j=0;j<8;j++){
          const g=y.d[i+j]*gain.v[j];
          mean+=g/8;dot+=g*z[i+j]/8;
          gain.d[j]+=y.d[i+j]*z[i+j];bias.d[j]+=y.d[i+j];
        }
        for(let j=0;j<8;j++)x.d[i+j]+=inverse[i/8]*(y.d[i+j]*gain.v[j]-mean-z[i+j]*dot);
      }
    });
    return y;
  }
  function gelu(x) {
    const n=x.v.length,y=tensor(n),d=zeros(n);
    for(let i=0;i<n;i++){
      const v=x.v[i],a=Math.sqrt(2/Math.PI),b=.044715;
      const h=Math.tanh(a*(v+b*v**3));
      y.v[i]=.5*v*(1+h);
      d[i]=.5*(1+h)+.5*v*(1-h*h)*a*(1+3*b*v*v);
    }
    record(()=>{for(let i=0;i<n;i++)x.d[i]+=y.d[i]*d[i];});
    return y;
  }
  function block(x,name,causal) {
    const n=x.v.length/8,l=ln(x,name+".ln1");
    const q=linear(l,name+".Q"),k=linear(l,name+".K"),v=linear(l,name+".V");
    const prob=zeros(n*n*2),scores=zeros(prob.length),mix=tensor(n*8);
    for(let h=0;h<2;h++)for(let i=0;i<n;i++) {
      const offset=(h*n+i)*n, valid=causal?i+1:n;
      for(let j=0;j<valid;j++)for(let d=h*4;d<h*4+4;d++)
        scores[offset+j]+=q.v[i*8+d]*k.v[j*8+d]/2;
      softmax(scores,offset,valid,prob);
      for(let j=0;j<valid;j++)for(let d=h*4;d<h*4+4;d++)
        mix.v[i*8+d]+=prob[offset+j]*v.v[j*8+d];
    }
    record(()=>{
      const dp=zeros(n);
      for(let h=0;h<2;h++)for(let i=0;i<n;i++) {
        const offset=(h*n+i)*n,valid=causal?i+1:n;
        let dot=0;
        for(let j=0;j<valid;j++){
          dp[j]=0;
          for(let d=h*4;d<h*4+4;d++){
            dp[j]+=mix.d[i*8+d]*v.v[j*8+d];
            v.d[j*8+d]+=prob[offset+j]*mix.d[i*8+d];
          }
          dot+=dp[j]*prob[offset+j];
        }
        for(let j=0;j<valid;j++) {
          const ds=prob[offset+j]*(dp[j]-dot)/2;
          for(let d=h*4;d<h*4+4;d++) {
            q.d[i*8+d]+=ds*k.v[j*8+d];
            k.d[j*8+d]+=ds*q.v[i*8+d];
          }
        }
      }
    });
    const y=add(x,linear(mix,name+".O"));
    const out=add(y,linear(gelu(linear(ln(y,name+".ln2"),name+".up")),name+".down"));
    const attn=inspect?[rows(prob.subarray(0,n*n),n),rows(prob.subarray(n*n),n)]:null;
    return {out,attn,q,k,v,mix};
  }
  const patches=add(linear(tensor(192,sample.flat),"patch"),P["vision.pos"]);
  const vis=block(patches,"vision",false);
  const proj=linear(vis.out,"bridge"),state=linear(tensor(2,sample.state),"state");
  const tokens=tensor(64);
  tokens.v.set(proj.v);
  tokens.v.set(state.v,32);
  sample.prompt.forEach((id,i)=>tokens.v.set(P.vocab.v.subarray(id*8,id*8+8),40+i*8));
  record(()=>{
    for(let i=0;i<32;i++)proj.d[i]+=tokens.d[i];
    for(let i=0;i<8;i++)state.d[i]+=tokens.d[32+i];
    sample.prompt.forEach((id,i)=>{
      for(let j=0;j<8;j++)P.vocab.d[id*8+j]+=tokens.d[40+i*8+j];
    });
  });
  const fused=add(tokens,P["fusion.pos"]),fusion=block(fused,"fusion",true);
  const last=tensor(8,fusion.out.v.subarray(56));
  record(()=>fusion.out.d.set(last.d,56));
  const normalized=ln(last,"readout"),head=linear(normalized,"head");
  const probs=zeros(3);
  const loss=softmax(head.v,0,3,probs)-head.v[sample.label];
  const result={loss,choice:argmax(probs)};
  if(backward){
    for(let i=0;i<3;i++)head.d[i]=backward*(probs[i]-Number(sample.label===i));
    for(let i=tape.length-1;i>=0;i--)tape[i]();
  }
  if(!inspect) return result;
  return {...sample,...result,patches:rows(patches.v),vision:rows(vis.out.v),projected:rows(proj.v),
    tokens:rows(tokens.v),fused:rows(fused.v),hidden:rows(fusion.out.v),attention:fusion.attn.map(h=>h[7]),
    visualAttn:vis.attn,fusionAttn:fusion.attn,logits:Array.from(head.v),probs:Array.from(probs),
    normalized:Array.from(normalized.v),q:rows(fusion.q.v),k:rows(fusion.k.v),v:rows(fusion.v.v),
    mix:rows(fusion.mix.v)};
}

export function evaluate(net,data) {
  let loss=0,correct=0;
  const count=[0,0,0],hits=[0,0,0];
  for(const s of data) {
    const a=forward(net,s);
    loss+=a.loss;
    count[s.label]++;
    if(a.choice===s.label) {correct++;hits[s.label]++;}
  }
  return {loss:loss/data.length,correct,n:data.length,count,hits};
}

// A preview computes the exact proposed update, but leaves weights and optimizer
// moments untouched. Freezing includes both gradient and decay paths.
export function train(net,{scope=defaults.scope,lr=defaults.lr}={},apply=false,data=trainSet) {
  if(!["head","all"].includes(scope)||!(lr>0&&lr<=.1)||!data.length)throw new RangeError("Invalid training config");
  const params=Object.values(net.params);
  for(const w of params) w.d.fill(0);
  let correct=0,loss=0;
  for(const s of data){
    const a=forward(net,s,{backward:1/data.length});
    loss+=a.loss/data.length;
    correct+=Number(a.choice===s.label);
  }
  const stats=[],step=net.step+1;
  let norm2=0,movement=0,total=0,active=0;
  for(const w of params){
    const enabled=scope==="all"||w.name.startsWith("head.");
    let grad2=0,update2=0;
    const weight0=w.v[0],grad0=w.d[0];
    let change0=0;
    const changes=zeros(w.v.length);
    for(let i=0;i<w.v.length;i++){
      const g=w.d[i];
      grad2+=g*g;
      if(!enabled) continue;
      const m=.9*w.m[i]+.1*g;
      const s=.999*w.s[i]+.001*g*g;
      const direction=(m/(1-.9**step))/(Math.sqrt(s/(1-.999**step))+1e-8);
      const delta=-lr*(direction+(w.decay ? .01*w.v[i]:0));
      if(!i)change0=delta;
      changes[i]=delta;
      update2+=delta*delta;
      if(apply){w.v[i]+=delta;w.m[i]=m;w.s[i]=s;}
    }
    if(enabled){norm2+=grad2;active+=w.v.length;}
    movement+=update2;total+=w.v.length;
    stats.push({name:w.name,group:w.group,r:w.r,c:w.c,enabled,grad:Math.sqrt(grad2),change:Math.sqrt(update2),
      weight0,grad0,change0,changes});
  }
  if(apply) net.step++;
  return {stats,step:net.step,total,active,scope,loss,correct,gradNorm:Math.sqrt(norm2),updateNorm:Math.sqrt(movement)};
}

// Transfer to a controller whose positive X command points left. The goal and
// inputs stay physical. Only the command code changes. Train on upper-row scenes.
export function transfer(source,seed) {
  const recode=s=>({...s,label:2-s.label});
  const data=trainSet.filter(s=>!s.lower).map(recode);
  const held=validationSet.map(recode);
  const lower=held.filter(s=>s.lower);
  const cold=network(seed),warm=network(seed);
  const initial=network(seed+1);
  for(const k of Object.keys(source.params)){
    // Matched fresh readouts and moments. Never mutate the source checkpoint.
    if(k.startsWith("head.")){
      for(const model of [warm,cold])model.params[k].v.set(initial.params[k].v);
    }else warm.params[k].v.set(source.params[k].v);
  }
  function run(model){
    const score=()=>({step:model.step,train:evaluate(model,data),val:evaluate(model,held),lower:evaluate(model,lower)});
    return {
      score,
      advance(steps){
        for(let i=0;i<steps;i++)train(model,{scope:"head",lr:.01},true,data);
        return score();
      }
    };
  }
  return {warm:run(warm),cold:run(cold)};
}
