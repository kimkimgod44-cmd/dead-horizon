// CLONE XIT - Mensajes rápidos para la sala y la partida (un toque envía la frase)
const PHRASES = [
  ['👍', 'Entendido'], ['🆘', '¡Necesito ayuda!'], ['⚠️', '¡Cuidado!'], ['📍', 'Voy para allá'],
  ['🧟', '¡Horda cerca!'], ['🎯', 'Enemigo a la vista'], ['💊', 'Necesito curación'], ['🔫', 'Sin munición']
];

export class QuickChat {
  constructor(game) {
    this.game = game;
    this.cool = 0;
    this._mount('match-chat-body', 'match');
    this._mount('room-chat-panel', 'room');
  }

  _mount(hostId, kind) {
    const host = document.getElementById(hostId);
    if (!host || host.querySelector('.qchat')) return;
    const row = document.createElement('div');
    row.className = 'qchat';
    row.innerHTML = PHRASES.map(([ico, txt], i) => `<button type="button" data-q="${i}" title="${txt}"><span>${ico}</span>${kind === 'match' ? '' : txt}</button>`).join('');
    row.addEventListener('click', (e) => {
      const b = e.target.closest('[data-q]');
      if (!b) return;
      e.preventDefault();
      this.send(Number(b.dataset.q));
    });
    if (kind === 'room') host.parentNode.insertBefore(row, host);
    else host.appendChild(row);
  }

  send(i) {
    const mp = this.game.multiplayer;
    const [ico, txt] = PHRASES[i] || [];
    if (!txt) return;
    if (!mp || !mp.isConnected || !mp.currentRoom) { this.game.depth3?.showToast?.('Entra a una sala para usar mensajes rápidos.', 2200); return; }
    const now = Date.now();
    if (now - this.cool < 1200) return;
    this.cool = now;
    mp.sendChat(`${ico} ${txt}`);
  }
}
