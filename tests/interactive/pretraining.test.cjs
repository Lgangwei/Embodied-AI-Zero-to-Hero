const test = require("node:test");
const assert = require("node:assert/strict");
const model = import("../../docs/javascripts/spatial/pretrain-model.js");

function close(actual, expected, tolerance = 1e-10, label = "") {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} vs ${expected}`);
}

test("45 parameter tensors match the lesson's layer shapes and 1,859 scalar weights", async () => {
  const {network, train} = await model;
  const net = network();
  const shapes = {
    "patch.W":[48,8], "patch.b":[1,8], "vision.pos":[4,8],
    "bridge.W":[8,8], "bridge.b":[1,8], "state.W":[2,8], "state.b":[1,8],
    vocab:[4,8], "fusion.pos":[8,8], "readout.gain":[1,8], "readout.bias":[1,8],
    "head.W":[8,3], "head.b":[1,3]
  };
  for (const block of ["vision","fusion"]) {
    for (const layer of ["ln1","ln2"]) {
      shapes[`${block}.${layer}.gain`] = [1,8];
      shapes[`${block}.${layer}.bias`] = [1,8];
    }
    for (const [layer, width] of Object.entries({Q:8,K:8,V:8,O:8,up:16,down:8})) {
      shapes[`${block}.${layer}.W`] = [layer === "down" ? 16 : 8, width];
      shapes[`${block}.${layer}.b`] = [1,width];
    }
  }
  assert.equal(Object.keys(net.params).length, 45);
  const sizes = {};
  for (const [name,[r,c]] of Object.entries(shapes)) {
    const w = net.params[name];
    assert.deepEqual([w.name,w.r,w.c], [name,r,c]);
    for (const key of ["v","d","m","s"]) assert.equal(w[key].length, r*c, name);
    sizes[w.group] = (sizes[w.group] || 0) + r*c;
  }
  assert.deepEqual(sizes, {2:424,3:600,4:72,5:120,6:600,7:43});
  for (const [scope, active] of [["all",1859],["head",27]]) {
    const preview = train(net,{scope});
    assert.equal(preview.stats.length, 45);
    assert.equal(preview.total, 1859);
    assert.equal(preview.active, active);
  }
});

test("command, scene, arm state and validation palette change independently", async () => {
  const {actions, trainSet, validationSet, makeSample, network, forward} = await model;
  assert.deepEqual(actions, [-40,0,40]);
  for (const data of [trainSet,validationSet]) {
    const keys = new Set();
    const counts = [0,0,0];
    for (const s of data) {
      keys.add([s.color,s.x,s.tealLeft,s.lower].join("/"));
      assert.equal(s.validation, data === validationSet);
      assert.equal(s.goal, (s.color === "teal") === s.tealLeft ? -50 : 30);
      assert.equal(actions[s.label], Math.sign(s.goal - s.x)*40);
      counts[s.label]++;
    }
    assert.equal(keys.size, 24);
    assert.deepEqual(counts, [8,8,8]);
  }
  const net = network();
  const inspect = opts => forward(net, makeSample(opts), {inspect:true});
  const base = inspect({}), orange = inspect({color:"orange"}), moved = inspect({x:30});
  assert.deepEqual([base.goal,base.label,orange.goal,orange.label,moved.label], [30,2,-50,0,1]);
  assert.deepEqual(base.prompt, [0,1,3]);
  assert.deepEqual(orange.prompt, [0,2,3]);
  assert.deepEqual(base.state, [0,1]);
  assert.deepEqual(moved.state, [1,1]);
  for (const [other,position] of [[orange,6],[moved,4]]) {
    assert.deepEqual(other.image, base.image);
    assert.deepEqual(other.patches, base.patches);
    for (let i=0;i<8;i++) {
      if (i === position) assert.notDeepEqual(other.tokens[i], base.tokens[i]);
      else assert.deepEqual(other.tokens[i], base.tokens[i]);
    }
    assert.deepEqual(other.hidden.slice(0,position), base.hidden.slice(0,position));
    assert.notDeepEqual(other.logits, base.logits);
  }
  const swapped = makeSample({tealLeft:true}), lower = makeSample({lower:true});
  assert.equal(swapped.label, 0);
  assert.deepEqual(swapped.flat.slice(0,48), base.flat.slice(48,96));
  assert.deepEqual(lower.flat.slice(96), base.flat.slice(0,96));
  const heldOut = makeSample({validation:true});
  assert.notDeepEqual(heldOut.image, base.image);
  assert.equal(heldOut.label, base.label);
  assert.deepEqual(heldOut.prompt, base.prompt);
  assert.deepEqual(heldOut.state, base.state);
});

test("vision heads attend to every patch and both fusion heads obey the causal mask", async () => {
  const {forward, network, makeSample} = await model;
  const a = forward(network(), makeSample(), {inspect:true});
  for (const [heads,n,causal] of [[a.visualAttn,4,false],[a.fusionAttn,8,true]]) {
    assert.equal(heads.length, 2);
    for (const matrix of heads) {
      assert.equal(matrix.length, n);
      for (const [i,row] of matrix.entries()) {
        assert.equal(row.length, n);
        close(row.reduce((sum,p) => sum+p,0), 1);
        for (const [j,p] of row.entries()) {
          if (causal && j > i) assert.equal(p, 0);
          else assert.ok(p > 0);
        }
      }
    }
  }
  assert.deepEqual(a.attention, a.fusionAttn.map(head => head[7]));
  close(a.probs.reduce((sum,p) => sum+p,0), 1);
  close(a.loss, -Math.log(a.probs[a.label]));
});

test("one central difference per tensor matches the gradient of mean training loss", async () => {
  const {network, train, trainSet, forward} = await model;
  const net = network(), h = 1e-5;
  const meanLoss = () => trainSet.reduce((sum,s) => sum + forward(net,s).loss, 0) / trainSet.length;
  const preview = train(net,{scope:"all"});
  close(preview.loss, meanLoss());
  const params = Object.values(net.params);
  assert.equal(params.length, 45);
  for (const {name,v,d} of params) {
    assert.ok(d.every(Number.isFinite), name);
    const i = d.reduce((best,g,k) => Math.abs(g) > Math.abs(d[best]) ? k : best, 0);
    const original = v[i];
    v[i] = original + h;
    const plus = meanLoss();
    v[i] = original - h;
    const minus = meanLoss();
    v[i] = original;
    close((plus-minus)/(2*h), d[i], 1e-6, `${name}[${i}]`);
  }
});

test("preview leaves weights and AdamW moments intact and predicts the applied step", async () => {
  const {network, train} = await model;
  for (const scope of ["head","all"]) {
    const net = network();
    train(net,{scope:"all"},true); // Nonzero moments also exercise freezing after a scope change.
    const before = structuredClone(net);
    const config = {scope,lr:0.001};
    const preview = train(net,config);
    assert.equal(net.step, before.step);
    for (const [name,w] of Object.entries(net.params)) {
      for (const key of ["v","m","s"]) assert.deepEqual(w[key], before.params[name][key], name);
    }
    const applied = train(net,config,true);
    assert.equal(net.step, before.step+1);
    assert.deepEqual(applied, {...preview,step:before.step+1});
    let movement = 0;
    for (const stat of preview.stats) {
      const {name,enabled} = stat;
      const prev = before.params[name], w = net.params[name];
      assert.equal(enabled, scope === "all" || name.startsWith("head."), name);
      if (!enabled) {
        for (const key of ["v","m","s"]) assert.deepEqual(w[key], prev[key], name);
      }
      close(stat.weight0, prev.v[0]);
      close(stat.change0, w.v[0]-prev.v[0]);
      w.v.forEach((v,i) => close(stat.changes[i], v-prev.v[i]));
      const delta2 = w.v.reduce((sum,value,i) => sum + (value-prev.v[i])**2, 0);
      close(stat.change, Math.sqrt(delta2));
      movement += delta2;
    }
    close(preview.updateNorm, Math.sqrt(movement));
    assert.ok(movement > 0);
  }
});

test("150 steps reproduce head-only and full-model scores on the held-out palette", async () => {
  const {network, train, evaluate, trainSet, validationSet} = await model;
  for (const [scope,trainHits,valHits,valLoss] of [
    ["head",[4,3,3],[4,2,3],1.07486292],
    ["all",[8,8,8],[8,8,8],0.06873676]
  ]) {
    const net = network(), initial = network();
    assert.equal(evaluate(net,validationSet).correct, 8);
    for (let i=0;i<150;i++) train(net,{scope},true);
    assert.equal(net.step, 150);
    assert.deepEqual(evaluate(net,trainSet).hits, trainHits);
    const val = evaluate(net,validationSet);
    assert.equal(val.n, 24);
    assert.deepEqual(val.count, [8,8,8]);
    assert.deepEqual(val.hits, valHits);
    assert.equal(val.correct, scope === "all" ? 24 : 9);
    close(val.loss, valLoss, 1e-6);
    for (const [name,w] of Object.entries(net.params)) {
      if (scope === "head" && !name.startsWith("head.")) {
        for (const key of ["v","m","s"]) assert.deepEqual(w[key], initial.params[name][key], name);
      } else if (name.endsWith(".W")) {
        assert.notDeepEqual(w.v, initial.params[name].v, name);
      }
    }
  }
});

test("matched linear probes isolate transfer without modifying the source checkpoint", async () => {
  const {network, train, transfer} = await model;
  const seed = 41, source = network(seed);
  const initial = structuredClone(source);
  const control = transfer(source,seed);
  assert.deepEqual(control.warm.score(), control.cold.score());
  const baseline = control.cold.advance(100);
  assert.deepEqual(control.warm.advance(100), baseline);
  assert.deepEqual(source, initial);

  for (let i=0;i<150;i++) train(source,{scope:"all"},true);
  const checkpoint = structuredClone(source);
  const {warm,cold} = transfer(source,seed);
  assert.equal(warm.score().step, 0);
  assert.equal(cold.score().step, 0);
  const warmResult = warm.advance(100), coldResult = cold.advance(100);
  assert.deepEqual(coldResult, baseline);
  for (const [result,hits] of [[warmResult,[12,23,11]],[coldResult,[4,8,4]]]) {
    assert.equal(result.step, 100);
    const splits = [result.train,result.val,result.lower];
    assert.deepEqual(splits.map(s => s.n), [12,24,12]);
    assert.deepEqual(splits.map(s => s.correct), hits);
  }
  // Includes every parameter, gradient, AdamW moment and the source step counter.
  assert.deepEqual(source, checkpoint);
});
