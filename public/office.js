// The Office (cliente): escritório virtual em tempo real. Mapa em grade, bonequinhos, ações e lousas compartilhadas.
// Para mudar a planta, edite buildOffice(): cada função marca piso, paredes e móveis numa grade de 72 × 46 casas.
const OF_TS = 32; // pixels por casa no desenho base
const OF_ROOMS = ['Sala 1 · Marketing Cloud', 'Sala 2 · Data Cloud', 'Sala 3 · Agentforce', 'Sala 4 · Service Cloud'];
const OF_ACTS = { desk: '💻 trabalhando', meeting: '🗣️ em reunião', coffee: '☕ cafezinho', water: '💧 tomando água', snack: '🍪 lanchinho', lunch: '🍽️ comendo', relax: '🛋️ relaxando', wc: '🚻 no banheiro', board: '✍️ na lousa', game: '⚽ no pebolim' };
const OF_ICON = { desk: '💻', meeting: '🗣️', coffee: '☕', water: '💧', snack: '🍪', lunch: '🍽️', relax: '🛋️', wc: '🚻', board: '✍️', game: '⚽' };
const OF_COLORS = ['#FF9900', '#7FB3FF', '#8DDC9B', '#C9A2FF', '#FF8A8A', '#FFD36B', '#5ED3C7', '#E8E8E8'];

