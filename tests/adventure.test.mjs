import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {
  SKILLS, MISSION_SIZE, localDay, restoreProgress, recordSolution, chooseSkill, nextChallenge, checkChallenge,
} from '../modules/adventureLogic.js';
import { describeMathProblem, generateMathProblem, MATH_OPERATIONS } from '../modules/mathLogic.js';

const today = 20000;
const fresh = () => restoreProgress(null, today);

function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

for (const { id, title } of SKILLS) {
  test(`${title} tem solução única e limites válidos nas três faixas`, () => {
    const random = randomSource(919);
    const progress = fresh();
    for (let level = 0; level < 3; level++) {
      progress.skills[id].level = level;
      let previous;
      for (let sample = 0; sample < 250; sample++) {
        const q = nextChallenge(progress, id, previous, random);
        previous = q;
        assert.equal(q.id, id);
        assert.equal(q.level, level);
        for (const line of [q.prompt, q.action, q.explanation, q.hint]) {
          assert.ok(line.length);
          assert.doesNotMatch(line, /undefined|NaN/);
        }
        if (q.choices) {
          assert.equal(new Set(q.choices).size, 3);
          assert.equal(q.choices.filter(value => checkChallenge(q, value)).length, 1);
        }
        if (id === 'pattern') {
          assert.equal(q.pattern.filter(item => item === null).length, 1);
          assert.deepEqual(q.unit, q.pattern.slice(0, q.unit.length));
          assert.equal(q.answer, q.unit[q.gap % q.unit.length]);
          continue;
        }
        if (id === 'share') {
          const equal = Array(q.ships).fill(q.answer);
          assert.equal(q.ships * q.answer, q.total);
          assert.ok(checkChallenge(q, equal));
          equal[0]--;
          equal[1]++;
          assert.ok(!checkChallenge(q, equal));
          assert.ok(!checkChallenge(q, []));
          continue;
        }
        assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer <= q.max);
        if (q.choices) assert.ok(q.choices.every(n => n >= 0 && n <= q.max));
        assert.ok(checkChallenge(q, q.answer));
        assert.ok(!checkChallenge(q, q.answer + 1));
        if (id === 'jump') {
          assert.ok(q.start >= 0 && q.start <= q.max);
          assert.equal(Math.abs(q.answer - q.start), q.distance);
          assert.equal(q.answer < q.start, q.prompt.includes('para trás'));
        }
        if (id === 'build') {
          assert.equal(q.start + q.answer, q.goal);
          assert.ok(q.goal <= q.max && q.answer > 0);
        }
        if (id === 'story') {
          assert.equal(q.answer, { '+': q.a + q.b, '−': q.a - q.b, '×': q.a * q.b }[q.sign]);
        }
      }
    }
  });
}

test('a primeira missão varia as tarefas e o início da próxima traz a habilidade inédita', () => {
  let p = fresh();
  const seen = new Set();
  for (let i = 0; i < MISSION_SIZE; i++) {
    const { id } = nextChallenge(p);
    seen.add(id);
    p = recordSolution(p, id, true, today);
  }
  assert.equal(seen.size, MISSION_SIZE);
  assert.equal(seen.has(chooseSkill(p)), false);
  assert.equal(p.stars, MISSION_SIZE);
  assert.equal(p.today, MISSION_SIZE);
  p = recordSolution(p, chooseSkill(p), true, today);
  assert.equal(p.today, MISSION_SIZE);
  assert.equal(p.stars, MISSION_SIZE + 1);
});

test('uma tentativa guiada volta após duas outras habilidades e também vale uma estrela', () => {
  let p = recordSolution(fresh(), 'count', false, today);
  assert.equal(p.skills.count.solo, 0);
  assert.equal(p.stars, 1);
  for (let i = 0; i < 2; i++) {
    assert.notEqual(chooseSkill(p), 'count');
    p = recordSolution(p, chooseSkill(p), true, today);
  }
  assert.equal(chooseSkill(p), 'count');
  assert.equal(p.skills.count.due, today + 1);
});

