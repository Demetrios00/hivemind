// Onda 1: Arquivos, Cadastro Geral, Retrospectiva, dados para Apresentações, admins e posts fixados.
const multer = require('multer');

module.exports = function modules({ app, db, auth, pub, id, clean, now, notify }) {
  const adminOnly = (req, res, next) => (req.user.admin ? next() : res.status(403).json({ error: 'Apenas administradores.' }));
  const MAX_FILE = (parseInt(process.env.MAX_FILE_MB, 10) || 25) * 1024 * 1024;
  const fileUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_FILE, files: 10 } });
  const BLOCKED = /\.(exe|bat|cmd|com|scr|msi|ps1|vbs|js|jar|sh|dll|html?|svg)$/i;
  const INLINE_OK = /^(image\/(png|jpe?g|gif|webp)|application\/pdf|video\/(mp4|webm))$/;

  // ---------- Arquivos ----------
  function folderPath(fid) {
    const path = []; let f = fid && db.get('folders', fid); let guard = 0;
    while (f && guard++ < 20) { path.unshift({ id: f.id, name: f.name }); f = f.parentId && db.get('folders', f.parentId); }
    return path;
  }
  app.get('/api/files', auth, (req, res) => {
    const q = clean(req.query.q, 80).toLowerCase(); const folder = req.query.folder || null;
    const fileView = f => ({ ...f, owner: pub(db.get('users', f.ownerId)), path: q ? folderPath(f.folderId).map(p => p.name).join(' / ') : undefined });
    if (q) return res.json({ path: [], folders: [], files: db.all('files').filter(f => f.name.toLowerCase().includes(q)).sort((a, b) => b.createdAt - a.createdAt).slice(0, 100).map(fileView) });
    const folders = db.all('folders').filter(f => (f.parentId || null) === folder).sort((a, b) => a.name.localeCompare(b.name))
      .map(f => ({ ...f, count: db.all('files').filter(x => x.folderId === f.id).length + db.all('folders').filter(x => x.parentId === f.id).length }));
    const files = db.all('files').filter(f => (f.folderId || null) === folder).sort((a, b) => b.createdAt - a.createdAt).map(fileView);
    const used = db.all('files').reduce((s, f) => s + f.size, 0);
    res.json({ path: folderPath(folder), folders, files, used });
  });
  app.post('/api/folders', auth, (req, res) => {
    const name = clean(req.body.name, 80); const parentId = req.body.parentId || null;
    if (!name) return res.status(400).json({ error: 'Dê um nome à pasta.' });
    if (parentId && !db.get('folders', parentId)) return res.status(400).json({ error: 'Pasta pai não existe.' });
    res.json(db.save('folders', { id: id(), name, parentId, ownerId: req.user.id, createdAt: now() }));
  });
  app.delete('/api/folders/:id', auth, (req, res) => {
    const f = db.get('folders', req.params.id); if (!f) return res.status(404).end();
    if (f.ownerId !== req.user.id && !req.user.admin) return res.status(403).json({ error: 'Só quem criou ou um admin pode apagar.' });
    if (db.all('files').some(x => x.folderId === f.id) || db.all('folders').some(x => x.parentId === f.id)) return res.status(400).json({ error: 'Esvazie a pasta antes de apagar.' });
    db.remove('folders', f.id); res.json({ ok: true });
  });
  app.post('/api/files', auth, fileUpload.array('files', 10), async (req, res) => {
    try {
      const folderId = req.body.folderId || null;
      if (folderId && !db.get('folders', folderId)) throw new Error('Pasta não existe.');
      const out = [];
      for (const f of req.files || []) {
        const name = Buffer.from(f.originalname, 'latin1').toString('utf8').slice(0, 200);
        if (BLOCKED.test(name)) throw new Error(`Tipo de arquivo bloqueado: ${name}`);
        const mediaId = id();
        await db.putMedia(mediaId, f.mimetype || 'application/octet-stream', f.buffer);
        out.push(db.save('files', { id: id(), mediaId, name, mime: f.mimetype || 'application/octet-stream', size: f.size, folderId, ownerId: req.user.id, createdAt: now() }));
      }
      res.json(out);
    } catch (e) { res.status(400).json({ error: e.message }); }
  });
  app.delete('/api/files/:id', auth, (req, res) => {
    const f = db.get('files', req.params.id); if (!f) return res.status(404).end();
    if (f.ownerId !== req.user.id && !req.user.admin) return res.status(403).json({ error: 'Só quem enviou ou um admin pode apagar.' });
    db.remove('files', f.id); res.json({ ok: true });
  });
  app.get('/files/:id', auth, async (req, res) => {
    const f = db.get('files', req.params.id); if (!f) return res.status(404).send('Arquivo não encontrado.');
    const m = await db.getMedia(f.mediaId); if (!m) return res.status(404).send('Arquivo não encontrado.');
    const inline = req.query.inline && INLINE_OK.test(f.mime);
    res.set('Content-Type', inline ? f.mime : 'application/octet-stream');
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.name)}`);
    res.send(m.data);
  });

  // ---------- Cadastro Geral ----------
  const PUBLIC = ['linkedin', 'state', 'joinedAt', 'hobbies'];
  const PRIVATE = ['phone', 'address', 'emergency', 'diet', 'shirt'];
  const BASE = ['name', 'nickname', 'squad', 'role', 'city', 'birthday'];
  function row(u, me) {
    const canSee = me.admin || me.id === u.id; const p = u.profile || {};
    const r = { id: u.id, email: u.email, admin: !!u.admin, avatar: u.avatar || null, avatarUrl: u.avatarUrl || null, canEdit: canSee, private: canSee };
    BASE.forEach(k => (r[k] = u[k] || ''));
    PUBLIC.forEach(k => (r[k] = p[k] || ''));
    if (canSee) PRIVATE.forEach(k => (r[k] = p[k] || ''));
    const filled = [...BASE, ...PUBLIC, ...PRIVATE].filter(k => (BASE.includes(k) ? u[k] : p[k])).length;
    r.completion = Math.round(filled / (BASE.length + PUBLIC.length + PRIVATE.length) * 100);
    if (me.admin && u.resetRequestedAt) r.resetRequestedAt = u.resetRequestedAt;
    const y = new Date().getFullYear(); r.retroDone = !!(u.retro && u.retro[y] && u.retro[y].win);
    return r;
  }
  app.get('/api/cadastro', auth, (req, res) => res.json({ rows: db.all('users').map(u => row(u, req.user)).sort((a, b) => a.name.localeCompare(b.name)), privateFields: PRIVATE, isAdmin: !!req.user.admin }));
  app.put('/api/cadastro/:id', auth, (req, res) => {
    const u = db.get('users', req.params.id); if (!u) return res.status(404).end();
    if (u.id !== req.user.id && !req.user.admin) return res.status(403).json({ error: 'Você só pode editar o seu cadastro.' });
    const b = req.body; u.profile = u.profile || {};
    ['name', 'nickname', 'squad', 'role', 'city'].forEach(k => { if (b[k] !== undefined) u[k] = clean(b[k], 100); });
    if (b.birthday !== undefined) u.birthday = /^\d{2}-\d{2}$/.test(b.birthday) ? b.birthday : '';
    [...PUBLIC, ...PRIVATE].forEach(k => { if (b[k] !== undefined) u.profile[k] = clean(b[k], k === 'address' || k === 'hobbies' ? 300 : 120); });
    if (!u.name) u.name = u.email.split('@')[0];
    db.save('users', u); res.json(row(u, req.user));
  });
  app.post('/api/users/:id/admin', auth, adminOnly, (req, res) => {
    const u = db.get('users', req.params.id); if (!u) return res.status(404).end();
    if (u.admin && db.all('users').filter(x => x.admin).length === 1) return res.status(400).json({ error: 'Precisa existir pelo menos um admin.' });
    u.admin = !u.admin; db.save('users', u);
    if (u.admin) notify(u, { type: 'admin', text: `🛡️ ${req.user.name} te tornou administrador do HIVE/MIND.` });
    res.json({ admin: u.admin });
  });

  // ---------- Posts fixados ----------
  app.post('/api/posts/:id/pin', auth, adminOnly, (req, res) => {
    const p = db.get('posts', req.params.id); if (!p) return res.status(404).end();
    p.pinned = !p.pinned; db.save('posts', p); res.json({ pinned: p.pinned });
  });

  // ---------- Retrospectiva ----------
  const RETRO = ['win', 'learned', 'moment', 'next'];
  app.get('/api/retro/:year', auth, (req, res) => {
    const y = parseInt(req.params.year, 10);
    res.json({ mine: (req.user.retro && req.user.retro[y]) || {}, answered: db.all('users').filter(u => u.retro && u.retro[y] && u.retro[y].win).length, total: db.all('users').length });
  });
  app.put('/api/retro/:year', auth, (req, res) => {
    const y = parseInt(req.params.year, 10); if (!y) return res.status(400).end();
    const u = req.user; u.retro = u.retro || {}; u.retro[y] = u.retro[y] || {};
    RETRO.forEach(k => { if (req.body[k] !== undefined) u.retro[y][k] = clean(req.body[k], 500); });
    u.retro[y].updatedAt = now(); db.save('users', u); res.json(u.retro[y]);
  });

  // ---------- Dados para Apresentações ----------
  // Só contagens de DMs: o conteúdo das mensagens privadas nunca entra na apresentação.
  app.get('/api/deck-data', auth, adminOnly, (req, res) => {
    const year = parseInt(req.query.year, 10) || new Date().getFullYear();
    const from = Date.UTC(year, 0, 1, 3), to = Date.UTC(year + 1, 0, 1, 3);
    const inR = t => t >= from && t < to;
    const month = t => new Date(t - 3 * 3600e3).getUTCMonth();
    const users = db.all('users');
    const posts = db.all('posts').filter(p => inR(p.createdAt) && !p.hidden);
    const S = {};
    users.forEach(u => (S[u.id] = { months: Array(12).fill(0), posts: 0, comments: 0, reactionsReceived: 0, kudosReceived: [], kudosGiven: 0, scrapsSent: 0, scrapsReceived: 0, testimonials: [], dms: 0, peers: new Set(), topPost: null }));
    const teamMonths = Array(12).fill(0);
    const bump = (uid, t) => { if (S[uid]) S[uid].months[month(t)]++; teamMonths[month(t)]++; };
    posts.forEach(p => {
      const reacts = Object.values(p.reactions || {}).reduce((s, a) => s + a.length, 0);
      if (!p.anon && S[p.authorId]) {
        const s = S[p.authorId]; bump(p.authorId, p.createdAt);
        if (p.kind === 'kudos') s.kudosGiven++; else s.posts++;
        s.reactionsReceived += reacts;
        if (p.kind !== 'kudos' && (!s.topPost || reacts > s.topPost.reactions)) s.topPost = { text: p.text, reactions: reacts, media: (p.media || []).find(m => m.type === 'image') || null };
      } else teamMonths[month(p.createdAt)]++;
      if (p.kind === 'kudos' && S[p.toId]) S[p.toId].kudosReceived.push({ from: p.authorId, text: p.text });
      (p.comments || []).forEach(c => { if (!c.anon && S[c.authorId] && inR(c.at)) { S[c.authorId].comments++; bump(c.authorId, c.at); } });
    });
    db.all('scraps').filter(s => inR(s.createdAt)).forEach(s => { if (S[s.fromId]) { S[s.fromId].scrapsSent++; bump(s.fromId, s.createdAt); } if (S[s.toId]) S[s.toId].scrapsReceived++; });
    db.all('testimonials').filter(t => t.approved && inR(t.createdAt)).forEach(t => S[t.toId] && S[t.toId].testimonials.push({ from: t.fromId, text: t.text }));
    db.all('messages').filter(m => inR(m.at) && !m.nudge).forEach(m => { const s = S[m.fromId]; if (s) { s.dms++; s.peers.add(m.toId); } });
    const name = uid => { const u = db.get('users', uid); return u ? (u.nickname || u.name) : '—'; };
    const people = users.map(u => {
      const s = S[u.id]; const p = u.profile || {};
      const comms = db.all('communities').filter(c => c.members.includes(u.id)).map(c => c.name);
      return {
        id: u.id, name: u.name, nickname: u.nickname || '', squad: u.squad || '', role: u.role || '', city: u.city || '', bio: u.bio || '',
        avatar: u.avatar || null, avatarUrl: u.avatarUrl || null, birthday: u.birthday || '', joinedAt: p.joinedAt || '', hobbies: p.hobbies || '',
        funFacts: u.funFacts || [], xp: u.xp || 0, badges: u.badges || [], fans: (u.fans || []).length, communities: comms,
        gamesPlayed: (u.stats && u.stats.game_play) || 0, wins: ((u.stats && u.stats.win_codigo) || 0) + ((u.stats && u.stats.win_velha) || 0),
        retro: (u.retro && u.retro[year]) || {},
        months: s.months, posts: s.posts, comments: s.comments, reactionsReceived: s.reactionsReceived, kudosGiven: s.kudosGiven, scrapsSent: s.scrapsSent, scrapsReceived: s.scrapsReceived,
        dms: s.dms, peers: s.peers.size, topPost: s.topPost,
        kudosReceived: s.kudosReceived.map(k => ({ from: name(k.from), text: k.text })),
        testimonials: s.testimonials.map(t => ({ from: name(t.from), text: t.text }))
      };
    });
    const tags = {}; posts.forEach(p => (p.text.match(/#[\wÀ-ú]+/g) || []).forEach(t => (tags[t.toLowerCase()] = (tags[t.toLowerCase()] || 0) + 1)));
    const moments = posts.filter(p => p.kind !== 'kudos').map(p => ({ text: p.text, author: p.anon ? 'Anônimo' : name(p.authorId), reactions: Object.values(p.reactions || {}).reduce((s, a) => s + a.length, 0), comments: (p.comments || []).length, media: (p.media || []).find(m => m.type === 'image') || null }))
      .sort((a, b) => b.reactions + b.comments - (a.reactions + a.comments)).slice(0, 6);
    res.json({
      year, people, moments, teamMonths,
      team: {
        members: users.length, posts: posts.filter(p => p.kind !== 'kudos').length, kudos: posts.filter(p => p.kind === 'kudos').length,
        comments: posts.reduce((s, p) => s + (p.comments || []).length, 0), messages: db.all('messages').filter(m => inR(m.at)).length,
        scraps: db.all('scraps').filter(s => inR(s.createdAt)).length, communities: db.all('communities').length,
        files: db.all('files').length, topTags: Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([t]) => t)
      }
    });
  });
};
