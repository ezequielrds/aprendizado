import { state, el } from './state.js';
import { setMessage }      from './ui.js';

// ── Gestão de vozes disponíveis ────────────────────────────────────────────

let voices = [];

/**
 * Retorna a voz do SpeechSynthesis mais adequada para o idioma informado.
 * Faz fallback para a primeira voz disponível caso nenhuma seja compatível.
 * @param {string} lang  Código BCP-47 (ex.: 'pt-BR')
 * @returns {SpeechSynthesisVoice|undefined}
 */
export function getVoiceForLanguage(lang) {
  if (!voices.length) voices = speechSynthesis.getVoices();
  const langMap = {
    'pt-BR': /pt[-_]br|portuguese.*brazil/i,
    'en-US': /en[-_]us|english.*united.*states/i,
    'es-ES': /es[-_]es|spanish.*spain/i,
    'de-DE': /de[-_]de|german.*germany/i,
    'ru-RU': /ru[-_]ru|russian/i,
  };
  const pattern = langMap[lang] || /pt/i;
  // Busca estrita: só retorna a voz se ela for exatamente do idioma pedido.
  // Isso evita que uma voz de outro idioma (ex.: pt-BR, que aparece antes na
  // lista do Windows) "roube" a fala de ru-RU e pronuncie o cirílico errado.
  const exact = voices.find(v => pattern.test(v.lang) || pattern.test(v.name));
  if (exact) return exact;
  // Fallback:
  // - Para ru-RU, não forçamos pt-BR: deixamos voz undefined para o browser
  //   usar a voz padrão de 'ru-RU' (o SO pode ter TTS russo mesmo sem listagem).
  // - Para os demais, caímos em pt-BR ou na primeira voz disponível.
  if (lang === 'ru-RU') return undefined;
  return voices.find(v => /pt/i.test(v.lang) || /pt/i.test(v.name)) || voices[0];
}

/**
 * Atalho: retorna a voz para o idioma atualmente selecionado.
 * @returns {SpeechSynthesisVoice|undefined}
 */
export function getPtVoice() {
  return getVoiceForLanguage(state.selectedLanguage);
}

// ── Falar uma palavra em português ────────────────────────────────────────

/**
 * Fala a palavra fornecida em pt-BR (usado pelo modo Escrita).
 * Exposto em `window.speakWord` para os handlers inline de onclick.
 * @param {string} word
 */
let activeUtterance = null;
let startTimer;

export function stopSpeech() {
  clearTimeout(startTimer);
  const synth = window.speechSynthesis;
  activeUtterance = null;
  if (synth?.speaking || synth?.pending || synth?.paused) synth.cancel();
}

export function speakWord(word, onUnavailable = () => {}) {
  const synth = window.speechSynthesis;
  const Utterance = window.SpeechSynthesisUtterance;
  if (!synth || !Utterance) {
    onUnavailable();
    return;
  }

  stopSpeech();
  // Mantenha a referência até o fim da fala e deixe o sistema escolher a
  // voz quando nenhuma voz em português estiver disponível na lista.
  let utterance;
  const failed = () => {
    if (activeUtterance !== utterance) return;
    stopSpeech();
    onUnavailable();
  };

  try {
    utterance = new Utterance(word);
    activeUtterance = utterance;
    utterance.lang = 'pt-BR';
    utterance.rate = 0.85;
    const available = synth.getVoices();
    const voice = available.find(v => /^pt[-_]br$/i.test(v.lang) && v.localService)
      || available.find(v => /^pt[-_]br$/i.test(v.lang))
      || available.find(v => /^pt(?:[-_]|$)/i.test(v.lang));
    if (voice) utterance.voice = voice;

    utterance.onstart = () => {
      if (activeUtterance === utterance) clearTimeout(startTimer);
    };
    utterance.onend = () => {
      if (activeUtterance !== utterance) return;
      clearTimeout(startTimer);
      activeUtterance = null;
    };
    utterance.onerror = failed;
    startTimer = setTimeout(failed, 3500);

    // O Safari pode exigir que speak seja chamado no próprio toque.
    if (synth.paused) synth.resume();
    synth.speak(utterance);
  } catch {
    if (activeUtterance === utterance) failed();
    else if (!utterance) onUnavailable();
  }
}

// ── Inicialização ──────────────────────────────────────────────────────────

/**
 * Configura o listener de vozes e expõe speakWord globalmente
 * (necessário para os onclick inline gerados dinamicamente no modo Escrita).
 */
export function initSpeechListeners() {
  if ('speechSynthesis' in window) {
    speechSynthesis.onvoiceschanged = () => {
      voices = speechSynthesis.getVoices();
    };
  }

  // Expõe para uso em onclick="speakWord(...)" nos botões gerados em renderWritingUI
  window.speakWord = speakWord;
}
