
// CLONE XIT - Mini tutorial interactivo (se muestra la primera vez)
// Pasos breves que explican controles y supervivencia. Se puede saltar.
const KEY = 'cloneXit.tutorialDone';

const STEPS = [
  {
    title: 'Bienvenido a Dead Horizon',
    text: 'Sobrevive a la horda en una ciudad en ruinas. Este tutorial corto te enseña lo básico. Puedes saltarlo cuando quieras con el botón «Saltar».'
  },
  {
    title: 'Moverte',
    text: 'En móvil usa el joystick de la izquierda para caminar. En PC usa WASD o las flechas. Mantén SHIFT o el botón RUN para correr.'
  },
  {
    title: 'Mirar alrededor',
    text: 'Desliza el dedo en la mitad derecha de la pantalla para girar la cámara. En PC mueve el ratón manteniendo pulsado.'
  },
  {
    title: 'Disparar y recargar',
    text: 'El botón grande de la derecha dispara. Pulsa R para recargar cuando se acabe el cargador. Apunta a la cabeza para hacer más daño.'
  },
  {
    title: 'Saltar y esquivar',
    text: 'El botón ↑ te hace saltar. Úsalo para subir obstáculos o escapar de los zombis que te rodean.'
  },
  {
    title: 'Recoger objetos',
    text: 'Cuando veas un objeto brillante o un contenedor, aparece el botón E. Púlsalo para recoger suministros, munición y botiquines.'
  },
  {
    title: 'Conducir vehículos',
    text: 'Acércate a un coche y pulsa E para subir. Aparecerán los controles ← → para girar y ↑ ↓ para acelerar o frenar. Vuelve a pulsar E para bajar.'
  },
  {
    title: 'Sobrevivir a la noche',
    text: 'Los zombis son más peligrosos de noche. Busca refugio, vigila tu salud y tu hambre, y administra bien la munición. ¡Buena suerte!'
  }
];

export function shouldShowTutorial() {
  try { return !localStorage.getItem(KEY); } catch (e) { return true; }
}

export function isTutorialDone() {
  try { return !!localStorage.getItem(KEY); } catch (e) { return false; }
}

export function markTutorialDone() {
  try { localStorage.setItem(KEY, '1'); } catch (e) { /* sin almacenamiento */ }
  try { window.dispatchEvent(new CustomEvent('tutorial:done')); } catch (e) { /* sin eventos */ }
}

export function startTutorial(force = false) {
  if (!force && !shouldShowTutorial()) return;
  if (document.getElementById('tutorial-overlay')) return;

  let index = 0;

  const overlay = document.createElement('div');
  overlay.id = 'tutorial-overlay';
  overlay.className = 'tutorial-overlay';
  overlay.innerHTML = `
    <div class="tutorial-card">
      <div class="tutorial-progress"><span id="tut-step"></span></div>
      <h2 id="tut-title"></h2>
      <p id="tut-text"></p>
      <div class="tutorial-actions">
        <button id="tut-skip" type="button" class="tut-skip">Saltar</button>
        <button id="tut-next" type="button" class="tut-next">Siguiente</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  const titleEl = overlay.querySelector('#tut-title');
  const textEl = overlay.querySelector('#tut-text');
  const stepEl = overlay.querySelector('#tut-step');
  const nextBtn = overlay.querySelector('#tut-next');

  const render = () => {
    const s = STEPS[index];
    titleEl.textContent = s.title;
    textEl.textContent = s.text;
    stepEl.textContent = `${index + 1} / ${STEPS.length}`;
    nextBtn.textContent = index === STEPS.length - 1 ? 'Empezar' : 'Siguiente';
  };

  const close = () => {
    overlay.classList.add('closing');
    setTimeout(() => overlay.remove(), 220);
    markTutorialDone();
  };

  nextBtn.addEventListener('click', () => {
    if (index < STEPS.length - 1) { index++; render(); }
    else close();
  });
  overlay.querySelector('#tut-skip').addEventListener('click', close);

  render();
  requestAnimationFrame(() => overlay.classList.add('open'));
}
