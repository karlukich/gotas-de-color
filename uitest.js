// node uitest.js: el juego completo (armazón + juego) en un simulador de página: ganar, deshacer, perder por movimientos, reloj.
const load = require('../_base/harness.js');
let fails = 0; const chk = (c, m) => { if (!c) { fails++; console.log('FALLO', m) } };
const H = load(__dirname, load.preset('gotas'));
const tap = i => H.GAME.dbg && H.eval('document').getElementById('board').firstChild.dispatch('pointerup', { target: { closest: () => ({ dataset: { i } }) } });
const solveNow = () => H.eval('solve(clone(GAME.dbg()))');
function win(level) { H.play(level); const sol = solveNow(); chk(sol, 'sin solución ' + level); for (const [a, b] of sol || []) { tap(a); tap(b) } return H.ended() && H.endTitle() }
for (const l of [1, 31, 61, 91, 121, 151, 181, 211, 241, 271, 300, 301, 350]) { const t = win(l); chk(t && !/Casi|Sin/.test(t), `ganar nivel ${l}: ${t}`) }
chk(JSON.parse(H.store['gotas.p.Ana.max']) === 351, 'max avanza');
// deshacer
H.play(5); const st = H.GAME.dbg(), [a, b] = st.solution[0]; tap(a); tap(b); const before = H.$('hints').textContent; H.click('bAction');
chk(+H.$('hints').textContent === before - 1, 'deshacer gasta uno'); chk(JSON.stringify(H.GAME.dbg().tubes) === JSON.stringify(H.eval('makeLevel(5, "facil", 5 * 7919)').tubes), 'deshacer restaura');
// perder por movimientos (mundo 5): ir y venir entre los dos tubos vacíos
H.play(130); { const s = H.GAME.dbg(), E = s.tubes.map((t, i) => t.length ? -1 : i).filter(i => i >= 0), src = s.tubes.findIndex((t, i) => t.length && i !== s.frozen);
  tap(src); tap(E[0]); let c = E[0], o = E[1]; for (let k = 0; k < 200 && !H.ended(); k++) { tap(c); tap(o); [c, o] = [o, c] } chk(H.endTitle() === '¡Se acabaron los movimientos!', 'perder por movimientos: ' + H.endTitle()) }
// perder por tiempo (mundo 6)
H.play(160); H.tick(2000); chk(H.endTitle() === '¡Se acabó el tiempo!', 'perder por tiempo: ' + H.endTitle());
// reto diario y medallas
H.play(10, true); { const sol = solveNow(); for (const [a, b] of sol) { tap(a); tap(b) } } chk(JSON.parse(H.store['gotas.p.Ana.days']).length === 1, 'racha diaria');
chk(JSON.parse(H.store['gotas.p.Ana.medals']).includes('first'), 'medallas');
chk(!Object.keys(H.store).some(k => k.startsWith('flechas.')), 'no toca otros juegos');
console.log(`fallos: ${fails}`); process.exit(fails ? 1 : 0);
