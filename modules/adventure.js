import { state, el } from './state.js';
import { playSuccessSound } from './audio.js';
import { speakWord, stopSpeech } from './speech.js';
import {
  SKILLS, SYMBOL_NAMES, MISSION_SIZE, localDay, restoreProgress, nextChallenge, checkChallenge,
  recordSolution, chooseSkill,
} from './adventureLogic.js';

const PROFILES = ['Lua', 'Sol', 'Cometa'];
const PLANETS = ['Mel', 'Menta', 'Mirtilo', 'Pitaya', 'Limão', 'Amora', 'Coral', 'Gelo'];
const planetHue = index => `${[0, 126, 204, 304, 47, 244, 345, 170][index] || 0}deg`;
const KEY = 'aprendizado.aventura.v1';
const hasSpeech = () => 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function node(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  if (text != null) element.textContent = text;
  return element;
}

function button(className, label, click) {
  const control = node('button', className, label);
  control.type = 'button';
  control.addEventListener('click', click);
  return control;
}

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', `assets/space/sprites.svg#${name}`);
  svg.setAttribute('class', 'sprite');
  svg.setAttribute('aria-hidden', 'true');
  svg.append(use);
  return svg;
}

function planet(index) {
  const art = icon('planet');
  art.style.setProperty('--hue', planetHue(index));
  return art;
}

function refreshDay() {
  const day = localDay();
  if (state.progress.day !== day) {
    state.progress.day = day;
    state.progress.today = 0;
  }
}

function updateHome() {
  refreshDay();
  const { stars, today } = state.progress;
  const finished = today === MISSION_SIZE;
  document.body?.style?.setProperty('--planet-hue', planetHue(state.progress.selected));
  el.starTotal.textContent = stars;
  el.collectionBtn.setAttribute('aria-label', `Meus planetas, ${stars} estrelas`);
  el.profileName.textContent = PROFILES[state.profile];
  el.familyBtn.setAttribute('aria-label', `Família e perfis. Perfil atual, ${PROFILES[state.profile]}`);
  el.effectsBtn.setAttribute('aria-pressed', String(state.effects));
  el.effectsBtn.title = state.effects ? 'Desligar sons de recompensa' : 'Ligar sons de recompensa';
  el.dailyLabel.textContent = finished ? 'Jogar mais 5' : today ? 'Continuar missão' : 'Começar missão';
  const reward = stars >= PLANETS.length * MISSION_SIZE ? 'ganhe estrelas' : 'descubra um planeta';
  el.dailyText.textContent = finished ? '5 de 5! Missão cumprida. Vamos explorar mais?'
    : today ? `${today} de 5 desafios completos. Vamos lá!` : `Resolva 5 desafios e ${reward}!`;
  el.guidedText.textContent = finished ? 'Missão cumprida! Jogar mais 5' : `${today} de 5 desafios com a Lumi`;
}

function saveProgress() {
  state.progressSaved = write(`${KEY}.${state.profile}`, state.progress);
  updateHome();
}

function selectProfile(index) {
  state.profile = PROFILES[index] ? index : 0;
  state.progress = restoreProgress(read(`${KEY}.${state.profile}`), localDay());
  updateHome();
}

function showDialog(title, contents) {
  el.dialogHeading.textContent = title;
  el.dialogContents.replaceChildren(...contents);
  if (!el.spaceDialog.open) el.spaceDialog.showModal();
}

