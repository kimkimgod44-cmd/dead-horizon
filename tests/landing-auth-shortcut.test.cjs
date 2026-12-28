'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameHtml = fs.readFileSync(path.join(root, 'game.html'), 'utf8');
const zlib = require('node:zlib');
const packedLanding = html.match(/atob\("([A-Za-z0-9+/=]+)"\)/);
assert.ok(packedLanding, 'landing page contains its compressed source');
const landingHtml = zlib.gunzipSync(Buffer.from(packedLanding[1], 'base64')).toString('utf8');
const authClient = fs.readFileSync(path.join(root, 'js', 'auth-client.js'), 'utf8');
const bootDiag = fs.readFileSync(path.join(root, 'js', 'boot-diag.js'), 'utf8');
const main = fs.readFileSync(path.join(root, 'js', 'main.js'), 'utf8');

test('public landing exposes login shortcut and keeps the deferred game boot flow', () => {
  assert.ok(landingHtml.includes('id="btn-login-web"'));
  assert.ok(landingHtml.includes("document.getElementById('btn-login-web').addEventListener('click'"));
  assert.ok(landingHtml.includes("window.location.href='game.html?login=1'"));
  assert.ok(gameHtml.includes("document.getElementById('btn-login-web').addEventListener('click'"));
  assert.ok(gameHtml.includes("document.getElementById('btn-web').click()"));
  assert.ok(gameHtml.includes("dispatchEvent(new Event('dh:game-launch'))"));
  assert.ok(bootDiag.includes("addEventListener('dh:game-launch'"));
  assert.ok(bootDiag.includes('boot-timeout-retry'));
  assert.ok(gameHtml.includes('id="modal-auth"'));
  assert.ok(authClient.includes("this.overlay.classList.remove('hidden')"));
  assert.ok(!authClient.includes('playerId: this.localPlayerId()'));
  assert.ok(!authClient.includes('localPlayerId()'));
});

test('a validated account is required before any game mode can start', () => {
  assert.ok(authClient.includes('this.sessionVerified = false'));
  assert.ok(authClient.includes('this.sessionVerified = true'));
  assert.ok(authClient.includes("this.overlay.classList.remove('hidden')"));
  assert.ok(main.includes('if (!this.auth?.sessionVerified || !this.auth?.token || !this.auth?.user)'));
  assert.ok(main.includes('startGame() {\n    // Defensa central del cliente'));
});

test('rejected stored sessions reset account scope and keep the notice visible after reload', () => {
  assert.ok(authClient.includes("sessionStorage.setItem('deadHorizon.authNotice', notice)"));
  assert.ok(authClient.includes("sessionStorage.getItem('deadHorizon.authNotice')"));
  assert.ok(authClient.includes('window.location.reload()'));
  assert.ok(authClient.includes("this.overlay.classList.remove('hidden')"));
});

test('validates a stored token even when its cached user profile is missing', () => {
  assert.ok(authClient.includes('} else if (this.token) {'));
  assert.ok(authClient.includes('if (!this.user) {\n        localStorage.removeItem(\'deadHorizon.authToken\')'));
});
