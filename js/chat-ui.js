// CLONE XIT - Componente de chat reutilizable (global, amigos, sala y partida)
import { avatarChipEl } from './avatars.js';
export function isTypingTarget(t) {
  if (!t || !t.tagName) return false;
  const tag = t.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = (t.type || 'text').toLowerCase();
    return !['checkbox', 'radio', 'range', 'button', 'submit', 'reset', 'file', 'color', 'image'].includes(type);
  }
  return !!t.isContentEditable;
}

function pad(n) { return String(n).padStart(2, '0'); }
function clock(ts) {
  const d = new Date(ts || Date.now());
  return pad(d.getHours()) + ':' + pad(d.getMinutes());
}
function hue(name) {
  let h = 7;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
  return h;
}

export class ChatPanel {
  constructor(root, opts = {}) {
    this.root = root;
    this.onSend = opts.onSend || (() => true);
    this.getSelf = opts.getSelf || (() => '');
    this.maxLen = opts.maxLen || 120;
    this.maxMessages = opts.maxMessages || 80;
    this.placeholder = opts.placeholder || 'Escribe un mensaje…';
    this.emptyText = opts.emptyText || 'Aún no hay mensajes.';
    this.onBlocked = opts.onBlocked || (() => {});
    this.onEscape = opts.onEscape || null;
    this.messages = [];
    this.unseen = 0;
    this.lastSend = 0;
    this.lastText = '';
    this.lastTextAt = 0;
    this.disabled = false;
    this._build();
  }

  _build() {
    this.root.classList.add('cx-chat');
    this.root.innerHTML = '';
    this.log = document.createElement('div');
    this.log.className = 'cx-chat-log';
    this.log.setAttribute('role', 'log');
    this.log.setAttribute('aria-live', 'polite');
    this.jump = document.createElement('button');
    this.jump.type = 'button';
    this.jump.className = 'cx-chat-jump';
    this.jump.hidden = true;
    this.form = document.createElement('form');
    this.form.className = 'cx-chat-form';
    this.form.autocomplete = 'off';
    this.input = document.createElement('input');
    this.input.type = 'text';
    this.input.className = 'cx-chat-input';
    this.input.maxLength = this.maxLen;
    this.input.placeholder = this.placeholder;
    this.input.autocomplete = 'off';
    this.input.autocapitalize = 'sentences';
    this.input.enterKeyHint = 'send';
    this.input.setAttribute('aria-label', 'Mensaje');
    this.count = document.createElement('span');
    this.count.className = 'cx-chat-count';
    this.send = document.createElement('button');
    this.send.type = 'submit';
    this.send.className = 'cx-chat-send';
    this.send.textContent = '➤';
    this.send.setAttribute('aria-label', 'Enviar mensaje');
    this.form.append(this.input, this.count, this.send);
    this.root.append(this.log, this.jump, this.form);

    // lo que se escribe aquí nunca llega a los atajos del juego
    for (const ev of ['keydown', 'keyup', 'keypress']) {
      this.input.addEventListener(ev, (e) => {
        e.stopPropagation();
        if (ev === 'keydown' && e.key === 'Escape') { this.input.blur(); if (this.onEscape) this.onEscape(); }
      });
    }
    this.input.addEventListener('input', () => this._updateCount());
    this.form.addEventListener('submit', (e) => { e.preventDefault(); this._submit(); });
    this.log.addEventListener('scroll', () => { if (this._nearBottom()) this._clearUnseen(); });
    this.jump.addEventListener('click', () => { this._scrollBottom(); this._clearUnseen(); });
    this._renderEmpty();
    this._updateCount();
  }

  _updateCount() {
    const n = this.input.value.length;
    this.count.textContent = n > this.maxLen * 0.6 ? String(this.maxLen - n) : '';
    this.count.classList.toggle('warn', n > this.maxLen * 0.9);
  }

