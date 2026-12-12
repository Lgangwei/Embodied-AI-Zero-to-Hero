const test = require("node:test");
const assert = require("node:assert/strict");
const {normalize, rank, completed} = require("../../docs/javascripts/study-map.js");

test("stage self-checks deduplicate and reject stale or malformed entries", () => {
  assert.deepEqual([...completed(["stage-2", "stage-2", "stage-42", 0], ["stage-2"])], ["stage-2"]);
  assert.equal(completed({id:"stage-2"}, ["stage-2"]).size, 0);
});

test("map search recognizes paths, fullwidth Latin text and deeper Chinese titles", () => {
  const nodes = [
    {title:"test", keywords:normalize("a/VLA/chunk-handoff"), depth:1},
    {title:"vla 动作", keywords:normalize("VLA 动作 handoff"), depth:4}
  ];
  assert.equal(rank(nodes, "ＶＬＡ")[0], nodes[1]);
  assert.equal(rank(nodes, "vla chunk")[0], nodes[0]);
  assert.equal(rank(nodes, "动作 handoff")[0], nodes[1]);
  assert.deepEqual(rank(nodes, "   "), []);
});
