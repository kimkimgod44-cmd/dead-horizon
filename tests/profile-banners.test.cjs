'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'lobby-system.js'), 'utf8');

test('profile banners 20–41 have WebP paths and CSS fallbacks', () => {
  for (let n = 20; n <= 41; n += 1) {
    const id = `img${n}`;
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`\\{ id: '${escaped}',[^\\n]*linear-gradient\\([^\\n]*assets/(banners|pins)/[^']+\\.webp`);
    assert.match(source, pattern, `${id} must keep its asset path and fallback gradient`);
  }
  assert.match(source, /loading="lazy" decoding="async"/);
  assert.match(source, /banner\.img \? `url\('/);
});
