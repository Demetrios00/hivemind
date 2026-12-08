// Onda 1.5: @ único (identidade do perfil), seguir/seguidores e módulo de Feedback do sistema.
const HANDLE_RE = /^[a-z0-9._]{3,20}$/;
const RESERVED = new Set(['admin', 'administrador', 'hivemind', 'everymind', 'air', 'suporte', 'sistema', 'todos', 'anonimo', 'anônimo']);

function slug(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9._]+/g, '').replace(/^[._]+|[._]+$/g, '').slice(0, 20);
}

module.exports = function modules2({ app, db, auth, pub, id, clean, now, notify, award }) {
  const adminOnly = (req, res, next) => (req.user.admin ? next() : res.status(403).json({ error: 'Apenas administradores.' }));
  const byHandle = h => db.all('users').find(u => u.handle === h);

  function suggestHandle(u) {
    let base = slug(u.nickname) || slug((u.name || '').split(' ')[0]) || slug((u.email || '').split('@')[0]) || 'membro';
    if (base.length < 3) base = (base + 'hive').slice(0, 20);
    let h = base, n = 1;
    while (byHandle(h) || RESERVED.has(h)) h = (base.slice(0, 17) + (++n)).slice(0, 20);
    return h;
  }
  function handleError(h, uid) {
    if (!HANDLE_RE.test(h)) return 'Use de 3 a 20 caracteres: letras minúsculas, números, ponto ou _.';
    if (RESERVED.has(h)) return 'Esse @ é reservado.';
    const other = byHandle(h); if (other && other.id !== uid) return 'Esse @ já está em uso.';
    return null;
  }

  // ---------- @ ----------
  app.get('/api/handle/check', auth, (req, res) => {
    const h = String(req.query.h || '').toLowerCase().replace(/^@/, '');
    const err = handleError(h, req.user.id);
    res.json({ ok: !err, error: err, handle: h, suggestion: err ? suggestHandle({ nickname: h || req.user.nickname, name: req.user.name, email: req.user.email }) : h });
  });
  app.put('/api/me/handle', auth, (req, res) => {
    const h = String(req.body.handle || '').toLowerCase().replace(/^@/, '').trim();
    const err = handleError(h, req.user.id); if (err) return res.status(400).json({ error: err });
    req.user.handle = h; db.save('users', req.user); res.json({ handle: h });
  });
  app.get('/api/users/by-handle/:h', auth, (req, res) => {
    const u = byHandle(String(req.params.h).toLowerCase().replace(/^@/, ''));
    if (!u) return res.status(404).json({ error: 'Ninguém com esse @.' });
    res.json({ id: u.id });
  });

  // ---------- Seguir ----------
  const followersOf = uid => db.all('users').filter(u => (u.following || []).includes(uid));
  app.post('/api/users/:id/follow', auth, (req, res) => {
    const u = db.get('users', req.params.id); const me = req.user;
    if (!u || u.id === me.id) return res.status(400).json({ error: 'Inválido.' });
    me.following = me.following || [];
    const was = me.following.includes(u.id);
    me.following = was ? me.following.filter(x => x !== u.id) : [...me.following, u.id];
    db.save('users', me);
    if (!was) notify(u, { type: 'follow', text: `👣 ${me.name}${me.handle ? ' (@' + me.handle + ')' : ''} começou a te seguir`, link: `#/perfil/${me.id}` });
    res.json({ following: !was, followers: followersOf(u.id).length });
  });
  app.get('/api/users/:id/follows', auth, (req, res) => {
    const u = db.get('users', req.params.id); if (!u) return res.status(404).end();
    res.json({ followers: followersOf(u.id).map(pub), following: (u.following || []).map(x => pub(db.get('users', x))).filter(Boolean) });
  });

  // ---------- Feedback do sistema ----------
  const TYPES = ['ideia', 'melhoria', 'bug', 'elogio'];
  const STATUS = ['novo', 'em_analise', 'aprovado', 'em_desenvolvimento', 'implementado', 'recusado'];
  const STATUS_LBL = { novo: 'Novo', em_analise: 'Em análise', aprovado: 'Aprovado', em_desenvolvimento: 'Em desenvolvimento', implementado: 'Implementado', recusado: 'Não será feito' };
  const view = (f, me) => ({
    ...f, authorId: undefined, author: f.anon ? null : pub(db.get('users', f.authorId)), mine: f.authorId === me.id,
    votes: f.votes.length, voted: f.votes.includes(me.id),
    comments: f.comments.map(c => ({ ...c, author: pub(db.get('users', c.authorId)) }))
  });
  app.get('/api/feedback', auth, (req, res) => {
    let list = db.all('feedback');
    if (req.query.status) list = list.filter(f => f.status === req.query.status);
    if (req.query.type) list = list.filter(f => f.type === req.query.type);
    if (req.query.mine) list = list.filter(f => f.authorId === req.user.id);
    const sort = req.query.sort === 'recent' ? (a, b) => b.createdAt - a.createdAt : (a, b) => b.votes.length - a.votes.length || b.createdAt - a.createdAt;
    const counts = {}; db.all('feedback').forEach(f => (counts[f.status] = (counts[f.status] || 0) + 1));
    res.json({ items: list.sort(sort).map(f => view(f, req.user)), counts, statusLabels: STATUS_LBL });
  });
  app.post('/api/feedback', auth, (req, res) => {
    const title = clean(req.body.title, 120); const text = clean(req.body.text, 3000);
    const type = TYPES.includes(req.body.type) ? req.body.type : 'ideia';
    if (!title) return res.status(400).json({ error: 'Dê um título ao feedback.' });
    // Anônimo: o autor fica guardado só para avisar sobre mudança de status; nunca aparece para ninguém, nem para admins.
    const f = db.save('feedback', { id: id(), authorId: req.user.id, anon: !!req.body.anon, type, title, text, status: 'novo', adminNote: '', votes: [req.user.id], comments: [], createdAt: now(), updatedAt: now() });
    award(req.user, 'feedback', { xp: 15 });
    db.all('users').filter(u => u.admin && u.id !== req.user.id).forEach(a => notify(a, { type: 'feedback', text: `💡 Novo feedback (${type}): ${title}`, link: '#/feedback' }));
    res.json(view(f, req.user));
  });
  app.post('/api/feedback/:id/vote', auth, (req, res) => {
    const f = db.get('feedback', req.params.id); if (!f) return res.status(404).end();
    f.votes = f.votes.includes(req.user.id) ? f.votes.filter(v => v !== req.user.id) : [...f.votes, req.user.id];
    db.save('feedback', f); res.json({ votes: f.votes.length, voted: f.votes.includes(req.user.id) });
  });
  app.post('/api/feedback/:id/comments', auth, (req, res) => {
    const f = db.get('feedback', req.params.id); const text = clean(req.body.text, 1500); if (!f || !text) return res.status(400).end();
    f.comments.push({ id: id(), authorId: req.user.id, admin: !!req.user.admin, text, at: now() }); f.updatedAt = now(); db.save('feedback', f);
    const author = db.get('users', f.authorId);
    if (author && author.id !== req.user.id) notify(author, { type: 'feedback', text: `💬 Comentaram no seu feedback "${f.title}"`, link: '#/feedback' });
    res.json(view(f, req.user));
  });
  app.put('/api/feedback/:id', auth, adminOnly, (req, res) => {
    const f = db.get('feedback', req.params.id); if (!f) return res.status(404).end();
    const prev = f.status;
    if (STATUS.includes(req.body.status)) f.status = req.body.status;
    if (req.body.adminNote !== undefined) f.adminNote = clean(req.body.adminNote, 1500);
    f.updatedAt = now(); db.save('feedback', f);
    const author = db.get('users', f.authorId);
    if (author && prev !== f.status) {
      notify(author, { type: 'feedback', text: `💡 Seu feedback "${f.title}" mudou para: ${STATUS_LBL[f.status]}`, link: '#/feedback' });
      if (f.status === 'implementado') { author.xp = (author.xp || 0) + 50; db.save('users', author); notify(author, { type: 'badge', text: '🚀 Sua ideia virou realidade no HIVE/MIND! (+50 XP)' }); }
    }
    res.json(view(f, req.user));
  });
  app.delete('/api/feedback/:id', auth, (req, res) => {
    const f = db.get('feedback', req.params.id); if (!f) return res.status(404).end();
    if (f.authorId !== req.user.id && !req.user.admin) return res.status(403).end();
    db.remove('feedback', f.id); res.json({ ok: true });
  });

  // ---------- Roadmap ao vivo (lê o ROADMAP.md a cada pedido) ----------
  const fs = require('fs'); const path = require('path');
  const RM = path.join(__dirname, 'ROADMAP.md');
  app.get('/api/roadmap', auth, (req, res) => {
    fs.readFile(RM, 'utf8', (err, md) => {
      if (err) return res.status(404).json({ error: 'ROADMAP.md não encontrado.' });
      const st = fs.statSync(RM);
      const fromFeedback = db.all('feedback').filter(f => ['aprovado', 'em_desenvolvimento', 'implementado'].includes(f.status))
        .sort((a, b) => b.votes.length - a.votes.length).map(f => ({ id: f.id, title: f.title, type: f.type, status: f.status, statusLabel: STATUS_LBL[f.status], votes: f.votes.length, note: f.adminNote }));
      res.set('Cache-Control', 'no-cache').json({ md, updatedAt: st.mtimeMs, fromFeedback });
    });
  });

  // Dá um @ para quem ainda não tem (contas antigas) — roda depois que o banco carrega.
  function migrate() {
    let n = 0;
    db.all('users').filter(u => !u.handle).sort((a, b) => a.createdAt - b.createdAt).forEach(u => { u.handle = suggestHandle(u); db.save('users', u); n++; });
    if (n) console.log(`[handle] ${n} perfis receberam @ automático`);
  }
  return { migrate, suggestHandle, followersOf };
};
