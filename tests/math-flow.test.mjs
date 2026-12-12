import assert from 'node:assert/strict';
import test from 'node:test';

// Superfície mínima para executar os listeners reais no Node, sem instalar um DOM.
class Control {
  constructor(tag, id) {
    this.tag = tag;
    this.id = id;
  }
  children = [];
  className = '';
  dataset = {};
  style = { setProperty() {}, removeProperty() {} };
  classList = {
    contains: name => this.className.split(' ').includes(name),
    add: name => { this.className += ' ' + name; },
    remove: (...names) => { this.className = this.className.split(' ').filter(n => !names.includes(n)).join(' '); },
    toggle: (name, on) => on ? this.classList.add(name) : this.classList.remove(name),
  };
  listeners = {};
  addEventListener(key, callback) { (this.listeners[key] ??= []).push(callback); }
  click() { if (!this.disabled) this.listeners.click?.forEach(listener => listener({ target: this })); }
  focus() {}
  setAttribute(key, value) { this[key] = value; }
  get lastChild() { return this.children.at(-1); }
  get childElementCount() { return this.children.length; }
  set innerHTML(value) {
    this.replaceChildren(...[...value.matchAll(/<(strong|small|span)\b/g)].map(m => new Control(m[1])));
  }
  append(...items) { this.children.push(...items); }
  prepend(...items) { this.children.unshift(...items); }
  replaceChildren(...items) { this.children = items; }
  createTHead() { const head = new Control('thead'); this.append(head); return head; }
  createTBody() { return this.createTHead(); }
  insertRow() { return this.createTHead(); }
  insertCell() { return this.createTHead(); }
  showModal() { this.open = true; }
  querySelectorAll(selector) {
    const children = this.children.filter(c => c instanceof Control);
    const all = children.flatMap(c => [c, ...c.querySelectorAll('*')]);
    if (selector === '*') return all;
    return all.filter(c => selector.split(', ').some(s => {
      if (s.startsWith('.')) return c.classList.contains(s.slice(1));
      if (s === '[aria-pressed=true]') return c['aria-pressed'] === 'true';
      if (s === 'button:not(:disabled)') return c.tag === 'button' && !c.disabled;
      if (s.startsWith('#')) return c.id === s.slice(1) || (s.endsWith(' button') && c.tag === 'button');
      return c.tag === s;
    }));
  }
  querySelector(s) { return this.querySelectorAll(s)[0]; }
}

const data = new Map();
const storage = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(globalThis, name, { value: storage, configurable: true });
const timers = [];
globalThis.window = { addEventListener() {}, scrollTo() {}, setTimeout: cb => timers.push(cb) };
globalThis.document = {
  getElementById: id => new Control('div', id),
  createElement: tag => new Control(tag),
  createElementNS: (_, tag) => new Control(tag),
  addEventListener() {},
};
const { state, el } = await import('../modules/state.js');
const { restoreProgress, localDay } = await import('../modules/adventureLogic.js');
const { initAdventure } = await import('../modules/adventure.js');
const { initModeListeners } = await import('../modules/mode.js');
const { initGameListeners } = await import('../modules/game.js');
const { initRenderListeners } = await import('../modules/render.js');
const { initMathListeners } = await import('../modules/math.js');
el.challengeView.append(el.adventureAnswers, el.adventureBoard, el.hintBtn);
initModeListeners();
initRenderListeners();
initGameListeners();
initMathListeners();
initAdventure();

test.beforeEach(() => {
  data.clear();
  state.adventure = null;
  state.progress = restoreProgress(null, localDay());
  state.profile = 0;
  el.spaceDialog.open = false;
  el.modeSelection.classList.remove('hidden');
});

