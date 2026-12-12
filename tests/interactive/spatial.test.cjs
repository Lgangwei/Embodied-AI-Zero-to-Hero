const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "../../docs");
const {ids} = require("../../docs/javascripts/step-scenes.js");
const {pathToFileURL} = require("node:url");
const load = name => import(pathToFileURL(path.join(root, "javascripts/spatial", name+".js")).href);

test("all 16 scenes rewind to the same geometry, labels and measurements in either language", async () => {
  const {makeKit, disposeScene} = await load("kit");
  const builds = await Promise.all(["grasp","maths","mechanisms","motion"].map(async name=>(await load(name))[name]));
  const expected = {
    "scan-grasp":"60 mm", "numpy-axis-semantics":"[1, 2]", "optimization-gradient-step":"2.625",
    "kinematics-planar-fk":"(-0.7, 1) m", "estimate-kalman-gain":"1.24 m",
    "episode-causal-alignment":"100 ms", "nn-chain-rule":"0.024009", "transformer-scaled-softmax":"7.311",
    "rl-bellman-bootstrap":"3.5", "action-chunk-horizon":"200 ms", "vla-action-decoding-contract":"0.25 m",
    "world-one-step-rollout":"+0.3", "world-mpc":"1.05", "dex-filter-lag":"0.512 rad",
    "locomotion-capture-point":"0.15 m", "metric-success-efficiency":"0.75"
  };
  assert.deepEqual(new Set([...ids,"scan-grasp"]),new Set(Object.keys(expected)));
  for (const lang of [0,1]) for(const [id,result] of Object.entries(expected)) {
    const kit=makeKit((...options)=>options[lang]);
    const scenes=builds.map(fn=>fn(id,kit)).filter(Boolean);
    assert.equal(scenes.length,1,id);
    const [scene]=scenes;
    assert.ok(scene.radius>0 && Number.isFinite(scene.yaw+scene.pitch));
    function snapshot(p) {
      const readings=scene.update(p);
      assert.doesNotMatch(JSON.stringify(readings),/NaN|Infinity|undefined/);
      if(p===2) assert.ok(JSON.stringify(readings).includes(result),id);
      kit.root.updateMatrixWorld(true);
      const matrices=[];
      kit.root.traverseVisible(o=>{
        assert.ok(o.matrixWorld.elements.every(Number.isFinite),id);
        matrices.push(o.matrixWorld.toArray());
      });
      return {readings,matrices,tags:kit.labels.map(x=>[x.text,x.visible])};
    }
    const progress=[0,.13,.56,.75,1,1.39,1.5,1.85,2];
    const snapshots=progress.map(snapshot);
    // Backprop returns to the output node after a finite-difference pass.
    const initial=JSON.stringify(snapshots[0].matrices);
    assert.ok(snapshots.some(s=>JSON.stringify(s.matrices)!==initial),id);
    for(let n=progress.length-1;n>=0;n--) assert.deepEqual(snapshot(progress[n]),snapshots[n],id);
    disposeScene(kit.root);
  }
});

test("the known cube is distinct from a depth observation and cannot lift before closure", async () => {
  const {graspPose} = await load("grasp");
  assert.equal(graspPose(0).count,5*5);
  assert.equal(graspPose(.56).count,5**3-3**3);
  assert.equal(graspPose(1).triangles,12);
  for(let i=0;i<=2000;i++) {
    const {aperture,lift,contact,drop}=graspPose(i/1000);
    assert.ok(aperture>=1 && aperture<=1.8);
    assert.equal(contact,i>=1500);
    if(!contact) assert.equal(lift,0);
    else { assert.equal(drop,0); assert.equal(aperture,1); }
  }
  assert.equal(graspPose(1.5).lift,0);
  assert.equal(graspPose(2).lift,.6);
  for (const suffix of ["","-en"]) {
    const src=fs.readFileSync(path.join(root,"step-lab"+suffix+".md"),"utf8");
    for(const id of ["scan-grasp",...ids]) assert.ok(src.includes('id="'+id+'"'),id);
  }
});