function buildOffice() {
  const W = 72, H = 46;
  const grid = v => [...Array(H)].map(() => Array(W).fill(v));
  const floor = grid('F'), wall = grid(null), obj = grid(null); const items = []; const zones = [];
  const each = (x0, y0, x1, y1, f) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) f(x, y); };
  const fl = (x0, y0, x1, y1, t) => each(x0, y0, x1, y1, (x, y) => (floor[y][x] = t));
  const wl = (x0, y0, x1, y1, t) => each(x0, y0, x1, y1, (x, y) => (wall[y][x] = t));
  const door = (x, y) => (wall[y][x] = 'D');
  const block = (x0, y0, x1, y1, info, draw) => { each(x0, y0, x1, y1, (x, y) => (obj[y][x] = info)); if (draw) items.push({ ...draw, x0, y0, x1, y1 }); };
  const chair = (x, y, dir, big) => { obj[y][x] = { t: 'chair', dir, walk: true, sit: true }; items.push({ t: 'chair', x0: x, y0: y, dir, big }); };
  const chairs = (x0, x1, y, dir) => { for (let x = x0; x <= x1; x++) chair(x, y, dir); };
  const plant = (x, y) => block(x, y, x, y, { t: 'plant' }, { t: 'plant' });
  const label = (x, y, text, size) => items.push({ t: 'label', x0: x, y0: y, text, size });
  const zone = (x0, y0, x1, y1, name) => zones.push({ x0, y0, x1, y1, name });

  // Contorno: janelas no topo e na direita (vista da cidade), parede à esquerda e embaixo com a porta de entrada
  wl(0, 0, W - 1, 0, '='); wl(W - 1, 0, W - 1, H - 1, '='); wl(0, 0, 0, H - 1, '#'); wl(0, H - 1, W - 1, H - 1, '#');
  [5, 6, 7].forEach(x => door(x, H - 1));

  // 4 salas de reunião no topo
  const rooms = [[16, 24], [26, 34], [36, 44], [46, 55]];
  [15, 25, 35, 45, 56].forEach(x => wl(x, 1, x, 10, '|')); wl(15, 10, 56, 10, '|');
  rooms.forEach(([a, b], i) => {
    fl(a, 1, b, 9, 'A'); const c = Math.floor((a + b) / 2); door(c, 10); door(c + 1, 10);
    block(a + 1, 4, a + 7, 5, { t: 'table' }, { t: 'table', c: 'white' });
    chairs(a + 1, a + 7, 3, 'd'); chairs(a + 1, a + 7, 6, 'u'); chair(a, 4, 'r'); chair(a, 5, 'r'); chair(a + 8, 4, 'l'); chair(a + 8, 5, 'l');
    block(a + 2, 1, a + 6, 1, { t: 'board', id: 'sala' + (i + 1), name: 'Lousa da ' + OF_ROOMS[i].split(' · ')[0] }, { t: 'board' });
    plant(b, 9); if (b - a > 8) plant(b, 1);
    label((a + b + 1) / 2, 8.2, OF_ROOMS[i].toUpperCase()); zone(a, 1, b, 9, OF_ROOMS[i]);
  });

  // Corredor à direita das salas e 4 salas específicas (COO, Head, TI, RH)
  wl(59, 1, 59, 32, '|');
  [['COO', 1], ['Head', 9], ['TI', 17], ['RH', 25]].forEach(([n, y0]) => {
    fl(60, y0, 70, y0 + 6, 'O'); door(59, y0 + 3); door(59, y0 + 4);
    if (y0 > 1) wl(60, y0 - 1, 70, y0 - 1, '#');
    block(66, y0 + 2, 67, y0 + 4, { t: 'table' }, { t: 'table', c: 'dark' });
    chair(68, y0 + 3, 'l', true); chair(65, y0 + 2, 'r'); chair(65, y0 + 4, 'r');
    block(61, y0, 64, y0, { t: 'cab' }, { t: 'cab' });
    block(61, y0 + 6, 63, y0 + 6, { t: 'sofa', dir: 'u', walk: true, sit: true }, { t: 'sofa', dir: 'u' });
    plant(70, y0); plant(60, y0 + 6);
    if (n === 'TI') block(70, y0 + 5, 70, y0 + 6, { t: 'rack' }, { t: 'rack' });
    label(65, y0 + 1.1, 'SALA ' + n.toUpperCase()); zone(60, y0, 70, y0 + 6, 'Sala ' + n);
  });
  wl(60, 32, 70, 32, '#');

  // Banheiros
  wl(59, 33, 59, 44, '#'); wl(60, 39, 70, 39, '#'); fl(60, 33, 70, 44, 'H'); door(59, 36); door(59, 42);
  [[33, 38], [44, 40]].forEach(([sy, ky], i) => {
    for (let x = 60; x <= 70; x++) { if ((x - 60) % 2 === 0) { obj[sy][x] = { t: 'stall', walk: true, sit: true }; items.push({ t: 'toilet', x0: x, y0: sy, up: i === 0 }); } else block(x, sy, x, sy, { t: 'part' }, { t: 'part' }); }
    block(62, ky, 66, ky, { t: 'sink' }, { t: 'sinks' });
    label(65, i === 0 ? 36 : 42, i === 0 ? 'BANHEIRO MASCULINO' : 'BANHEIRO FEMININO', 10);
  });
  zone(60, 33, 70, 38, 'Banheiro'); zone(60, 40, 70, 44, 'Banheiro');

  // Baias para reuniões rápidas (lado esquerdo)
  wl(13, 1, 13, 16, '|'); [4, 8, 12].forEach(y => wl(1, y, 12, y, '|')); wl(1, 16, 13, 16, '#');
  [1, 5, 9, 13].forEach((y0, i) => {
    fl(1, y0, 12, y0 + 2, 'A'); door(13, y0 + 1);
    block(5, y0 + 1, 8, y0 + 1, { t: 'table' }, { t: 'table', c: 'light' });
    chairs(5, 8, y0, 'd'); chairs(5, 8, y0 + 2, 'u'); chair(4, y0 + 1, 'r'); chair(9, y0 + 1, 'l');
    plant(1, y0 + 1); label(11, y0 + 1.1, 'BAIA ' + (i + 1), 10); zone(1, y0, 12, y0 + 2, 'Baia ' + (i + 1));
  });

  // Cozinha
  fl(1, 17, 12, 31, 'K'); wl(13, 17, 13, 31, '|'); door(13, 23); door(13, 24); wl(1, 32, 13, 32, '#');
  block(1, 17, 1, 31, { t: 'counter' }, { t: 'counter' });
  block(1, 17, 1, 18, { t: 'fridge' }, { t: 'fridge' }); block(1, 21, 1, 21, { t: 'sink' }, { t: 'sink' });
  block(1, 23, 1, 24, { t: 'stove' }, { t: 'stove' }); block(1, 26, 1, 26, { t: 'micro' }, { t: 'micro' }); block(1, 28, 1, 28, { t: 'micro' }, { t: 'micro' });
  block(12, 17, 12, 17, { t: 'water' }, { t: 'water' });
  [20, 26].forEach(y => { block(5, y + 1, 9, y + 2, { t: 'table' }, { t: 'table', c: 'light' }); chairs(5, 9, y, 'd'); chairs(5, 9, y + 3, 'u'); });
  plant(12, 31); label(7, 18.4, 'COZINHA'); zone(1, 17, 12, 31, 'Cozinha');

  // Recepção e entrada
  fl(1, 33, 12, 44, 'R'); wl(13, 33, 13, 36, '|'); wl(13, 41, 13, 44, '|');
  block(3, 36, 8, 36, { t: 'rdesk' }, { t: 'rdesk' }); chair(5, 35, 'd', true);
  block(2, 43, 4, 43, { t: 'sofa', dir: 'u', walk: true, sit: true }, { t: 'sofa', dir: 'u' });
  block(9, 43, 11, 43, { t: 'sofa', dir: 'u', walk: true, sit: true }, { t: 'sofa', dir: 'u' });
  plant(1, 33); plant(12, 33); plant(1, 44); plant(12, 44);
  label(6.5, 38.3, 'everymind', 22); label(6.5, 39.4, 'RECEPÇÃO', 10); zone(1, 33, 12, 44, 'Recepção');

  // Área de mesas: bancadas com cadeiras dos dois lados e divisória de vidro; divisória central com lousas
  [13, 19, 25].forEach((r, k) => {
    [[18, 31], [39, 52]].forEach(([a, b], side) => {
      block(a, r + 1, b, r + 2, { t: 'table' }, { t: 'table', c: 'light', divider: true });
      chairs(a, b, r, 'd'); chairs(a, b, r + 3, 'u');
      plant(side ? b + 2 : a - 2, r + 1); plant(side ? b + 2 : a - 2, r + 2);
      zone(side ? 37 : 16, r - 1, side ? 55 : 33, r + 4, 'Bancada ' + (k * 2 + side + 1));
    });
    block(35, r, 35, r + 3, { t: 'board', id: 'lousa' + (k + 1), name: 'Lousa ' + (k + 1) }, { t: 'board', v: true });
  });
  wl(35, 12, 35, 12, 'p'); wl(35, 17, 35, 18, 'p'); wl(35, 23, 35, 24, 'p'); wl(35, 29, 35, 29, 'p');
  block(16, 33, 17, 33, { t: 'printer' }, { t: 'printer' });
  label(35.5, 31.5, 'ÁREA DE MESAS', 12);

  // Espaço gourmet com máquinas de café
  fl(15, 35, 58, 44, 'G');
  block(15, 35, 20, 35, { t: 'planter' }, { t: 'planter' }); block(26, 35, 33, 35, { t: 'planter' }, { t: 'planter' }); block(40, 35, 46, 35, { t: 'planter' }, { t: 'planter' });
  block(16, 44, 38, 44, { t: 'counter' }, { t: 'counter', dark: true });
  [18, 21, 24].forEach(x => block(x, 44, x, 44, { t: 'coffee' }, { t: 'coffee' }));
  block(30, 44, 30, 44, { t: 'sink' }, { t: 'sink' }); block(33, 44, 33, 44, { t: 'micro' }, { t: 'micro' }); block(36, 44, 37, 44, { t: 'fridge' }, { t: 'fridge' });
  [19, 24, 29, 34].forEach(x => { block(x, 40, x, 40, { t: 'bistro' }, { t: 'bistro' }); chair(x, 39, 'd'); chair(x, 41, 'u'); chair(x - 1, 40, 'r'); chair(x + 1, 40, 'l'); });
  block(46, 38, 49, 38, { t: 'sofa', dir: 'd', walk: true, sit: true }, { t: 'sofa', dir: 'd' });
  block(46, 40, 49, 40, { t: 'ctable' }, { t: 'table', c: 'light' });
  block(46, 42, 49, 42, { t: 'sofa', dir: 'u', walk: true, sit: true }, { t: 'sofa', dir: 'u' });
  chair(44, 40, 'r', true); chair(51, 40, 'l', true);
  block(40, 42, 42, 43, { t: 'pebolim' }, { t: 'pebolim' });
  block(53, 44, 56, 44, { t: 'board', id: 'cafe', name: 'Mural do café' }, { t: 'board' });
  plant(58, 44); plant(15, 44);
  label(28, 37.2, 'ESPAÇO GOURMET'); zone(15, 35, 58, 44, 'Espaço gourmet');

  zone(14, 11, 58, 34, 'Área de mesas'); zone(14, 1, 14, 44, 'Corredor'); zone(57, 1, 58, 34, 'Corredor');
  return { W, H, floor, wall, obj, items, zones, spawn: { x: 6, y: 41 } };
}
const OFM = buildOffice();
const ofSolid = (x, y) => { if (x < 0 || y < 0 || x >= OFM.W || y >= OFM.H) return true; const w = OFM.wall[y][x]; if (w && w !== 'D') return true; const o = OFM.obj[y][x]; return !!(o && !o.walk); };
const ofZone = (x, y) => { const z = OFM.zones.find(z => x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1); return z ? z.name : 'Área de mesas'; };
function ofPath(sx, sy, tx, ty) {
  if (ofSolid(tx, ty)) return null; const W = OFM.W; const prev = new Int32Array(W * OFM.H).fill(-1); const q = [sy * W + sx]; prev[q[0]] = q[0];
  for (let h = 0; h < q.length; h++) {
    const c = q[h]; if (c === ty * W + tx) break; const x = c % W, y = (c / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, n = ny * W + nx; if (!ofSolid(nx, ny) && prev[n] < 0) { prev[n] = c; q.push(n); } }
  }
  const end = ty * W + tx; if (prev[end] < 0) return null; const path = []; for (let c = end; c !== sy * W + sx; c = prev[c]) path.push([c % W, (c / W) | 0]); return path.reverse();
}

