/**
 * script.js — Ponto de entrada da aplicação Aprendizado.
 *
 * Responsabilidades deste arquivo:
 *  1. Inicializar a UI com os valores persistidos
 *  2. Registrar todos os listeners (via funções init* dos módulos)
 *  3. Carregar os dados dos JSONs de forma assíncrona
 *  4. Registrar o Service Worker
 */

import { state, el }          from './modules/state.js';
import { setMessage }          from './modules/ui.js';
import { initSpeechListeners } from './modules/speech.js';
import { calculateLevel, initScoringListeners } from './modules/scoring.js';
import { initRenderListeners } from './modules/render.js';
import { initGameListeners }   from './modules/game.js';
import { initModeListeners }   from './modules/mode.js';
import { initWritingGlobals }  from './modules/writing.js';
import { initFlagsListeners }  from './modules/flags.js';
import { initAdventure }       from './modules/adventure.js';
import { initMathListeners }   from './modules/math.js';

// ── Constantes de versão (devem vir antes de qualquer uso) ─────────────────
const SERVICE_WORKER_VERSION = '2.5.2';
const SERVICE_WORKER_RELOAD_KEY = 'aprendizado-sw-reloaded-version';
let controllerChangeHandled = false;

// ── 1. Inicialização imediata da UI ───────────────────────────────────────

calculateLevel();
el.highScore.textContent      = state.high;
el.speakBtn.style.display     = 'none';
el.languageSelector.value     = state.selectedLanguage;
document.body.classList.add('uppercase-mode');

// Exibe a versão do app nos ajustes (fonte canônica: SERVICE_WORKER_VERSION)
const appVersionEl = document.getElementById('appVersion');
if (appVersionEl) appVersionEl.textContent = `v${SERVICE_WORKER_VERSION}`;

// ── 2. Registro de listeners de todos os módulos ──────────────────────────

initSpeechListeners();    // Vozes TTS + expõe window.speakWord
initScoringListeners();   // Reset de sessão e recorde total
initRenderListeners();    // Botão de ajuda (Mostrar/Esconder sílabas)
initGameListeners();      // correctBtn, nextBtn, shuffleBtn, loadBtn, speakBtn, teclado, mascote
initModeListeners();      // Seleção de modo, config Números, config Escrita, idioma
initWritingGlobals();     // Expõe window.handleLetterClick e window.handleSlotClick
initFlagsListeners();     // Configuração e partida Bandeiras do Mundo
initMathListeners();      // Partida Matemática: níveis, respostas e progressão

initAdventure();

function requestSkipWaiting(registration) {
  if (registration?.waiting) {
    registration.waiting.postMessage({ type: 'SKIP_WAITING' });
  }
}

let pendingUpdateRegistration = null;
el.homeUpdateBtn.addEventListener('click', () => {
  el.homeUpdateBtn.disabled = true;
  updateAppBtn.click();
});
const updateAppBtn = document.getElementById('updateAppBtn');

if (updateAppBtn) {
  updateAppBtn.addEventListener('click', () => {
    if (!pendingUpdateRegistration) return;
    updateAppBtn.disabled = true;
    updateAppBtn.textContent = 'Atualizando…';
    // Um toque explícito inicia uma nova tentativa mesmo se o navegador
    // restaurou o HTML antigo após a última atualização.
    try { sessionStorage.removeItem(SERVICE_WORKER_RELOAD_KEY); } catch { /* opcional */ }
    requestSkipWaiting(pendingUpdateRegistration);
  });
}

/**
 * Exibe o botão "⬆ Atualizar": há um worker novo instalado esperando para
 * assumir. Só aparece quando já existe um controller (ou seja, não é a
 * primeira instalação — nela o worker ativa sozinho).
 */
function showUpdateButton(registration) {
  if (!updateAppBtn || !registration?.waiting) return;
  pendingUpdateRegistration = registration;
  updateAppBtn.hidden = false;
  el.homeUpdateBtn.hidden = false;
}

