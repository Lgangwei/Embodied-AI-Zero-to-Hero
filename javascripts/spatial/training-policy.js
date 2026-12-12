/* Deterministic teaching model. No model weights or hardware are loaded.
   One scalar parameter predicts a normalized displacement; the renderer receives
   only decoded commands. A generation iterate is never used as a tool pose. */
export const duration=11;
const clamp=n=>Math.min(1,Math.max(0,n));
const ease=n=>{const a=clamp(n);return a*a*(3-2*a);};
const lerp=(a,b,u)=>a+(b-a)*ease(u);
const rounded=n=>Math.round(n*1e10)/1e10;
export const scale=100; // mm per unit
export const methods=["act","dp","flow"];
export const initial={method:"flow",checkpoint:"post",closed:true,shift:30};
const logistic=z=>1/(1+Math.exp(-z));

function regression(w,labels) {
  const mean=f=>labels.reduce((sum,y)=>sum+f(y),0)/labels.length;
  const loss=v=>mean(y=>(v-y)**2/2);
  const gradient=mean(y=>w-y);
  const next=rounded(w-gradient); // learning rate = 1, normalized training input = 1
  return {before:w,after:next,gradient,loss:loss(w),nextLoss:loss(next)};
}
const phi=0, gradient=logistic(phi)-1, learned=phi-gradient;
const pre={before:phi,after:learned,gradient,prob:logistic(learned),
  loss:-Math.log(logistic(phi)),nextLoss:-Math.log(logistic(learned))};
const mid=regression(0,[.4,.8]);
const post=regression(mid.after,[1]);
export const updates=[pre,mid,post];

// The example compares parameterizations with an identical conditional estimate.
// No future demonstration is available. For the DDIM-style calculation we set
// eta=0 and estimate epsilon from the current sample and the toy clean estimate.
export function generate(method,estimate) {
  if(!methods.includes(method)) throw new RangeError("Unknown action head");
  if(method==="act") return [{sample:estimate.slice(),iteration:1}];
  let sample=[-.8,.6].slice(0,estimate.length);
  const rows=[{sample,iteration:0}];
  const alpha=[.04,.25,.49,.81,1];
  for(let k=0;k<4;k++) {
    const t=k/4,a=alpha[k],b=alpha[k+1];
    const prediction=sample.map((x,i)=>method==="flow"
      ? (estimate[i]-x)/(1-t)
      : (x-Math.sqrt(a)*estimate[i])/Math.sqrt(1-a));
    sample=sample.map((x,i)=>method==="flow"
      ? x+.25*prediction[i]
      : Math.sqrt(b)*estimate[i]+Math.sqrt(1-b)*prediction[i]);
    rows.push({sample,prediction,iteration:k+1});
  }
  return rows;
}

export function rollout(options={}) {
  const {method,checkpoint,closed,shift}={...initial,...options};
  if(!["mid","post"].includes(checkpoint)||![0,30,-30].includes(shift))
    throw new RangeError("Unsupported checkpoint or displacement");
  const w=checkpoint==="mid"?mid.after:post.after;
  const start=-70;
  const candidates=[{x:30,score:pre.prob},{x:-111,score:1-pre.prob}];
  const target=candidates.reduce((a,b)=>a.score>b.score?a:b).x;
  const plan=(x,goal,steps)=>{
    const d=(goal-x)/scale;
    // A deliberately simple two-slot planner splits the horizontal displacement.
    const estimate=Array(steps).fill(w*d/steps);
    const rows=generate(method,estimate);
    const mm=rows.at(-1).sample.map(u=>rounded(u*scale));
    return {rows,mm,estimate};
  };
  const first=plan(start,target,2);
  const afterFirst=start+first.mm[0];
  const shifted=target+shift;
  const correction=closed?plan(afterFirst,shifted,1):null;
  const dx2=closed?correction.mm[0]:first.mm[1];
  const finish=rounded(afterFirst+dx2);
  return {method,checkpoint,closed,shift,w,start,target,shifted,first,afterFirst,
    intended:start+first.mm[0]+first.mm[1],correction,dx2,finish,error:rounded(shifted-finish)};
}

// Eleven narrative intervals, not seconds. The training steps are discrete.
// Between control targets an ideal tracking controller provides smooth motion.
export function pose(run,time) {
  const p=Math.max(0,Math.min(duration,time));
  const section=Math.min(10,Math.floor(p));
  const {start,target,shifted,first,afterFirst,correction,finish,closed}=run;
  const aligned=Math.abs(run.error)<1e-8;
  const code=section<3?["pre","mid","post"][section]:
    (["generate","first","shift",closed?"feedback":"open","second",
      aligned?"lower":"miss","close","lift"])[section-3];
  const phase=p>=8&&!aligned?"miss":code;
  const x=p<5?lerp(start,afterFirst,p-4):lerp(afterFirst,finish,p-7);
  const blockX=lerp(target,shifted,p-5);
  const lift=aligned?85*ease(p-10):0;
  const y=aligned?lerp(115,25,p-8)+lift:115;
  const gap=aligned?lerp(90,50,p-9):90;
  const blockY=25+lift;
  const planX=p<4?null:p<7?run.intended:finish;
  const updated=p>=section+.55;
  const weight=p<1?null:p<1.55?0:p<2.55?mid.after:p<3?post.after:run.w;
  const batch=p>=6 && closed?correction:first;
  const offset=p>=6&&closed?6:3;
  const local=clamp(p-offset);
  const iteration=Math.min(batch.rows.length-1,Math.floor(local*batch.rows.length+1e-9));
  return {p,phase,section,updated,weight,highlight:p>=.55&&pre.prob>.5,
    x,y,gap,blockX,blockY,held:p>=10&&aligned,planX,
    aligned,batch,row:batch.rows[iteration],iteration,
    pending:(phase==="generate"||phase==="feedback"),error:rounded(blockX-x)};
}
