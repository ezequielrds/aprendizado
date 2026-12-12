import { fisherYates } from './random.js';

export const MISSION_SIZE = 5;
export const SKILLS = [
  { id: 'count', title: 'Caça às estrelas', icon: 'star', topic: 'Contagem',
    activity: 'Conte tampinhas. Mude a posição delas e pergunte se a quantidade mudou.' },
  { id: 'build', title: 'Complete o céu', icon: 'moon', topic: 'Composição',
    activity: 'Mostre 5 dedos, esconda alguns e pergunte quantos faltam para completar 5.' },
  { id: 'jump', title: 'Salto lunar', icon: 'rocket', topic: 'Reta numérica',
    activity: 'Desenhe uma reta no chão. Peça saltos para a frente e para trás a partir do mesmo número.' },
  { id: 'pattern', title: 'Código secreto', icon: 'pattern', topic: 'Padrões',
    activity: 'Invente um ritmo de palmas e batidas. Pare no meio e peça para completar o ritmo.' },
  { id: 'story', title: 'Diário de bordo', icon: 'book', topic: 'Problemas',
    activity: 'Conte uma história com brinquedos que chegam ou saem. Peça que a criança mostre o que aconteceu.' },
  { id: 'share', title: 'Carga espacial', icon: 'planet', topic: 'Divisão em grupos',
    activity: 'Repartam 6 peças entre dois bichinhos. Depois experimentem dividir entre três.' },
];
export const SHAPES = ['star', 'moon', 'planet'];
export const SYMBOL_NAMES = { star: 'estrela', moon: 'lua', planet: 'planeta' };

// O dia corresponde ao calendário local, inclusive em mudanças de horário de verão.
export function localDay(date = new Date()) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
}

const natural = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
const tier = value => Math.min(2, natural(value));
const emptyStats = () => ({ level: 0, solved: 0, solo: 0, recent: [], due: 0, last: 0, interval: 0 });

export function restoreProgress(raw, day) {
  const skills = {};
  let stars = 0;
  for (const { id } of SKILLS) {
    const s = raw?.skills?.[id];
    const stats = emptyStats();
    if (s) {
      stats.solved = natural(s.solved);
      stats.solo = Math.min(stats.solved, natural(s.solo));
      stats.level = tier(s.level);
      stats.recent = Array.isArray(s.recent) ? s.recent.filter(v => typeof v === 'boolean').slice(-4) : [];
      stats.due = natural(s.due);
      stats.last = natural(s.last);
      stats.interval = Math.min(4, natural(s.interval));
    }
    stars += stats.solved;
    skills[id] = stats;
  }
  const today = raw?.day === day ? Math.min(MISSION_SIZE, stars, natural(raw.today)) : 0;
  const selected = natural(raw?.selected);
  return { day, today, skills, stars, selected: selected < Math.floor(stars / MISSION_SIZE) ? selected : 0 };
}

// Alterna as habilidades. Revisões vencidas primeiro, depois novidades e as
// menos recentes. Um treino direcionado pode fixar a habilidade por 5 rodadas.
export function chooseSkill(progress) {
  const { skills, day } = progress;
  // Uma pista antecipa uma nova oportunidade após duas outras atividades.
  // Reserva uma vaga para novidade, mesmo com muitas revisões vencidas.
  const minimum = Math.min(...Object.values(skills).map(s => s.solved));
  const priority = s => {
    if (!s.solved) return progress.today === 1 ? -1 : 1;
    const retry = s.recent.at(-1) === false && progress.stars - s.last >= 2;
    if (s.due <= day || (retry && s.solved <= minimum + 1)) return 0;
    return 2;
  };
  return [...SKILLS].sort((a, b) => {
    const x = skills[a.id], y = skills[b.id];
    return priority(x) - priority(y) || (priority(x) === 0 ? x.due - y.due : 0) || x.last - y.last;
  })[0].id;
}

// Uma resolução vale uma estrela. Só a primeira tentativa sem pista conta
// como independente. Os intervalos e limiares são escolhas do jogo.
export function recordSolution(progress, id, solo, day) {
  const s = { ...progress.skills[id] };
  s.last = progress.stars + 1;
  s.solved++;
  if (solo) s.solo++;
  s.recent = [...s.recent, solo].slice(-4);

  const promote = s.level < 2 && s.recent.length === 4 && s.recent.filter(Boolean).length >= 3 && solo;
  const support = s.level > 0 && s.recent.length >= 2 && !s.recent.slice(-2).some(Boolean);
  if (promote || support) {
    s.level += promote ? 1 : -1;
    s.recent = [];
  }
  // Repetições no mesmo dia não antecipam novos intervalos de revisão.
  if (!solo || promote) {
    s.interval = 0;
    s.due = day + 1;
  } else if (day >= s.due) {
    s.interval = Math.min(4, s.interval + 1);
    s.due = day + [1, 1, 3, 7, 14][s.interval];
  }
  return {
    day, selected: progress.selected, stars: s.last, today: Math.min(MISSION_SIZE, (progress.day === day ? progress.today : 0) + 1),
    skills: { ...progress.skills, [id]: s },
  };
}

function choices(answer, max, random) {
  const neighbors = [1, -1, 2, -2, 3, -3].map(n => answer + n).filter(n => n >= 0 && n <= max);
  return fisherYates([answer, ...neighbors.slice(0, 2)], random);
}

