import { state, el, getLettersForLanguage }              from './state.js';
import { stopSpeech }              from './speech.js';
import { buildDeck }               from './deck.js';
import { renderStreak, updateProgress, setMessage } from './ui.js';
import { loadNewWord }             from './game.js';
import { updateCurrentItemUI }     from './render.js';

// ── Visibilidade do seletor de idioma ─────────────────────────────────────

/**
 * Exibe ou esconde o seletor de idioma conforme o modo ativo.
 * Apenas Letras, Números e Cores precisam de seleção de idioma.
 */
export function updateLanguageSelectorVisibility() {
  const showFor = ['letters', 'numbers', 'colors'];
  el.languageSelector.style.display = showFor.includes(state.gameMode) ? 'inline-block' : 'none';
}

const practiceModes = {
  letters:   ['Letras', 'letters', 'Toque na letra para ouvir'],
  numbers:   ['Números', 'numbers', 'Que número é este?'],
  colors:    ['Cores', 'palette', 'Que cor é esta?'],
  syllables: ['Palavras', 'book', 'Leia a palavra'],
  phrases:   ['Frases', 'chat', 'Leia a frase'],
  writing:   ['Escrita', 'pencil', 'Monte a palavra'],
};

// ── Troca de modo de jogo ─────────────────────────────────────────────────

/**
 * Altera o modo de jogo, configura a lista de itens correspondente,
 * recria o deck e carrega o primeiro item.
 * @param {'syllables'|'phrases'|'letters'|'numbers'|'colors'|'writing'} mode
 */
export function setMode(mode) {
  state.gameMode = mode;
  const [title, icon, prompt] = practiceModes[mode];
  el.practice.dataset.mode = mode;
  el.practiceName.textContent = title;
  el.practiceIcon.setAttribute('href', 'assets/space/sprites.svg#' + icon);
  el.practicePrompt.textContent = prompt;
  el.nextBtn.textContent = mode === 'numbers' ? 'Próximo ➜' : 'Próxima ➜';
  el.toggleCaseBtn.hidden = mode === 'numbers' || mode === 'writing';
  el.configSection.open = false;

  // Modos que não usam lista customizável escondem o painel de config
  if (mode === 'colors' || mode === 'numbers' || mode === 'writing') {
    el.configSection.style.display = 'none';
    el.configSection.open          = false;
  } else {
    el.configSection.style.display = 'block';
  }

  if (mode === 'syllables') {
    state.words            = [...state.dbSyllables];
    el.wordsInput.value    = state.dbSyllables.join(', ');
    el.configSummary.textContent = 'Carregar/editar lista de palavras (sílabas separadas por "-")';
    el.configHelp.innerHTML =
      'Separe por vírgula, ponto-e-vírgula ou quebra de linha. Ex.: <code>ca-sa</code>, <code>ho-ra</code>, <code>so-fá</code>';

  } else if (mode === 'letters') {
    state.words            = getLettersForLanguage(state.selectedLanguage);
    el.wordsInput.value    = state.words.join(', ');
    el.configSummary.textContent = 'Carregar/editar lista de letras';
    el.configHelp.innerHTML =
      'Separe por vírgula, ponto-e-vírgula ou quebra de linha. Ex.: <code>A</code>, <code>B</code>, <code>C</code>';

  } else if (mode === 'numbers') {
    state.words = [];
    for (let i = state.numbersRange.min; i <= state.numbersRange.max; i++) {
      state.words.push(String(i));
    }

  } else if (mode === 'colors') {
    state.words            = state.dbColors.map(c => JSON.stringify(c));

  } else if (mode === 'writing') {
    state.words            = state.dbWriting.map(w => JSON.stringify(w));

  } else {
    // phrases
    state.words            = [...state.dbPhrases];
    el.wordsInput.value    = state.dbPhrases.join('\n');
    el.configSummary.textContent = 'Carregar/editar lista de frases';
    el.configHelp.innerHTML =
      'Separe por quebra de linha. Ex.: <code>O gato mia</code>, <code>A lua brilha</code>';
  }

  state.streak       = 0;
  state.sessionWords = 0;
  buildDeck();
  loadNewWord();
  renderStreak(0);
  updateProgress();
  updateLanguageSelectorVisibility();
  el.modeSelection.classList.add('hidden');
  el.practice.classList.remove('hidden');
  window.scrollTo(0, 0);
}

