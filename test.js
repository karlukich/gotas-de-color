// node test.js: todos los niveles muestreados se pueden resolver con las reglas reales y caben en los límites
const E = require('./engine.js');
let fails = 0, worst = 0, worstAt = '';
for (const mode of ['facil', 'medio', 'dificil'])
  for (const l of [...Array.from({ length: 45 }, (_, i) => 1 + i * 7), 30, 60, 150, 270, 300, 301, 450]) {
    const t = Date.now(), st = E.makeLevel(l, mode, l * 7919), ms = Date.now() - t;
    if (ms > worst) { worst = ms; worstAt = `${mode} nivel ${l}` }
    // reproducir la solución con pour() (la misma función que usa la interfaz)
    const s = E.clone(st); let ok = true;
    for (const [a, b] of st.solution) if (!E.pour(s, a, b)) { ok = false; break }
    if (!ok || !E.won(s)) { fails++; console.log('FALLO', mode, l) }
    if (st.maxMoves && st.solution.length > st.maxMoves) { fails++; console.log('FALLO límite', mode, l) }
    if (st.frozen >= 0 && E.thawed(st)) { fails++; console.log('FALLO congelado ya suelto', mode, l) }
  }
// tapadas: al verter se destapa la gota de arriba
const h = E.clone(E.makeLevel(40, 'facil', 3)); const hi = h.hidden.findIndex(x => x.some(Boolean));
if (hi >= 0) { const b = h.tubes.findIndex((t, i) => i !== hi && E.pourCount(h, hi, i)); if (b >= 0) { E.pour(h, hi, b); if (h.hidden[hi].length && h.hidden[hi][h.hidden[hi].length - 1]) { fails++; console.log('FALLO destapar') } } }
// paleta por nivel: n colores distintos de 0-9 y siempre los mismos para la misma semilla
for (let n = 3; n <= 10; n++) { const p = E.palette(n, n * 7919); if (new Set(p).size !== n || p.some(c => c < 0 || c > 9) || p.join() !== E.palette(n, n * 7919).join()) { fails++; console.log('FALLO paleta', n) } }
for (let w = 0; w < 10; w++) { const p = E.levelSpec(w * 30 + 1); console.log(`mundo ${w + 1}: ${p.colors} colores, cap ${p.cap}, vacíos ${p.empty}`, p.hidden ? 'tapadas' : '', p.frozen ? 'congelado' : '', p.moveLimit ? 'movimientos' : '', p.timer ? 'reloj' : '') }
console.log(`fallos: ${fails} · generación más lenta: ${worst}ms (${worstAt})`);
process.exit(fails ? 1 : 0);