// ---------- desenho do mapa (feito uma vez numa camada fixa) ----------
function ofRenderStatic() {
  const T = OF_TS; const cv = document.createElement('canvas'); cv.width = OFM.W * T; cv.height = OFM.H * T; const g = cv.getContext('2d');
  const FC = { F: '#d8d8d4', A: '#a9adb2', O: '#c5a985', K: '#efefec', G: '#c9a174', R: '#ebe7df', H: '#dde7eb' };
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };
  for (let y = 0; y < OFM.H; y++) for (let x = 0; x < OFM.W; x++) {
    const f = OFM.floor[y][x]; g.fillStyle = FC[f]; g.fillRect(x * T, y * T, T, T);
    g.strokeStyle = 'rgba(0,0,0,.05)'; g.lineWidth = 1;
    if (f === 'K' || f === 'H') { g.strokeRect(x * T + .5, y * T + .5, T, T); }
    else if (f === 'G') { for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x * T, y * T + k * 8 + .5); g.lineTo(x * T + T, y * T + k * 8 + .5); g.stroke(); } }
    else if (f === 'F' && (x + y) % 2 === 0) { g.fillStyle = 'rgba(0,0,0,.018)'; g.fillRect(x * T, y * T, T, T); }
    else if (f === 'O') { g.beginPath(); g.moveTo(x * T, y * T + 16.5); g.lineTo(x * T + T, y * T + 16.5); g.stroke(); }
  }
  const isW = (x, y, set) => x >= 0 && y >= 0 && x < OFM.W && y < OFM.H && set.includes(OFM.wall[y][x]);
  for (let y = 0; y < OFM.H; y++) for (let x = 0; x < OFM.W; x++) {
    const w = OFM.wall[y][x]; if (!w) continue; const X = x * T, Y = y * T;
    if (w === '#') { g.fillStyle = '#2b2b2b'; g.fillRect(X, Y, T, T); g.fillStyle = '#3a3a3a'; g.fillRect(X, Y, T, 4); }
    else if (w === '=') {
      g.fillStyle = '#7d97ab'; g.fillRect(X, Y, T, T); g.fillStyle = '#9fb4c4'; g.fillRect(X + 4, Y + 6, 6, 10); g.fillRect(X + 18, Y + 3, 8, 14);
      g.fillStyle = '#1c1c1c'; if (x === OFM.W - 1 && y > 0) for (let k = 0; k < T; k += 8) g.fillRect(X, Y + k, T, 3); else for (let k = 0; k < T; k += 8) g.fillRect(X + k, Y, 3, T);
    } else if (w === 'p') { g.fillStyle = '#3c3c3c'; rr(X + 8, Y, T - 16, T, 3); g.fill(); }
    else if (w === '|' || w === 'D') {
      const set = ['|', 'D', '#', '=']; const hz = isW(x - 1, y, set) || isW(x + 1, y, set); const vt = isW(x, y - 1, set) || isW(x, y + 1, set);
      if (w === 'D') { g.fillStyle = 'rgba(0,0,0,.08)'; if (hz) g.fillRect(X, Y + 14, T, 4); else g.fillRect(X + 14, Y, 4, T); continue; }
      g.fillStyle = 'rgba(185,222,238,.75)'; g.strokeStyle = 'rgba(110,160,185,.95)'; g.lineWidth = 1;
      if (hz) { g.fillRect(X, Y + 12, T, 8); g.strokeRect(X + .5, Y + 12.5, T - 1, 7); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(X, Y + 15, T, 2); }
      if (vt || !hz) { g.fillStyle = 'rgba(185,222,238,.75)'; g.fillRect(X + 12, Y, 8, T); g.strokeRect(X + 12.5, Y + .5, 7, T - 1); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(X + 15, Y, 2, T); }
    }
  }
  const box = it => [it.x0 * T, it.y0 * T, (it.x1 - it.x0 + 1) * T, (it.y1 - it.y0 + 1) * T];
  const drawChair = (it) => {
    const cx = it.x0 * T + T / 2, cy = it.y0 * T + T / 2; const off = { u: [0, -5], d: [0, 5], l: [-5, 0], r: [5, 0] }[it.dir]; const r = it.big ? 11 : 9;
    g.fillStyle = '#262626'; g.beginPath(); g.arc(cx + off[0], cy + off[1], r, 0, 7); g.fill();
    g.fillStyle = '#111'; const bk = { u: [0, 1], d: [0, -1], l: [1, 0], r: [-1, 0] }[it.dir];
    g.beginPath(); g.ellipse(cx + off[0] + bk[0] * r, cy + off[1] + bk[1] * r, bk[0] ? 4 : r, bk[1] ? 4 : r, 0, 0, 7); g.fill();
    g.fillStyle = '#4a4a4a'; g.beginPath(); g.arc(cx + off[0], cy + off[1], r - 4, 0, 7); g.fill();
  };
  for (const it of OFM.items) {
    const [X, Y, Wd, Ht] = box(it);
    switch (it.t) {
      case 'chair': drawChair(it); break;
      case 'table': {
        const C = { light: ['#ddd2bf', '#b8a88e'], white: ['#f3f3f1', '#c2c2c2'], dark: ['#5d4434', '#3d2c22'] }[it.c];
        g.fillStyle = 'rgba(0,0,0,.12)'; rr(X + 4, Y + 6, Wd - 6, Ht - 6, 6); g.fill();
        g.fillStyle = C[0]; g.strokeStyle = C[1]; g.lineWidth = 2; rr(X + 2, Y + 3, Wd - 4, Ht - 6, 5); g.fill(); g.stroke();
        if (it.divider) {
          const my = Y + Ht / 2; g.strokeStyle = 'rgba(205,235,250,.95)'; g.lineWidth = 4; g.beginPath(); g.moveTo(X + 6, my); g.lineTo(X + Wd - 6, my); g.stroke();
          g.strokeStyle = 'rgba(120,160,180,.8)'; g.lineWidth = 1; g.stroke();
          for (let x = it.x0; x <= it.x1; x++) { g.fillStyle = '#9a9a9a'; if ((x - it.x0) % 3 === 0) { g.beginPath(); g.arc(x * T + 6, my, 3, 0, 7); g.fill(); } g.fillStyle = '#4b4b4b'; g.fillRect(x * T + 12, my - 11, 8, 4); g.fillRect(x * T + 12, my + 7, 8, 4); }
          for (let x = it.x0; x <= it.x1; x += 2) { g.fillStyle = '#b9bcc0'; g.fillRect(x * T + 9, Y + 6, 14, 9); g.fillStyle = '#e1e3e6'; g.fillRect(x * T + 10, Y + 7, 12, 6); }
        }
        break;
      }
      case 'board': {
        g.fillStyle = '#7b7b7b'; rr(X + 2, Y + 2, Wd - 4, Ht - 4, 3); g.fill(); g.fillStyle = '#fbfbfb'; rr(X + 4, Y + 4, Wd - 8, Ht - 8, 2); g.fill();
        g.lineWidth = 2; [['#1f5fbf', .25], ['#c8102e', .5], ['#ff9900', .72]].forEach(([c, k]) => { g.strokeStyle = c; g.beginPath(); if (it.v) { g.moveTo(X + 10, Y + Ht * k); g.lineTo(X + Wd - 10, Y + Ht * k + 6); } else { g.moveTo(X + Wd * k - 10, Y + 9); g.quadraticCurveTo(X + Wd * k, Y + Ht - 6, X + Wd * k + 12, Y + 12); } g.stroke(); });
        break;
      }
      case 'plant': { const cx = X + T / 2, cy = Y + T / 2; g.fillStyle = '#6d4f37'; g.beginPath(); g.arc(cx, cy, 9, 0, 7); g.fill(); [['#3f7d43', 0, -4, 8], ['#5b9b55', -5, 3, 7], ['#4f8f4b', 5, 3, 7], ['#76b26a', 0, 1, 5]].forEach(([c, dx, dy, r]) => { g.fillStyle = c; g.beginPath(); g.arc(cx + dx, cy + dy, r, 0, 7); g.fill(); }); break; }
      case 'planter': { g.fillStyle = '#5a4535'; rr(X + 2, Y + 6, Wd - 4, Ht - 12, 4); g.fill(); for (let x = X + 10; x < X + Wd - 6; x += 12) { g.fillStyle = x % 24 ? '#4f8f4b' : '#69a660'; g.beginPath(); g.arc(x, Y + T / 2, 7, 0, 7); g.fill(); } break; }
      case 'sofa': {
        g.fillStyle = '#3e4046'; rr(X + 2, Y + 3, Wd - 4, Ht - 6, 7); g.fill(); g.fillStyle = '#2c2e33';
        if (it.dir === 'u') g.fillRect(X + 4, Y + Ht - 11, Wd - 8, 6); else g.fillRect(X + 4, Y + 5, Wd - 8, 6);
        g.strokeStyle = '#55585f'; g.lineWidth = 1; for (let x = it.x0 + 1; x <= it.x1; x++) { g.beginPath(); g.moveTo(x * T, Y + 8); g.lineTo(x * T, Y + Ht - 8); g.stroke(); }
        break;
      }
      case 'counter': g.fillStyle = it.dark ? '#3a3a3a' : '#e4e4e2'; g.strokeStyle = it.dark ? '#262626' : '#bdbdbd'; g.lineWidth = 2; g.fillRect(X + 1, Y + 1, Wd - 2, Ht - 2); g.strokeRect(X + 1, Y + 1, Wd - 2, Ht - 2); break;
      case 'coffee': { g.fillStyle = '#151515'; rr(X + 5, Y + 4, T - 10, T - 8, 4); g.fill(); g.fillStyle = '#FF9900'; g.beginPath(); g.arc(X + 12, Y + 11, 2.5, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(X + 20, Y + 20, 4, 0, 7); g.fill(); g.fillStyle = '#6b4226'; g.beginPath(); g.arc(X + 20, Y + 20, 2.5, 0, 7); g.fill(); break; }
      case 'fridge': g.fillStyle = '#c9ced3'; g.strokeStyle = '#8f969c'; g.lineWidth = 2; rr(X + 3, Y + 3, Wd - 6, Ht - 6, 4); g.fill(); g.stroke(); g.fillStyle = '#8f969c'; g.fillRect(X + Wd - 9, Y + 8, 2, Ht - 16); break;
      case 'micro': g.fillStyle = '#333'; rr(X + 4, Y + 7, T - 8, T - 14, 3); g.fill(); g.fillStyle = '#6f8fa3'; g.fillRect(X + 7, Y + 10, 12, T - 20); break;
      case 'sink': g.fillStyle = '#b4bcc3'; rr(X + 5, Y + 6, T - 10, T - 12, 6); g.fill(); g.fillStyle = '#8d969e'; g.beginPath(); g.arc(X + T / 2, Y + T / 2, 3, 0, 7); g.fill(); break;
      case 'sinks': for (let x = it.x0; x <= it.x1; x++) { g.fillStyle = '#f4f4f4'; g.fillRect(x * T + 1, Y + 4, T - 2, T - 8); g.fillStyle = '#c4ccd2'; g.beginPath(); g.ellipse(x * T + T / 2, Y + T / 2, 9, 6, 0, 0, 7); g.fill(); } break;
      case 'stove': g.fillStyle = '#2a2a2a'; g.fillRect(X + 3, Y + 3, Wd - 6, Ht - 6); g.strokeStyle = '#777'; g.lineWidth = 2; [[.5, .3], [.5, .7]].forEach(([a, b]) => { g.beginPath(); g.arc(X + Wd * a, Y + Ht * b, 6, 0, 7); g.stroke(); }); break;
      case 'water': g.fillStyle = '#e8eef2'; g.fillRect(X + 7, Y + 7, 18, 18); g.fillStyle = '#5aa9e6'; g.beginPath(); g.arc(X + 16, Y + 16, 7, 0, 7); g.fill(); break;
      case 'bistro': g.fillStyle = 'rgba(0,0,0,.15)'; g.beginPath(); g.arc(X + 17, Y + 18, 12, 0, 7); g.fill(); g.fillStyle = '#f3f3f1'; g.strokeStyle = '#bdbdbd'; g.lineWidth = 2; g.beginPath(); g.arc(X + 16, Y + 16, 12, 0, 7); g.fill(); g.stroke(); break;
      case 'pebolim': g.fillStyle = '#5b3d28'; rr(X + 2, Y + 2, Wd - 4, Ht - 4, 4); g.fill(); g.fillStyle = '#3c8d4a'; g.fillRect(X + 7, Y + 7, Wd - 14, Ht - 14); g.strokeStyle = '#ddd'; g.lineWidth = 2; for (let x = X + 16; x < X + Wd - 8; x += 12) { g.beginPath(); g.moveTo(x, Y + 2); g.lineTo(x, Y + Ht - 2); g.stroke(); } break;
      case 'cab': g.fillStyle = '#d9cbb3'; g.strokeStyle = '#b09f83'; g.lineWidth = 2; g.fillRect(X + 1, Y + 4, Wd - 2, Ht - 8); g.strokeRect(X + 1, Y + 4, Wd - 2, Ht - 8); for (let x = it.x0 + 1; x <= it.x1; x++) { g.beginPath(); g.moveTo(x * T, Y + 4); g.lineTo(x * T, Y + Ht - 4); g.stroke(); } break;
      case 'rack': g.fillStyle = '#151515'; g.fillRect(X + 4, Y + 2, Wd - 8, Ht - 4); for (let y = Y + 8; y < Y + Ht - 4; y += 7) { g.fillStyle = y % 14 ? '#3fdc7a' : '#FF9900'; g.fillRect(X + 9, y, 3, 3); } break;
      case 'rdesk': g.fillStyle = '#f5f5f3'; g.strokeStyle = '#bdbdbd'; g.lineWidth = 2; rr(X + 2, Y + 4, Wd - 4, Ht - 8, 10); g.fill(); g.stroke(); g.fillStyle = '#c9a174'; g.fillRect(X + 10, Y + 8, Wd - 20, 5); break;
      case 'printer': g.fillStyle = '#9da3a8'; rr(X + 4, Y + 5, Wd - 8, Ht - 10, 4); g.fill(); g.fillStyle = '#fff'; g.fillRect(X + 16, Y + 8, Wd - 32, 6); break;
      case 'part': g.fillStyle = '#9aa4aa'; g.fillRect(X + 13, Y, 6, T); break;
      case 'toilet': g.fillStyle = '#fafafa'; g.strokeStyle = '#c8cfd4'; g.lineWidth = 2; g.beginPath(); g.ellipse(X + T / 2, Y + (it.up ? 13 : 19), 8, 10, 0, 0, 7); g.fill(); g.stroke(); break;
      case 'label': { const s = it.size || 13; g.font = `${it.text === 'everymind' ? 800 : 700} ${s}px Arial`; g.textAlign = 'center'; g.fillStyle = it.text === 'everymind' ? 'rgba(12,12,12,.75)' : 'rgba(0,0,0,.32)'; g.fillText(it.text, it.x0 * T, it.y0 * T); break; }
    }
  }
  return cv;
}

