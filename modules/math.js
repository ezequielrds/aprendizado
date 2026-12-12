import { state, el, mascots } from './state.js';
import { speakWord, stopSpeech } from './speech.js';
import { playEncouragement, playSuccessSound } from './audio.js';
import {
  MATH_CELEBRATION_EVERY,
  MATH_OPERATIONS,
  buildMathChoices,
  generateMathProblem,
  describeMathProblem,
  getMathLevel,
  getMathOperation,
  getMathQuestionType,
  isCorrectMathAnswer,
  mathProblemSignature,
  scoreMathAnswer,
} from './mathLogic.js';

// ── Estado e renderização do modo Matemática ──────────────────────────────
// A criança escolhe operação + nível na tela de configuração; o treino gera
// contas somente daquele nível, sem fim e sem trocar de conteúdo sozinho.

function showMathHint(visible) {
  el.mathHint.hidden = !visible;
  el.mathHintLabel.textContent = visible ? 'Fechar dica' : 'Ver dica';
  el.mathHintBtn.setAttribute('aria-expanded', String(visible));
  el.mathHint.replaceChildren();
  if (!visible) return;

  const { tip, groups } = describeMathProblem(state.mathQuestion.problem);
  if (groups.some(Boolean)) {
    const model = document.createElement('div');
    model.className = 'math-model';
    model.setAttribute('aria-hidden', 'true');
    groups.forEach((count, index) => {
      if (!count) return;
      const group = document.createElement('span');
      if (index) group.className = state.mathOperation === 'subtraction' ? 'removed' : 'other';
      for (let i = 0; i < count; i++) group.append(document.createElement('i'));
      model.append(group);
    });
    el.mathHint.append(model);
  }
  el.mathHint.append(tip);
}

function setMathFeedback(message = '', kind = '') {
  el.mathFeedback.textContent = message;
  el.mathFeedback.className = `math-feedback${kind ? ` ${kind}` : ''}`;
}

function currentRunIsActive(runId) {
  return state.mathGameStarted && state.mathRunId === runId;
}

function scheduleForActiveRun(callback, delay) {
  const runId = state.mathRunId;
  window.setTimeout(() => {
    if (currentRunIsActive(runId)) callback();
  }, delay);
}

function updateMathStatus() {
  const operation = getMathOperation(state.mathOperation);
  const level = getMathLevel(operation.id, state.mathLevel);
  const cycle = state.mathScore % MATH_CELEBRATION_EVERY;

  el.mathLevelDisplay.textContent = `${operation.title} ${level.index + 1}/${operation.levels.length}`;
  el.mathMascot.textContent = mascots[Math.floor(state.mathScore / MATH_CELEBRATION_EVERY) % mascots.length];
  el.mathLevelTitle.textContent = level.title;
  el.mathLevelDescription.textContent = level.description;
  el.mathProgressFill.style.width = `${(state.mathScore === 0 ? 0 : cycle === 0 ? 100 : cycle * (100 / MATH_CELEBRATION_EVERY))}%`;
  el.mathProgressText.textContent = `${state.mathScore} ponto${state.mathScore === 1 ? '' : 's'}`;
  el.mathQuestionCount.textContent = `Pergunta ${state.mathAnswered + (state.mathQuestionStatus === 'answering' ? 1 : 0)}`;
  el.mathScoreDisplay.textContent = state.mathScore;

  const typeText = state.mathQuestion?.type === 'choice'
    ? 'Escolha a resposta correta'
    : 'Digite o resultado';
  el.mathQuestionType.textContent = typeText;
}

function disableMathAnswers() {
  el.mathAnswerZone.querySelectorAll('button, input').forEach(control => {
    control.disabled = true;
  });
}

function renderMathAnswers(question) {
  el.mathAnswerZone.replaceChildren();

  if (question.type === 'choice') {
    const choices = buildMathChoices(question.problem);
    const grid = document.createElement('div');
    grid.className = 'math-choice-grid';

    for (const option of choices) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'math-choice-btn';
      button.textContent = option;
      button.setAttribute('aria-label', `Responder ${option}`);
      button.addEventListener('click', () => submitMathAnswer(option));
      grid.append(button);
    }

    el.mathAnswerZone.append(grid);
    return;
  }

  const form = document.createElement('form');
  form.className = 'math-input-form';
  form.noValidate = true;

  const input = document.createElement('input');
  input.className = 'math-answer-input';
  input.type = 'text';
  input.inputMode = 'numeric';
  input.autocomplete = 'off';
  input.pattern = '-?[0-9]*';
  input.placeholder = 'Resultado';
  input.setAttribute('aria-label', 'Digite o resultado da conta');

  const button = document.createElement('button');
  button.type = 'submit';
  button.className = 'btn-primary math-submit-btn';
  button.textContent = 'Conferir ✓';

  form.addEventListener('submit', event => {
    event.preventDefault();
    submitMathAnswer(input.value);
  });
  form.append(input, button);
  el.mathAnswerZone.append(form);
  input.focus();
}

