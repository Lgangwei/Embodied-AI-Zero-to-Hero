"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {frames, spans, geometry} = require("../../docs/javascripts/figure-player.js");

const directory = path.resolve(__dirname, "../../curriculum/knowledge/atlas");
const figures = fs.readdirSync(directory).filter(file => file.endsWith(".json")).flatMap(file =>
  JSON.parse(fs.readFileSync(path.join(directory, file), "utf8")).atoms.map(a => a.visual));

test("every atlas figure has a nonempty reading sequence anchored in its own data", () => {
  const kinds = new Set();
  for (const v of figures) {
    kinds.add(v.kind);
    const steps = frames(v);
    assert.ok(steps.length >= 2, v.title);
    assert.ok(steps.every(pair => pair.length === 2 && pair.every(s =>
      typeof s === "string" && s.length && !s.includes("undefined"))), v.title);
    if (v.kind === "compare") assert.deepEqual(steps.map(a => a[0]),v.panels.map(p => p.title));
    if (v.kind === "flow") assert.deepEqual(steps,v.nodes.map(n => [n.label,n.detail]));
    if (v.kind === "plot") assert.equal(steps.length,v.series.flatMap(s => s.points).length);
    if (v.kind === "matrix") assert.equal(steps.length,v.values.length === 1 ? v.column_labels.length : v.values.length);
  }
  assert.deepEqual([...kinds].sort(),["bars","compare","flow","matrix","plot","timeline","vectors"]);
  assert.deepEqual(frames({kind:"unknown"}),[]);
});

test("bars preserve sign and magnitude with a shared zero, including a fully zero chart", () => {
  const scale = spans({kind:"bars",values:[-2,0,3]});
  assert.equal(scale.zero,40);
  assert.deepEqual(scale.rows,[{start:0,width:40},{start:40,width:0},{start:40,width:60}]);
  assert.deepEqual(spans({kind:"bars",values:[0,0]}).rows,[{start:0,width:0},{start:0,width:0}]);
});

test("timeline events stay concurrent and instant markers consume no duration", () => {
  const events = [{start:-5,end:5},{start:0,end:15},{start:5,end:5}];
  assert.deepEqual(spans({kind:"timeline",events}).rows,[
    {start:0,width:50},{start:25,width:75},{start:50,width:0}
  ]);
});

test("matrix readouts preserve raw precision and a one-row matrix steps across columns", () => {
  const v = {kind:"matrix",row_labels:["r"],column_labels:["u","v"],values:[[-1.8414709848,0]]};
  assert.deepEqual(frames(v),[["r","u = -1.8414709848"],["r","v = 0"]]);
});

test("vectors keep equal axis scales and small nonzero components remain visible", () => {
  const {x,y} = geometry({kind:"vectors",vectors:[{x:.05,y:0},{x:.1,y:.1}]});
  assert.equal(x(.05)-x(0),y(0)-y(.05));
  assert.ok(x(.05)-x(0) > 20);
});

test("a vertical segment retains both samples and is never interpolated", () => {
  const v = {kind:"plot",series:[{label:"test",points:[[1,1],[1,-1]]}],x_label:"x",y_label:"y"};
  const g = geometry(v);
  assert.deepEqual(g.series[0],v.series[0].points);
  assert.deepEqual(frames(v),[["test","x = 1  ·  y = 1"],["test","x = 1  ·  y = -1"]]);
  assert.ok(g.y(1)<g.y(-1) && Number.isFinite(g.x(1)));
});