// ---------- estado e laço de desenho ----------
const OF = { on: false, me: null, others: new Map(), chat: [], path: [], pending: null, S: 36, keys: new Set(), static: null, imgs: {}, raf: 0, actTimer: 0, follow: true, cam: { x: 0, y: 0 } };
const ofColor = id => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return OF_COLORS[h % OF_COLORS.length]; };
const ofUser = id => S.users[id] || (id === S.me.id ? S.me : { id, name: 'Alguém' });
const ofImg = u => { const src = avSrc(u); if (!src) return null; if (!OF.imgs[src]) { const i = new Image(); i.src = src; OF.imgs[src] = i; } const i = OF.imgs[src]; return i.complete && i.naturalWidth ? i : null; };
function ofStatus(p) { return `${p.act && OF_ACTS[p.act] ? OF_ACTS[p.act] + ' · ' : ''}${esc(p.zone || '')}`; }

async function viewOffice(main) {
  ofStop();
  main.innerHTML = `<div class="of-wrap">
    <div class="of-stage" id="of-stage"><canvas id="of-cv" tabindex="0" aria-label="Mapa do escritório"></canvas>
      <div class="of-top"><span class="chip" id="of-zone">📍 Recepção</span><span class="chip ac" id="of-act" hidden></span></div>
      <div class="of-zoom"><button class="btn sm" data-ofz="1" title="Aproximar">＋</button><button class="btn sm" data-ofz="-1" title="Afastar">－</button><button class="btn sm" data-ofz="0" title="Ver o escritório inteiro">⤢</button><button class="btn sm of-people-btn" data-act="of-side" title="Quem está aqui">👥 <span id="of-n2">1</span></button></div>
      <form class="of-say" id="of-say"><input maxlength="140" placeholder="Fale algo para quem está no escritório… (Enter)" aria-label="Mensagem"><button class="btn pri sm">Falar</button></form>
    </div>
    <aside class="of-side" id="of-side">
      <div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">No escritório agora</h3><span class="chip" id="of-n">1</span></div><div id="of-who" class="of-who"></div></div>
      <div class="card"><h3>Conversa</h3><div id="of-log" class="of-log"></div></div>
      <details class="card small muted"><summary><b>Como usar</b></summary><div style="margin-top:6px">Ande com as setas ou W A S D, ou toque/clique no lugar para onde quer ir.<br>Clique numa <b>cadeira</b> ou <b>sofá</b> para sentar, na <b>máquina de café</b> para um cafezinho, na <b>lousa</b> para escrever, num <b>vaso sanitário</b> para ir ao banheiro.<br>Clique num colega para ver o perfil ou ir até ele. <b>Enter</b> abre a conversa.</div></details>
    </aside></div>`;
  OF.on = true; OF.static = OF.static || ofRenderStatic(); OF.others.clear(); OF.path = []; OF.pending = null;
  const cv = $('#of-cv'); OF.cv = cv; OF.ctx = cv.getContext('2d');
  OF.S = innerWidth < 700 ? 30 : innerWidth > 1800 ? 46 : 38;
  ofSize(); addEventListener('resize', ofSize);
  document.addEventListener('keydown', ofKey); document.addEventListener('keyup', ofKeyUp);
  ofBindCanvas(cv);
  $('#of-say').onsubmit = e => { e.preventDefault(); const i = $('input', e.target); const t = i.value.trim(); if (!t) return; S.socket.emit('office:say', { text: t }); i.value = ''; i.blur(); cv.focus(); };
  $$('[data-ofz]').forEach(b => (b.onclick = () => ofZoom(+b.dataset.ofz)));
  ofBindSocket(); ofJoin();
  OF.last = performance.now(); OF.raf = requestAnimationFrame(ofLoop);
}
function ofJoin() {
  S.socket.emit('office:join', { spawn: OFM.spawn }, r => {
    if (!r || !OF.on) return;
    const m = r.me; OF.me = { id: S.me.id, x: m.x, y: m.y, px: m.x, py: m.y, dir: m.dir || 'u', sit: false, act: '', zone: ofZone(m.x, m.y) };
    r.people.filter(p => p.id !== S.me.id).forEach(p => OF.others.set(p.id, { ...p, px: p.x, py: p.y }));
    OF.chat = r.chat || []; ofSend(); ofDrawLog(); ofDrawWho();
  });
}
function officeRejoin() { if (OF.on) { ofBindSocket(); ofJoin(); } }
function ofBindSocket() {
  const s = S.socket; if (OF.sock === s) return; OF.sock = s;
  s.on('office:upd', p => { if (!OF.on || p.id === S.me.id) return; const o = OF.others.get(p.id); if (o) Object.assign(o, p); else OF.others.set(p.id, { ...p, px: p.x, py: p.y }); ofDrawWho(); });
  s.on('office:gone', d => { OF.others.delete(d.id); ofDrawWho(); });
  s.on('office:say', m => {
    OF.chat.push(m); if (OF.chat.length > 60) OF.chat.shift();
    const p = m.id === S.me.id ? OF.me : OF.others.get(m.id); if (p) { p.bubble = m.text; p.bubbleAt = performance.now(); }
    ofDrawLog();
  });
  s.on('board:stroke', d => OFB.id === d.id && (OFB.strokes.push(d.s), ofbDraw()));
  s.on('board:all', d => { if (OFB.id !== d.id) return; OFB.strokes = d.strokes; ofbDraw(); if (d.clearedBy) $('#ofb-info') && ($('#ofb-info').textContent = `Lousa apagada por ${d.clearedBy.name}.`); });
}
function ofStop() {
  if (!OF.on) return; OF.on = false; cancelAnimationFrame(OF.raf); clearTimeout(OF.actTimer);
  removeEventListener('resize', ofSize); document.removeEventListener('keydown', ofKey); document.removeEventListener('keyup', ofKeyUp);
  S.socket && S.socket.emit('office:leave');
}
addEventListener('hashchange', () => { if (!location.hash.startsWith('#/office')) ofStop(); });
function ofSize() {
  const st = $('#of-stage'); if (!st || !OF.cv) return;
  const mt = $('#mtabs'); const bottom = mt && getComputedStyle(mt).display !== 'none' ? mt.offsetHeight + 10 : 16;
  const h = Math.max(320, innerHeight - st.getBoundingClientRect().top - bottom - (scrollY || 0)); st.style.height = h + 'px';
  const dpr = Math.min(2, devicePixelRatio || 1); OF.dpr = dpr; OF.cv.width = st.clientWidth * dpr; OF.cv.height = h * dpr; OF.cv.style.width = st.clientWidth + 'px'; OF.cv.style.height = h + 'px';
}
function ofFitScale() { const st = $('#of-stage'); return st ? Math.min(st.clientWidth / OFM.W, st.clientHeight / OFM.H) : 20; }
function ofZoom(d) {
  const fit = ofFitScale();
  if (d === 0) { OF.S = Math.abs(OF.S - fit) < 1 ? (innerWidth < 700 ? 30 : 38) : fit; return; }
  OF.S = Math.max(fit, Math.min(72, OF.S * (d > 0 ? 1.2 : 1 / 1.2)));
}