function renderMathQuestion() {
  const question = state.mathQuestion;
  if (!question) return;

  stopSpeech();
  showMathHint(false);
  el.mathNextBtn.hidden = true;
  updateMathStatus();
  el.mathExpression.textContent = `${question.problem.left} ${question.problem.operator} ${question.problem.right} = ?`;
  el.mathExpression.classList.remove('correct', 'wrong');
  renderMathAnswers(question);
  setMathFeedback('');
}

function loadNextMathQuestion() {
  const problem = generateMathProblem({
    operation: state.mathOperation,
    level: state.mathLevel,
    previousSignature: state.mathLastSignature,
  });

  state.mathQuestion = {
    // O tipo alterna com os pontos: +1 troca o formato, −2 mantém a paridade,
    // então um erro repete o mesmo formato na próxima conta.
    type: getMathQuestionType(state.mathScore),
    problem,
  };
  state.mathLastSignature = mathProblemSignature(problem);
  state.mathQuestionStatus = 'answering';
  renderMathQuestion();
}

function submitMathAnswer(value) {
  if (!state.mathGameStarted || state.mathQuestionStatus !== 'answering') return;

  const isEmptyAnswer = typeof value === 'string' && !value.trim();
  if (isEmptyAnswer) {
    setMathFeedback('Digite um número para conferir a resposta.', 'warn');
    return;
  }

  if (!/^\d+$/u.test(String(value).trim())) {
    setMathFeedback('Use apenas números para responder.', 'warn');
    return;
  }

  const isCorrect = isCorrectMathAnswer(value, state.mathQuestion.problem);
  state.mathQuestionStatus = 'transitioning';
  disableMathAnswers();

  if (isCorrect) {
    state.mathScore = scoreMathAnswer(state.mathScore, true);
    state.mathAnswered++;
    el.mathExpression.classList.add('correct');
    updateMathStatus();

    if (state.mathScore % MATH_CELEBRATION_EVERY === 0) {
      setMathFeedback(`Demais! ${state.mathScore} pontos treinando ${getMathLevel(state.mathOperation, state.mathLevel).title.toLowerCase()}! 🎉`, 'level-up');
      playEncouragement();
    } else {
      setMathFeedback('Muito bem! +1 ponto ⭐', 'correct');
      playSuccessSound();
    }

    scheduleForActiveRun(loadNextMathQuestion, 700);
    return;
  }

  state.mathMistakes++;
  state.mathAnswered++;
  state.mathScore = scoreMathAnswer(state.mathScore, false);
  el.mathExpression.classList.add('wrong');
  updateMathStatus();
  state.mathQuestionStatus = 'review';
  el.mathQuestionType.textContent = 'Confira o resultado';
  showMathHint(true);
  const { equation } = describeMathProblem(state.mathQuestion.problem);
  el.mathExpression.textContent = equation;
  setMathFeedback('Vamos conferir juntos? Veja como resolver e siga quando quiser.', 'wrong');
  el.mathNextBtn.hidden = false;
  el.mathNextBtn.focus();
}

// ── Tela de configuração (operação + nível) ───────────────────────────────

function renderMathOperationButtons() {
  el.mathOperationGrid.replaceChildren();
  for (const operation of MATH_OPERATIONS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'math-operation-btn';
    button.dataset.operation = operation.id;
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', `${operation.title}: ${operation.description}`);
    const badge = document.createElement('span');
    badge.className = 'math-operation-symbol';
    badge.setAttribute('aria-hidden', 'true');
    badge.textContent = operation.symbol;
    const label = document.createElement('strong');
    label.textContent = operation.title;
    button.append(badge, label);
    button.addEventListener('click', () => {
      state.mathPendingOperation = operation.id;
      renderMathConfig();
    });
    el.mathOperationGrid.append(button);
  }
}

