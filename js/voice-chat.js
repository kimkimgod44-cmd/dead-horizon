// CLONE XIT - Chat de voz de la sala (WebRTC entre jugadores; la señalización viaja por el servidor)
const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] };
const MAX_PEERS = 5;
const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));


// ------------------------------------------------------------------ efectos de voz (Web Audio)
export const VOICE_FX = [
  { id: 'none', icon: '🎤', name: 'Normal' },
  { id: 'squirrel', icon: '🐿️', name: 'Ardilla' },
  { id: 'giant', icon: '🦍', name: 'Gigante' },
  { id: 'robot', icon: '🤖', name: 'Robot' },
  { id: 'radio', icon: '📻', name: 'Radio' },
  { id: 'echo', icon: '🏔️', name: 'Cueva' },
  { id: 'zombie', icon: '🧟', name: 'Zombi' },
  { id: 'alien', icon: '👽', name: 'Alien' }
];

// Cambio de tono con dos líneas de retardo moduladas (técnica "Jungle")
function makePitchShifter(ctx, mult) {
  const bufferTime = 0.1, fadeTime = 0.05, delayTime = 0.1, sr = ctx.sampleRate;
  const fadeBuf = (() => {
    const l1 = Math.round(bufferTime * sr), l2 = Math.round((bufferTime - 2 * fadeTime) * sr);
    const b = ctx.createBuffer(1, l1 + l2, sr), p = b.getChannelData(0);
    const fl = fadeTime * sr, i1 = fl, i2 = l1 - fl;
    for (let i = 0; i < l1; i++) p[i] = i < i1 ? Math.sqrt(i / fl) : (i >= i2 ? Math.sqrt(1 - (i - i2) / fl) : 1);
    for (let i = l1; i < l1 + l2; i++) p[i] = 0;
    return b;
  })();
  const ramp = (up) => {
    const l = Math.round(bufferTime * sr), b = ctx.createBuffer(1, l, sr), p = b.getChannelData(0);
    for (let i = 0; i < l; i++) p[i] = up ? (l - i) / l : i / l;
    return b;
  };
  const input = ctx.createGain(), output = ctx.createGain();
  const sources = [];
  const src = (buf) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; sources.push(s); return s; };
  const t = ctx.currentTime + 0.05, t2 = t + bufferTime - fadeTime;
  const up = mult > 0;
  const mk = (when) => {
    const delay = ctx.createDelay(1), mix = ctx.createGain(), modGain = ctx.createGain();
    mix.gain.value = 0; delay.delayTime.value = 0;
    modGain.gain.value = 0.5 * delayTime * Math.abs(mult);
    const fade = src(fadeBuf); fade.connect(mix.gain); fade.start(when);
    const mod = src(ramp(up)); mod.connect(modGain); modGain.connect(delay.delayTime); mod.start(when);
    input.connect(delay); delay.connect(mix); mix.connect(output);
  };
  mk(t); mk(t2);
  return { input, output, stop: () => sources.forEach((s) => { try { s.stop(); } catch (e) { /* ya parado */ } }) };
}

function distortion(ctx, amount) {
  const ws = ctx.createWaveShaper(), n = 1024, curve = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i * 2) / n - 1; curve[i] = ((3 + amount) * x * 20 * Math.PI / 180) / (Math.PI + amount * Math.abs(x)); }
  ws.curve = curve; ws.oversample = '2x';
  return ws;
}