function openFamily() {
  refreshDay();
  const { skills, stars } = state.progress;
  const profiles = node('div', 'profile-list');
  PROFILES.forEach((name, i) => {
    const control = button('pill', name, () => {
      if (i === state.profile) return;
      if (!state.progressSaved || !write(KEY + '.profile', i)) {
        control.after(node('small', '', 'Não foi possível trocar de perfil neste navegador.'));
        return;
      }
      selectProfile(i);
      openFamily();
      el.dialogContents.querySelector('[aria-pressed=true]').focus();
    });
    control.setAttribute('aria-pressed', String(i === state.profile));
    profiles.append(control);
  });

  const table = node('table', 'skill-table');
  const header = table.createTHead().insertRow();
  for (const title of ['Habilidade', 'Faixa', 'Sem ajuda', 'Com apoio']) header.append(node('th', '', title));
  const body = table.createTBody();
  for (const { id, topic } of SKILLS) {
    const stats = skills[id];
    const row = body.insertRow();
    row.append(node('th', '', topic));
    for (const value of [stats.level + 1, stats.solo, stats.solved - stats.solo]) {
      row.insertCell().textContent = value;
    }
  }
  const suggestion = SKILLS.find(s => s.id === chooseSkill(state.progress));
  const due = SKILLS.filter(s => skills[s.id].solved && skills[s.id].due <= state.progress.day);
  showDialog('Família', [
    node('p', '', 'Escolha um perfil para as aventuras de matemática. Os dados ficam neste navegador. O treino livre e os outros jogos são separados.'),
    profiles,
    node('h3', '', `${PROFILES[state.profile]} · ${stars} desafios resolvidos`),
    table,
    node('p', '', '“Sem ajuda” significa acertar de primeira sem pedir dica. Cada habilidade tem 3 faixas. As estrelas recompensam toda resolução.'),
    node('h3', '', due.length ? 'Para revisar hoje' : 'Próxima aventura'),
    node('p', '', due.length ? due.map(s => s.topic).join(' • ') : suggestion.topic),
    node('h3', '', 'Para brincar fora da tela'),
    node('p', '', suggestion.activity),
    node('small', '', state.progressSaved ? 'O botão de som controla as recompensas. A leitura em voz alta é opcional.' : 'Armazenamento indisponível. O progresso pode se perder ao sair.'),
  ]);
}

function openCollection() {
  const { stars } = state.progress;
  const grid = node('div', 'planet-grid');
  PLANETS.forEach((name, i) => {
    const unlocked = (i + 1) * MISSION_SIZE <= stars;
    const item = unlocked ? button('pick-planet', '', () => {
      state.progress.selected = i;
      saveProgress();
      for (const control of grid.querySelectorAll('button')) {
        control.setAttribute('aria-pressed', String(control === item));
      }
    }) : node('div', 'locked');
    if (unlocked) item.setAttribute('aria-pressed', String(i === state.progress.selected));
    item.append(planet(i), node('strong', '', unlocked ? name : `${(i + 1) * MISSION_SIZE} ★`));
    grid.append(item);
  });
  const remaining = MISSION_SIZE - stars % MISSION_SIZE;
  showDialog('Meus planetas', [
    node('p', '', stars >= PLANETS.length * MISSION_SIZE ? 'Você descobriu todos os planetas da Lumi!'
      : remaining === 1 ? 'Falta uma estrela para o próximo planeta!' : `Faltam ${remaining} estrelas para o próximo planeta!`),
    grid, node('p', '', stars >= MISSION_SIZE
      ? 'Escolha um planeta para aparecer com a Lumi na tela inicial.'
      : 'Cada desafio resolvido vale uma estrela, mesmo com dicas.'),
  ]);
}

function sayChallenge() {
  const { q, assisted, solved } = state.adventure;
  const sequence = q.pattern?.map(k => SYMBOL_NAMES[k] || 'espaço vazio').join(', ') || '';
  speakWord(solved ? q.explanation : [q.prompt, sequence, q.action, assisted ? el.adventureMessage.textContent : ''].join(' '), () => {
    message('A leitura em voz alta está indisponível. Tente abrir o Aprendizado no Safari.');
  });
}

function message(text) {
  el.adventureMessage.textContent = text;
}

function showHint() {
  const run = state.adventure;
  if (run.solved) return;
  run.assisted = true;
  run.hints++;
  const { q } = run;
  revealModel();
  message(run.hints > 1 ? q.explanation : q.hint);
}

function revealModel() {
  const model = el.adventureBoard.querySelector('.story-model');
  if (model) model.hidden = false;
}

