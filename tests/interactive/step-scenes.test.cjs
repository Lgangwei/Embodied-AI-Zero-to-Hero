const assert = require("node:assert/strict");
const test = require("node:test");
const {ids, frame} = require("../../docs/javascripts/step-scenes.js");
const captions = require("../../curriculum/knowledge/scene-captions.json");

test("every numeric scene has a caption at each stop and finite in-between frames", () => {
  assert.deepEqual(new Set(ids),new Set(Object.keys(captions)));
  for(const id of ids) {
    assert.equal(captions[id].length,3);
    assert.ok(captions[id].every(row=>row.length===2 && row.every(s=>s.trim())));
    for(let i=0; i<=40; i++) {
      const svg=frame(id,i/20);
      assert.match(svg,/^<svg .*viewBox="0 0 480 210"/);
      assert.doesNotMatch(svg,/NaN|Infinity|undefined|<script|href=/,id);
    }
    assert.notEqual(frame(id,0),frame(id,2));
  }
  assert.throws(()=>frame("__proto__",1),RangeError);
  assert.throws(()=>frame(ids[0],-1),RangeError);
});
test("sample values agree with the lesson arithmetic",()=>{
  for (const [id,value] of Object.entries({
    "transformer-scaled-softmax":"7.311", "dex-filter-lag":"0.512",
    "estimate-kalman-gain":"1.24", "world-mpc":"0.8",
    "metric-success-efficiency":"0.75", "rl-bellman-bootstrap":"3.5"
  })) assert.ok(frame(id,2).includes(value),id);
});