export function buildVoiceFx(ctx, id) {
  const input = ctx.createGain(), output = ctx.createGain();
  const extra = [];
  const osc = (type, freq) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; o.start(); extra.push(o); return o; };
  let inner = null;
  if (id === 'squirrel') { inner = makePitchShifter(ctx, 0.6); input.connect(inner.input); inner.output.connect(output); }
  else if (id === 'giant') { inner = makePitchShifter(ctx, -0.55); input.connect(inner.input); inner.output.connect(output); }
  else if (id === 'robot') {
    const ring = ctx.createGain(); ring.gain.value = 0;
    osc('square', 55).connect(ring.gain);
    input.connect(ring); ring.connect(output);
  } else if (id === 'radio') {
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 600;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2800;
    const d = distortion(ctx, 25), g = ctx.createGain(); g.gain.value = 0.8;
    input.connect(hp); hp.connect(lp); lp.connect(d); d.connect(g); g.connect(output);
  } else if (id === 'echo') {
    const dry = ctx.createGain(); dry.gain.value = 0.8;
    const delay = ctx.createDelay(1); delay.delayTime.value = 0.28;
    const fb = ctx.createGain(); fb.gain.value = 0.42;
    const wet = ctx.createGain(); wet.gain.value = 0.6;
    input.connect(dry); dry.connect(output);
    input.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(output);
  } else if (id === 'zombie') {
    inner = makePitchShifter(ctx, -0.5);
    const d = distortion(ctx, 12), trem = ctx.createGain(); trem.gain.value = 0.65;
    const lfo = osc('sine', 6), depth = ctx.createGain(); depth.gain.value = 0.35;
    lfo.connect(depth); depth.connect(trem.gain);
    input.connect(inner.input); inner.output.connect(d); d.connect(trem); trem.connect(output);
  } else if (id === 'alien') {
    inner = makePitchShifter(ctx, 0.35);
    const ring = ctx.createGain(); ring.gain.value = 0.5;
    const lfo = osc('sine', 420), depth = ctx.createGain(); depth.gain.value = 0.5;
    lfo.connect(depth); depth.connect(ring.gain);
    input.connect(inner.input); inner.output.connect(ring); ring.connect(output);
  } else {
    input.connect(output);
  }
  return { input, output, stop: () => { extra.forEach((o) => { try { o.stop(); } catch (e) { /* ya parado */ } }); if (inner) inner.stop(); try { input.disconnect(); output.disconnect(); } catch (e) { /* ya suelto */ } } };
}

export class VoiceChat {
  constructor(game, lobby) {
    this.game = game;
    this.lobby = lobby;
    this.mp = null;
    this.stream = null;
    this.active = false;
    this.muted = false;
    this.ptt = false;
    this.talking = false;
    this.volume = 1;
    this.peers = new Map();
    this.ctx = null;
    this.levels = new Map();
    this.fx = 'none';
    this.monitor = false;
    try {
      const s = JSON.parse(localStorage.getItem('cloneXit.voice.v1') || '{}');
      if (typeof s.volume === 'number') this.volume = s.volume;
      this.ptt = !!s.ptt;
      if (VOICE_FX.some((f) => f.id === s.fx)) this.fx = s.fx;
    } catch (e) { /* sin datos */ }
    this.bind();
    this.paint();
    setInterval(() => this.attach(), 1000);
    setInterval(() => this.tick(), 120);
  }

  save() { try { localStorage.setItem('cloneXit.voice.v1', JSON.stringify({ volume: this.volume, ptt: this.ptt, fx: this.fx })); } catch (e) { /* sin almacenamiento */ } }
  me() { return this.lobby && this.lobby._myName ? this.lobby._myName() : ''; }
  members() {
    const room = this.lobby && this.lobby.activeRoom;
    const me = this.me().toLowerCase();
    return room && Array.isArray(room.players) ? room.players.filter((n) => n && String(n).toLowerCase() !== me) : [];
  }
  toast(t) { try { this.lobby.toast(t, 2600); } catch (e) { /* sin aviso */ } }

  attach() {
    const mp = this.game.multiplayer;
    if (!mp || mp === this.mp || !mp.on) return;
    this.mp = mp;
    mp.on('rtc_signal', (m) => this.onSignal(m));
    mp.on('room_left', () => { if (this.active) this.leave(true); this.paint(); });
    mp.on('room_update', () => { if (this.active) this.syncMembers(); this.paint(); });
    mp.on('room_joined', () => this.paint());
    mp.on('status', (s) => { if (s && s.connected === false && this.active) this.leave(true); });
  }