// ---------- movimento e ações ----------
function ofSend() { const m = OF.me; if (!m) return; m.zone = ofZone(m.x, m.y); S.socket.emit('office:move', { x: m.x, y: m.y, dir: m.dir, sit: m.sit, act: m.act, zone: m.zone }); ofHud(); }
function ofHud() {
  const m = OF.me; if (!m) return; const z = $('#of-zone'), a = $('#of-act');
  if (z) z.textContent = '📍 ' + m.zone; if (a) { a.hidden = !m.act; a.textContent = OF_ACTS[m.act] || ''; }
}
function ofSetAct(act, ms) {
  const m = OF.me; clearTimeout(OF.actTimer); m.act = act; ofSend(); ofDrawWho();
  if (ms) OF.actTimer = setTimeout(() => { if (m.act === act) { m.act = ''; ofSend(); ofDrawWho(); } }, ms);
}
function ofStand() { const m = OF.me; if (m.sit || m.act) { m.sit = false; if (m.act !== 'board') m.act = ''; clearTimeout(OF.actTimer); } }
function ofStep(dx, dy) {
  const m = OF.me; if (!m) return; const nd = dx > 0 ? 'r' : dx < 0 ? 'l' : dy > 0 ? 'd' : 'u'; const turned = nd !== m.dir; m.dir = nd;
  const nx = m.x + dx, ny = m.y + dy; if (ofSolid(nx, ny)) { if (turned) ofSend(); return; }
  const wasSit = m.sit; ofStand(); m.x = nx; m.y = ny; OF.pending = null;
  if (wasSit) ofDrawWho(); ofSend();
}
function ofGo(tx, ty, pending) {
  const m = OF.me; if (!m) return; const p = ofPath(m.x, m.y, tx, ty);
  if (!p) return toast('🚧 Não dá para chegar aí.'); OF.path = p; OF.pending = pending || null;
  if (!p.length) ofArrive();
}
function ofArrive() {
  const m = OF.me; const pend = OF.pending; OF.pending = null; const o = OFM.obj[m.y][m.x];
  if (o && o.sit && (!pend || pend.sit)) {
    m.sit = true; if (o.dir) m.dir = o.dir; const z = ofZone(m.x, m.y);
    m.act = o.t === 'stall' ? 'wc' : o.t === 'sofa' ? 'relax' : /^Sala [1-4]|^Baia/.test(z) ? 'meeting' : /Cozinha|gourmet/.test(z) ? 'lunch' : 'desk';
    ofSend(); ofDrawWho(); return;
  }
  if (!pend || !pend.use) { ofSend(); return; }
  const u = pend.use; m.dir = pend.face || m.dir;
  if (u.t === 'coffee') { ofSetAct('coffee', 15000); toast('☕ Cafezinho servido! Aproveita e puxa papo com quem está por aqui.'); }
  else if (u.t === 'water') { ofSetAct('water', 10000); toast('💧 Hidratação em dia.'); }
  else if (['fridge', 'micro', 'stove'].includes(u.t)) { ofSetAct('snack', 12000); toast(u.t === 'micro' ? '🍲 Esquentando a marmita… 2 minutinhos.' : u.t === 'stove' ? '🍳 Cheirinho de comida na cozinha!' : '🧃 Pegou algo na geladeira.'); }
  else if (u.t === 'pebolim') { ofSetAct('game', 20000); toast('⚽ Partida de pebolim rolando! Chama alguém para jogar.'); }
  else if (u.t === 'printer') toast('🖨️ A impressora está sem papel. De novo.');
  else if (u.t === 'rdesk') toast('👋 Bem-vindo à Everymind! Fique à vontade.');
  else if (u.t === 'rack') toast('🖥️ Servidores funcionando. Melhor não mexer em nada.');
  else if (u.t === 'board') { ofSetAct('board'); ofbOpen(u.id, u.name); }
  else ofSend();
}
function ofKey(e) {
  if (!OF.on || !OF.me) return; const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || $('#modal-root').children.length) { if (e.key === 'Escape' && tag === 'input') e.target.blur(); return; }
  const k = e.key.toLowerCase();
  if (k === 'enter') { e.preventDefault(); const i = $('#of-say input'); i && i.focus(); return; }
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) { e.preventDefault(); OF.keys.add(k); OF.path = []; }
  if (k === '+' || k === '=') ofZoom(1); if (k === '-') ofZoom(-1);
}
function ofKeyUp(e) { OF.keys.delete(e.key.toLowerCase()); }
function ofScreenToTile(cx, cy) { const r = OF.cv.getBoundingClientRect(); return [(cx - r.left + OF.cam.x) / OF.S, (cy - r.top + OF.cam.y) / OF.S]; }
function ofClick(cx, cy) {
  if (!OF.me) return; const [wx, wy] = ofScreenToTile(cx, cy); const tx = Math.floor(wx), ty = Math.floor(wy);
  for (const p of OF.others.values()) if (Math.hypot(p.px + .5 - wx, p.py + .5 - wy) < .55 && !(p.act === 'wc')) return ofPerson(p);
  if (tx < 0 || ty < 0 || tx >= OFM.W || ty >= OFM.H) return;
  const o = OFM.obj[ty][tx];
  if (!ofSolid(tx, ty)) return ofGo(tx, ty, o && o.sit ? { sit: true } : null);
  if (!o) return;
  // móvel: anda até a casa livre mais próxima ao lado dele e usa
  let best = null;
  for (let y = ty - 3; y <= ty + 3; y++) for (let x = tx - 3; x <= tx + 3; x++) {
    if (ofSolid(x, y) || (OFM.obj[y][x] && OFM.obj[y][x].sit)) continue; if (OFM.obj[ty][tx] !== o) continue;
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => OFM.obj[y + dy] && OFM.obj[y + dy][x + dx] === o); if (!near) continue;
    const p = ofPath(OF.me.x, OF.me.y, x, y); if (p && (!best || p.length < best.p.length)) best = { x, y, p };
  }
  if (!best) return toast('🚧 Não dá para chegar aí.');
  const face = [[1, 0, 'r'], [-1, 0, 'l'], [0, 1, 'd'], [0, -1, 'u']].find(([dx, dy]) => OFM.obj[best.y + dy] && OFM.obj[best.y + dy][best.x + dx] === o);
  OF.path = best.p; OF.pending = { use: o, face: face && face[2] }; if (!best.p.length) ofArrive();
}
function ofPerson(p) {
  const u = ofUser(p.id);
  modal(`<div class="row" style="gap:14px">${av(u, 64, false)}<div class="grow"><h2 style="margin:0">${esc(u.name)}</h2><div class="small muted">${u.handle ? '@' + esc(u.handle) + ' · ' : ''}${ofStatus(p)}</div></div></div>
    <div class="row wrap" style="margin-top:16px;justify-content:flex-end"><a class="btn" href="#/perfil/${u.id}" data-close>👤 Ver perfil</a><a class="btn" href="#/mensagens/${u.id}" data-close>💬 Mensagem</a><button class="btn pri" id="of-goto">🚶 Ir até</button></div>`, (m, close) => {
    $('#of-goto', m).onclick = () => { close(); ofGoNear(p.x, p.y); };
  });
}
function ofGoNear(x, y) {
  let best = null;
  for (let r = 1; r <= 4 && !best; r++) for (let yy = y - r; yy <= y + r; yy++) for (let xx = x - r; xx <= x + r; xx++) {
    if (ofSolid(xx, yy) || [...OF.others.values()].some(o => o.x === xx && o.y === yy)) continue;
    const p = ofPath(OF.me.x, OF.me.y, xx, yy); if (p && (!best || p.length < best.length)) best = p;
  }
  if (best) { OF.path = best; OF.pending = null; } else toast('🚧 Não achei caminho até lá.');
}
function ofBindCanvas(cv) {
  const pts = new Map(); let pinch = null, downAt = null;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); downAt = { x: e.clientX, y: e.clientY, t: Date.now() }; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: OF.S }; } });
  cv.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]); if (pinch && pts.size === 2) { const [a, b] = [...pts.values()]; OF.S = Math.max(ofFitScale(), Math.min(72, pinch.s * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d)); } });
  const up = e => { const was = pts.size; pts.delete(e.pointerId); if (pts.size < 2) pinch = pinch && pts.size ? pinch : null; if (was === 1 && downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 10 && Date.now() - downAt.t < 600) ofClick(e.clientX, e.clientY); if (!pts.size) { pinch = null; downAt = null; } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); ofZoom(e.deltaY < 0 ? 1 : -1); }, { passive: false });
}