// ── Listeners de seleção de modo ─────────────────────────────────────────

/**
 * Registra todos os eventos dos botões de seleção e configuração de modos,
 * incluindo configuração de Números, configuração de Escrita,
 * botão "Trocar" e seletor de idioma.
 */
export function initModeListeners() {
  el.settingsBtn.addEventListener('click', () => el.practiceSettings.showModal());

  // ── Botões de seleção de modo ─────────────────────────────────────────────
  el.modeSyllablesBtn.addEventListener('click', () => setMode('syllables'));
  el.modePhrasesBtn.addEventListener('click',   () => setMode('phrases'));
  el.modeLettersBtn.addEventListener('click',   () => setMode('letters'));
  el.modeColorsBtn.addEventListener('click',    () => setMode('colors'));

  // Números: abre painel de configuração antes de iniciar
  el.modeNumbersBtn.addEventListener('click', () => {
    el.modeSelection.classList.add('hidden');
    el.numbersConfig.classList.remove('hidden');
  });

  // ── Configuração de Números ───────────────────────────────────────────────
  el.minNumber.addEventListener('input', e => {
    const value = parseInt(e.target.value);
    el.minNumberValue.textContent = value;
    if (parseInt(el.maxNumber.value) < value) {
      el.maxNumber.value            = value;
      el.maxNumberValue.textContent = value;
    }
  });

  el.maxNumber.addEventListener('input', e => {
    const value = parseInt(e.target.value);
    el.maxNumberValue.textContent = value;
    if (parseInt(el.minNumber.value) > value) {
      el.minNumber.value            = value;
      el.minNumberValue.textContent = value;
    }
  });

  el.confirmNumbersBtn.addEventListener('click', () => {
    state.numbersRange.min = parseInt(el.minNumber.value);
    state.numbersRange.max = parseInt(el.maxNumber.value);
    el.numbersConfig.classList.add('hidden');
    setMode('numbers');
  });

  el.cancelNumbersBtn.addEventListener('click', () => {
    el.numbersConfig.classList.add('hidden');
    el.modeSelection.classList.remove('hidden');
  });

  // ── Configuração de Escrita ───────────────────────────────────────────────
  el.modeWritingBtn.addEventListener('click', () => {
    el.modeSelection.classList.add('hidden');
    el.writingConfig.classList.remove('hidden');
  });

  el.extraLetters.addEventListener('input', e => {
    el.extraLettersValue.textContent = e.target.value;
  });

  el.confirmWritingBtn.addEventListener('click', () => {
    state.writingExtraLetters = parseInt(el.extraLetters.value);
    el.writingConfig.classList.add('hidden');
    setMode('writing');
  });

  el.cancelWritingBtn.addEventListener('click', () => {
    el.writingConfig.classList.add('hidden');
    el.modeSelection.classList.remove('hidden');
  });

  // ── Botão "Trocar" ────────────────────────────────────────────────────────
  el.changeModeBtn.addEventListener('click', () => {
    clearTimeout(state.practiceTimer);
    state.practiceTimer = null;
    stopSpeech();
    el.practice.classList.add('hidden');
    el.modeSelection.classList.remove('hidden');
    window.scrollTo(0, 0);
  });

  // ── Seletor de idioma ─────────────────────────────────────────────────────
  el.languageSelector.addEventListener('change', e => {
    state.selectedLanguage = e.target.value;
    localStorage.setItem('selectedLanguage', state.selectedLanguage);
    if (state.gameMode === 'letters' && state.idx >= 0) {
      // Troca o alfabeto inteiro (ex.: cirílico em russo) e reinicia o deck
      state.words = getLettersForLanguage(state.selectedLanguage);
      buildDeck();
      loadNewWord();
    } else if (
      (state.gameMode === 'colors' || state.gameMode === 'numbers') &&
      state.idx >= 0
    ) {
      updateCurrentItemUI();
    }
  });
}
