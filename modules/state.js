// Em navegadores com armazenamento bloqueado, o jogo ainda abre.
function readScore(storage, key) {
  try { return globalThis[storage].getItem(key); } catch { return null; }
}

// ── Estado mutável do jogo ─────────────────────────────────────────────────
export const state = {
  // Dados carregados dos JSONs
  dbSyllables: [],
  dbPhrases: [],
  dbLetters: [],
  dbColors: [],
  dbWriting: [],
  dbCountries: [],

  // Modo de jogo
  gameMode: 'syllables', // 'syllables' | 'phrases' | 'letters' | 'numbers' | 'colors' | 'writing' | 'flags' | 'math'
  practiceTimer: null,
  numbersRange: { min: 0, max: 10 },

  // Estado do treino de Matemática (operação + nível escolhidos)
  adventure: null,
  progress: null,
  profile: 0,
  effects: true,
  progressSaved: true,
  mathPendingOperation: 'addition',
  mathOperation: 'addition',
  mathLevel: 0,
  mathScore: 0,
  mathMistakes: 0,
  mathAnswered: 0,
  mathQuestion: null,
  mathLastSignature: '',
  mathQuestionStatus: 'idle', // 'idle' | 'answering' | 'transitioning' | 'review'
  mathGameStarted: false,
  mathRunId: 0,
  mathPreviousGameMode: 'syllables',

  // Estado do modo Escrita
  writingExtraLetters: 2,
  writingSlots: [],
  writingWordData: null,
  writingPool: [],
  writingUsedIndices: new Set(),

  // Estado da partida Bandeiras do Mundo
  flagsExtraLetters: 2,
  flagsCountries: [],
  flagsIndex: -1,
  flagsCurrentCountry: null,
  flagsTotal: 0,
  flagsRoundPoints: 40,
  flagsHintsUsed: 0,
  flagsHintCount: 0,
  flagsCorrectCount: 0,
  flagsRevealedCount: 0,
  flagsRevealedIndices: new Set(),
  flagsAnswerSlots: [],
  flagsLetterPool: [],
  flagsUsedIndices: new Set(),
  flagsPreloadedAssets: new Set(),
  flagsStatus: 'playing', // 'playing' | 'correct' | 'revealed'
  flagsRoundScored: false,
  flagsGameStarted: false,
  flagsMapOpen: false,
  flagsMapReturnFocus: null,
  flagsMapBaseViewport: null,
  flagsMapFocusPoint: null,
  flagsMapZoomLevel: 0,

  // Preferências
  selectedLanguage: readScore('localStorage', 'selectedLanguage') || 'pt-BR',

  // Estado do jogo
  words: [],           // itens ativos (sempre no formato interno de cada modo)
  deck: [],            // índices embaralhados
  idx: -1,             // índice atual no deck
  usedHelp: false,     // se o jogador usou ajuda na rodada atual
  streak: 0,           // sequência de acertos sem ajuda
  high: Number(
    readScore('sessionStorage', 'learningStarsHighScore') ||
    readScore('sessionStorage', 'readingStarsHighScore') ||
    0
  ),
  syllablesClicked: new Set(),
  totalWords: Number(
    readScore('localStorage', 'learningTotalItems') ||
    readScore('localStorage', 'readingTotalWords') ||
    0
  ),
  sessionWords: 0,
  level: 1,
};

// ── Constantes ─────────────────────────────────────────────────────────────

// Traduções dos números 0–20 para cada idioma suportado
export const numberTranslations = {
  'pt-BR': [
    'zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez',
    'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove', 'vinte',
  ],
  'en-US': [
    'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
    'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty',
  ],
  'es-ES': [
    'cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'siete', 'ocho', 'nueve', 'diez',
    'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte',
  ],
  'de-DE': [
    'null', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn',
    'elf', 'zwölf', 'dreizehn', 'vierzehn', 'fünfzehn', 'sechzehn', 'siebzehn', 'achtzehn', 'neunzehn', 'zwanzig',
  ],
  'ru-RU': [
    'ноль', 'один', 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять', 'десять',
    'одиннадцать', 'двенадцать', 'тринадцать', 'четырнадцать', 'пятнадцать', 'шестнадцать', 'семнадцать', 'восемнадцать', 'девятнадцать', 'двадцать',
  ],
};

