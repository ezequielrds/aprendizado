import { state, el,
         SYLLABLE_PATTERN, LETTER_PATTERN, NUMBER_PATTERN } from './state.js';
import { buildDeck, nextFromDeck }                           from './deck.js';
import { renderWord, stripHyphens,
         getWordDifficulty, getItemTypePlural }              from './render.js';
import { setMessage, renderStreak,
         animateMascot, updateProgress,
         getEncouragingMessage }                             from './ui.js';
import { updateHighScore, checkAchievements }                from './scoring.js';
import { playSuccessSound, playEncouragement }               from './audio.js';
import { getVoiceForLanguage }                               from './speech.js';

// ── Carregamento de nova palavra/item ─────────────────────────────────────

/**
 * Avança para o próximo item do deck, reseta o estado da rodada
 * e atualiza toda a interface.
 */
export function loadNewWord() {
  clearTimeout(state.practiceTimer);
  state.practiceTimer = null;
  el.correctBtn.disabled = false;
  el.nextBtn.disabled = false;
  nextFromDeck();
  state.usedHelp = false;
  state.syllablesClicked.clear();
  const writing = state.gameMode === 'writing';
  const reading = state.gameMode === 'syllables' || state.gameMode === 'phrases';
  el.speakBtn.style.display = (reading || writing) ? 'none' : '';
  el.correctBtn.hidden = !reading;
  el.nextBtn.hidden = writing;

  const w = state.words[state.deck[state.idx]];
  renderWord(w, false);
  setMessage('');

  const difficulty = getWordDifficulty(w);
  if (difficulty.hidden) {
    el.wordDifficulty.style.display = 'none';
  } else {
    el.wordDifficulty.style.display   = 'block';
    el.wordDifficulty.textContent      = difficulty.text;
  }
}

// A mesma rodada só pode pontuar uma vez, inclusive durante a animação.
export function advanceAfterFeedback(delay) {
  el.correctBtn.disabled = true;
  el.nextBtn.disabled = true;
  state.practiceTimer = setTimeout(loadNewWord, delay);
}

// ── Listeners dos controles principais do jogo ────────────────────────────

/**
 * Registra todos os eventos dos botões e atalhos de teclado do jogo.
 */