function updateStars() {
  const { done, solved } = state.adventure;
  el.roundStars.replaceChildren();
  for (let i = 0; i < MISSION_SIZE; i++) {
    const star = icon('star');
    if (i >= done) star.classList.add('empty');
    el.roundStars.append(star);
  }
  el.roundStars.setAttribute('role', 'img');
  el.roundStars.setAttribute('aria-label', `${done} de ${MISSION_SIZE} estrelas`);
  el.roundNumber.textContent = `${Math.min(done + (solved ? 0 : 1), MISSION_SIZE)} / ${MISSION_SIZE}`;
}

function submit(value, control) {
  const run = state.adventure;
  if (!run || run.solved) return;
  const { q } = run;
  if (!checkChallenge(q, value)) {
    run.assisted = true;
    run.mistakes++;
    if (control) {
      control.disabled = true;
      control.classList.add('retry');
      el.adventureAnswers.querySelector('button:not(:disabled)')?.focus();
    }
    if (run.mistakes > 1) {
      showHint();
    } else {
      const clues = {
        build: value < q.answer ? 'Ainda faltam estrelas. Coloque mais algumas.' : 'Passou um pouco. Tire algumas estrelas.',
        jump: value < q.answer ? 'Tente ir mais para a direita.' : 'Tente ir mais para a esquerda.',
        share: 'Cada nave precisa levar a mesma quantidade. Desfaça alguns passos ou recomece.',
      };
      message(clues[q.id] || q.hint);
      revealModel();
    }
    return;
  }

  stopSpeech();
  run.solved = true;
  run.done++;
  state.progress = recordSolution(state.progress, q.id, !run.assisted, localDay());
  saveProgress();
  if (state.progress.stars % MISSION_SIZE === 0) {
    run.discovery = state.progress.stars / MISSION_SIZE - 1;
  }
  updateStars();
  el.challengeView.classList.add('solved');
  control?.classList.add('right');
  el.challengeView.querySelectorAll('#adventureBoard button, #adventureAnswers button, #hintBtn')
    .forEach(btn => { btn.disabled = true; });
  message(`Muito bem! ${q.explanation}`);
  el.continueBtn.hidden = false;
  el.continueBtn.textContent = run.done === MISSION_SIZE ? 'Ver conquista ➜' : 'Próximo ➜';
  el.continueBtn.focus();
  playSuccessSound();
}

function drawChoices(q) {
  const choices = node('div', 'choice-row');
  for (const value of q.choices) {
    const option = button('option', '', () => submit(value, option));
    if (typeof value === 'number') option.textContent = value;
    else {
      option.setAttribute('aria-label', SYMBOL_NAMES[value]);
      option.append(icon(value));
    }
    choices.append(option);
  }
  el.adventureAnswers.append(choices);
}

function drawFrame(q) {
  const counting = q.id === 'count';
  const cells = node('div', 'ten-frame');
  const selected = new Set();
  const check = button('launch', 'Conferir', () => submit(selected.size));
  for (let i = 0; i < q.max; i++) {
    const fixed = !counting && i < q.start;
    if (fixed || (counting && i >= q.answer)) {
      const cell = node('span', fixed ? 'cell fixed' : 'cell');
      if (fixed) cell.append(icon('star'));
      cells.append(cell);
      continue;
    }
    const cell = button('cell', '', () => {
      if (selected.has(i)) selected.delete(i);
      else selected.add(i);
      cell.setAttribute('aria-pressed', String(selected.has(i)));
      if (counting) {
        let n = 0;
        for (const index of selected) cells.children[index].lastChild.textContent = ++n;
        if (!selected.has(i)) cell.lastChild.textContent = '';
      } else {
        check.textContent = `Conferir · ${q.start} + ${selected.size}`;
      }
    });
    cell.setAttribute('aria-pressed', 'false');
    cell.setAttribute('aria-label', counting ? `Marcar estrela ${i + 1}` : `Alternar estrela na casa ${i + 1}`);
    cell.append(icon('star'), node('span', 'counter'));
    cells.append(cell);
  }
  if (!counting) {
    cells.classList.add('building');
    el.adventureBoard.append(node('div', 'equation', `${q.start} + ? = ${q.goal}`));
    el.adventureAnswers.append(check);
  }
  el.adventureBoard.append(cells);
}