// Alfabetos do modo Letras por idioma.
// ru-RU usa o alfabeto cirílico (33 letras); os demais usam o alfabeto
// latino carregado de letters.json (fallback em getLettersForLanguage).
export const letterTranslations = {
  'ru-RU': [
    'А', 'Б', 'В', 'Г', 'Д', 'Е', 'Ё', 'Ж', 'З', 'И', 'Й', 'К', 'Л', 'М',
    'Н', 'О', 'П', 'Р', 'С', 'Т', 'У', 'Ф', 'Х', 'Ц', 'Ч', 'Ш', 'Щ', 'Ъ',
    'Ы', 'Ь', 'Э', 'Ю', 'Я',
  ],
};

/**
 * Retorna a lista de letras do alfabeto para o idioma informado.
 * Idiomas sem alfabeto próprio usam o alfabeto latino de letters.json.
 * @param {string} lang
 * @returns {string[]}
 */
export function getLettersForLanguage(lang) {
  return letterTranslations[lang] ? [...letterTranslations[lang]] : [...state.dbLetters];
}

// Padrões de validação de entrada
export const SYLLABLE_PATTERN = /[a-zA-ZáàâãéêíóôõúçÁÀÂÃÉÊÍÓÔÕÚÇ]+-[a-zA-Z]/;
export const LETTER_PATTERN   = /^[a-zA-ZáàâãéêíóôõúçÁÀÂÃÉÊÍÓÔÕÚÇа-яА-ЯёЁ]$/;
export const NUMBER_PATTERN   = /^-?\d+$/;

