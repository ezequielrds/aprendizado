import { state, el, numberTranslations } from './state.js';
import { shuffle }                        from './deck.js';
import { getVoiceForLanguage, speakWord } from './speech.js';
import { setMessage, renderStreak }       from './ui.js';

// ── Helpers de renderização ────────────────────────────────────────────────

/**
 * Retorna o nome da cor localizado para o idioma dado.
 * Suporta tanto `name` string quanto `name` objeto multilíngue.
 * @param {object} colorData
 * @param {string} language
 * @returns {string}
 */
export function getLocalizedColorName(colorData, language) {
  return typeof colorData.name === 'object'
    ? (colorData.name[language] || colorData.name['pt-BR'])
    : colorData.name;
}

/**
 * Retorna a label plural do tipo de item para o modo informado.
 * @param {string} mode
 * @returns {string}
 */
export function getItemTypePlural(mode) {
  const types = {
    phrases:   'frase(s)',
    letters:   'letra(s)',
    numbers:   'número(s)',
    colors:    'cor(es)',
    syllables: 'palavra(s)',
    writing:   'palavra(s)',
  };
  return types[mode] || 'item(s)';
}

/**
 * Exibe o número de sílabas ou de palavras no cabeçalho.
 */
export function getWordDifficulty(text) {
  const phrase = state.gameMode === 'phrases';
  if (!phrase && state.gameMode !== 'syllables') return { hidden: true };
  const count = text.split(phrase ? /\s+/ : '-').length;
  const unit = phrase ? 'palavra' : 'sílaba';
  return { text: count + ' ' + unit + (count > 1 ? 's' : ''), hidden: false };
}

/**
 * Remove hífens e espaços extras do texto para leitura contínua.
 * Nos modos que não usam hífens a string é devolvida intacta.
 * @param {string} text
 * @returns {string}
 */
export function stripHyphens(text) {
  if (
    state.gameMode === 'phrases' ||
    state.gameMode === 'letters' ||
    state.gameMode === 'numbers' ||
    state.gameMode === 'colors'  ||
    state.gameMode === 'writing'
  ) return text;
  return text.replace(/\s+/g, '').replace(/-/g, '');
}

// ── Handler de clique em sílaba / item ────────────────────────────────────

/**
 * Trata o clique em um botão de sílaba, palavra, letra, número ou cor.
 * Faz a síntese de voz do item clicado e verifica se todas as sílabas
 * foram clicadas para liberar o botão "Ouvir".
 * @param {Event} e
 */
export function handleSyllableClick(e) {
  const index = parseInt(e.target.dataset.index);
  const text  = state.words[state.deck[state.idx]];
  let parts;
  let syllable;

  if (state.gameMode === 'phrases') {
    parts    = text.split(/\s+/g);
    syllable = parts[index];
  } else if (state.gameMode === 'letters') {
    syllable = text;
    // No alfabeto cirílico (ru-RU), a voz TTS lê uma letra MAIÚSCULA isolada
    // como o *nome* da letra (ex.: "Е" vira "ye"/explicação) em vez do som.
    // Falando a minúscula, o motor entrega o fonema puro (só a letra).
    if (state.selectedLanguage === 'ru-RU') {
      syllable = syllable.toLocaleLowerCase('ru');
    }
  } else if (state.gameMode === 'numbers') {
    syllable = e.target.dataset.speak || text;
  } else if (state.gameMode === 'colors') {
    syllable = e.target.dataset.color;
    const nameDisplay = el.word.querySelector('#colorNameDisplay');
    if (nameDisplay) nameDisplay.style.opacity = '1';
  } else {
    parts    = text.split('-');
    syllable = parts[index];
  }

  e.target.classList.add('clicked');
  setTimeout(() => e.target.classList.remove('clicked'), 400);

  const langToUse =
    state.gameMode === 'syllables' || state.gameMode === 'phrases'
      ? 'pt-BR'
      : state.selectedLanguage;

  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    setMessage('A leitura em voz alta está indisponível.', 'warn');
    return;
  }
  const u = new SpeechSynthesisUtterance(syllable);
  const v = getVoiceForLanguage(langToUse);
  if (v) u.voice = v;
  u.lang   = langToUse;
  u.rate   = 0.95;
  u.pitch  = 1.0;
  u.volume = 1.0;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
  state.syllablesClicked.add(index);

  // Modos que não têm "Ouvir" após completar: retornar cedo
  if (state.gameMode === 'letters' || state.gameMode === 'numbers' || state.gameMode === 'colors') {
    return;
  }

  if (!parts) {
    parts = state.gameMode === 'phrases' ? text.split(/\s+/g) : text.split('-');
  }
  if (state.syllablesClicked.size === parts.length) {
    el.speakBtn.style.display = '';
  }
}

// ── Helpers internos do modo Escrita (usados por renderWord) ───────────────

/**
 * Gera `count` letras aleatórias que preferencialmente não estejam em
 * `excludeLetters` (letras da palavra correta).
 * @param {number}   count
 * @param {string[]} excludeLetters
 * @returns {string[]}
 */
function getRandomLetters(count, excludeLetters) {
  const all    = 'AEIOU' + 'BCDFGHJKLMNPQRSTVWXYZ';
  const result = [];
  for (let i = 0; i < count; i++) {
    let letter;
    let attempts = 0;
    do {
      letter = all[Math.floor(Math.random() * all.length)];
      attempts++;
    } while (excludeLetters.includes(letter) && result.includes(letter) && attempts < 50);
    result.push(letter);
  }
  return result;
}