  bind() {
    $('voice-join')?.addEventListener('click', () => (this.active ? this.leave() : this.join()));
    $('voice-mute')?.addEventListener('click', () => { this.muted = !this.muted; this.applyMic(); this.paint(); });
    $('voice-mode')?.addEventListener('click', () => { this.ptt = !this.ptt; this.talking = false; this.applyMic(); this.save(); this.paint(); });
    const talk = $('voice-talk');
    if (talk) {
      const down = (e) => { e.preventDefault(); this.talking = true; this.applyMic(); this.paint(); };
      const up = (e) => { e.preventDefault(); this.talking = false; this.applyMic(); this.paint(); };
      talk.addEventListener('pointerdown', down);
      talk.addEventListener('pointerup', up);
      talk.addEventListener('pointercancel', up);
      talk.addEventListener('pointerleave', up);
    }
    const vol = $('voice-vol');
    if (vol) {
      vol.value = String(Math.round(this.volume * 100));
      vol.addEventListener('input', () => {
        this.volume = Number(vol.value) / 100;
        this.peers.forEach((p) => { if (p.audio) p.audio.volume = p.muted ? 0 : this.volume; });
        this.save();
      });
    }
    $('voice-fx')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fx]');
      if (b) this.setFx(b.dataset.fx);
    });
    $('voice-monitor')?.addEventListener('click', () => { this.monitor = !this.monitor; this.applyMonitor(); this.paint(); });
    $('voice-list')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-voice-mute]');
      if (!b) return;
      const p = this.peers.get(b.dataset.voiceMute);
      if (!p) return;
      p.muted = !p.muted;
      if (p.audio) p.audio.volume = p.muted ? 0 : this.volume;
      this.paint();
    });
  }

  // ------------------------------------------------------------ entrar y salir
  async join() {
    if (this.active) return;
    const mp = this.game.multiplayer;
    if (!mp || !mp.isConnected) { this.toast('Sin conexión con el servidor.'); return; }
    if (!this.lobby.activeRoom) { this.toast('Entra a una sala para usar la voz.'); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { this.toast('Tu navegador no permite usar el micrófono.'); return; }
    try {
      this.raw = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
    } catch (e) {
      this.toast('No se pudo acceder al micrófono. Revisa el permiso.');
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!this.ctx) this.ctx = new AC();
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      this.micSrc = this.ctx.createMediaStreamSource(this.raw);
      this.dest = this.ctx.createMediaStreamDestination();
      this.stream = this.dest.stream;
      this.setFx(this.fx, true);
    } catch (e) {
      console.warn('[Voz] sin efectos', e);
      this.stream = this.raw;
    }
    this.active = true;
    this.watchLevel('me', this.stream);
    this.applyMic();
    this.members().slice(0, MAX_PEERS).forEach((n) => this.signal(n, { k: 'hello' }));
    this.toast('Voz activada.');
    this.paint();
  }

  leave(silent) {
    this.peers.forEach((p, name) => this.closePeer(name, false));
    this.peers.clear();
    if (this.fxNode) { this.fxNode.stop(); this.fxNode = null; }
    try { if (this.micSrc) this.micSrc.disconnect(); } catch (e) { /* ya suelto */ }
    this.micSrc = null; this.dest = null;
    if (this.raw) this.raw.getTracks().forEach((t) => t.stop());
    this.raw = null;
    if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.levels.delete('me');
    this.active = false;
    this.talking = false;
    if (!silent) this.toast('Voz desactivada.');
    this.paint();
  }

  syncMembers() {
    const names = new Set(this.members().map((n) => n.toLowerCase()));
    for (const name of [...this.peers.keys()]) if (!names.has(name.toLowerCase())) this.closePeer(name, true);
    this.members().slice(0, MAX_PEERS).forEach((n) => { if (!this.peers.has(n)) this.signal(n, { k: 'hello' }); });
  }

  // Cambia el efecto en vivo, sin cortar la conexión con los demás
  setFx(id, quiet) {
    if (!VOICE_FX.some((f) => f.id === id)) return;
    this.fx = id;
    this.save();
    if (this.ctx && this.micSrc && this.dest) {
      try { this.micSrc.disconnect(); } catch (e) { /* ya suelto */ }
      if (this.fxNode) this.fxNode.stop();
      const node = buildVoiceFx(this.ctx, id);
      this.micSrc.connect(node.input);
      node.output.connect(this.dest);
      this.fxNode = node;
      this.applyMonitor();
    }
    if (!quiet) { const f = VOICE_FX.find((x) => x.id === id); this.toast(`Efecto de voz: ${f.name}`); }
    this.paint();
  }

  // Escucharte a ti mismo con el efecto (mejor con audífonos)
  applyMonitor() {
    if (!this.fxNode) return;
    try { this.fxNode.output.disconnect(this.ctx.destination); } catch (e) { /* no estaba */ }
    if (this.monitor) this.fxNode.output.connect(this.ctx.destination);
  }

  applyMic() {
    if (!this.stream) return;
    const open = !this.muted && (!this.ptt || this.talking);
    this.stream.getAudioTracks().forEach((t) => { t.enabled = open; });
  }

  // ------------------------------------------------------------ señalización
  signal(to, data) {
    if (this.mp && this.mp.send) this.mp.send({ type: 'rtc_signal', to, data });
  }

  makePeer(name, initiator) {
    if (this.peers.has(name)) this.closePeer(name, false);
    const pc = new RTCPeerConnection(ICE);
    const peer = { pc, name, state: 'conectando', muted: false, audio: null, queue: [], initiator };
    this.peers.set(name, peer);
    if (this.stream) this.stream.getTracks().forEach((t) => pc.addTrack(t, this.stream));
    pc.onicecandidate = (e) => { if (e.candidate) this.signal(name, { k: 'ice', c: e.candidate }); };
    pc.ontrack = (e) => {
      const stream = e.streams[0];
      if (!stream) return;
      if (!peer.audio) {
        const a = document.createElement('audio');
        a.autoplay = true; a.playsInline = true; a.style.display = 'none';
        document.body.appendChild(a);
        peer.audio = a;
      }
      peer.audio.srcObject = stream;
      peer.audio.volume = peer.muted ? 0 : this.volume;
      peer.audio.play().catch(() => { /* se reproducirá con el siguiente toque */ });
      this.watchLevel(name, stream);
    };
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState;
      peer.state = s === 'connected' ? 'conectado' : (s === 'failed' ? 'sin conexión' : (s === 'disconnected' ? 'reconectando' : 'conectando'));
      if (s === 'failed') this.toast(`No se pudo conectar la voz con ${name}.`);
      this.paint();
    };
    return peer;
  }

  closePeer(name, repaint) {
    const p = this.peers.get(name);
    if (!p) return;
    try { p.pc.close(); } catch (e) { /* ya cerrada */ }
    if (p.audio) { p.audio.srcObject = null; p.audio.remove(); }
    this.levels.delete(name);
    this.peers.delete(name);
    if (repaint) this.paint();
  }

  async onSignal(m) {
    const from = m && m.from;
    const d = m && m.data;
    if (!from || !d || !this.active) return;
    try {
      if (d.k === 'hello') {
        if (this.peers.size >= MAX_PEERS && !this.peers.has(from)) return;
        const peer = this.makePeer(from, true);
        const offer = await peer.pc.createOffer();
        await peer.pc.setLocalDescription(offer);
        this.signal(from, { k: 'offer', sdp: peer.pc.localDescription });
      } else if (d.k === 'offer') {
        let peer = this.peers.get(from);
        if (peer && peer.pc.signalingState === 'have-local-offer') {
          if (this.me().toLowerCase() < String(from).toLowerCase()) return; // yo mando la oferta
          await peer.pc.setLocalDescription({ type: 'rollback' });
        }
        if (!peer || peer.pc.signalingState === 'closed') peer = this.makePeer(from, false);
        await peer.pc.setRemoteDescription(d.sdp);
        await this.flush(peer);
        const answer = await peer.pc.createAnswer();
        await peer.pc.setLocalDescription(answer);
        this.signal(from, { k: 'answer', sdp: peer.pc.localDescription });
      } else if (d.k === 'answer') {
        const peer = this.peers.get(from);
        if (peer && peer.pc.signalingState === 'have-local-offer') { await peer.pc.setRemoteDescription(d.sdp); await this.flush(peer); }
      } else if (d.k === 'ice') {
        const peer = this.peers.get(from);
        if (!peer) return;
        if (peer.pc.remoteDescription) await peer.pc.addIceCandidate(d.c); else peer.queue.push(d.c);
      } else if (d.k === 'bye') {
        this.closePeer(from, true);
      }
    } catch (e) { console.warn('[Voz]', e); }
  }

  async flush(peer) {
    while (peer.queue.length) { try { await peer.pc.addIceCandidate(peer.queue.shift()); } catch (e) { /* candidato viejo */ } }
  }

  // ------------------------------------------------------------ nivel de voz
  watchLevel(key, stream) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!this.ctx) this.ctx = new AC();
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      const src = this.ctx.createMediaStreamSource(stream);
      const an = this.ctx.createAnalyser();
      an.fftSize = 256;
      src.connect(an);
      this.levels.set(key, { an, buf: new Uint8Array(an.frequencyBinCount), level: 0 });
    } catch (e) { /* sin medidor */ }
  }

  tick() {
    let changed = false;
    this.levels.forEach((l, key) => {
      l.an.getByteTimeDomainData(l.buf);
      let peak = 0;
      for (let i = 0; i < l.buf.length; i++) peak = Math.max(peak, Math.abs(l.buf[i] - 128));
      let lvl = peak / 128;
      if (key === 'me' && this.stream && !this.stream.getAudioTracks().some((t) => t.enabled)) lvl = 0;
      if (Math.abs(lvl - l.level) > 0.04) { l.level = lvl; changed = true; }
    });
    if (!changed) return;
    const me = this.levels.get('me');
    const meter = $('voice-meter-bar');
    if (meter) meter.style.width = `${Math.min(100, Math.round(((me ? me.level : 0) * 220)))}%`;
    document.querySelectorAll('#voice-list [data-voice-name]').forEach((row) => {
      const l = this.levels.get(row.dataset.voiceName);
      row.classList.toggle('speaking', !!l && l.level > 0.08);
    });
  }

  // ------------------------------------------------------------ interfaz
  paint() {
    const box = $('voice-box');
    if (!box) return;
    const inRoom = !!(this.lobby && this.lobby.activeRoom);
    const st = $('voice-status');
    const join = $('voice-join');
    const mute = $('voice-mute');
    const mode = $('voice-mode');
    const talk = $('voice-talk');
    if (st) st.textContent = !inRoom ? 'Entra a una sala' : (this.active ? (this.muted ? 'Silenciado' : (this.ptt ? 'Pulsar para hablar' : 'Micrófono abierto')) : 'Desactivada');
    st && st.classList.toggle('on', this.active);
    if (join) { join.textContent = this.active ? 'SALIR DE LA VOZ' : 'ACTIVAR VOZ'; join.disabled = !inRoom && !this.active; join.classList.toggle('danger', this.active); join.classList.toggle('primary', !this.active); }
    if (mute) { mute.disabled = !this.active; mute.textContent = this.muted ? '🔇 ACTIVAR MICRÓFONO' : '🎤 SILENCIARME'; }
    if (mode) { mode.disabled = !this.active; mode.textContent = this.ptt ? 'MODO: PULSAR PARA HABLAR' : 'MODO: MICRÓFONO ABIERTO'; }
    if (talk) { talk.hidden = !(this.active && this.ptt); talk.classList.toggle('held', this.talking); }
    const fxBox = $('voice-fx');
    if (fxBox) {
      fxBox.innerHTML = VOICE_FX.map((f) => `<button type="button" class="voice-chip${f.id === this.fx ? ' sel' : ''}" data-fx="${f.id}"><span>${f.icon}</span>${esc(f.name)}</button>`).join('');
    }
    const mon = $('voice-monitor');
    if (mon) { mon.disabled = !this.active; mon.classList.toggle('sel', this.monitor); mon.textContent = this.monitor ? '👂 ESCUCHÁNDOME' : '👂 ESCUCHARME'; }
    const list = $('voice-list');
    if (list) {
      const names = this.members();
      list.innerHTML = names.length ? names.map((n) => {
        const p = this.peers.get(n);
        const state = !this.active ? '—' : (p ? p.state : 'sin voz');
        return `<div class="voice-row" data-voice-name="${esc(n)}"><span class="voice-dot"></span><b>${esc(n)}</b><small>${esc(state)}</small>${p ? `<button type="button" class="btn" data-voice-mute="${esc(n)}">${p.muted ? '🔇' : '🔊'}</button>` : ''}</div>`;
      }).join('') : '<p class="fr-empty">No hay más jugadores en la sala.</p>';
    }
  }
}
