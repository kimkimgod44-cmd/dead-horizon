'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const authClient = fs.readFileSync(path.join(root, 'js', 'auth-client.js'), 'utf8');
const bootDiag = fs.readFileSync(path.join(root, 'js', 'boot-diag.js'), 'utf8');

test('public landing exposes login shortcut and keeps the deferred game boot flow', () => {
  assert.ok(html.includes('id="btn-login-web"'));
  assert.ok(html.includes("document.getElementById('btn-login-web').addEventListener('click'"));
  assert.ok(html.includes("document.getElementById('btn-web').click()"));
  assert.ok(html.includes("dispatchEvent(new Event('dh:game-launch'))"));
  assert.ok(bootDiag.includes("addEventListener('dh:game-launch'"));
  assert.ok(bootDiag.includes('boot-timeout-retry'));
  assert.ok(html.includes('id="modal-auth"'));
  assert.ok(authClient.includes("this.overlay.classList.remove('hidden')"));
  assert.ok(!authClient.includes('playerId: this.localPlayerId()'));
  assert.ok(!authClient.includes('localPlayerId()'));
});

test('Jugar remains guest-friendly while the explicit login shortcut opens authentication', () => {
  assert.ok(html.includes("sessionStorage.setItem('deadHorizon.openAuthOnLaunch', '1')"));
  assert.ok(authClient.includes("sessionStorage.getItem('deadHorizon.openAuthOnLaunch')"));
  assert.ok(authClient.includes("if (openAuthOnLaunch || authNotice) this.overlay.classList.remove('hidden')"));
  assert.ok(authClient.includes("else this.overlay.classList.add('hidden')"));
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
