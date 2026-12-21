// CLONE XIT - Realismo: micro-relieve en materiales + viñeta y grano de película
import { applyNormalRelief } from './mesh-detail.js';

const K = 'cloneXit.realism.v1';

export function addRealism(root, strength = 0.55) {
  try { applyNormalRelief(root, { scale: 0.6, strength }); } catch (e) { /* sin relieve */ }
  return root;
}

function readLevel() {
  try { const v = localStorage.getItem(K); if (v !== null) return Math.max(0, Math.min(100, parseInt(v, 10) || 0)); } catch (e) { /* sin almacenamiento */ }
  return 55;
}

function makeGrainTile() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(128, 128);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

export function applyRealismLevel(level) {
  const v = Math.max(0, Math.min(100, level));
  const k = v / 100;
  const root = document.documentElement;
  root.style.setProperty('--real-vignette', (0.55 * k).toFixed(3));
  root.style.setProperty('--real-grain', (0.10 * k).toFixed(3));
  const fx = document.getElementById('fx-realism');
  if (fx) fx.hidden = v <= 0;
  try { localStorage.setItem(K, String(v)); } catch (e) { /* sin almacenamiento */ }
  const slider = document.getElementById('opt-realism');
  if (slider && slider.value !== String(v)) slider.value = String(v);
  const label = document.getElementById('opt-realism-val');
  if (label) label.textContent = v + '%';
}

export function initRealism() {
  if (document.getElementById('fx-realism')) return;
  const fx = document.createElement('div');
  fx.id = 'fx-realism';
  fx.innerHTML = '<i class="fx-vignette"></i><i class="fx-grain"></i>';
  fx.querySelector('.fx-grain').style.backgroundImage = `url(${makeGrainTile()})`;
  document.body.appendChild(fx);
  const slider = document.getElementById('opt-realism');
  if (slider) slider.addEventListener('input', () => applyRealismLevel(parseInt(slider.value, 10)));
  applyRealismLevel(readLevel());
}