function watchServiceWorkerInstallation(registration) {
  // Um worker já esperando (ex.: baixado numa visita anterior) libera o botão.
  if (registration.waiting && navigator.serviceWorker.controller) {
    showUpdateButton(registration);
  }

  const observedWorkers = new WeakSet();
  const observeInstallingWorker = () => {
    const worker = registration.installing;
    if (!worker || observedWorkers.has(worker)) return;

    observedWorkers.add(worker);
    worker.addEventListener('statechange', () => {
      // 'installed' com controller ativo = nova versão pronta, aguardando o toque do usuário.
      if (worker.state === 'installed' && navigator.serviceWorker.controller) {
        showUpdateButton(registration);
      }
    });
  };

  registration.addEventListener('updatefound', observeInstallingWorker);
  observeInstallingWorker();
}

function reloadOnceOnControllerChange() {
  let wasControlled = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!wasControlled) {
      wasControlled = true;
      return;
    }
    if (controllerChangeHandled) return;
    controllerChangeHandled = true;

    try {
      if (sessionStorage.getItem(SERVICE_WORKER_RELOAD_KEY) === SERVICE_WORKER_VERSION) return;
      sessionStorage.setItem(SERVICE_WORKER_RELOAD_KEY, SERVICE_WORKER_VERSION);
    } catch {
      // The in-memory guard still prevents a reload loop if storage is unavailable.
    }

    window.location.reload();
  });
}

// ── 3. Carregamento assíncrono dos dados ──────────────────────────────────

async function initGame() {
  try {
    const [resWords, resPhrases, resLetters, resColors, resWriting, resCountries, resCountryCuriosities] = await Promise.all([
      fetch('words.json'),
      fetch('phrases.json'),
      fetch('letters.json'),
      fetch('colors.json'),
      fetch('writing.json'),
      fetch('data/countries.json'),
      fetch('data/country-curiosities.pt-BR.json'),
    ]);

    if (!resWords.ok || !resPhrases.ok || !resLetters.ok || !resColors.ok || !resWriting.ok || !resCountries.ok || !resCountryCuriosities.ok) {
      throw new Error('Erro ao carregar dados');
    }

    state.dbSyllables = await resWords.json();
    state.dbPhrases   = await resPhrases.json();
    state.dbLetters   = await resLetters.json();
    state.dbColors    = await resColors.json();
    state.dbWriting   = await resWriting.json();
    const [countries, countryCuriosities] = await Promise.all([
      resCountries.json(),
      resCountryCuriosities.json(),
    ]);
    state.dbCountries = countries.map(country => ({
      ...country,
      curiosity: countryCuriosities[country.code]?.text || '',
    }));
    el.modeFlagsBtn.disabled = false;

    el.wordsInput.value = state.dbSyllables.join(', ');
  } catch (error) {
    console.error(error);
    setMessage('Erro ao carregar dados: ' + error.message, 'danger');
  }
}

initGame();

// ── 4. Service Worker ─────────────────────────────────────────────────────

if ('serviceWorker' in navigator) {
  reloadOnceOnControllerChange();

  // Verifica atualização imediatamente ao abrir o PWA (não espera o 'load').
  // Se houver nova versão, o SW a baixa e o botão "⬆ Atualizar" aparece no
  // cabeçalho — nada muda sozinho na tela da criança. Ao tocar no botão, o
  // SW novo assume (skipWaiting) e o app recarrega via 'controllerchange'.
  // Se estiver offline ou não houver novidade, o cache offline atual é mantido.
  navigator.serviceWorker.register(`./sw.js?v=${SERVICE_WORKER_VERSION}`, {
    updateViaCache: 'none',
  }).then(registration => {
    watchServiceWorkerInstallation(registration);
    return registration.update().then(() => {
      if (registration.waiting && navigator.serviceWorker.controller) {
        showUpdateButton(registration);
      }
    });
  }).catch(err => {
    console.warn('Service worker unavailable (offline?):', err);
  });
}
