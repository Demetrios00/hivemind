// The Office (servidor): presença em tempo real no escritório virtual e lousas compartilhadas.
// Posições ficam só na memória (somem quando o servidor reinicia); os desenhos das lousas são salvos no banco.
module.exports = ({ io, db, clean }) => {
  const W = 72, H = 46;
  const BOARDS = ['sala1', 'sala2', 'sala3', 'sala4', 'lousa1', 'lousa2', 'lousa3', 'cafe'];
  const COLORS = ['#111111', '#1f5fbf', '#c8102e', '#ff9900', '#1e8a4c', '#ffffff'];
  const ACTS = ['', 'desk', 'meeting', 'coffee', 'water', 'snack', 'lunch', 'relax', 'wc', 'board', 'game'];
  const people = new Map();   // uid -> { id, x, y, dir, sit, act, zone, at }
  const sockets = new Map();  // uid -> quantidade de abas no escritório
  const lastPos = new Map();  // uid -> última posição (para voltar ao mesmo lugar)
  const chat = [];            // últimas falas
  const count = () => io.emit('office:count', people.size);

  const boards = new Map();
  const board = id => {
    if (!boards.has(id)) { const d = db.get('boards', id); boards.set(id, d ? { ...d, strokes: d.strokes || [] } : { id, strokes: [] }); }
    return boards.get(id);
  };
  const saveT = {};
  const saveBoard = id => { clearTimeout(saveT[id]); saveT[id] = setTimeout(() => db.save('boards', boards.get(id)), 1500); };
  const num = (v, lo, hi) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo; };

  io.on('connection', socket => {
    const uid = socket.data.uid; let inOffice = false;
    socket.emit('office:count', people.size);
    const leave = () => {
      if (!inOffice) return; inOffice = false; socket.leave('office');
      const n = (sockets.get(uid) || 1) - 1;
      if (n > 0) { sockets.set(uid, n); return; }
      sockets.delete(uid); const p = people.get(uid); if (p) lastPos.set(uid, { x: p.x, y: p.y, dir: p.dir });
      people.delete(uid); io.to('office').emit('office:gone', { id: uid }); count();
    };
    socket.on('office:join', (d, ack) => {
      if (!inOffice) { inOffice = true; socket.join('office'); sockets.set(uid, (sockets.get(uid) || 0) + 1); }
      let p = people.get(uid);
      if (!p) {
        const lp = lastPos.get(uid); const sp = d && d.spawn ? d.spawn : { x: 6, y: 41 };
        p = { id: uid, x: lp ? lp.x : num(sp.x, 1, W - 2), y: lp ? lp.y : num(sp.y, 1, H - 2), dir: lp ? lp.dir : 'u', sit: false, act: '', zone: '', at: Date.now() };
        people.set(uid, p); socket.to('office').emit('office:upd', p); count();
      }
      ack && ack({ me: p, people: [...people.values()], chat: chat.slice(-30) });
    });
    socket.on('office:move', d => {
      const p = people.get(uid); if (!p || !d) return;
      const t = Date.now(); if (t - p.at < 30) return; p.at = t;
      p.x = num(d.x, 0, W - 1); p.y = num(d.y, 0, H - 1); p.dir = ['u', 'd', 'l', 'r'].includes(d.dir) ? d.dir : 'd';
      p.sit = !!d.sit; p.act = ACTS.includes(d.act) ? d.act : ''; p.zone = clean(d.zone || '', 40);
      socket.to('office').emit('office:upd', p);
    });
    socket.on('office:say', d => {
      if (!people.has(uid)) return; const text = clean(d && d.text, 140); if (!text) return;
      const m = { id: uid, text, at: Date.now() }; chat.push(m); if (chat.length > 60) chat.shift();
      io.to('office').emit('office:say', m);
    });
    socket.on('office:leave', leave);
    socket.on('disconnect', leave);

    // Lousas
    socket.on('board:open', (d, ack) => {
      const id = d && d.id; if (!BOARDS.includes(id)) return ack && ack({ error: 'Lousa não encontrada.' });
      socket.join('board:' + id); const b = board(id);
      ack && ack({ strokes: b.strokes, clearedBy: b.clearedBy || null });
    });
    socket.on('board:close', d => d && BOARDS.includes(d.id) && socket.leave('board:' + d.id));
    socket.on('board:stroke', d => {
      const id = d && d.id; if (!BOARDS.includes(id) || !d.s || !Array.isArray(d.s.p)) return;
      const pts = d.s.p.slice(0, 800).map(q => [Math.max(0, Math.min(1, +(+q[0]).toFixed(4))), Math.max(0, Math.min(1, +(+q[1]).toFixed(4)))]).filter(q => q.every(Number.isFinite));
      if (!pts.length) return;
      const s = { p: pts, c: COLORS.includes(d.s.c) ? d.s.c : '#111111', w: num(d.s.w, 1, 40), u: uid, k: String(d.s.k || '').slice(0, 20) };
      const b = board(id); b.strokes.push(s); if (b.strokes.length > 3000) b.strokes.splice(0, b.strokes.length - 3000);
      socket.to('board:' + id).emit('board:stroke', { id, s }); saveBoard(id);
    });
    socket.on('board:undo', d => {
      const id = d && d.id; if (!BOARDS.includes(id)) return; const b = board(id);
      for (let i = b.strokes.length - 1; i >= 0; i--) if (b.strokes[i].u === uid) { b.strokes.splice(i, 1); break; }
      io.to('board:' + id).emit('board:all', { id, strokes: b.strokes }); saveBoard(id);
    });
    socket.on('board:clear', d => {
      const id = d && d.id; if (!BOARDS.includes(id)) return; const b = board(id); const u = db.get('users', uid);
      b.strokes = []; b.clearedBy = { name: u ? (u.nickname || u.name) : '', at: Date.now() };
      io.to('board:' + id).emit('board:all', { id, strokes: [], clearedBy: b.clearedBy }); saveBoard(id);
    });
  });
};
