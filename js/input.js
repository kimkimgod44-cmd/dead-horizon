import { isTypingTarget } from './chat-ui.js';

// Con un modal abierto (diagnóstico, radio, chat, caja fuerte…) ninguna tecla
// ni botón táctil debe disparar ni ejecutar acciones de partida.
export function modalOpen() {
  try {
    if (document.body && document.body.dataset && document.body.dataset.dhModal) return true;
    const diag = document.getElementById('dh-diag-box');
    if (diag && diag.style.display !== 'none' && diag.offsetParent !== null) return true;
    return !!document.querySelector('.modal.open, .modal.on, .modal-backdrop.show, .vault-overlay:not([hidden]), #match-chat-body:not([hidden]), [role="dialog"]:not([hidden])');
  } catch (_) { return false; }
}

export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.look = { x: 0, y: 0 };
    this.joystick = { x: 0, y: 0 };
    this.actions = { fire: false, sprint: false, jump: false, reload: false, interact: false, block: false };
    this.dragging = false;
    this.lastPointer = { x: 0, y: 0 };
    this.lookPointer = null;
    this.enabled = true;
    this.carControls = { steer: 0, throttle: 0, turbo: false };

    window.addEventListener('keydown', (e) => {
      if (isTypingTarget(e.target)) return;
      if (modalOpen()) { this.clearActions(); return; }
      this.keys.add(e.code);
      if (e.code === 'KeyF') this.actions.fire = true;
      if (e.code === 'KeyR') this.actions.reload = true;
      if (e.code === 'KeyE') this.actions.interact = true;
      if (e.code === 'KeyQ') this.actions.block = true;
      if (e.code === 'Space') { this.actions.jump = true; e.preventDefault(); }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'KeyF') this.actions.fire = false;
      if (e.code === 'KeyR') this.actions.reload = false;
      if (e.code === 'KeyE') this.actions.interact = false;
      if (e.code === 'KeyQ') this.actions.block = false;
      if (e.code === 'Space') this.actions.jump = false;
    });

    canvas.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      if (e.pointerType === 'touch' && e.clientX > window.innerWidth * 0.42) {
        this.lookPointer = e.pointerId;
        this.lastPointer = { x: e.clientX, y: e.clientY };
      } else if (e.pointerType === 'mouse') {
        this.dragging = true;
        this.lastPointer = { x: e.clientX, y: e.clientY };
      }
    });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') {
        if (e.pointerId !== this.lookPointer) return;
      } else if (!this.dragging) return;
      if (!this.enabled) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      // Ajustes en caché: leer localStorage en cada pointermove daba tirones.
      const nowMs = performance.now();
      if (!this._touchCfg || nowMs - this._touchCfgAt > 2000) {
        this._touchCfgAt = nowMs; this._touchCfg = { sens: 1.0, smooth: 0.0, dead: 4.0 };
        try {
          const s = JSON.parse(localStorage.getItem('ux.touch.v1') || '{}');
          if (typeof s.sens === 'number') this._touchCfg.sens = s.sens / 100;
          if (typeof s.smooth === 'number') this._touchCfg.smooth = s.smooth / 100;
          if (typeof s.deadzone === 'number') this._touchCfg.dead = (s.deadzone / 100) * 34;
        } catch (_) {}
      }
      const sens = this._touchCfg.sens;
      const smooth = this._touchCfg.smooth;
      const targetX = dx * sens;
      const targetY = dy * sens;
      if (smooth > 0.05) {
        this._prevDx = (this._prevDx || 0) * smooth + targetX * (1 - smooth);
        this._prevDy = (this._prevDy || 0) * smooth + targetY * (1 - smooth);
        this.look.x += this._prevDx;
        this.look.y += this._prevDy;
      } else {
        this.look.x += targetX;
        this.look.y += targetY;
      }
    });
    const endPointer = (e) => {
      if (e.pointerType === 'touch' && e.pointerId === this.lookPointer) this.lookPointer = null;
      if (e.pointerType === 'mouse') this.dragging = false;
    };
    window.addEventListener('pointerup', endPointer);
    window.addEventListener('pointercancel', endPointer);

    this.bindJoystick();
    this.bindActions();
    this.bindCarControls();
  }

  clearActions() {
    this.actions.fire = false; this.actions.reload = false; this.actions.jump = false;
    this.actions.interact = false; this.actions.block = false; this.actions.sprint = false;
    this.keys.clear();
  }

  bindJoystick() {
    const base = document.getElementById('joystick');
    const knob = document.getElementById('joystick-knob');
    if (!base || !knob) return;
    let active = null;
    let center = { x: 0, y: 0 };
    const setKnob = (x, y) => {
      knob.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`;
    };
    const move = (e) => {
      if (e.pointerId !== active) return;
      const dx = e.clientX - center.x;
      const dy = e.clientY - center.y;
      const dead = this._touchCfg ? this._touchCfg.dead : 4.0;
      const len = Math.hypot(dx, dy) || 1;
      const max = 34;
      const clamped = Math.min(len, max);
      const nx = (dx / len) * clamped;
      const ny = (dy / len) * clamped;
      setKnob(nx, ny);
      if (clamped < dead) {
        this.joystick.x = 0;
        this.joystick.y = 0;
      } else {
        const factor = (clamped - dead) / (max - dead);
        this.joystick.x = (nx / max) * factor;
        this.joystick.y = (-ny / max) * factor;
      }
    };
    base.addEventListener('pointerdown', (e) => {
      active = e.pointerId;
      const rect = base.getBoundingClientRect();
      center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      base.setPointerCapture(e.pointerId);
      move(e);
      e.preventDefault();
    });
    base.addEventListener('pointermove', move);
    const release = (e) => {
      if (e.pointerId !== active) return;
      active = null;
      this.joystick.x = 0;
      this.joystick.y = 0;
      setKnob(0, 0);
    };
    base.addEventListener('pointerup', release);
    base.addEventListener('pointercancel', release);
  }

  bindActions() {
    document.querySelectorAll('[data-action]').forEach((btn) => {
      const action = btn.dataset.action;
      const press = (e) => {
        if (modalOpen()) return;
        e.preventDefault();
        try { btn.setPointerCapture(e.pointerId); } catch (_) {}
        this.actions[action] = true;
        btn.classList.add('pressed');
      };
      const release = (e) => {
        e.preventDefault();
        try { btn.releasePointerCapture(e.pointerId); } catch (_) {}
        if (action !== 'reload' && action !== 'interact') this.actions[action] = false;
        btn.classList.remove('pressed');
      };
      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      // No cortamos la acción en pointerleave: si dejas el dedo apretado y se desliza ligeramente, no se detiene
    });
  }

  bindCarControls() {
    const hold = (btn, onDown, onUp) => {
      const down = (e) => {
        e.preventDefault();
        try { btn.setPointerCapture(e.pointerId); } catch (_) {}
        btn.classList.add('pressed');
        onDown();
      };
      const up = (e) => {
        if (e) e.preventDefault();
        try { if (e) btn.releasePointerCapture(e.pointerId); } catch (_) {}
        btn.classList.remove('pressed');
        onUp();
      };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
    };
    document.querySelectorAll('[data-car]').forEach((btn) => {
      const dir = btn.dataset.car;
      if (dir === 'left') hold(btn, () => { this.carControls.steer = -1; }, () => { this.carControls.steer = 0; });
      if (dir === 'right') hold(btn, () => { this.carControls.steer = 1; }, () => { this.carControls.steer = 0; });
      if (dir === 'forward') hold(btn, () => { this.carControls.throttle = 1; }, () => { this.carControls.throttle = 0; });
      if (dir === 'turbo') hold(btn, () => { this.carControls.turbo = true; }, () => { this.carControls.turbo = false; });
      if (dir === 'back') hold(btn, () => { this.carControls.throttle = -1; }, () => { this.carControls.throttle = 0; });
    });
  }

  getMove() {
    let x = this.joystick.x + this.carControls.steer;
    let y = this.joystick.y + this.carControls.throttle;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y };
  }

  get sprinting() {
    return this.actions.sprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  consumeLook() {
    const result = { x: this.look.x, y: this.look.y };
    this.look.x = 0;
    this.look.y = 0;
    return result;
  }
}