function drawJump(q) {
  const track = node('div', 'number-line');
  let current = q.start;
  const left = button('option', '−1', () => move(-1));
  const right = button('option', '+1', () => move(1));
  const check = button('launch', 'Pousar', () => submit(current));
  const output = node('output', 'position');
  const row = node('div', 'choice-row');
  row.append(left, check, right);
  el.adventureBoard.append(node('div', 'equation', `${q.equation} = ?`), track, output);
  el.adventureAnswers.append(row);
  function move(delta) {
    current += delta;
    const first = Math.max(0, Math.min(current - 5, q.max - 10));
    track.replaceChildren();
    for (let i = first; i <= Math.min(first + 10, q.max); i++) {
      const tick = node('span', i === q.start ? 'origin' : '', i);
      if (i === current) {
        tick.append(icon('rocket'));
        tick.classList.add('here');
      }
      track.append(tick);
    }
    left.disabled = current === 0;
    right.disabled = current === q.max;
    output.textContent = `Posição do foguete · ${current}`;
  }
  move(0);
}

function drawShare(q) {
  const deliveries = [];
  const group = node('div', 'ships');
  const left = node('output', 'remaining');
  const undo = button('pill', 'Desfazer', () => { deliveries.pop(); refresh(); });
  const reset = button('pill', 'Recomeçar', () => { deliveries.length = 0; refresh(); });
  const check = button('launch', 'Conferir', () => submit(totals()));
  const row = node('div', 'choice-row');
  const totals = () => Array.from({ length: q.ships }, (_, i) => deliveries.filter(v => v === i).length);
  for (let i = 0; i < q.ships; i++) {
    group.append(button('ship', '', () => { deliveries.push(i); refresh(); }));
  }
  function refresh() {
    const remaining = q.total - deliveries.length;
    left.textContent = `Para entregar · ${remaining} ★`;
    undo.disabled = reset.disabled = !deliveries.length;
    check.disabled = remaining > 0;
    totals().forEach((n, i) => {
      const ship = group.children[i];
      ship.disabled = !remaining;
      ship.setAttribute('aria-label', `Nave ${i + 1}, ${n} estrelas. Entregar uma.`);
      ship.replaceChildren(icon('rocket'), node('span', '', `${n} ★`));
    });
  }
  row.append(undo, reset);
  el.adventureBoard.append(left, group, row);
  el.adventureAnswers.append(check);
  refresh();
}

function drawPuzzle(q) {
  if (q.id === 'pattern') {
    const line = node('div', 'pattern-line');
    line.setAttribute('role', 'img');
    line.setAttribute('aria-label', q.pattern.map(k => SYMBOL_NAMES[k] || 'espaço vazio').join(', '));
    for (const shape of q.pattern) line.append(shape ? icon(shape) : node('span', '', '?'));
    el.adventureBoard.append(line);
  }
  if (q.id === 'story') {
    const model = node('div', 'story-model');
    model.hidden = q.level > 0;
    const groups = q.sign === '×' ? Array(q.a).fill(q.b) : q.sign === '+' ? [q.a, q.b] : [q.a - q.b, q.b];
    groups.forEach((n, i) => {
      if (!n) return;
      const box = node('div', q.sign === '−' && i === 1 ? 'robots gone' : 'robots');
      box.setAttribute('role', 'img');
      box.setAttribute('aria-label', `${n} robôs ${box.classList.contains('gone') ? 'que saíram' : ''}`);
      for (let j = 0; j < n; j++) box.append(icon('robot'));
      model.append(box);
    });
    el.adventureBoard.append(model);
  }
}