// ── Referências DOM ────────────────────────────────────────────────────────
export const el = {
  practice:          document.getElementById('practice'),
  practiceName:      document.getElementById('practiceName'),
  practiceIcon:      document.getElementById('practiceIcon'),
  practicePrompt:    document.getElementById('practicePrompt'),
  settingsBtn:       document.getElementById('settingsBtn'),
  practiceSettings:  document.getElementById('practiceSettings'),
  word:             document.getElementById('word'),
  helpBtn:          document.getElementById('helpBtn'),
  speakBtn:         document.getElementById('speakBtn'),
  correctBtn:       document.getElementById('correctBtn'),
  nextBtn:          document.getElementById('nextBtn'),
  message:          document.getElementById('message'),
  wordsInput:       document.getElementById('wordsInput'),
  loadBtn:          document.getElementById('loadBtn'),
  shuffleBtn:       document.getElementById('shuffleBtn'),
  resetBtn:         document.getElementById('resetBtn'),
  resetRecordBtn:   document.getElementById('resetRecordBtn'),
  streakDisplay:    document.getElementById('streakDisplay'),
  highScore:        document.getElementById('highScore'),
  progressFill:     document.getElementById('progressFill'),
  progressText:     document.getElementById('progressText'),
  mascot:           document.getElementById('mascot'),
  achievementPopup: document.getElementById('achievementPopup'),
  levelDisplay:     document.getElementById('levelDisplay'),
  wordDifficulty:   document.getElementById('wordDifficulty'),
  modeSelection:    document.getElementById('modeSelection'),
  modeSyllablesBtn: document.getElementById('modeSyllablesBtn'),
  modePhrasesBtn:   document.getElementById('modePhrasesBtn'),
  modeLettersBtn:   document.getElementById('modeLettersBtn'),
  modeNumbersBtn:   document.getElementById('modeNumbersBtn'),
  modeMathBtn:      document.getElementById('modeMathBtn'),
  modeColorsBtn:    document.getElementById('modeColorsBtn'),
  numbersConfig:    document.getElementById('numbersConfig'),
  minNumber:        document.getElementById('minNumber'),
  maxNumber:        document.getElementById('maxNumber'),
  minNumberValue:   document.getElementById('minNumberValue'),
  maxNumberValue:   document.getElementById('maxNumberValue'),
  confirmNumbersBtn:document.getElementById('confirmNumbersBtn'),
  cancelNumbersBtn: document.getElementById('cancelNumbersBtn'),
  changeModeBtn:    document.getElementById('changeModeBtn'),
  toggleCaseBtn:    document.getElementById('toggleCaseBtn'),
  configSummary:    document.getElementById('configSummary'),
  configHelp:       document.getElementById('configHelp'),
  configSection:    document.getElementById('configSection'),
  languageSelector: document.getElementById('languageSelector'),
  modeWritingBtn:   document.getElementById('modeWritingBtn'),
  writingConfig:    document.getElementById('writingConfig'),
  extraLetters:     document.getElementById('extraLetters'),
  extraLettersValue:document.getElementById('extraLettersValue'),
  confirmWritingBtn:document.getElementById('confirmWritingBtn'),
  cancelWritingBtn: document.getElementById('cancelWritingBtn'),
  modeFlagsBtn:     document.getElementById('modeFlagsBtn'),
  flagsConfig:     document.getElementById('flagsConfig'),
  confirmFlagsBtn: document.getElementById('confirmFlagsBtn'),
  cancelFlagsBtn:  document.getElementById('cancelFlagsBtn'),
  flagsGame:       document.getElementById('flagsGame'),
  flagsHomeBtn:    document.getElementById('flagsHomeBtn'),
  flagsPlayingView:document.getElementById('flagsPlayingView'),
  flagsResultView: document.getElementById('flagsResultView'),
  flagsProgressFill: document.getElementById('flagsProgressFill'),
  flagsProgress:   document.getElementById('flagsProgress'),
  flagsTotal:      document.getElementById('flagsTotal'),
  flagsRoundPoints:document.getElementById('flagsRoundPoints'),
  flagsHintsUsed:  document.getElementById('flagsHintsUsed'),
  flagsImage:      document.getElementById('flagsImage'),
  flagsMapTrigger: document.getElementById('flagsMapTrigger'),
  flagsMapPanel:   document.getElementById('flagsMapPanel'),
  flagsMapCloseBtn:document.getElementById('flagsMapCloseBtn'),
  flagsMapZoomOutBtn: document.getElementById('flagsMapZoomOutBtn'),
  flagsMapZoomStatus: document.getElementById('flagsMapZoomStatus'),
  flagsMapZoomInBtn: document.getElementById('flagsMapZoomInBtn'),
  flagsMapTitle:   document.getElementById('flagsMapTitle'),
  flagsMapDescription: document.getElementById('flagsMapDescription'),
  flagsMapSvg:     document.getElementById('flagsMapSvg'),
  flagsPrompt:     document.getElementById('flagsPrompt'),
  flagsAnswer:     document.getElementById('flagsAnswer'),
  flagsFeedback:   document.getElementById('flagsFeedback'),
  flagsLetters:    document.getElementById('flagsLetters'),
  flagsDeleteBtn:  document.getElementById('flagsDeleteBtn'),
  flagsClearBtn:   document.getElementById('flagsClearBtn'),
  flagsHintBtn:    document.getElementById('flagsHintBtn'),
  flagsRevealBtn:  document.getElementById('flagsRevealBtn'),
  flagsNextBtn:    document.getElementById('flagsNextBtn'),
  flagsNewGameBtn: document.getElementById('flagsNewGameBtn'),
  flagsResultHomeBtn: document.getElementById('flagsResultHomeBtn'),
  flagsResultTotal:  document.getElementById('flagsResultTotal'),
  flagsCorrectCount: document.getElementById('flagsCorrectCount'),
  flagsRevealedCount:document.getElementById('flagsRevealedCount'),
  flagsHintCount:    document.getElementById('flagsHintCount'),
  flagsPercent:      document.getElementById('flagsPercent'),
  flagsResultMessage:document.getElementById('flagsResultMessage'),
  featuredPlanet: document.getElementById('featuredPlanet'),
  homeUpdateBtn: document.getElementById('homeUpdateBtn'),
  collectionBtn: document.getElementById('collectionBtn'),
  starTotal: document.getElementById('starTotal'),
  familyBtn: document.getElementById('familyBtn'),
  profileName: document.getElementById('profileName'),
  effectsBtn: document.getElementById('effectsBtn'),
  dailyBtn: document.getElementById('dailyBtn'),
  dailyText: document.getElementById('dailyText'),
  dailyLabel: document.getElementById('dailyLabel'),
  mathFamilyBtn: document.getElementById('mathFamilyBtn'),
  guidedBtn: document.getElementById('guidedBtn'),
  guidedText: document.getElementById('guidedText'),
  skillList: document.getElementById('skillList'),
  mathListenBtn: document.getElementById('mathListenBtn'),
  mathHintLabel: document.getElementById('mathHintLabel'),
  mathHintBtn: document.getElementById('mathHintBtn'),
  mathHint: document.getElementById('mathHint'),
  mathNextBtn: document.getElementById('mathNextBtn'),
  adventure: document.getElementById('adventure'),
  leaveAdventure: document.getElementById('leaveAdventure'),
  roundStars: document.getElementById('roundStars'),
  roundNumber: document.getElementById('roundNumber'),
  challengeView: document.getElementById('challengeView'),
  skillName: document.getElementById('skillName'),
  listenBtn: document.getElementById('listenBtn'),
  hintBtn: document.getElementById('hintBtn'),
  adventureTitle: document.getElementById('adventureTitle'),
  actionText: document.getElementById('actionText'),
  adventureBoard: document.getElementById('adventureBoard'),
  adventureAnswers: document.getElementById('adventureAnswers'),
  adventureMessage: document.getElementById('adventureMessage'),
  continueBtn: document.getElementById('continueBtn'),
  rewardView: document.getElementById('rewardView'),
  rewardArt: document.getElementById('rewardArt'),
  rewardTitle: document.getElementById('rewardTitle'),
  rewardText: document.getElementById('rewardText'),
  finishBtn: document.getElementById('finishBtn'),
  againBtn: document.getElementById('againBtn'),
  spaceDialog: document.getElementById('spaceDialog'),
  dialogHeading: document.getElementById('dialogHeading'),
  dialogContents: document.getElementById('dialogContents'),
  mathConfig:       document.getElementById('mathConfig'),
  mathOperationGrid: document.getElementById('mathOperationGrid'),
  mathConfigOperationDescription: document.getElementById('mathConfigOperationDescription'),
  mathLevelGrid:     document.getElementById('mathLevelGrid'),
  cancelMathBtn:     document.getElementById('cancelMathBtn'),
  mathGame:          document.getElementById('mathGame'),
  mathHomeBtn:       document.getElementById('mathHomeBtn'),
  mathLevelsBtn:     document.getElementById('mathLevelsBtn'),
  mathPlayingView:   document.getElementById('mathPlayingView'),
  mathLevelDisplay:  document.getElementById('mathLevelDisplay'),
  mathLevelTitle:    document.getElementById('mathLevelTitle'),
  mathProgressFill:  document.getElementById('mathProgressFill'),
  mathQuestionCount: document.getElementById('mathQuestionCount'),
  mathScoreDisplay:  document.getElementById('mathScoreDisplay'),
  mathQuestionType:  document.getElementById('mathQuestionType'),
  mathExpression:    document.getElementById('mathExpression'),
  mathAnswerZone:    document.getElementById('mathAnswerZone'),
  mathFeedback:      document.getElementById('mathFeedback'),
};