function solve() {
  const { q } = state.adventure;
  const before = state.progress.stars;
  const options = el.adventureAnswers.querySelectorAll('button');
  if (q.choices) {
    options[q.choices.indexOf(q.answer)].click();
  } else if (q.id === 'jump') {
    for (let i = 0; i < q.distance; i++) options[q.start < q.answer ? 2 : 0].click();
    options[1].click();
  } else if (q.id === 'share') {
    const ships = el.adventureBoard.querySelectorAll('.ship');
    for (let i = 0; i < q.answer; i++) ships.forEach(ship => ship.click());
    options[0].click();
  } else {
    const cells = el.adventureBoard.querySelectorAll('button');
    cells.slice(0, q.answer).forEach(cell => cell.click());
    options[0].click();
  }
  assert.equal(state.progress.stars, before + 1, q.id);
  assert.equal(el.continueBtn.hidden, false);
  options.forEach(option => option.click());
  assert.equal(state.progress.stars, before + 1, 'toques repetidos não pontuam');
  el.continueBtn.click();
}

test('missão sem voz, com dica, pausa, retomada e recompensa sem tocar no placar de leitura', () => {
  el.dailyBtn.click();
  assert.equal(state.adventure.q.id, 'count');
  assert.equal(el.listenBtn.hidden, true);
  el.hintBtn.click();
  const marked = el.adventureBoard.querySelector('button');
  marked.click();
  assert.equal(marked.lastChild.textContent, 1);
  solve();
  assert.equal(state.progress.skills.count.solo, 0);
  el.leaveAdventure.click();
  assert.equal(state.adventure, null);
  el.dailyBtn.click();
  assert.equal(state.adventure.done, 1);
  for (let i = 0; i < 4; i++) solve();
  assert.match(el.rewardTitle.textContent, /Planeta Mel/);
  assert.equal(state.totalWords, 0);
  el.finishBtn.click();
  el.collectionBtn.click();
  assert.equal(el.dialogContents.querySelectorAll('.locked').length, 7);
});

test('troca de perfil isola a evolução e recupera os dados do primeiro jogador', () => {
  el.dailyBtn.click();
  for (let i = 0; i < 5; i++) solve();
  el.finishBtn.click();
  el.familyBtn.click();
  el.dialogContents.querySelector('.profile-list').children[1].click();
  assert.equal(state.progress.stars, 0);
  assert.equal(el.profileName.textContent, 'Sol');
  el.dialogContents.querySelector('.profile-list').children[0].click();
  assert.equal(state.progress.stars, 5);
  el.spaceDialog.open = false;
});

test('cada aventura permite errar, corrigir e completar cinco desafios', () => {
  el.modeMathBtn.click();
  assert.equal(el.skillList.children.length, 6);
  for (const skill of el.skillList.children) {
    skill.click();
    const { q } = state.adventure;
    const options = el.adventureAnswers.querySelectorAll('button');
    if (q.choices) options[q.choices.findIndex(n => n !== q.answer)].click();
    if (q.id === 'build') options[0].click();
    if (q.id === 'jump') options[1].click();
    if (q.id === 'share') {
      for (let i = 0; i < q.total; i++) el.adventureBoard.querySelector('.ship').click();
      options[0].click();
      el.adventureBoard.querySelector('.choice-row').children[1].click();
    }
    assert.equal(state.adventure.assisted, true);
    assert.equal(state.adventure.q, q);
    for (let i = 0; i < 5; i++) solve();
    assert.equal(el.rewardView.hidden, false);
    el.leaveAdventure.click();
    assert.ok(!el.mathConfig.classList.contains('hidden'));
  }
  assert.equal(state.progress.stars, 30);
  el.cancelMathBtn.click();
  el.collectionBtn.click();
  const planets = el.dialogContents.querySelectorAll('.pick-planet');
  assert.equal(planets.length, 6);
  planets[1].click();
  assert.equal(state.progress.selected, 1);
  assert.equal(planets[0]['aria-pressed'], 'false');
});