function nextRound() {
  const run = state.adventure;
  if (run.done === MISSION_SIZE) {
    showReward();
    return;
  }
  refreshDay();
  const q = nextChallenge(state.progress, run.fixedId, run.q);
  Object.assign(run, { q, assisted: false, solved: false, hints: 0, mistakes: 0 });
  el.challengeView.classList.remove('solved');
  el.hintBtn.disabled = false;
  el.continueBtn.hidden = true;
  el.adventureBoard.replaceChildren();
  el.adventureAnswers.replaceChildren();
  el.skillName.textContent = SKILLS.find(s => s.id === q.id).title;
  el.adventureTitle.textContent = q.prompt;
  el.actionText.textContent = q.action;
  message('');
  updateStars();
  if (q.id === 'count' || q.id === 'build') drawFrame(q);
  else if (q.id === 'jump') drawJump(q);
  else if (q.id === 'share') drawShare(q);
  else drawPuzzle(q);
  if (q.choices) drawChoices(q);
  el.adventureTitle.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function showReward() {
  const { discovery } = state.adventure;
  const unlocked = PLANETS[discovery];
  el.challengeView.hidden = true;
  el.rewardView.hidden = false;
  el.rewardArt.replaceChildren(unlocked ? planet(discovery) : icon('star'));
  el.rewardTitle.textContent = unlocked ? `Planeta ${unlocked} descoberto!` : 'Missão cumprida!';
  el.rewardText.textContent = `Você completou 5 desafios. Sua coleção tem ${state.progress.stars} estrelas!`;
  if (!state.progressSaved) el.rewardText.textContent += ' O progresso não pôde ser salvo neste navegador.';
  el.rewardTitle.focus();
}

function start(fixedId = null, fromMenu = false) {
  refreshDay();
  const done = !fixedId && state.progress.today < MISSION_SIZE ? state.progress.today : 0;
  state.adventure = { fixedId, done, fromMenu };
  el.modeSelection.classList.add('hidden');
  el.mathConfig.classList.add('hidden');
  el.adventure.classList.remove('hidden');
  el.challengeView.hidden = false;
  el.rewardView.hidden = true;
  nextRound();
}

function leave(home) {
  const { fromMenu } = state.adventure;
  stopSpeech();
  state.adventure = null;
  el.adventure.classList.add('hidden');
  if (home || fromMenu) {
    if (state.mathGameStarted) {
      state.mathGameStarted = false;
      state.mathRunId++;
      state.mathQuestionStatus = 'idle';
      state.gameMode = state.mathPreviousGameMode;
    }
    el.modeSelection.classList.remove('hidden');
    el.dailyBtn.focus();
  } else {
    el.mathConfig.classList.remove('hidden');
    el.guidedBtn.focus();
  }
  window.scrollTo(0, 0);
}

export function initAdventure() {
  state.effects = read(KEY + '.effects') !== false;
  const profile = read(KEY + '.profile');
  selectProfile(Number.isInteger(profile) ? profile : 0);
  el.effectsBtn.addEventListener('click', () => {
    state.effects = !state.effects;
    write(KEY + '.effects', state.effects);
    updateHome();
    if (state.effects) playSuccessSound();
  });
  el.listenBtn.hidden = !hasSpeech();
  el.dailyBtn.addEventListener('click', () => start(null, true));
  el.guidedBtn.addEventListener('click', () => start());
  el.hintBtn.addEventListener('click', showHint);
  el.listenBtn.addEventListener('click', sayChallenge);
  el.continueBtn.addEventListener('click', () => {
    if (!state.adventure.solved) return;
    stopSpeech();
    nextRound();
  });
  el.leaveAdventure.addEventListener('click', () => leave(false));
  el.finishBtn.addEventListener('click', () => leave(true));
  el.againBtn.addEventListener('click', () => start(state.adventure.fixedId, state.adventure.fromMenu));
  el.familyBtn.addEventListener('click', openFamily);
  el.mathFamilyBtn.addEventListener('click', openFamily);
  el.collectionBtn.addEventListener('click', openCollection);
  el.modeMathBtn.addEventListener('click', () => {
    if (el.skillList.childElementCount) return;
    const colors = ['mango', 'mint', 'grape', 'melon', 'sky', 'lime'];
    for (const [index, { id, title, icon: symbol }] of SKILLS.entries()) {
      const skill = button('skill tile ' + colors[index], title, () => start(id));
      skill.prepend(icon(symbol));
      el.skillList.append(skill);
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) updateHome();
  });
}
