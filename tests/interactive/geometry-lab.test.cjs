const test = require('node:test');
const assert = require('node:assert/strict');
const { vertices, faces, samples, project, orbit } = require('../../docs/javascripts/geometry-lab.js');

test('the calibrated near face spans pixels (270,190) to (370,290)', () => {
  assert.deepEqual(vertices.slice(0, 4).map(project), [[270,190], [370,190], [370,290], [270,290]]);
  assert.deepEqual(samples(3, false)[4], [0, 0, .5]);
  assert.deepEqual(project(samples(3, false)[4]), [320, 240]);
});

test('a 3 by 3 frontal scan has 9 points and the complete shell has 26', () => {
  for (let n = 3; n <= 21; n++) {
    const near = samples(n, false);
    const shell = samples(n, true);
    assert.equal(near.length, n * n);
    assert.deepEqual(near, shell.slice(0, n * n));
    assert.equal(shell.length, n ** 3 - (n - 2) ** 3);
    assert.equal(new Set(shell.map(String)).size, shell.length);
    assert.ok(near.every(([x, y, z]) => z === .5));
    assert.ok(shell.every(([x, y, z]) => Math.abs(x) === .05 || Math.abs(y) === .05 || z === .5 || z === .6));
  }
});

test('all twelve faces point out and removing the first leaves precisely its three boundary edges', () => {
  assert.equal(vertices.length, 8);
  assert.equal(faces.length, 12);
  assert.deepEqual(faces.slice(0, 2), [[0,2,1], [0,3,2]]);
  const subtract = (x, y) => x.map((v, i) => v - y[i]);
  const edges = new Map();
  for (const [i,j,k] of faces) {
    const [a,b,c] = subtract(vertices[j], vertices[i]);
    const [u,v,w] = subtract(vertices[k], vertices[i]);
    const normal = [b*w - c*v, c*u - a*w, a*v - b*u];
    const radius = subtract(vertices[i], [0,0,.55]);
    assert.ok(normal.reduce((sum, x, idx) => sum + x * radius[idx], 0) > 0);
    for (const edge of [[i,j], [j,k], [k,i]]) {
      const key = edge.sort().join();
      edges.set(key, (edges.get(key) || 0) + 1);
    }
  }
  assert.equal(edges.size, 18);
  assert.ok([...edges.values()].every(v => v === 2));
  assert.equal(new Set(faces.slice(1).flat()).size, 8);
  const rest = faces.slice(1).flatMap(([i,j,k]) => [[i,j], [j,k], [k,i]].map(e => e.sort().join()));
  assert.deepEqual(rest.filter(edge => rest.indexOf(edge) === rest.lastIndexOf(edge)).sort(), ['0,1', '0,2', '1,2']);
});

test('rotating the inspection view preserves the cube dimensions and centre', () => {
  for (const turn of [orbit(0,0), orbit(.58,.39), orbit(1,-.3), orbit(Math.PI,0)]) {
    assert.deepEqual(turn([0,0,.55]), [0,0,.55]);
    const corners = vertices.map(turn);
    for (const [i,j] of [[0,1], [1,2], [2,6]]) {
      const length = Math.hypot(...corners[i].map((x,k) => x - corners[j][k]));
      assert.ok(Math.abs(length - .1) < 1e-12);
    }
  }
});
