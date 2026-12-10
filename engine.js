// Motor de Tarros de Arcoíris: reglas, solucionador y generador, sin DOM (se prueba con node test.js).
// Estado: tubes = [[colores de abajo arriba]], cap = capacidad, hidden = [[bool]] (gota tapada), frozen = índice de tubo congelado o -1.
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a;
  t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 } }

const topOf = t => t[t.length - 1];
const solved = t => t.length > 0 && t.every(c => c === t[0]);
const complete = (t, cap) => t.length === cap && solved(t);
// el tubo congelado se descongela en cuanto otro tubo queda completo
const thawed = st => st.frozen < 0 || st.tubes.some((t, i) => i !== st.frozen && complete(t, st.cap));
const usable = (st, i) => i !== st.frozen || thawed(st);
// cuántas gotas pasan de a a b (0 = movimiento no válido). Se vierte todo el bloque del mismo color que quepa.
function pourCount(st, a, b) {
  const A = st.tubes[a], B = st.tubes[b];
  if (a === b || !A.length || B.length >= st.cap || !usable(st, a) || !usable(st, b)) return 0;
  if (B.length && topOf(B) !== topOf(A)) return 0;
  let run = 1; while (run < A.length && A[A.length - 1 - run] === topOf(A)) run++;
  return Math.min(run, st.cap - B.length);
}
function pour(st, a, b) {
  const n = pourCount(st, a, b); if (!n) return 0;
  for (let k = 0; k < n; k++) { st.tubes[b].push(st.tubes[a].pop()); if (st.hidden) st.hidden[b].push(false), st.hidden[a].pop() }
  if (st.hidden && st.hidden[a].length) st.hidden[a][st.hidden[a].length - 1] = false; // se destapa la nueva gota de arriba
  return n;
}
const won = st => st.tubes.every(t => !t.length || complete(t, st.cap));
const hasMove = st => st.tubes.some((_, a) => st.tubes.some((_, b) => pourCount(st, a, b)));
const clone = st => ({ cap: st.cap, frozen: st.frozen, tubes: st.tubes.map(t => t.slice()), hidden: st.hidden && st.hidden.map(h => h.slice()) });
const key = st => st.tubes.map(t => t.join(',')).sort().join('|') + (thawed(st) ? '' : '#f' + st.frozen);

// Búsqueda en profundidad con memoria y tope de nodos. Devuelve la lista de movimientos o null.
function solve(st0, limit = 40000) {
  const seen = new Set(), path = [], s = clone(st0); s.hidden = null; let nodes = 0;
  function moves(s) {
    const out = [];
    for (let a = 0; a < s.tubes.length; a++) { const A = s.tubes[a]; if (!A.length || complete(A, s.cap)) continue;
      for (let b = 0; b < s.tubes.length; b++) { const n = pourCount(s, a, b); if (!n) continue;
        if (!s.tubes[b].length && solved(A)) continue; // mover un tubo de un solo color a uno vacío no sirve de nada
        out.push([a, b, (s.tubes[b].length ? 2 : 0) + (n + s.tubes[b].length === s.cap ? 3 : 0)]) } }
    return out.sort((x, y) => y[2] - x[2]);
  }
  function dfs() {
    if (won(s)) return true;
    if (++nodes > limit) return false;
    const k = key(s); if (seen.has(k)) return false; seen.add(k);
    for (const [a, b] of moves(s)) {
      const saveA = s.tubes[a].slice(), saveB = s.tubes[b].slice();
      pour(s, a, b); path.push([a, b]);
      if (dfs()) return true;
      path.pop(); s.tubes[a] = saveA; s.tubes[b] = saveB;
    }
    return false;
  }
  return dfs() ? path.slice() : null;
}

// p: { colors, cap, empty, hidden (fracción), frozen (bool) }
function build(p, r) {
  const balls = []; for (let c = 0; c < p.colors; c++) for (let k = 0; k < p.cap; k++) balls.push(c);
  for (let i = balls.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [balls[i], balls[j]] = [balls[j], balls[i]] }
  const tubes = []; for (let c = 0; c < p.colors; c++) tubes.push(balls.slice(c * p.cap, (c + 1) * p.cap));
  for (let e = 0; e < p.empty; e++) tubes.push([]);
  const hidden = tubes.map(t => t.map((_, i) => i < t.length - 1 && r() < (p.hidden || 0)));
  const frozen = p.frozen ? Math.floor(r() * p.colors) : -1;
  return { cap: p.cap, tubes, hidden, frozen };
}
// el más largo de varios candidatos que se puedan resolver (más movimientos = más enredado)
function generate(p, seed) {
  let best = null;
  for (let k = 0, tries = 0; k < (p.K || 1) && tries < 40; tries++) {
    const st = build(p, rng(seed * 31 + tries * 7919)); if (st.tubes.some(t => t.length && complete(t, st.cap))) continue;
    const sol = solve(st); if (!sol) continue; k++;
    if (!best || sol.length > best.sol.length) best = { st, sol };
  }
  if (!best) return generate({ ...p, empty: p.empty + 1, frozen: false }, seed + 1); // si no sale, un tubo vacío más
  best.st.solution = best.sol; return best.st;
}

// Curva de dificultad: el mundo decide qué reglas hay; el modo desplaza la dificultad y fija ayudas y márgenes.
const WORLD_LEN = 30;
const MECH_AT = { hidden: 1, tall: 2, frozen: 3, moveLimit: 4, timer: 5, tight: 6 };
const MODE_TUNE = { facil: { off: 0, undos: 5, slack: .6, sec: 6 }, medio: { off: 20, undos: 3, slack: .35, sec: 4.5 }, dificil: { off: 45, undos: 1, slack: .2, sec: 3.5 } };
function levelSpec(l, mode = 'facil') {
  const M = MODE_TUNE[mode] || MODE_TUNE.facil, w = Math.floor((l - 1) / WORLD_LEN), boss = (l - 1) % WORLD_LEN === WORLD_LEN - 1, d = l + M.off, has = m => w >= MECH_AT[m];
  const colors = Math.min(3 + Math.floor(d / 30) + (boss ? 1 : 0), 10);
  return { colors, cap: has('tall') ? 5 : 4, empty: has('tight') && colors >= 6 && d % 3 === 0 ? 1 : 2, K: 1 + Math.min(4, Math.floor(d / 40)),
    hidden: has('hidden') ? .25 + .35 * Math.min(1, d / 300) : 0, frozen: has('frozen') && colors >= 4 && (l % 2 === 0 || boss),
    moveLimit: has('moveLimit'), timer: has('timer'), undos: Math.max(0, M.undos - Math.floor(w / 4)), slack: M.slack, sec: M.sec, world: w, boss };
}
function makeLevel(l, mode, seed) {
  const p = levelSpec(l, mode), st = generate(p, seed), n = st.solution.length;
  st.spec = p; st.maxMoves = p.moveLimit ? Math.ceil(n * (1 + p.slack)) + 2 : 0; st.seconds = p.timer ? Math.ceil(n * p.sec) + 20 : 0;
  return st;
}
// qué colores de la paleta (0-9) usa cada nivel: barajados por la semilla, para que no salgan siempre los mismos
function palette(n, seed) { const r = rng(seed ^ 0x5bd1e995), p = [...Array(10).keys()];
  for (let i = 9; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]] } return p.slice(0, n) }
if (typeof module !== 'undefined') module.exports = { rng, palette, usable, pourCount, pour, won, hasMove, solve, build, generate, clone, thawed, complete, levelSpec, makeLevel, WORLD_LEN, MECH_AT, MODE_TUNE };