export function initGameListeners() {

  // ── "Acertei sozinho(a)" ─────────────────────────────────────────────────
  function awardItem() {
    if (state.usedHelp) {
      state.streak = 0;
      renderStreak(state.streak);
      setMessage('Boa! Tente acertar a próxima sem ajuda para ganhar pontos. 🎯', 'muted');
      advanceAfterFeedback(650);
      return;
    }
    state.streak++;
    state.totalWords++;
    state.sessionWords++;
    localStorage.setItem('learningTotalItems', String(state.totalWords));
    el.word.classList.add('bounce');
    setTimeout(() => el.word.classList.remove('bounce'), 600);
    animateMascot('happy');
    playSuccessSound();
    renderStreak(state.streak);
    updateProgress();
    let message = getEncouragingMessage() + ' +1 🎯';
    if (state.streak === 3)  message = '🔥 3 seguidas! Você está pegando fogo!';
    else if (state.streak === 5)  message = '⚡ 5 seguidas! Incrível!';
    else if (state.streak === 10) message = '💫 10 seguidas! FENOMENAL!';
    setMessage(message, 'win');
    updateHighScore();
    checkAchievements();
    advanceAfterFeedback(650);
  }
  el.correctBtn.addEventListener('click', awardItem);

  // ── "Próxima" ─────────────────────────────────────────────────────────────
  el.nextBtn.addEventListener('click', () => {
    // Modos em que "Próxima" equivale a acertar (não há resposta certa/errada explícita)
    if (state.gameMode === 'letters' || state.gameMode === 'numbers' || state.gameMode === 'colors') {
      awardItem();
      return;
    }

    // Nos outros modos "Próxima" pula sem pontuar
    state.streak = 0;
    renderStreak(0);
    if (state.usedHelp) {
      setMessage('Sem estrela nesta, pois a ajuda foi usada. Você consegue na próxima!');
    } else {
      setMessage('Sequência zerada ao pular.');
    }
    loadNewWord();
  });

  // ── "Embaralhar novamente" ────────────────────────────────────────────────
  el.shuffleBtn.addEventListener('click', () => {
    buildDeck();
    loadNewWord();
    el.practiceSettings.close();
    setMessage('Lista embaralhada novamente.');
  });

  // ── "Usar lista" (lista customizada) ─────────────────────────────────────
  el.wordsInput.addEventListener('input', () => el.wordsInput.setCustomValidity(''));
  el.loadBtn.addEventListener('click', () => {
    const raw   = el.wordsInput.value.trim();
    const parts = raw.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
    let onlyValid;

    if (state.gameMode === 'syllables') {
      onlyValid = parts.filter(w => SYLLABLE_PATTERN.test(w));
      if (!onlyValid.length) {
        el.wordsInput.setCustomValidity('Nenhuma palavra válida encontrada. Use hífens para separar sílabas (ex.: ca-sa).');
        el.wordsInput.reportValidity();
        return;
      }
    } else if (state.gameMode === 'letters') {
      onlyValid = parts.filter(w => LETTER_PATTERN.test(w));
      if (!onlyValid.length) {
        el.wordsInput.setCustomValidity('Nenhuma letra válida encontrada. Digite apenas letras individuais.');
        el.wordsInput.reportValidity();
        return;
      }
    } else if (state.gameMode === 'numbers') {
      onlyValid = parts.filter(w => NUMBER_PATTERN.test(w));
      if (!onlyValid.length) {
        el.wordsInput.setCustomValidity('Nenhum número válido encontrado. Digite apenas números.');
        el.wordsInput.reportValidity();
        return;
      }
    } else {
      onlyValid = parts.filter(w => w.length > 0);
      if (!onlyValid.length) {
        el.wordsInput.setCustomValidity('Nenhuma frase válida encontrada. Digite pelo menos uma frase.');
        el.wordsInput.reportValidity();
        return;
      }
    }

    el.practiceSettings.close();
    state.words = onlyValid;
    buildDeck();
    loadNewWord();
    setMessage(`Carregado ${state.words.length} ${getItemTypePlural(state.gameMode)}.`, 'muted');
  });

  // ── Alternar maiúsculas/minúsculas ────────────────────────────────────────
  el.toggleCaseBtn.addEventListener('click', () => {
    document.body.classList.toggle('uppercase-mode');
    el.practiceSettings.close();
  });

  // ── Botão "Ouvir" (palavra completa) ─────────────────────────────────────
  el.speakBtn.addEventListener('click', () => {
    if (['letters', 'numbers', 'colors'].includes(state.gameMode)) {
      el.word.querySelector('button').click();
      return;
    }
    if (!('speechSynthesis' in window)) {
      setMessage('Recurso de voz não suportado neste navegador.', 'warn');
      return;
    }
    const langToUse =
      state.gameMode === 'syllables' || state.gameMode === 'phrases'
        ? 'pt-BR'
        : state.selectedLanguage;
    const u = new SpeechSynthesisUtterance(stripHyphens(state.words[state.deck[state.idx]]));
    const v = getVoiceForLanguage(langToUse);
    if (v) u.voice = v;
    u.lang   = langToUse;
    u.rate   = 0.95;
    u.pitch  = 1.0;
    u.volume = 1.0;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  });

  // ── Atalhos de teclado ────────────────────────────────────────────────────
  window.addEventListener('keydown', e => {
    if (state.adventure || document.querySelector('.mode-overlay:not(.hidden), dialog[open]')) return;
    if (['INPUT', 'TEXTAREA', 'BUTTON', 'SELECT', 'SUMMARY'].includes(document.activeElement.tagName)) return;
    if (state.gameMode === 'writing' || state.gameMode === 'flags' || state.gameMode === 'math') return; // modos com interação própria
    if (e.key === 'Enter') {
      e.preventDefault();
      (el.correctBtn.hidden ? el.nextBtn : el.correctBtn).click();
    } else if (e.key === ' ') {
      e.preventDefault();
      el.nextBtn.click();
    } else if (e.key.toLowerCase() === 'h' && el.helpBtn.style.display !== 'none') {
      e.preventDefault();
      el.helpBtn.click();
    }
  });

  // ── Mascote (clique para encorajamento) ───────────────────────────────────
  el.mascot.addEventListener('click', () => {
    animateMascot('excited');
    playEncouragement();
  });
}
