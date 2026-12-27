'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const authClient = fs.readFileSync(path.join(root, 'js', 'auth-client.js'), 'utf8');
const bootDiag = fs.readFileSync(path.join(root, 'js', 'boot-diag.js'), 'utf8');

test('public landing exposes a login shortcut without bypassing the game boot flow', () => {
  assert.match(html, /id="btn-login-web"/);
  assert.match(html, /document\.getElementById\('btn-login-web'\)\.addEventListener\('click'/);
  assert.match(html, /document\.getElementById\('btn-web'\)\.click\(\)/);
  assert.match(html, /dispatchEvent\(new Event\('dh:game-launch'\)\)/);
  assert.match(bootDiag, /addEventListener\('dh:game-launch'/);
  assert.doesNotMatch(bootDiag, /import\(['"]\.\/main\.js['"]\)/);
  assert.match(bootDiag, /boot-timeout-retry/);
  assert.match(html, /id="modal-auth"/);
  assert.match(authClient, /this\.overlay\.classList\.remove\('hidden'\)/);
  assert.doesNotMatch(authClient, /playerId:\s*this\.localPlayerId\(\)/);
  assert.doesNotMatch(authClient, /localPlayerId\(\)/);
});

test('Jugar remains guest-friendly while the explicit login shortcut opens authentication', () => {
  const loginHandler = html.match(/id="btn-login-web"[\\s\\S]*?<\\/button>[\\s\\S]*?addEventListener\\('click',[\\s\\S]*?\\n  \\}\);/);
  assert.ok(loginHandler, 'login button handler exists');
  assert.match(loginHandler[0], /sessionStorage\\.setItem\\('deadHorizon\\.openAuthOnLaunch', '1'\\)/);
  assert.match(authClient, /sessionStorage\\.getItem\\('deadHorizon\\.openAuthOnLaunch'\\)/);
  assert.match(authClient, /if \(openAuthOnLaunch\) this\\.overlay\\.classList\\.remove\\('hidden'\\)/);
  assert.match(authClient, /else this\\.overlay\\.classList\\.add\\('hidden'\\)/);
});