function makeChallenge(id, level, random) {
  const int = (min, max) => min + Math.floor(random() * (max - min + 1));
  const max = [5, 10, 20][level];
  const base = { id, level, max };

  if (id === 'count') {
    const answer = int([2, 4, 9][level], max);
    const rows = Array(Math.floor(answer / 5)).fill(5);
    if (answer % 5) rows.push(answer % 5);
    return { ...base, answer, choices: choices(answer, max, random),
      prompt: 'Quantas estrelas há no céu?', action: 'Toque nas estrelas para marcar cada uma.',
      hint: 'Comece pela esquerda. Cada fileira cheia tem 5 estrelas.',
      explanation: answer > 5 ? `${rows.join(' + ')} = ${answer} estrelas!` : `São ${answer} estrelas!` };
  }

  if (id === 'build') {
    const goal = level === 0 ? 5 : level === 1 ? 10 : int(11, 20);
    const start = int(1, goal - 1);
    return { ...base, start, goal, answer: goal - start,
      prompt: `Complete o céu com ${goal} estrelas.`, action: 'Toque nos espaços para colocar ou tirar estrelas.',
      hint: `Já temos ${start}. Conte a partir de ${start + 1} até chegar a ${goal}.`,
      explanation: `${start} + ${goal - start} = ${goal}. Você completou o céu!` };
  }

  if (id === 'jump') {
    const distance = int(1, [3, 5, 9][level]);
    const back = level > 0 && random() < 0.5;
    const low = int(0, max - distance);
    const start = back ? low + distance : low;
    const answer = back ? low : low + distance;
    const direction = back ? 'para trás' : 'para a frente';
    const equation = `${start} ${back ? '−' : '+'} ${distance}`;
    return { ...base, start, answer, distance, equation,
      prompt: `Saia do ${start} e dê ${distance} ${distance === 1 ? 'salto' : 'saltos'} ${direction}.`,
      action: 'Use −1 e +1 para mover o foguete.',
      hint: `O ${start} é a saída. Seu primeiro salto vai até o ${start + (back ? -1 : 1)}.`,
      explanation: `${equation} = ${answer}. Pouso perfeito!` };
  }

  if (id === 'pattern') {
    const [a, b, c] = fisherYates([...SHAPES], random);
    const unit = [[a, b], [a, a, b], [a, b, c]][level];
    const length = unit.length * 2 + int(1, 2);
    const gap = level === 0 ? length - 1 : int(unit.length, length - 1);
    const pattern = Array.from({ length }, (_, i) => i === gap ? null : unit[i % unit.length]);
    const answer = unit[gap % unit.length];
    const names = unit.map(key => SYMBOL_NAMES[key]).join(', ');
    return { ...base, answer, gap, pattern, unit, choices: fisherYates([...SHAPES], random),
      prompt: 'Qual figura está faltando?', action: 'Descubra o segredo da sequência.',
      hint: `Repita em voz alta o ritmo. ${names}…`, explanation: `O grupo que se repete é ${names}.` };
  }

  if (id === 'share') {
    const ships = int([2, 2, 3][level], [2, 3, 5][level]);
    const answer = int(1, [3, 4, 5][level]);
    const total = ships * answer;
    return { ...base, ships, answer, total,
      prompt: `Divida ${total} estrelas igualmente entre ${ships} naves.`,
      action: 'Toque em cada nave para entregar uma estrela.',
      hint: 'Dê uma estrela para cada nave por vez. Repita até acabar.',
      explanation: `${total} ÷ ${ships} = ${answer}. Cada nave levou ${answer}.` };
  }

  if (id !== 'story') throw new RangeError('Habilidade desconhecida');
  const multiply = level === 2 && random() < 0.5;
  const subtract = !multiply && random() < 0.5;
  const a = multiply ? int(2, 4) : int([2, 4, 9][level], max - 1);
  const b = multiply ? int(2, 5) : int(1, subtract ? a : max - a);
  const answer = multiply ? a * b : subtract ? a - b : a + b;
  const sign = multiply ? '×' : subtract ? '−' : '+';
  const prompt = multiply
    ? `Lumi viu ${a} naves com ${b} robôs em cada uma. Quantos robôs são ao todo?`
    : subtract ? `Havia ${a} robôs na Lua. ${b === 1 ? 'Um voltou' : b + ' voltaram'} para casa. Quantos ficaram?`
      : `Lumi viu ${a} robôs. ${b === 1 ? 'Chegou mais um' : 'Chegaram mais ' + b}. Quantos são agora?`;
  const hint = multiply ? `Conte ${a} grupos de ${b} robôs.` : subtract ? 'Conte só os robôs que ficaram.' : 'Junte os dois grupos de robôs.';
  return { ...base, a, b, sign, prompt, answer, choices: choices(answer, max, random),
    action: 'Escolha a quantidade de robôs.', hint, explanation: `${a} ${sign} ${b} = ${answer}. ${hint}` };
}

export function challengeSignature(q) {
  return [q.id, q.level, q.start, q.answer, q.ships, q.a, q.b, q.sign, q.pattern].join('/');
}

export function nextChallenge(progress, fixedId, previous, random = Math.random) {
  const id = fixedId || chooseSkill(progress);
  const level = progress.skills[id].level;
  let q;
  for (let i = 0; i < 12; i++) {
    q = makeChallenge(id, level, random);
    if (!previous || challengeSignature(q) !== challengeSignature(previous)) break;
  }
  return q;
}

export function checkChallenge(q, value) {
  if (q.id === 'share') {
    return Array.isArray(value) && value.length === q.ships && value.every(n => n === q.answer);
  }
  return q.answer === value;
}