/**
 * Monta toda a interface do modo Escrita (slots + letras embaralhadas)
 * e injeta no container principal `el.word`.
 */
function renderWritingUI() {
  const raw  = state.words[state.deck[state.idx]];
  state.writingWordData = JSON.parse(raw);
  const word    = state.writingWordData.word;
  const letters = word.split('');

  // Resetar estado de escrita
  state.writingSlots = new Array(letters.length).fill(null);
  state.writingUsedIndices.clear();

  // Montar pool: letras corretas + letras distratoras embaralhadas
  const extraLetters  = getRandomLetters(state.writingExtraLetters, letters);
  state.writingPool   = shuffle([...letters, ...extraLetters]);

  let html = '<div class="writing-board">';
  if (state.writingWordData.image) {
    html += `<div class="writing-image">${state.writingWordData.image}</div>`;
  }
  html += '<button type="button" class="pill writing-listen-btn" aria-label="Ouvir a palavra">' +
    '<svg class="sprite" aria-hidden="true"><use href="assets/space/sprites.svg#sound"></use></svg>Ouvir</button>';

  // Slots de resposta
  html += '<div class="writing-slots">';
  for (let i = 0; i < letters.length; i++) {
    html += `<button type="button" class="writing-slot" data-slot="${i}" onclick="handleSlotClick(${i})"></button>`;
  }
  html += '</div>';

  // Pool de letras disponíveis
  html += '<div class="writing-letters">';
  for (let i = 0; i < state.writingPool.length; i++) {
    html += `<button class="writing-letter-btn" data-pool="${i}" onclick="handleLetterClick(${i})">${state.writingPool[i]}</button>`;
  }
  html += '</div>';

  html += '</div>';

  el.word.innerHTML = html;
  el.word.querySelector('.writing-listen-btn').addEventListener('click', () => {
    speakWord(word, () => setMessage('A leitura em voz alta está indisponível.', 'warn'));
  });
  el.helpBtn.style.display = 'none';
}

// ── Renderização principal do item ─────────────────────────────────────────

/**
 * Renderiza o item atual de acordo com o modo de jogo.
 * @param {string}  text       O item cru (com hífens, JSON, etc.)
 * @param {boolean} showParts  Se verdadeiro, exibe as partes separadas (sílabas/palavras)
 */
export function renderWord(text, showParts) {
  const mode = state.gameMode;
  el.helpBtn.style.display = 'none';

  function partButton(label, index) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'syllable-btn';
    button.dataset.index = index;
    button.textContent = label;
    button.addEventListener('click', handleSyllableClick);
    return button;
  }

  if (mode === 'letters' || mode === 'numbers') {
    const item = partButton(text, 0);
    if (mode === 'numbers') {
      item.dataset.speak = numberTranslations[state.selectedLanguage]?.[Number(text)] ?? text;
    }
    el.word.replaceChildren(item);
    return;
  }
  if (mode === 'colors') {
    const data = JSON.parse(text);
    const name = getLocalizedColorName(data, state.selectedLanguage);
    const swatch = partButton('', 0);
    swatch.className = 'color-box';
    swatch.setAttribute('aria-label', 'Ouvir o nome da cor');
    swatch.dataset.color = name;
    swatch.style.backgroundColor = data.color;
    const label = document.createElement('div');
    label.id = 'colorNameDisplay';
    label.textContent = name;
    el.word.replaceChildren(swatch, label);
    return;
  }
  if (mode === 'writing') {
    renderWritingUI();
    return;
  }

  const phrase = mode === 'phrases';
  el.helpBtn.style.display = '';
  if (showParts) {
    el.helpBtn.textContent = phrase ? 'Esconder palavras' : 'Esconder sílabas';
    el.word.style.removeProperty('--letters');
    const parts = text.split(phrase ? /\s+/ : '-');
    el.word.replaceChildren(...parts.map(partButton));
  } else {
    el.helpBtn.textContent = phrase ? 'Separar palavras' : 'Mostrar sílabas';
    el.word.textContent = stripHyphens(text);
    el.word.style.setProperty('--letters', el.word.textContent.length);
  }
}

/**
 * Re-renderiza o item atual mantendo o estado de ajuda atual.
 * Usado quando o idioma muda sem trocar de palavra.
 */
export function updateCurrentItemUI() {
  if (state.idx < 0) return;
  const w = state.words[state.deck[state.idx]];
  renderWord(w, state.usedHelp);
}

// ── Listener do botão de ajuda ────────────────────────────────────────────

/**
 * Registra o evento do botão de ajuda (Mostrar/Esconder sílabas).
 */
export function initRenderListeners() {
  el.helpBtn.addEventListener('click', () => {
    if (!state.usedHelp) {
      state.streak = 0;
      renderStreak(0);
    }

    if (
      !state.usedHelp &&
      (el.helpBtn.textContent.startsWith('Mostrar') || el.helpBtn.textContent.startsWith('Ouvir'))
    ) {
      state.usedHelp = true;
      renderWord(state.words[state.deck[state.idx]], true);
      setMessage('Ajuda ativada: este item não vale estrela.', 'warn');
    } else if (el.helpBtn.textContent.startsWith('Esconder')) {
      renderWord(state.words[state.deck[state.idx]], false);
    } else {
      state.usedHelp = true;
      renderWord(state.words[state.deck[state.idx]], true);
      setMessage('Ajuda ativada: este item não vale ponto.', 'warn');
    }
  });
}