test('as faixas sobem e descem por habilidade sem descontar estrelas', () => {
  let p = fresh();
  for (const solo of [true, false, true, true]) p = recordSolution(p, 'build', solo, today);
  assert.equal(p.skills.build.level, 1);
  assert.equal(p.skills.build.solo, 3);
  assert.equal(p.skills.story.level, 0);
  for (let i = 0; i < 10; i++) p = recordSolution(p, 'build', true, today);
  assert.equal(p.skills.build.level, 2);
  for (let i = 0; i < 2; i++) p = recordSolution(p, 'build', false, today);
  assert.equal(p.skills.build.level, 1);
  assert.equal(p.stars, 16);
  assert.equal(p.skills.build.due, today + 1);
});

test('as revisões se espaçam em dias distintos, sem avançar com repetições no mesmo dia', () => {
  let p = recordSolution(fresh(), 'jump', true, today);
  p = recordSolution(p, 'jump', true, today);
  assert.equal(p.skills.jump.due, today + 1);
  const tomorrow = restoreProgress(JSON.parse(JSON.stringify(p)), today + 1);
  assert.equal(tomorrow.today, 0);
  assert.equal(chooseSkill(tomorrow), 'jump');
  p = recordSolution(tomorrow, 'jump', true, today + 1);
  assert.equal(p.skills.jump.due, today + 4);
  p.skills.jump.level = 2;
  p = recordSolution(p, 'jump', true, today + 4);
  assert.equal(p.skills.jump.due, today + 11);
  p = recordSolution(p, 'jump', true, today + 11);
  assert.equal(p.skills.jump.due, today + 25);
  p = recordSolution(p, 'jump', false, today + 12);
  assert.equal(p.skills.jump.due, today + 13);
});

test('progresso inválido é normalizado e o dia da missão segue a meia-noite local', () => {
  const before = localDay(new Date(2026, 11, 31, 23, 59));
  assert.equal(localDay(new Date(2027, 0, 1)), before + 1);
  const raw = { day: before, today: 888, skills: { count: { solved: -1, solo: 12, level: 90, recent: 'errado' } } };
  const restored = restoreProgress(raw, before);
  assert.equal(restored.skills.count.level, 2);
  assert.equal(restored.skills.count.solo, 0);
  assert.equal(restored.stars, 0);
  assert.equal(restored.today, 0);
  assert.deepEqual(restored.skills.count.recent, []);
});

test('as dicas das 30 modalidades do treino têm leitura, equação e agrupamento coerentes', () => {
  const random = randomSource(37);
  for (const { id, levels } of MATH_OPERATIONS) {
    for (const { id: level } of levels) {
      for (let sample = 0; sample < 100; sample++) {
        const problem = generateMathProblem({ operation: id, level, random });
        const { tip, question, equation, groups } = describeMathProblem(problem);
        assert.ok(equation.endsWith(' = ' + problem.answer));
        assert.match(question, /mais|menos|vezes|dividido por/);
        assert.doesNotMatch(tip, /NaN|undefined/);
        if (groups.length) {
          const total = groups.reduce((a, b) => a + b, 0);
          assert.equal(total, ['+', '×'].includes(problem.operator) ? problem.answer : problem.left);
        }
        if (level === 'borrow') assert.match(tip, /10 unidades/);
      }
    }
  }
});

test('cada elemento do jogo está na página e todos os símbolos estão presentes no arquivo local', () => {
  const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
  const html = read('index.html');
  const state = read('modules/state.js');
  const sprites = read('assets/space/sprites.svg');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(ids.length, new Set(ids).size);
  for (const source of [read('modules/adventure.js'), read('modules/math.js')]) {
    for (const [, key] of source.matchAll(/\bel\.(\w+)/g)) {
      assert.ok(ids.includes(key), key);
      assert.ok(state.includes("document.getElementById('" + key + "')"), key);
    }
  }
  for (const key of [...SKILLS.map(s => s.icon), 'robot', ...[...html.matchAll(/sprites\.svg#(\w+)/g)].map(m => m[1])]) {
    assert.ok(sprites.includes('<symbol id="' + key + '"'), key);
  }
});
