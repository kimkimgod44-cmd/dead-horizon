export class MusicPlayer {
  constructor(audioSystem) {
    this.audioSystem = audioSystem;
    this.audio = document.getElementById('radio-audio-element') || new Audio();
    this.audio.preload = 'auto';
    this.volume = 0.85;
    this.audio.volume = this.volume;
    this.currentIndex = 0;
    this.isPlaying = false;
    this.statusMessage = 'Lista para emitir';

    this.tracks = [
      { id: 'track-00', title: 'Felices Fiestas', artist: 'Dead Horizon', src: 'audio/music/00_felices_fiestas_dead_horizon.mp3' },
      { id: 'track-01', title: 'Amor de Siempre', artist: 'Cuco', src: 'audio/music/01_amor_de_siempre.mp3' },
      { id: 'track-02', title: 'De Nube en Nube', artist: 'La Santa Grifa', src: 'audio/music/02_de_nube_en_nube.mp3' },
      { id: 'track-03', title: 'Aún Te Pienso', artist: 'La Santa Grifa', src: 'audio/music/03_aun_te_pienso.mp3' },
      { id: 'track-04', title: 'Déjate Querer', artist: 'La Santa Grifa', src: 'audio/music/04_dejate_querer.mp3' },
      { id: 'track-05', title: 'Lo Que Siento', artist: 'Cuco', src: 'audio/music/05_lo_que_siento.mp3' },
      { id: 'track-06', title: 'Regresen El Tiempo', artist: 'La Santa Grifa', src: 'audio/music/06_regresen_el_tiempo.mp3' },
      { id: 'track-07', title: 'Lover Is a Day', artist: 'Cuco', src: 'audio/music/07_lover_is_a_day.mp3' },
      { id: 'track-08', title: 'Monalisa', artist: 'La Santa Grifa', src: 'audio/music/08_monalisa.mp3' },
      { id: 'track-09', title: 'Piel Canela', artist: 'Cuco', src: 'audio/music/09_piel_canela.mp3' },
      { id: 'track-10', title: 'Niña Elegante', artist: 'La Santa Grifa', src: 'audio/music/10_nina_elegante.mp3' },
      { id: 'track-11', title: 'Piel Con Piel', artist: '—', src: 'audio/music/11_piel_con_piel.mp3' },
      { id: 'track-12', title: 'Sexto Sentido', artist: '—', src: 'audio/music/12_sexto_sentido.mp3' },
      { id: 'track-13', title: 'Tócame', artist: '—', src: 'audio/music/13_tocame.mp3' },
      { id: 'track-14', title: 'Solo Mintió', artist: '—', src: 'audio/music/14_solo_mintio.mp3' },
      { id: 'track-15', title: 'Vete Ya', artist: '—', src: 'audio/music/15_vete_ya.mp3' }
    ];

    this._playToken = 0;
    this._loadedId = null;
    this._mode = 'direct';
    this._blobUrl = null;
    this._watchdog = null;
    this._blocked = false;
    this._userPaused = false;

    this.audio.addEventListener('ended', () => {
      this.next();
    });

    this.audio.addEventListener('playing', () => {
      this._clearWatchdog();
      this._blocked = false;
      this.isPlaying = true;
      this.statusMessage = this._mode === 'blob' ? 'En emisión (modo compatible)' : 'En emisión';
      this.updateUI();
    });

    this.audio.addEventListener('waiting', () => {
      if (!this.audio.paused) {
        this.statusMessage = 'Cargando…';
        this.updateUI();
      }
    });

    this.audio.addEventListener('pause', () => {
      if (this.audio.ended) return;
      this.isPlaying = false;
      if (!this._loading) this.statusMessage = 'Pausado';
      this.updateUI();
    });

    this.audio.addEventListener('error', () => {
      const err = this.audio.error;
      console.warn('Radio audio error:', err);
      this.isPlaying = false;
      const track = this.currentTrack();
      if (this._mode === 'direct' && track && !this._userPaused) {
        this.playViaBlob(track, this._playToken);
        return;
      }
      const codes = { 1: 'cancelada', 2: 'error de red', 3: 'archivo dañado', 4: 'archivo no encontrado o formato no compatible' };
      this.statusMessage = 'Error ' + (err ? err.code : '?') + ': ' + (codes[err && err.code] || 'desconocido');
      this.updateUI();
    });
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    this.audio.volume = this.volume;
  }

  _clearWatchdog() {
    if (this._watchdog) { clearTimeout(this._watchdog); this._watchdog = null; }
  }

  _releaseBlob() {
    if (this._blobUrl) {
      try { URL.revokeObjectURL(this._blobUrl); } catch (e) { /* sin acción */ }
      this._blobUrl = null;
    }
  }

  _absolute(src) {
    try { return new URL(src, document.baseURI).href; } catch (e) { return src; }
  }

  play(index = this.currentIndex) {
    if (index >= 0 && index < this.tracks.length) {
      this.currentIndex = index;
    }
    const track = this.tracks[this.currentIndex];
    if (!track) return;

    if (this.audioSystem && this.audioSystem.ctx && this.audioSystem.ctx.state === 'suspended') {
      this.audioSystem.ctx.resume().catch(() => {});
    }

    this._userPaused = false;
    this._playToken += 1;
    const token = this._playToken;
    this._clearWatchdog();

    if (this._loadedId !== track.id || this.audio.error) {
      this._releaseBlob();
      this._mode = 'direct';
      this._loadedId = track.id;
      this.audio.src = this._absolute(track.src);
      this.audio.load();
    }
    this.audio.volume = this.volume;
    this.statusMessage = 'Cargando pista...';
    this.updateUI();
    this.executePlay(token);

    // Si en 4,5 s no suena, se descarga el archivo completo y se reproduce desde memoria
    this._watchdog = setTimeout(() => {
      if (token === this._playToken && !this.isPlaying && !this._blocked && !this._userPaused && this._mode === 'direct') {
        this.playViaBlob(track, token);
      }
    }, 4500);
  }

  playViaBlob(track, token) {
    if (this._mode === 'blob' && this._loadedId === track.id && this._blobUrl) return;
    this._mode = 'blob';
    this._loading = true;
    this.statusMessage = 'Cargando (modo compatible)…';
    this.updateUI();
    fetch(this._absolute(track.src), { cache: 'force-cache' })
      .then((r) => {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.blob();
      })
      .then((blob) => {
        this._loading = false;
        if (token !== this._playToken || this._userPaused) return;
        this._releaseBlob();
        this._blobUrl = URL.createObjectURL(new Blob([blob], { type: 'audio/mpeg' }));
        this._loadedId = track.id;
        this.audio.src = this._blobUrl;
        this.audio.load();
        this.executePlay(token);
      })
      .catch((err) => {
        this._loading = false;
        this.isPlaying = false;
        this.statusMessage = 'No se pudo cargar «' + track.title + '» (' + (err && err.message ? err.message : 'sin conexión') + ')';
        this.updateUI();
      });
  }

  executePlay(token = this._playToken) {
    try {
      const p = this.audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (token !== this._playToken) return;
          this.isPlaying = true;
          this.updateUI();
        }).catch((err) => {
          if (token !== this._playToken) return;
          if (err && err.name === 'AbortError') return;
          if (err && err.name === 'NotAllowedError') {
            this._blocked = true;
            this.statusMessage = 'Toca ▶ para escuchar';
          } else {
            console.warn('Audio play falló:', err);
            this.statusMessage = 'No se pudo reproducir (' + (err && err.name ? err.name : 'error') + ')';
          }
          this.isPlaying = false;
          this.updateUI();
        });
      }
    } catch (e) {
      this.statusMessage = 'Toca ▶ para iniciar';
      this.isPlaying = false;
      this.updateUI();
    }
  }

  pause() {
    this._userPaused = true;
    this._clearWatchdog();
    this.audio.pause();
    this.isPlaying = false;
    this.statusMessage = 'Pausado';
    this.updateUI();
  }

  toggle() {
    if (this.isPlaying) {
      this.pause();
    } else {
      this.play(this.currentIndex);
    }
  }

  next() {
    this.currentIndex = (this.currentIndex + 1) % this.tracks.length;
    this.play(this.currentIndex);
  }

  prev() {
    this.currentIndex = (this.currentIndex - 1 + this.tracks.length) % this.tracks.length;
    this.play(this.currentIndex);
  }

  currentTrack() {
    return this.tracks[this.currentIndex];
  }

  updateUI() {
    const titleEl = document.getElementById('radio-track-title');
    const artistEl = document.getElementById('radio-track-artist');
    const statusEl = document.getElementById('radio-track-status');
    const playBtn = document.getElementById('btn-radio-play');
    const hudBtn = document.getElementById('btn-radio-hud');
    const track = this.currentTrack();

    if (titleEl && track) titleEl.textContent = track.title;
    if (artistEl && track) artistEl.textContent = track.artist;
    if (statusEl) statusEl.textContent = this.statusMessage;
    if (playBtn) playBtn.textContent = this.isPlaying ? '⏸ Pausar' : '▶ Reproducir';
    if (hudBtn) hudBtn.classList.toggle('playing', this.isPlaying);

    const volEl = document.getElementById('radio-volume');
    if (volEl && document.activeElement !== volEl) volEl.value = String(this.volume);
    const items = document.querySelectorAll('.radio-playlist-item');
    items.forEach((item, idx) => {
      item.classList.toggle('active', idx === this.currentIndex);
    });
  }
}
