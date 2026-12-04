const test = require('node:test');
const assert = require('node:assert/strict');
const { handoff } = require('../../docs/javascripts/chunk-handoff-lab.js');

test('same delay and timing contract give aligned action four in both lanes', () => {
  const { delay, usable, serial, async } = handoff({ latencyMs: 200, remaining: 6, horizon: 12 });
  assert.equal(delay, 4);
  assert.equal(usable, 8);
  assert.equal(serial.waiting, 4);
  assert.equal(async.waiting, 0);
  assert.deepEqual(serial.ticks[10], { state: 'new', index: 4 });
  assert.deepEqual(async.ticks[4], { state: 'new', index: 4 });
});

test('ready on the first uncovered slot avoids a gap', () => {
  const exact = handoff({ latencyMs: 200, remaining: 4, horizon: 12 }).async;
  const late = handoff({ latencyMs: 210, remaining: 4, horizon: 12 }).async;
  assert.equal(exact.ticks[4].state, 'new');
  assert.equal(exact.waiting, 0);
  assert.equal(late.ticks[4].state, 'waiting');
  assert.equal(late.waiting, 1);
  assert.deepEqual(late.ticks[5], { state: 'new', index: 5 });
});

test('expired replacement never takes over a still usable old queue', () => {
  const run = handoff({ latencyMs: 400, remaining: 10, horizon: 8 });
  assert.equal(run.usable, 0);
  assert.equal(run.async.ticks[8].state, 'old');
  assert.equal(run.async.ticks[10].state, 'expired');
  assert.equal(run.serial.ticks[18].state, 'expired');
  for (const lane of [run.async, run.serial]) assert.ok(lane.ticks.every(slot => slot.state !== 'new'));
});