function renderMathConfig() {
  const operation = getMathOperation(state.mathPendingOperation);
  state.mathPendingOperation = operation.id;

  el.mathOperationGrid.querySelectorAll('.math-operation-btn').forEach(button => {
    const isSelected = button.dataset.operation === operation.id;
    button.classList.toggle('selected', isSelected);
    button.setAttribute('aria-pressed', String(isSelected));
  });

  el.mathConfigOperationDescription.textContent = operation.description;
  el.mathLevelGrid.replaceChildren();
  operation.levels.forEach((entry, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'math-level-btn';
    button.setAttribute('aria-label', `Começar treino: ${entry.title}. ${entry.description}`);
    button.innerHTML = `<strong></strong><small></small><span class="math-level-go" aria-hidden="true">Começar ➜</span>`;
    button.querySelector('strong').textContent = entry.title;
    button.querySelector('small').textContent = entry.description;
    // O próprio nível é o botão de iniciar: um toque já abre o treino.
    button.addEventListener('click', () => startMathGame(operation.id, index));
    el.mathLevelGrid.append(button);
  });
}

/**
 * Abre a escolha de operação e nível. Se um treino estiver em andamento, o
 * botão "Voltar" retorna ao treino em vez de ir ao menu inicial.
 */
export function openMathConfig() {
  stopSpeech();
  state.mathPendingOperation = state.mathOperation;
  state.mathRunId++;
  el.modeSelection.classList.add('hidden');
  el.mathGame.classList.add('hidden');
  el.mathConfig.classList.remove('hidden');
  window.scrollTo(0, 0);
  el.cancelMathBtn.textContent = state.mathGameStarted ? '← Retomar' : '← Voltar';
  renderMathOperationButtons();
  renderMathConfig();
}

function closeMathConfig() {
  el.mathConfig.classList.add('hidden');
  if (state.mathGameStarted && state.mathQuestion) {
    el.mathGame.classList.remove('hidden');
    // O temporizador de um acerto foi cancelado ao pausar.
    if (state.mathQuestionStatus === 'transitioning') loadNextMathQuestion();
  } else {
    state.gameMode = state.mathPreviousGameMode || 'syllables';
    el.modeSelection.classList.remove('hidden');
  }
}

/**
 * Inicia um treino contínuo somente com contas do nível escolhido.
 * @param {string} operationId
 * @param {number} levelIndex
 */
export function startMathGame(operationId, levelIndex) {
  const operation = getMathOperation(operationId);
  const level = getMathLevel(operation.id, levelIndex);

  state.mathRunId++;
  if (state.gameMode !== 'math') state.mathPreviousGameMode = state.gameMode;
  state.gameMode = 'math';
  state.mathOperation = operation.id;
  state.mathLevel = level.index;
  state.mathScore = 0;
  state.mathMistakes = 0;
  state.mathAnswered = 0;
  state.mathQuestion = null;
  state.mathLastSignature = '';
  state.mathQuestionStatus = 'answering';
  state.mathGameStarted = true;

  el.modeSelection.classList.add('hidden');
  el.mathConfig.classList.add('hidden');
  el.mathGame.classList.remove('hidden');
  el.mathGame.scrollTop = 0;
  loadNextMathQuestion();
}

function showModeSelection() {
  stopSpeech();
  window.scrollTo(0, 0);
  state.mathRunId++;
  state.mathGameStarted = false;
  state.mathQuestionStatus = 'idle';
  state.gameMode = state.mathPreviousGameMode || 'syllables';
  el.mathGame.classList.add('hidden');
  el.mathConfig.classList.add('hidden');
  el.modeSelection.classList.remove('hidden');
}

/**
 * Registra os controles do modo Matemática.
 */
export function initMathListeners() {
  el.mathListenBtn.hidden = !('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window);
  el.mathListenBtn.addEventListener('click', () => {
    const { question, tip, equation } = describeMathProblem(state.mathQuestion.problem);
    const prompt = state.mathQuestionStatus === 'review' ? equation : question;
    speakWord(el.mathHint.hidden ? prompt : prompt + ' ' + tip, () => {
      setMathFeedback('A leitura em voz alta está indisponível. Tente abrir o Aprendizado no Safari.', 'warn');
    });
  });
  el.mathHintBtn.addEventListener('click', () => showMathHint(el.mathHint.hidden));
  el.mathNextBtn.addEventListener('click', () => {
    if (state.mathGameStarted && state.mathQuestionStatus === 'review') loadNextMathQuestion();
  });
  el.modeMathBtn.addEventListener('click', openMathConfig);
  el.cancelMathBtn.addEventListener('click', closeMathConfig);
  el.mathHomeBtn.addEventListener('click', showModeSelection);
  el.mathLevelsBtn.addEventListener('click', openMathConfig);
}