function ofLoop(now) {
  if (!OF.on) return; const dt = Math.min(.3, (now - OF.last) / 1000); OF.last = now; const m = OF.me;
  if (m) {
    const speed = 7.5; const arrived = Math.abs(m.px - m.x) < .02 && Math.abs(m.py - m.y) < .02;
    if (arrived) {
      m.px = m.x; m.py = m.y;
      const k = OF.keys; const dx = (k.has('arrowright') || k.has('d')) - (k.has('arrowleft') || k.has('a')); const dy = (k.has('arrowdown') || k.has('s')) - (k.has('arrowup') || k.has('w'));
      if (dx || dy) ofStep(dx || 0, dx ? 0 : dy);
      else if (OF.path.length) { const [nx, ny] = OF.path.shift(); const wasSit = m.sit; m.dir = nx > m.x ? 'r' : nx < m.x ? 'l' : ny > m.y ? 'd' : 'u'; ofStand(); m.x = nx; m.y = ny; if (wasSit) ofDrawWho(); ofSend(); }
      else if (OF.pending !== null || m.moving) { if (m.moving) { m.moving = false; ofArrive(); } }
    }
    const step = speed * dt; m.moving = !(Math.abs(m.px - m.x) < .02 && Math.abs(m.py - m.y) < .02) || m.moving;
    m.px += Math.sign(m.x - m.px) * Math.min(step, Math.abs(m.x - m.px)); m.py += Math.sign(m.y - m.py) * Math.min(step, Math.abs(m.y - m.py));
  }
  for (const p of OF.others.values()) { const st = 7.5 * dt; const d = Math.hypot(p.x - p.px, p.y - p.py); if (d > 4) { p.px = p.x; p.py = p.y; } else { p.px += Math.sign(p.x - p.px) * Math.min(st, Math.abs(p.x - p.px)); p.py += Math.sign(p.y - p.py) * Math.min(st, Math.abs(p.y - p.py)); } }
  ofDraw(now); OF.raf = requestAnimationFrame(ofLoop);
}
function ofDraw(now) {
  const cv = OF.cv, g = OF.ctx, dpr = OF.dpr || 1; if (!cv) return; const Wv = cv.width / dpr, Hv = cv.height / dpr; const S = OF.S;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#0C0C0C'; g.fillRect(0, 0, Wv, Hv);
  const mw = OFM.W * S, mh = OFM.H * S; const m = OF.me;
  const fx = m ? (m.px + .5) * S : mw / 2, fy = m ? (m.py + .5) * S : mh / 2;
  OF.cam.x = mw <= Wv ? -(Wv - mw) / 2 : Math.max(0, Math.min(mw - Wv, fx - Wv / 2));
  OF.cam.y = mh <= Hv ? -(Hv - mh) / 2 : Math.max(-10, Math.min(mh - Hv + 70, fy - Hv / 2));
  g.imageSmoothingEnabled = true; g.drawImage(OF.static, -OF.cam.x, -OF.cam.y, mw, mh);
  if (OF.path.length && m) { g.fillStyle = 'rgba(255,153,0,.35)'; const [tx, ty] = OF.path[OF.path.length - 1]; g.beginPath(); g.arc((tx + .5) * S - OF.cam.x, (ty + .5) * S - OF.cam.y, S * .18, 0, 7); g.fill(); }
  const all = [...OF.others.values()]; if (m) all.push(m); all.sort((a, b) => a.py - b.py);
  for (const p of all) ofDrawAvatar(g, p, now, p === m);
}
function ofDrawAvatar(g, p, now, isMe) {
  const S = OF.S; const u = ofUser(p.id); const moving = Math.abs(p.px - p.x) > .02 || Math.abs(p.py - p.y) > .02;
  const off = p.sit ? { u: [0, -.12], d: [0, .12], l: [-.12, 0], r: [.12, 0] }[p.dir] || [0, 0] : [0, 0];
  const cx = (p.px + .5 + off[0]) * S - OF.cam.x, cy = (p.py + .5 + off[1]) * S - OF.cam.y; const bob = moving ? Math.sin(now / 70) * S * .04 : 0;
  const r = S * (p.sit ? .3 : .34); const col = ofColor(p.id);
  g.save(); if (p.act === 'wc') g.globalAlpha = .3;
  g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(cx, cy + r * 1.05, r * .95, r * .35, 0, 0, 7); g.fill();
  g.fillStyle = col; g.beginPath(); g.ellipse(cx, cy + r * .45 + bob, r * .9, r * .7, 0, 0, 7); g.fill();
  const hy = cy - r * .35 + bob; const img = ofImg(u);
  g.beginPath(); g.arc(cx, hy, r * .78, 0, 7); g.fillStyle = '#383838'; g.fill(); g.lineWidth = Math.max(1.5, S * .05); g.strokeStyle = isMe ? '#FF9900' : '#0C0C0C'; g.stroke();
  if (img) { g.save(); g.beginPath(); g.arc(cx, hy, r * .74, 0, 7); g.clip(); g.drawImage(img, cx - r * .74, hy - r * .74, r * 1.48, r * 1.48); g.restore(); }
  else { g.fillStyle = '#F2F2F2'; g.font = `800 ${Math.round(r * .9)}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((u.name || '?')[0].toUpperCase(), cx, hy + 1); }
  g.restore();
  // nome
  const nm = (u.nickname || (u.name || '').split(' ')[0] || '').slice(0, 16); const fs = Math.max(10, Math.min(15, S * .3));
  g.font = `700 ${fs}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; const tw = g.measureText(nm).width + 10; const ny = cy + r * 1.55;
  g.fillStyle = 'rgba(12,12,12,.82)'; g.beginPath(); g.roundRect ? g.roundRect(cx - tw / 2, ny - fs * .7, tw, fs * 1.4, fs * .7) : g.rect(cx - tw / 2, ny - fs * .7, tw, fs * 1.4); g.fill();
  if (isMe) { g.strokeStyle = '#FF9900'; g.lineWidth = 1.5; g.stroke(); }
  g.fillStyle = '#F2F2F2'; g.fillText(nm, cx, ny + .5);
  if (p.act && OF_ICON[p.act]) { g.font = `${Math.round(S * .42)}px Arial`; g.fillText(OF_ICON[p.act], cx + r * .95, hy - r * .8 + Math.sin(now / 300) * 2); }
  // balão de fala
  if (p.bubble && now - p.bubbleAt < 7000) {
    const bf = Math.max(11, Math.min(15, S * .32)); g.font = `600 ${bf}px Arial`; const words = p.bubble.split(' '); const lines = []; let line = '';
    for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > 190 && line) { lines.push(line); line = w; } else line = t; } lines.push(line);
    const bw = Math.min(210, Math.max(...lines.map(l => g.measureText(l).width)) + 16), bh = lines.length * bf * 1.25 + 10; const bx = cx - bw / 2, by = hy - r - bh - 10;
    g.globalAlpha = Math.min(1, (7000 - (now - p.bubbleAt)) / 600); g.fillStyle = '#FFFFFF'; g.beginPath(); g.roundRect ? g.roundRect(bx, by, bw, bh, 8) : g.rect(bx, by, bw, bh); g.fill();
    g.beginPath(); g.moveTo(cx - 6, by + bh); g.lineTo(cx, by + bh + 7); g.lineTo(cx + 6, by + bh); g.fill();
    g.fillStyle = '#0C0C0C'; g.textAlign = 'left'; g.textBaseline = 'top'; lines.forEach((l, i) => g.fillText(l, bx + 8, by + 5 + i * bf * 1.25)); g.globalAlpha = 1;
  }
}
function ofDrawWho() {
  const el = $('#of-who'); if (!el || !OF.me) return; const list = [OF.me, ...OF.others.values()];
  $('#of-n').textContent = list.length; $('#of-n2') && ($('#of-n2').textContent = list.length);
  el.innerHTML = list.map(p => { const u = ofUser(p.id); return `<div class="of-person" ${p === OF.me ? '' : `data-act="of-goto" data-id="${p.id}"`} title="${p === OF.me ? 'Você' : 'Ir até ' + esc(u.name)}">${av(u, 30, false)}<div class="grow" style="min-width:0"><b>${esc(display(u))}${p === OF.me ? ' <span class="muted small">(você)</span>' : ''}</b><div class="small muted of-st">${ofStatus(p) || '—'}</div></div></div>`; }).join('');
}
function ofDrawLog() {
  const el = $('#of-log'); if (!el) return;
  el.innerHTML = OF.chat.slice(-30).map(m => `<div><b>${esc(display(ofUser(m.id)))}:</b> ${esc(m.text)}</div>`).join('') || '<div class="muted small">Ninguém falou nada ainda. Diga oi!</div>';
  el.scrollTop = el.scrollHeight;
}
ACTIONS['of-goto'] = t => { const p = OF.others.get(t.dataset.id); if (p) { ofGoNear(p.x, p.y); $('#of-side').classList.remove('open'); } };
ACTIONS['of-side'] = () => $('#of-side').classList.toggle('open');

