'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { stripGlbTextures } = require('../js/glb-texture-fallback.mjs');

function makeGlb(json, bin = new Uint8Array([1, 2, 3, 4])) {
  const encoder = new TextEncoder();
  const raw = encoder.encode(JSON.stringify(json));
  const jsonLength = (raw.length + 3) & ~3;
  const jsonBytes = new Uint8Array(jsonLength);
  jsonBytes.fill(0x20);
  jsonBytes.set(raw);
  const binLength = (bin.length + 3) & ~3;
  const total = 12 + 8 + jsonLength + 8 + binLength;
  const out = new ArrayBuffer(total);
  const view = new DataView(out);
  const bytes = new Uint8Array(out);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, total, true);
  view.setUint32(12, jsonLength, true);
  view.setUint32(16, 0x4e4f534a, true);
  bytes.set(jsonBytes, 20);
  view.setUint32(20 + jsonLength, binLength, true);
  view.setUint32(24 + jsonLength, 0x004e4942, true);
  bytes.set(bin, 28 + jsonLength);
  return out;
}

function readGlbJson(buffer) {
  const view = new DataView(buffer);
  const length = view.getUint32(12, true);
  const bytes = new Uint8Array(buffer, 20, length);
  return JSON.parse(new TextDecoder().decode(bytes).replace(/\0+$/g, '').trim());
}

test('texture fallback removes material image references and preserves geometry buffers', () => {
  const source = makeGlb({
    asset: { version: '2.0' },
    buffers: [{ byteLength: 4 }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 4 }],
    images: [{ bufferView: 0, mimeType: 'image/png' }],
    textures: [{ source: 0 }],
    samplers: [{}],
    materials: [{
      pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], baseColorTexture: { index: 0 } },
      normalTexture: { index: 0 },
      extensions: { KHR_materials_clearcoat: { clearcoatTexture: { index: 0 } } }
    }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }]
  });
  const result = stripGlbTextures(source);
  const json = readGlbJson(result);
  assert.equal(json.images, undefined);
  assert.equal(json.textures, undefined);
  assert.equal(json.samplers, undefined);
  assert.equal(json.materials[0].pbrMetallicRoughness.baseColorTexture, undefined);
  assert.equal(json.materials[0].normalTexture, undefined);
  assert.equal(json.materials[0].extensions.KHR_materials_clearcoat.clearcoatTexture, undefined);
  assert.deepEqual(json.meshes, [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }]);
  assert.equal(new Uint8Array(result)[result.byteLength - 4], 1);
});

test('texture fallback rejects malformed GLB input', () => {
  assert.throws(() => stripGlbTextures(new ArrayBuffer(8)), /invalid/i);
  const bad = new ArrayBuffer(20);
  assert.throws(() => stripGlbTextures(bad), /header/i);
});
