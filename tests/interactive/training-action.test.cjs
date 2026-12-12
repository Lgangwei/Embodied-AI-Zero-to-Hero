const test=require("node:test");
const assert=require("node:assert/strict");
const policy=import("../../docs/javascripts/spatial/training-policy.js");
const armLib=import("../../docs/javascripts/spatial/training-arm.js");
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+" vs "+expected);

test("score and regression updates match the worked lesson, including exact boundaries",async()=>{
  const {updates,rollout,pose}=await policy;
  const [pre,mid,post]=updates;
  close(pre.prob,.6224593312);
  close(pre.nextLoss,.4740769842);
  close(mid.loss,.2); close(mid.gradient,-.6); close(mid.nextLoss,.02);
  close(post.before,mid.after); close(post.loss,.08); close(post.after,1);
  const run=rollout();
  for(const [n,change] of updates.entries()){
    const before=pose(run,n+.54),after=pose(run,n+.55);
    assert.ok(!before.updated && after.updated);
    if(n===0) assert.ok(!before.highlight && after.highlight);
    else { close(before.weight,change.before);close(after.weight,change.after); }
  }
});

test("fixed examples of direct prediction, deterministic diffusion and flow end at the same estimate",async()=>{
  const {generate,rollout,pose}=await policy;
  const estimate=[.5,.5];
  assert.deepEqual(generate("act",estimate).map(x=>x.sample),[estimate]);
  for(const [method,first] of Object.entries({dp:[-.545,-.306,.050],flow:[-.475,-.15,.175]})){
    const run=rollout({method});
    const rows=generate(method,estimate);
    assert.equal(rows.length,5);
    rows.forEach(({sample},i)=>{
      if(i>0 && i<4) assert.equal(+sample[0].toFixed(3),first[i-1]);
      const f=pose(run,3+i/5);
      assert.equal(f.iteration,i);
      assert.equal(f.x,-70);
      assert.equal(f.planX,null);
    });
    close(rows.at(-1).sample[0],.5);close(rows.at(-1).sample[1],.5);
  }
});

test("feedback changes a queued command without updating weights",async()=>{
  const {rollout,pose}=await policy;
  const mid=rollout({checkpoint:"mid"}),open=rollout({closed:false}),closed=rollout();
  assert.deepEqual([mid.error,open.error,closed.error],[40,30,0]);
  assert.deepEqual([mid.dx2,open.dx2,closed.dx2],[60,50,80]);
  assert.equal(rollout({shift:-30}).dx2,20);
  assert.equal(open.correction,null);
  for(const run of [mid,open,closed]) {
    for(let i=300;i<=1100;i++) assert.equal(pose(run,i/100).weight,run.w);
    assert.equal(pose(run,11).held,run===closed);
  }
});

test("all 36 scenarios drive the same physical TCP, pad faces and block shown in the readouts",async()=>{
  const {makeKit,disposeScene}=await import("../../docs/javascripts/spatial/kit.js");
  const {trainingArm,trainingIK,trainingFK}=await armLib;
  const {methods,rollout,pose}=await policy;
  const kit=makeKit(zh=>zh), model=trainingArm("training-action",kit);
  const lookup=name=>kit.root.getObjectByName(name);
  const table=lookup("table-frame");
  const xyz=name=>table.worldToLocal(lookup(name).getWorldPosition(new kit.T.Vector3()));
  for(const method of methods) for(const checkpoint of ["mid","post"])
    for(const shift of [-30,0,30]) for(const closed of [false,true]){
      const run=rollout({method,checkpoint,shift,closed});
      for(let i=110;i>=0;i--){
        const frame=pose(run,i/10);
        model.update(frame);
        const [x,y]=trainingFK(trainingIK(frame.x,frame.y));
        close(x,frame.x); close(y,frame.y);
        const centre=xyz("tcp"),block=xyz("block");
        close(centre.x,x); close(centre.y,y);
        close(xyz("left-pad").x,x-frame.gap/2);close(xyz("right-pad").x,x+frame.gap/2);
        close(block.x,frame.blockX);close(block.y,frame.blockY);
        if(frame.held) { close(x,block.x);close(y,block.y);close(frame.gap,50); }
        if(i<40) close(x,-70);
        if(i>=60&&i<=70) close(x,run.afterFirst);
        if(!frame.aligned) { close(frame.y,115);close(frame.gap,90); }
      }
    }
  assert.throws(()=>trainingIK(1000,1000),RangeError);
  disposeScene(kit.root);
});
