/* ============================================
   SpanishCards - logica del frontend
   - Carga tarjetas desde /api/cards
   - Maneja el cambio entre las 3 pantallas
   - Auto-evaluacion + estadisticas en localStorage
   ============================================ */

const STORAGE_KEY = 'spanishCardsStats';

// Estado de la app
const state = {
  categories: [],
  cards: [],
  session: {
    queue: [],          // tarjetas pendientes en la sesion actual
    index: 0,
    right: 0,
    wrong: 0,
    flipped: false
  }
};

// Referencias a elementos del DOM
const el = {
  screens: {
    home:     document.getElementById('screen-home'),
    practice: document.getElementById('screen-practice'),
    summary:  document.getElementById('screen-summary')
  },
  statTotal:     document.getElementById('stat-total'),
  statAccuracy:  document.getElementById('stat-accuracy'),
  categories:    document.getElementById('categories'),
  progressText:  document.getElementById('progress-text'),
  flashcard:     document.getElementById('flashcard'),
  cardEnglish:   document.getElementById('card-english'),
  cardSpanish:   document.getElementById('card-spanish'),
  answerButtons: document.getElementById('answer-buttons'),
  btnRight:      document.getElementById('btn-right'),
  btnWrong:      document.getElementById('btn-wrong'),
  btnExit:       document.getElementById('btn-exit'),
  btnHome:       document.getElementById('btn-home'),
  summaryEmoji:   document.getElementById('summary-emoji'),
  summaryTitle:   document.getElementById('summary-title'),
  summaryMessage: document.getElementById('summary-message'),
  summaryRight:   document.getElementById('summary-right'),
  summaryWrong:   document.getElementById('summary-wrong'),
  summaryPercent: document.getElementById('summary-percent')
};

// ---------- Persistencia ----------
function loadStats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { totalReviewed: 0, totalRight: 0 };
    const parsed = JSON.parse(raw);
    return {
      totalReviewed: parsed.totalReviewed || 0,
      totalRight:    parsed.totalRight    || 0
    };
  } catch (err) {
    return { totalReviewed: 0, totalRight: 0 };
  }
}

function saveStats(stats) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
}

function renderHomeStats() {
  const stats = loadStats();
  el.statTotal.textContent = stats.totalReviewed;
  const accuracy = stats.totalReviewed > 0
    ? Math.round((stats.totalRight / stats.totalReviewed) * 100)
    : 0;
  el.statAccuracy.textContent = accuracy + '%';
}

// ---------- Navegacion entre pantallas ----------
function showScreen(name) {
  Object.values(el.screens).forEach(s => s.classList.remove('active'));
  el.screens[name].classList.add('active');
}

// ---------- Pantalla de inicio ----------
function renderCategories() {
  el.categories.innerHTML = '';
  state.categories.forEach(cat => {
    const count = state.cards.filter(c => c.category === cat.id).length;
    const btn = document.createElement('button');
    btn.className = 'category-card';
    btn.innerHTML = `
      <span class="category-emoji">${cat.emoji}</span>
      <span class="category-name">${cat.name}</span>
      <span class="category-count">${count} tarjetas</span>
    `;
    btn.addEventListener('click', () => startSession(cat.id));
    el.categories.appendChild(btn);
  });
}

// ---------- Sesion de practica ----------
function shuffle(array) {
  const copy = array.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function startSession(categoryId) {
  const filtered = state.cards.filter(c => c.category === categoryId);
  state.session = {
    queue: shuffle(filtered),
    index: 0,
    right: 0,
    wrong: 0,
    flipped: false
  };
  showScreen('practice');
  renderCurrentCard();
}

function renderCurrentCard() {
  const { queue, index } = state.session;
  const card = queue[index];
  el.cardEnglish.textContent = card.english;
  el.cardSpanish.textContent = card.spanish;
  el.flashcard.classList.remove('flipped');
  el.answerButtons.classList.add('hidden');
  el.progressText.textContent = `Tarjeta ${index + 1} de ${queue.length}`;
  state.session.flipped = false;
}

function flipCard() {
  if (state.session.flipped) return;
  state.session.flipped = true;
  el.flashcard.classList.add('flipped');
  el.answerButtons.classList.remove('hidden');
}

function answer(wasRight) {
  if (!state.session.flipped) return;
  if (wasRight) state.session.right++;
  else          state.session.wrong++;

  state.session.index++;
  if (state.session.index >= state.session.queue.length) {
    finishSession();
  } else {
    renderCurrentCard();
  }
}

function finishSession() {
  const { right, wrong, queue } = state.session;
  const total = right + wrong;
  const percent = total > 0 ? Math.round((right / total) * 100) : 0;

  // Actualiza estadisticas globales en localStorage
  const stats = loadStats();
  stats.totalReviewed += total;
  stats.totalRight    += right;
  saveStats(stats);

  // Pinta la pantalla de resumen
  el.summaryRight.textContent   = right;
  el.summaryWrong.textContent   = wrong;
  el.summaryPercent.textContent = percent + '%';

  if (percent >= 80) {
    el.summaryEmoji.textContent = '🏆';
    el.summaryTitle.textContent = 'Excelente!';
    el.summaryMessage.textContent = 'Dominas esta categoria. Sigue asi.';
  } else if (percent >= 50) {
    el.summaryEmoji.textContent = '🎉';
    el.summaryTitle.textContent = 'Buen trabajo';
    el.summaryMessage.textContent = 'Vas por buen camino. Repasa las que fallaste.';
  } else {
    el.summaryEmoji.textContent = '💪';
    el.summaryTitle.textContent = 'A seguir practicando';
    el.summaryMessage.textContent = 'La repeticion es la clave. Intentalo de nuevo.';
  }

  showScreen('summary');
}

function exitToHome() {
  renderHomeStats();
  showScreen('home');
}

// ---------- Inicializacion ----------
async function init() {
  // Listeners (registrados una sola vez)
  el.flashcard.addEventListener('click', flipCard);
  el.flashcard.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      flipCard();
    }
  });
  el.btnRight.addEventListener('click', () => answer(true));
  el.btnWrong.addEventListener('click', () => answer(false));
  el.btnExit.addEventListener('click', exitToHome);
  el.btnHome.addEventListener('click', exitToHome);

  // Carga inicial desde el backend
  try {
    const res = await fetch('/api/cards');
    const data = await res.json();
    state.categories = data.categories;
    state.cards      = data.cards;
    renderCategories();
    renderHomeStats();
  } catch (err) {
    el.categories.innerHTML = '<p style="grid-column: 1 / -1; text-align: center; color: var(--color-wrong);">No se pudieron cargar las tarjetas. Recarga la pagina.</p>';
    console.error(err);
  }
}

init();