// ---------- lousas compartilhadas ----------
const OFB = { id: null, strokes: [], color: '#111111', w: 4, cur: null };
const OFB_COLORS = [['#111111', 'Preto'], ['#1f5fbf', 'Azul'], ['#c8102e', 'Vermelho'], ['#ff9900', 'Laranja'], ['#1e8a4c', 'Verde']];
function ofbOpen(id, name) {
  OFB.id = id; OFB.strokes = []; OFB.erase = false;
  modal(`<div class="row" style="justify-content:space-between"><h2 style="margin:0">✍️ ${esc(name)}</h2><button class="btn ghost sm" data-close>Fechar</button></div>
    <div class="ofb-tools row wrap">${OFB_COLORS.map(([c, n]) => `<button class="ofb-c ${c === OFB.color ? 'on' : ''}" data-c="${c}" style="background:${c}" title="${n}" aria-label="${n}"></button>`).join('')}
      <select id="ofb-w" style="width:auto"><option value="2">Fina</option><option value="4" selected>Média</option><option value="9">Grossa</option></select>
      <button class="btn sm" id="ofb-er">🧽 Borracha</button><button class="btn sm" id="ofb-un">↶ Desfazer</button><button class="btn sm ghost" id="ofb-cl">🗑️ Apagar tudo</button></div>
    <div class="ofb-wrap"><canvas id="ofb-cv"></canvas></div><div class="small muted" id="ofb-info">Todo mundo que abrir esta lousa vê o desenho na hora.</div>`, (m, close) => {
    m.closest('.modal').classList.add('ofb-modal');
    const cv = $('#ofb-cv', m); OFB.cv = cv; const fit = () => { const w = cv.parentElement.clientWidth; cv.width = w * 2; cv.height = w * 9 / 16 * 2; cv.style.height = w * 9 / 16 + 'px'; ofbDraw(); };
    setTimeout(fit, 0); addEventListener('resize', fit);
    S.socket.emit('board:open', { id }, r => { if (r && r.strokes) { OFB.strokes = r.strokes; ofbDraw(); if (r.clearedBy) $('#ofb-info', m).textContent = `Última limpeza por ${r.clearedBy.name}.`; } });
    $$('.ofb-c', m).forEach(b => (b.onclick = () => { OFB.color = b.dataset.c; OFB.erase = false; $$('.ofb-c', m).forEach(x => x.classList.toggle('on', x === b)); $('#ofb-er', m).classList.remove('pri'); }));
    $('#ofb-w', m).onchange = e => (OFB.w = +e.target.value);
    $('#ofb-er', m).onclick = e => { OFB.erase = !OFB.erase; e.target.classList.toggle('pri', OFB.erase); };
    $('#ofb-un', m).onclick = () => S.socket.emit('board:undo', { id });
    $('#ofb-cl', m).onclick = () => { if (confirm('Apagar a lousa inteira para todo mundo?')) S.socket.emit('board:clear', { id }); };
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
    cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); OFB.cur = { p: [pos(e)], c: OFB.erase ? '#ffffff' : OFB.color, w: OFB.erase ? 28 : OFB.w }; };
    cv.onpointermove = e => { if (!OFB.cur) return; OFB.cur.p.push(pos(e)); ofbDraw(); };
    cv.onpointerup = () => { if (!OFB.cur) return; const s = OFB.cur; OFB.cur = null; s.u = S.me.id; OFB.strokes.push(s); S.socket.emit('board:stroke', { id, s }); ofbDraw(); };
    const obs = new MutationObserver(() => { if (!document.body.contains(cv)) { obs.disconnect(); removeEventListener('resize', fit); if (OFB.cv !== cv) return; /* outra lousa já foi aberta */ S.socket.emit('board:close', { id }); OFB.id = null; OFB.cv = null; if (OF.me && OF.me.act === 'board') { OF.me.act = ''; ofSend(); ofDrawWho(); } } });
    obs.observe($('#modal-root'), { childList: true });
  });
}
function ofbDraw() {
  const cv = OFB.cv; if (!cv || !OFB.id) return; const g = cv.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, cv.width, cv.height);
  const k = cv.width / 900; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const s of [...OFB.strokes, ...(OFB.cur ? [OFB.cur] : [])]) {
    g.strokeStyle = s.c; g.lineWidth = s.w * k; g.beginPath(); s.p.forEach(([x, y], i) => (i ? g.lineTo(x * cv.width, y * cv.height) : g.moveTo(x * cv.width, y * cv.height)));
    if (s.p.length === 1) g.lineTo(s.p[0][0] * cv.width + .1, s.p[0][1] * cv.height); g.stroke();
  }
}
