'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', 'js');
const props = fs.readFileSync(path.join(root, 'glb-props.js'), 'utf8');
const zombies = fs.readFileSync(path.join(root, 'glb-zombies.js'), 'utf8');

test('street props and zombie GLB loaders retry without textures after load errors', () => {
  for (const source of [props, zombies]) {
    assert.match(source, /stripGlbTextures/);
    assert.match(source, /response\.arrayBuffer\(\)/);
    assert.match(source, /loader\.parse\(fallback/);
    assert.match(source, /finish\(null\)/);
  }
});
