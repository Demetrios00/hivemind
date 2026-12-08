// Onda 2: Eventos com RSVP, Enquetes, Aniversário automático, Daily assíncrona e Mural de avisos.
const crypto = require('crypto');
const TZ = 'America/Sao_Paulo';
const dayKey = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t)); // AAAA-MM-DD
const RSVP = ['sim', 'talvez', 'nao'];

module.exports = function modules3({ app, db, auth, pub, id, clean, now, notify, award, io, postView, setPostDecorator, XP, CAP }) {
  const adminOnly = (req, res, next) => (req.user.admin ? next() : res.status(403).json({ error: 'Apenas administradores.' }));
  const everyone = except => db.all('users').filter(u => u.id !== except);
  Object.assign(XP, { standup: 10, poll_vote: 3, rsvp: 5, event: 15, poll: 10 });
  Object.assign(CAP, { standup: 1, poll_vote: 15, rsvp: 10, event: 3, poll: 4 });
  const broadcastPost = p => io.emit('post:new', { ...postView(p, { id: '' }), mine: false });

  // ---------- Enquetes (post do tipo "poll") ----------
  // Enquete anônima guarda só um hash (pessoa + enquete): impede voto duplo e ninguém, nem admin, consegue ver quem votou em quê.
  const voterKey = (p, uid) => p.poll.anon ? crypto.createHash('sha256').update(uid + ':' + p.id).digest('hex').slice(0, 24) : uid;
  function pollView(p, me) {
    const votes = p.poll.votes || {}; const total = Object.keys(votes).length;
    const mine = me.id ? votes[voterKey(p, me.id)] || null : null;
    const closed = p.poll.closesAt && Date.now() > p.poll.closesAt;
    return {
      question: p.poll.question, anon: p.poll.anon, closesAt: p.poll.closesAt || null, closed, total, mine,
      options: p.poll.options.map(o => {
        const ids = Object.entries(votes).filter(([, v]) => v === o.id).map(([k]) => k);
        return { id: o.id, text: o.text, votes: ids.length, pct: total ? Math.round(ids.length / total * 100) : 0, voters: p.poll.anon ? [] : ids.slice(0, 8).map(uid => { const u = db.get('users', uid); return u ? (u.nickname || u.name.split(' ')[0]) : ''; }).filter(Boolean) };
      })
    };
  }
  app.post('/api/polls', auth, (req, res) => {
    const question = clean(req.body.question, 300);
    const options = (Array.isArray(req.body.options) ? req.body.options : []).map(o => clean(o, 120)).filter(Boolean).slice(0, 8);
    if (!question || options.length < 2) return res.status(400).json({ error: 'Escreva a pergunta e pelo menos 2 opções.' });
    const hours = Math.min(Math.max(parseInt(req.body.hours, 10) || 0, 0), 24 * 30);
    const p = db.save('posts', {
      id: id(), authorId: req.user.id, anon: false, kind: 'poll', text: question, media: [], reactions: {}, comments: [], reports: [], createdAt: now(),
      poll: { question, anon: !!req.body.anon, options: options.map(text => ({ id: id().slice(0, 8), text })), votes: {}, closesAt: hours ? now() + hours * 36e5 : null }
    });
    award(req.user, 'poll'); broadcastPost(p); res.json(postView(p, req.user));
  });
  app.post('/api/polls/:id/vote', auth, (req, res) => {
    const p = db.get('posts', req.params.id); if (!p || !p.poll) return res.status(404).end();
    if (p.poll.closesAt && Date.now() > p.poll.closesAt) return res.status(400).json({ error: 'Essa enquete já encerrou.' });
    const opt = p.poll.options.find(o => o.id === req.body.optionId); if (!opt) return res.status(400).json({ error: 'Opção inválida.' });
    const k = voterKey(p, req.user.id); const first = !p.poll.votes[k];
    if (p.poll.votes[k] === opt.id) delete p.poll.votes[k]; else p.poll.votes[k] = opt.id; // clicar de novo desfaz
    db.save('posts', p); if (first) award(req.user, 'poll_vote');
    res.json(pollView(p, req.user));
  });

  // ---------- Eventos com RSVP ----------
  function eventView(e, me) {
    const by = s => Object.entries(e.rsvp || {}).filter(([, v]) => v === s).map(([uid]) => pub(db.get('users', uid))).filter(Boolean);
    return { ...e, createdBy: pub(db.get('users', e.createdBy)), mine: e.createdBy === me.id, myRsvp: (e.rsvp || {})[me.id] || null, going: by('sim'), maybe: by('talvez'), notGoing: by('nao'), rsvp: undefined, reminded: undefined };
  }
  app.get('/api/events', auth, (req, res) => {
    const past = !!req.query.past; const t = now() - 6 * 36e5;
    const list = db.all('events').filter(e => past ? e.when < t : e.when >= t).sort((a, b) => past ? b.when - a.when : a.when - b.when);
    res.json(list.map(e => eventView(e, req.user)));
  });
  app.post('/api/events', auth, (req, res) => {
    const title = clean(req.body.title, 120); const when = Number(req.body.when);
    if (!title || !when || when < now() - 864e5) return res.status(400).json({ error: 'Informe título, data e hora (no futuro).' });
    const e = db.save('events', { id: id(), title, desc: clean(req.body.desc, 2000), when, where: clean(req.body.where, 200), link: /^https?:\/\//.test(req.body.link || '') ? clean(req.body.link, 300) : '', icon: clean(req.body.icon, 8) || '📅', createdBy: req.user.id, rsvp: { [req.user.id]: 'sim' }, reminded: {}, createdAt: now() });
    const p = db.save('posts', { id: id(), authorId: req.user.id, anon: false, kind: 'event', eventId: e.id, text: '', media: [], reactions: {}, comments: [], reports: [], createdAt: now() });
    award(req.user, 'event');
    everyone(req.user.id).forEach(u => notify(u, { type: 'event', text: `${e.icon} Novo evento: ${title} — confirme presença`, link: '#/eventos' }));
    broadcastPost(p); res.json(eventView(e, req.user));
  });
  app.put('/api/events/:id', auth, (req, res) => {
    const e = db.get('events', req.params.id); if (!e) return res.status(404).end();
    if (e.createdBy !== req.user.id && !req.user.admin) return res.status(403).end();
    ['title', 'desc', 'where', 'icon'].forEach(k => req.body[k] !== undefined && (e[k] = clean(req.body[k], k === 'desc' ? 2000 : 200)));
    if (req.body.link !== undefined) e.link = /^https?:\/\//.test(req.body.link) ? clean(req.body.link, 300) : '';
    if (req.body.when && Number(req.body.when) !== e.when) { e.when = Number(req.body.when); e.reminded = {}; Object.keys(e.rsvp).forEach(uid => uid !== req.user.id && notify(db.get('users', uid), { type: 'event', text: `🕒 O evento "${e.title}" mudou de horário`, link: '#/eventos' })); }
    db.save('events', e); res.json(eventView(e, req.user));
  });
  app.post('/api/events/:id/rsvp', auth, (req, res) => {
    const e = db.get('events', req.params.id); const s = req.body.status; if (!e || !RSVP.includes(s)) return res.status(400).end();
    const first = !e.rsvp[req.user.id]; e.rsvp[req.user.id] = s; db.save('events', e);
    if (first) award(req.user, 'rsvp');
    res.json(eventView(e, req.user));
  });
  app.delete('/api/events/:id', auth, (req, res) => {
    const e = db.get('events', req.params.id); if (!e) return res.status(404).end();
    if (e.createdBy !== req.user.id && !req.user.admin) return res.status(403).end();
    db.all('posts').filter(p => p.eventId === e.id).forEach(p => db.remove('posts', p.id));
    db.remove('events', e.id); res.json({ ok: true });
  });
  app.get('/api/events/:id/csv', auth, (req, res) => {
    const e = db.get('events', req.params.id); if (!e) return res.status(404).end();
    const lbl = { sim: 'Vai', talvez: 'Talvez', nao: 'Não vai' };
    const q = s => `"${String(s || '').replace(/"/g, '""')}"`;
    const rows = db.all('users').map(u => [u.name, u.nickname, u.handle ? '@' + u.handle : '', lbl[e.rsvp[u.id]] || 'Sem resposta']);
    res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="presenca-${e.id}.csv"` });
    res.send('﻿' + [['Nome', 'Apelido', '@', 'Presença'], ...rows].map(r => r.map(q).join(';')).join('\n'));
  });

  // ---------- Daily assíncrona ----------
  app.get('/api/daily', auth, (req, res) => {
    const day = /^\d{4}-\d{2}-\d{2}$/.test(req.query.day || '') ? req.query.day : dayKey();
    const items = db.all('dailies').filter(d => d.day === day).sort((a, b) => a.at - b.at).map(d => ({ ...d, user: pub(db.get('users', d.uid)) }));
    const done = new Set(items.map(d => d.uid));
    const missing = db.all('users').filter(u => !done.has(u.id)).map(pub);
    const streak = (() => { let n = 0; let t = Date.now(); for (let i = 0; i < 60; i++) { const k = dayKey(t); const has = db.get('dailies', req.user.id + ':' + k); if (has) n++; else if (i > 0) break; t -= 864e5; } return n; })();
    res.json({ day, today: dayKey(), items, missing, blockers: items.filter(d => d.blockers).length, myStreak: streak });
  });
  app.post('/api/daily', auth, (req, res) => {
    const day = dayKey(); const key = req.user.id + ':' + day;
    const yesterday = clean(req.body.yesterday, 400), today = clean(req.body.today, 400), blockers = clean(req.body.blockers, 400);
    if (!today) return res.status(400).json({ error: 'Conte pelo menos o que vai fazer hoje.' });
    const prev = db.get('dailies', key);
    db.save('dailies', { id: key, uid: req.user.id, day, yesterday, today, blockers, mood: ['😄', '🙂', '😐', '😩', '🔥'].includes(req.body.mood) ? req.body.mood : '', at: prev ? prev.at : now(), editedAt: prev ? now() : null });
    if (!prev) award(req.user, 'standup');
    if (blockers && (!prev || prev.blockers !== blockers)) db.all('users').filter(u => u.admin && u.id !== req.user.id).forEach(a => notify(a, { type: 'daily', text: `🚧 ${req.user.name} sinalizou um bloqueio na daily`, link: '#/daily' }));
    res.json({ ok: true });
  });

  // ---------- Mural de avisos (com confirmação de leitura) ----------
  function noticeView(n, me) {
    const readers = Object.keys(n.reads || {});
    const base = { ...n, author: pub(db.get('users', n.authorId)), read: !!(n.reads || {})[me.id], readCount: readers.length, total: db.all('users').length, reads: undefined };
    if (me.admin) { base.readers = readers.map(uid => ({ user: pub(db.get('users', uid)), at: n.reads[uid] })).filter(r => r.user); base.pending = db.all('users').filter(u => !n.reads[u.id]).map(pub); }
    return base;
  }
  app.get('/api/notices', auth, (req, res) => res.json(db.all('notices').sort((a, b) => (b.important - a.important) || b.createdAt - a.createdAt).map(n => noticeView(n, req.user))));
  app.get('/api/notices/unread', auth, (req, res) => res.json(db.all('notices').filter(n => !(n.reads || {})[req.user.id]).sort((a, b) => b.createdAt - a.createdAt).map(n => ({ id: n.id, title: n.title, important: n.important }))));
  app.post('/api/notices', auth, adminOnly, (req, res) => {
    const title = clean(req.body.title, 140); const text = clean(req.body.text, 4000);
    if (!title || !text) return res.status(400).json({ error: 'Escreva título e texto do aviso.' });
    const n = db.save('notices', { id: id(), authorId: req.user.id, title, text, important: !!req.body.important, reads: { [req.user.id]: now() }, createdAt: now() });
    everyone(req.user.id).forEach(u => notify(u, { type: 'notice', text: `📢 ${n.important ? 'Aviso importante' : 'Novo aviso'}: ${title}`, link: '#/avisos' }));
    io.emit('notice:new', { id: n.id }); res.json(noticeView(n, req.user));
  });
  app.post('/api/notices/:id/read', auth, (req, res) => {
    const n = db.get('notices', req.params.id); if (!n) return res.status(404).end();
    n.reads = n.reads || {}; if (!n.reads[req.user.id]) { n.reads[req.user.id] = now(); db.save('notices', n); }
    res.json(noticeView(n, req.user));
  });
  app.post('/api/notices/:id/remind', auth, adminOnly, (req, res) => {
    const n = db.get('notices', req.params.id); if (!n) return res.status(404).end();
    const pend = db.all('users').filter(u => !n.reads[u.id]); pend.forEach(u => notify(u, { type: 'notice', text: `⏰ Lembrete: confirme a leitura do aviso "${n.title}"`, link: '#/avisos' }));
    res.json({ reminded: pend.length });
  });
  app.delete('/api/notices/:id', auth, adminOnly, (req, res) => { db.remove('notices', req.params.id); res.json({ ok: true }); });

  // ---------- Como enquetes, eventos e posts do sistema aparecem na timeline ----------
  setPostDecorator((v, p, me) => {
    if (p.poll) v.poll = pollView(p, me);
    if (p.kind === 'event') { const e = db.get('events', p.eventId); v.event = e ? eventView(e, me) : null; }
    if (p.system) { v.author = null; v.mine = false; }
    if (p.kind === 'birthday' && p.toId) v.to = pub(db.get('users', p.toId));
    return v;
  });

  // ---------- Rotinas automáticas (rodam a cada 10 min) ----------
  function birthdays() {
    const d = dayKey(); const mmdd = d.slice(5); const year = d.slice(0, 4);
    db.all('users').filter(u => u.birthday === mmdd && u.bdayPosted !== year).forEach(u => {
      u.bdayPosted = year; db.save('users', u);
      const nick = u.nickname || u.name.split(' ')[0];
      const p = db.save('posts', { id: id(), authorId: null, system: true, anon: false, kind: 'birthday', toId: u.id, text: `🎂 Hoje é aniversário de ${u.name}${u.handle ? ' (@' + u.handle + ')' : ''}! Deixe um scrap ou um comentário pro ${nick}. 🎉`, media: [], reactions: {}, comments: [], reports: [], createdAt: now() });
      everyone(u.id).forEach(x => notify(x, { type: 'birthday', text: `🎂 Hoje é aniversário de ${u.name}! Mande um scrap`, link: `#/perfil/${u.id}` }));
      notify(u, { type: 'birthday', text: '🎉 Feliz aniversário! O time inteiro foi avisado. (+50 XP)' }); u.xp = (u.xp || 0) + 50; db.save('users', u);
      broadcastPost(p);
    });
  }
  function eventReminders() {
    const t = now();
    db.all('events').forEach(e => {
      const left = e.when - t; let changed = false;
      const send = (key, txt) => { if (e.reminded[key]) return; e.reminded[key] = t; changed = true; Object.entries(e.rsvp).filter(([, s]) => s !== 'nao').forEach(([uid]) => notify(db.get('users', uid), { type: 'event', text: txt, link: '#/eventos' })); };
      if (left > 0 && left <= 36e5) send('h1', `⏰ "${e.title}" começa em menos de 1 hora${e.where ? ' · ' + e.where : ''}`);
      else if (left > 36e5 && left <= 864e5) send('d1', `📅 Amanhã: ${e.title}. Ainda não confirmou? Responda o RSVP`);
      if (changed) db.save('events', e);
    });
  }
  function tick() { try { birthdays(); eventReminders(); } catch (e) { console.error('[rotinas]', e); } }
  setTimeout(tick, 5000); setInterval(tick, 10 * 60 * 1000);

  return { dayKey, tick };
};
