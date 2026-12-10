// Tarros de Arcoíris: tablero, toques y animaciones. Las reglas están en engine.js; el armazón (shell.js) pone el resto.
const GAME = (() => {
const NS = 'http://www.w3.org/2000/svg';
// cada color lleva también un símbolo, para distinguirlos sin depender solo del color
const GLYPHS = ['M0 -.13a.13 .13 0 1 0 .001 0z', 'M-.14 -.14h.28v.28h-.28z', 'M0 -.16L.15 .12H-.15z', 'M0 -.17L.17 0 0 .17-.17 0z', 'M-.16 -.04h.32v.08h-.32zM-.04 -.16h.08v.32h-.08z',
  'M-.15 -.04h.3v.08h-.3z', 'M-.04 -.16h.08v.32h-.08z', 'M-.12 -.12L.12 .12M.12 -.12L-.12 .12', 'M-.15 .1Q0 -.25 .15 .1', 'M-.15 -.08h.3M-.15 .08h.3'];
const strokeGlyph = i => i >= 7;
let st, svgEl, pending = null, sel = -1, hist = [], moves = 0, undos = 0, usedUndo = false, colors = [], pal = [], busy = false, layout = null;

function place() {
  const n = st.tubes.length, tw = 1.3, th = st.cap + 1.5, box = svgEl.getBoundingClientRect(), A = box.height / box.width || 1.4;
  let best = null;
  for (let cols = 1; cols <= n; cols++) { const rows = Math.ceil(n / cols), W = cols * tw, H = rows * th, s = Math.min(1 / W, A / H);
    if (!best || s > best.s) best = { cols, rows, W, H, s } }
  const { cols, rows, W, H } = best, vbW = Math.max(W, H / A), vbH = vbW * A;
  svgEl.setAttribute('viewBox', `${-(vbW - W) / 2} ${-(vbH - H) / 2} ${vbW} ${vbH}`);
  layout = { cols, tw, th, pos: st.tubes.map((_, i) => { const r = Math.floor(i / cols), c = i % cols, inRow = Math.min(cols, n - r * cols);
    return [c * tw + (cols - inRow) * tw / 2 + tw / 2, r * th + 1.1] }) };
}
const dropY = (i, k) => layout.pos[i][1] + st.cap - k - .5;
function drop(c, x, y, hidden, extra = '') {
  if (hidden) return `<g class="drop hid" ${extra}><circle cx="${x}" cy="${y}" r=".42"/><text x="${x}" y="${y + .13}">?</text></g>`;
  return `<g class="drop" ${extra} style="--c:${colors[pal[c]]}"><circle cx="${x}" cy="${y}" r=".42"/><circle class="shine" cx="${x - .2}" cy="${y - .2}" r=".07"/>` +
    `<path class="glyph${strokeGlyph(pal[c]) ? ' st' : ''}" transform="translate(${x} ${y + .04})" d="${GLYPHS[pal[c]]}"/></g>`;
}
function draw() {
  const thaw = thawed(st);
  svgEl.innerHTML = st.tubes.map((t, i) => { const [x, y] = layout.pos[i], h = st.cap + .3, frozen = i === st.frozen && !thaw, done = complete(t, st.cap);
    const lift = i === sel ? runLen(t) : 0;
    return `<g class="tube${i === sel ? ' sel' : ''}${frozen ? ' frozen' : ''}${done ? ' done' : ''}" data-i="${i}">` +
      `<rect class="hit" x="${x - .62}" y="${y - 1.1}" width="1.24" height="${h + 1.3}"/>` +
      `<rect class="glass" x="${x - .52}" y="${y - .15}" width="1.04" height="${h}" rx=".5"/>` +
      (pending && pending.b === i ? t.slice(0, t.length - pending.n) : t).map((c, k) => drop(c, x, dropY(i, k) - (k >= t.length - lift ? 1.05 : 0), st.hidden[i][k])).join('') +
      (frozen ? `<rect class="ice" x="${x - .52}" y="${y - .15}" width="1.04" height="${h}" rx=".5"/><path class="flake" transform="translate(${x} ${y + h / 2})" d="M0 -.35V.35M-.3 -.17L.3 .17M-.3 .17L.3 -.17"/>` : '') +
      (done ? `<path class="tick" d="M${x - .22} ${y - .5} l.16 .16 l.3 -.3"/>` : '') + '</g>' }).join('');
}
const runLen = t => { let n = t.length ? 1 : 0; while (n < t.length && t[t.length - 1 - n] === t[t.length - 1]) n++; return n };
function hud() {
  const left = st.tubes.filter(t => t.length && !complete(t, st.cap)).length, total = st.tubes.filter(t => t.length).length + st.tubes.filter(t => complete(t, st.cap)).length || 1;
  const done = st.tubes.filter(t => complete(t, st.cap)).length, need = st.spec.colors;
  S.hud({ progress: done / need, count: `${done}/${need}`, badge: undos, actionOff: !undos || !hist.length,
    meter: st.maxMoves ? `<span aria-label="Movimientos restantes"><svg viewBox="0 0 24 24"><path d="M7 4v16M17 20V4M4 7l3-3 3 3M14 17l3 3 3-3"/></svg>${st.maxMoves - moves}</span>` : '',
    low: st.maxMoves && st.maxMoves - moves <= 3 });
}
// la gota (o el bloque) vuela de un tubo a otro; el estado lógico ya cambió
function fly(a, b, c, n, then) {
  if (S.reduce) return then();
  busy = true; pending = { b, n }; draw(); const [xa, ya] = layout.pos[a], [xb, yb] = layout.pos[b], g = document.createElementNS(NS, 'g');
  const y0 = dropY(a, st.tubes[a].length + n - 1) - 1.05, y1 = dropY(b, st.tubes[b].length - 1);
  g.innerHTML = drop(c, 0, 0, false); svgEl.appendChild(g);
  const t0 = performance.now(), dur = 260;
  const step = now => { const k = Math.min(1, (now - t0) / dur), e = k * k * (3 - 2 * k);
    g.setAttribute('transform', `translate(${xa + (xb - xa) * e} ${y0 + (y1 - y0) * e - Math.sin(Math.PI * e) * 1.4})`);
    if (k < 1) return requestAnimationFrame(step); g.remove(); busy = false; pending = null; then() };
  requestAnimationFrame(step);
}
function lose(why) {
  const t = { stuck: ['¡Sin salida!', 'Ya no se puede verter en ningún tarro. Al reintentar, procura dejar siempre un tarro vacío libre.'], moves: ['¡Se acabaron los movimientos!', 'Pulsa «Reintentar» y prueba otro orden: empieza por los tarros que estén casi llenos de un color.'] }[why];
  S.end(false, { why, title: t[0], sub: t[1] });
}
function tapTube(i) {
  if (S.done || busy) return;
  const t = st.tubes[i];
  if (sel < 0) { if (!t.length || complete(t, st.cap)) return S.sfx('soft');
    if (!usable(st, i)) { S.sfx('bump'); S.buzz(30); S.shake(); S.tip('Este tarro está helado: llena otro tarro de un solo color para derretirlo.'); return }
    sel = i; S.sfx('pick'); S.buzz(6); return draw() }
  if (sel === i) { sel = -1; S.sfx('tap'); return draw() }
  const a = sel, n = pourCount(st, a, i);
  if (!n) { // no cabe: si el otro tubo se puede coger, se cambia la selección
    if (t.length && usable(st, i) && !complete(t, st.cap)) { sel = i; S.sfx('pick'); return draw() }
    S.sfx('bump'); S.buzz([20, 30, 20]); S.shake(); sel = -1; return draw() }
  hist.push(clone(st)); const c = t.length ? t[t.length - 1] : st.tubes[a][st.tubes[a].length - 1], wasThawed = thawed(st);
  pour(st, a, i); moves++; sel = -1; S.stat('pours', n); S.sfx('drop'); S.buzz(8);
  fly(a, i, c, n, () => {
    draw(); hud();
    if (complete(st.tubes[i], st.cap)) { S.stat('tubes'); S.sfx('clear') }
    if (!wasThawed && thawed(st)) { S.sfx('crack'); S.tip('¡El hielo se ha derretido!') }
    if (won(st)) { const n0 = st.solution.length, stars = (moves <= n0 ? 3 : moves <= n0 * 1.4 ? 2 : 1) - (usedUndo ? 1 : 0); return S.end(true, { stars, sub: `Lo has hecho en ${moves} movimientos.` }) }
    if (st.maxMoves && moves >= st.maxMoves) return lose('moves');
    if (!hasMove(st)) { if (undos && hist.length) S.tip('Ya no se puede verter nada: pulsa «Deshacer» o reinicia el nivel.'); else lose('stuck') }
  });
}
function undo() {
  if (!undos || !hist.length || busy) return;
  const prev = hist.pop(); st.tubes = prev.tubes; st.hidden = prev.hidden; moves--; undos--; usedUndo = true; sel = -1;
  S.sfx('spin'); draw(); hud(); S.tip('');
}

return {
  key: 'gotas', title: 'Tarros de Arcoíris', logo: 'Tarros de<br>Arcoíris', tagline: 'Devuelve el color al pueblo, gota a gota',
  worldLen: WORLD_LEN, dailyLevel: 140, firstTip: 'Toca un tarro y luego otro para verter: la gota de arriba cae sobre una de su color o en un tarro vacío.',
  modeInfo: { facil: '5 deshacer (luego menos)', medio: '3 deshacer (luego menos)', dificil: '1 deshacer, al final ninguno' },
  actionLabel: 'Deshacer', actionIcon: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  stats: [{ key: 'pours', label: 'gotas vertidas' }, { key: 'tubes', label: 'tarros completados' }],
  medals: [
    { id: 'p1k', name: 'Mil gotas', desc: 'Vierte 1.000 gotas', ok: s => s.pours >= 1000 },
    { id: 'p10k', name: 'Río de color', desc: 'Vierte 10.000 gotas', ok: s => s.pours >= 10000 },
    { id: 't300', name: 'Coleccionista', desc: 'Completa 300 tarros', ok: s => s.tubes >= 300 },
    { id: 't3k', name: 'Maestra pintora', desc: 'Completa 3.000 tarros', ok: s => s.tubes >= 3000 },
  ],
  skins: [
    { id: 'acuarela', name: 'Acuarela', colors: ['#FF6B6B', '#FFA94D', '#FCC419', '#51CF66', '#22B8CF', '#4C8DFF', '#845EF7', '#F06595', '#A0522D', '#868E96'], need: null },
    { id: 'pastel', name: 'Pastel', colors: ['#F28C8C', '#F7B27A', '#E9C46A', '#8FD19E', '#7CCAD6', '#8FB3F0', '#B39DDB', '#EE9AC6', '#C49A7A', '#ADB5BD'], need: { stars: 30 } },
    { id: 'neon', name: 'Neón', colors: ['#FF2E63', '#FF7A00', '#F5D000', '#00D68F', '#00C2E0', '#3D7BFF', '#B026FF', '#FF4FD8', '#C26B2A', '#9AA5B1'], need: { stars: 100 } },
    { id: 'tierra', name: 'Tierra', colors: ['#C0583B', '#D98E32', '#C9A227', '#6B8E3D', '#3F8A8A', '#4F6D9A', '#7D5BA6', '#A64B6E', '#7A4E2D', '#8A8578'], need: { medal: 'd7' } },
    { id: 'gominola', name: 'Gominola', colors: ['#FF5C8A', '#FFB347', '#FFE14D', '#7BE495', '#5CE1E6', '#7C9CFF', '#C77DFF', '#FF85C0', '#D4915D', '#B8C0CC'], need: { medal: 'w5' } },
    { id: 'joyas', name: 'Joyas', colors: ['#E03131', '#E8590C', '#F08C00', '#2B8A3E', '#0B7285', '#1971C2', '#6741D9', '#C2255C', '#862E9C', '#495057'], need: { medal: 'w10' } },
  ],
  introSprite: c => `<svg viewBox="0 0 40 40"><path d="M20 4 C28 14 32 20 32 26 a12 12 0 0 1 -24 0 C8 20 12 14 20 4z" fill="${c}"/><ellipse cx="15" cy="24" rx="3" ry="5" fill="#fff" opacity=".5"/></svg>`,
  build(ctx) {
    st = makeLevel(ctx.level, ctx.mode, ctx.seed); pal = palette(st.spec.colors, ctx.seed); sel = -1; hist = []; moves = 0; usedUndo = false; busy = false;
    undos = ctx.daily ? 3 : st.spec.undos;
    ctx.el.innerHTML = '<svg id="tubes" role="img" aria-label="Tarros de colores"></svg>'; svgEl = ctx.el.firstChild;
    svgEl.addEventListener('pointerup', e => { const g = e.target.closest('.tube'); if (g) tapTube(+g.dataset.i) });
    colors = S.skin().colors; place(); draw(); hud();
    return { seconds: st.seconds };
  },
  action: undo, dbg: () => st,
  skin(k) { colors = k.colors; if (st && svgEl) draw() },
  leave() { busy = false },
};
})();