  _submit() {
    if (this.disabled) return;
    let text = this.input.value.replace(/\s+/g, ' ').trim();
    if (!text) return;
    const now = Date.now();
    if (now - this.lastSend < 700) { this.onBlocked('Espera un momento antes de enviar otro mensaje.'); return; }
    if (text === this.lastText && now - this.lastTextAt < 5000) { this.onBlocked('Mensaje repetido.'); return; }
    if (text.length > this.maxLen) text = text.slice(0, this.maxLen);
    const ok = this.onSend(text);
    if (ok === false) return;
    this.lastSend = now;
    this.lastText = text;
    this.lastTextAt = now;
    this.input.value = '';
    this._updateCount();
    this.input.focus();
  }

  setDisabled(on, placeholder) {
    this.disabled = !!on;
    this.input.disabled = !!on;
    this.send.disabled = !!on;
    this.input.placeholder = on && placeholder ? placeholder : this.placeholder;
    this.root.classList.toggle('disabled', !!on);
  }

  focus() { try { this.input.focus({ preventScroll: true }); } catch (e) { this.input.focus(); } }

  _nearBottom() {
    return this.log.scrollHeight - this.log.scrollTop - this.log.clientHeight < 36;
  }
  _scrollBottom() { this.log.scrollTop = this.log.scrollHeight; }
  _clearUnseen() { this.unseen = 0; this.jump.hidden = true; if (this.onSeen) this.onSeen(); }

  _renderEmpty() {
    this.log.innerHTML = '';
    const p = document.createElement('p');
    p.className = 'cx-chat-empty';
    p.textContent = this.emptyText;
    this.log.appendChild(p);
  }

  clear() { this.messages = []; this.unseen = 0; this.jump.hidden = true; this._renderEmpty(); }

  setMessages(list) {
    this.messages = [];
    this.log.innerHTML = '';
    (list || []).forEach((m) => this._push(m, false));
    if (!this.messages.length) this._renderEmpty();
    this._scrollBottom();
  }

  add(msg) {
    const stick = this._nearBottom() || msg.mine;
    this._push(msg, true);
    if (stick) { this._scrollBottom(); this._clearUnseen(); }
    else if (!msg.system) {
      this.unseen += 1;
      this.jump.textContent = '↓ ' + this.unseen + (this.unseen === 1 ? ' mensaje nuevo' : ' mensajes nuevos');
      this.jump.hidden = false;
    }
  }

  system(text) { this.add({ system: true, text, ts: Date.now() }); }

  _push(msg, animate) {
    const empty = this.log.querySelector('.cx-chat-empty');
    if (empty) empty.remove();
    const m = { from: '', text: '', mine: false, system: false, ts: Date.now(), ...msg };
    const prev = this.messages[this.messages.length - 1];
    this.messages.push(m);
    const row = document.createElement('div');
    row.className = 'cx-msg' + (m.system ? ' system' : m.mine ? ' mine' : '') + (animate ? ' fresh' : '');
    if (m.system) {
      row.textContent = m.text;
    } else {
      const same = prev && !prev.system && prev.from === m.from && prev.mine === m.mine && (m.ts - prev.ts) < 120000;
      if (!same && !m.mine) {
        const name = document.createElement('span');
        name.className = 'cx-msg-name';
        // foto de perfil con marco e insignia de verificación junto al nombre
        name.appendChild(avatarChipEl(m.from, 'xs'));
        name.appendChild(document.createTextNode(m.from));
        name.style.color = `hsl(${hue(m.from)} 70% 72%)`;
        row.appendChild(name);
      }
      const bubble = document.createElement('div');
      bubble.className = 'cx-bubble';
      const body = document.createElement('span');
      body.textContent = m.text;
      const time = document.createElement('time');
      time.textContent = clock(m.ts);
      bubble.append(body, time);
      const self = String(this.getSelf() || '').toLowerCase();
      if (!m.mine && self && m.text.toLowerCase().includes(self)) bubble.classList.add('mention');
      row.appendChild(bubble);
      if (same) row.classList.add('cont');
    }
    this.log.appendChild(row);
    while (this.log.querySelectorAll('.cx-msg').length > this.maxMessages) {
      const first = this.log.querySelector('.cx-msg');
      if (first) first.remove(); else break;
      this.messages.shift();
    }
  }
}