test('treino livre aguarda a revisão e retoma após pausar durante a animação de acerto', () => {
  el.modeMathBtn.click();
  el.mathOperationGrid.children[2].click();
  el.mathLevelGrid.children[1].click();
  assert.equal(state.mathOperation, 'multiplication');
  const choices = () => el.mathAnswerZone.querySelectorAll('.math-choice-btn');
  assert.equal(el.mathLevelTitle.textContent, 'Tabuada do 3');
  assert.equal(el.mathLevelDisplay.textContent, 'Nível 2 de 10');
  assert.equal(el.mathExpression.lastChild.textContent, '?');
  assert.equal(choices().length, 4);
  assert.ok(choices().every(button => button.classList.contains('tile')));
  choices().find(option => option.textContent !== state.mathQuestion.problem.answer).click();
  assert.equal(state.mathQuestionStatus, 'review');
  assert.equal(el.mathHint.hidden, false);
  assert.equal(el.mathNextBtn.hidden, false);
  assert.equal(el.mathAnswerZone.hidden, true);
  assert.ok(el.mathExpression.textContent.endsWith(' = ' + state.mathQuestion.problem.answer));
  el.mathNextBtn.click();
  assert.equal(el.mathAnswerZone.hidden, false);
  const right = choices().find(option => option.textContent === state.mathQuestion.problem.answer);
  right.click();
  assert.ok(right.classList.contains('right'));
  assert.ok(el.mathExpression.textContent.endsWith(' = ' + right.textContent));
  assert.equal(state.mathQuestionStatus, 'transitioning');
  el.mathLevelsBtn.click();
  el.cancelMathBtn.click();
  const question = state.mathQuestion;
  timers.forEach(cb => cb());
  assert.equal(state.mathQuestion, question);
  assert.equal(state.mathQuestionStatus, 'answering');
  assert.equal(state.mathQuestion.type, 'input');
  assert.equal(state.mathScore, 1);
  el.mathHomeBtn.click();
  assert.equal(state.mathGameStarted, false);
  assert.equal(state.progress.stars, 0);
});

test('as telas de prática usam o ícone da matéria e voltam ao início', () => {
  state.dbSyllables = ['ca-sa'];
  state.dbPhrases = ['O sol brilha'];
  state.dbColors = [{ name: 'Azul', color: '#007fff' }];
  state.dbLetters = ['A'];
  for (const [button, title, icon, reading] of [
    [el.modeSyllablesBtn, 'Palavras', 'book', true],
    [el.modePhrasesBtn, 'Frases', 'chat', true],
    [el.modeColorsBtn, 'Cores', 'palette', false],
    [el.modeLettersBtn, 'Letras', 'letters', false],
  ]) {
    button.click();
    assert.equal(el.practiceName.textContent, title);
    assert.equal(el.practiceIcon.href, 'assets/space/sprites.svg#' + icon);
    assert.equal(el.practice.classList.contains('hidden'), false);
    assert.equal(el.modeSelection.classList.contains('hidden'), true);
    assert.equal(el.correctBtn.hidden, !reading);
    assert.equal(el.speakBtn.style.display === 'none', reading);
    if (reading) {
      el.helpBtn.click();
      assert.ok(el.word.querySelectorAll('.syllable-btn').length >= 2);
    }
    el.changeModeBtn.click();
    assert.ok(el.practice.classList.contains('hidden'));
    assert.ok(!el.modeSelection.classList.contains('hidden'));
  }
});

test('Números abre ajustes, lê o número e cancela o avanço ao sair', () => {
  const spoken = [];
  const speech = { getVoices: () => [], cancel() {}, speak: u => spoken.push(u.text) };
  globalThis.speechSynthesis = window.speechSynthesis = speech;
  globalThis.SpeechSynthesisUtterance = window.SpeechSynthesisUtterance = class {
    constructor(text) { this.text = text; }
  };
  el.modeNumbersBtn.click();
  el.minNumber.value = '3';
  el.maxNumber.value = '3';
  el.confirmNumbersBtn.click();
  el.settingsBtn.click();
  assert.ok(el.practiceSettings.open);
  el.practiceSettings.open = false;
  assert.equal(el.practiceName.textContent, 'Números');
  assert.equal(el.languageSelector.style.display, 'inline-block');
  el.speakBtn.click();
  assert.deepEqual(spoken, ['três']);
  state.effects = false;
  state.high = 9;
  const start = state.totalWords;
  el.nextBtn.click();
  el.nextBtn.click();
  assert.equal(state.totalWords, start + 1);
  assert.notEqual(state.practiceTimer, null);
  el.changeModeBtn.click();
  assert.equal(state.practiceTimer, null);
  el.modePhrasesBtn.click();
  assert.equal(el.nextBtn.disabled, false);
  assert.equal(el.languageSelector.style.display, 'none');
  el.changeModeBtn.click();
});
