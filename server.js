// Hive/Mind — servidor (Express + Socket.io)
const express = require('express');
const http = require('http');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cookie = require('cookie');
const multer = require('multer');
const { Server } = require('socket.io');
const db = require('./db');
const games = require('./games');

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.JWT_SECRET) console.warn('[auth] JWT_SECRET não definido: sessões caem a cada reinício.');
const ALLOWED = (process.env.ALLOWED_DOMAINS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
const MAX_UPLOAD = (parseInt(process.env.MAX_UPLOAD_MB, 10) || 30) * 1024 * 1024;

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 1e6 });
app.use(express.json({ limit: '1mb' }));

const id = () => crypto.randomBytes(9).toString('hex');
const now = () => Date.now();
const today = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10); // horário de Brasília
const weekKey = () => { const d = new Date(Date.now() - 3 * 3600e3); const day = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - day); return d.toISOString().slice(0, 10); };
const clean = (s, max = 2000) => String(s == null ? '' : s).slice(0, max).trim();

// ---------- Gamificação ----------
const XP = { post: 10, comment: 3, react: 1, scrap: 5, testimonial: 15, ask: 3, answer: 5, poke: 1, fan: 2, kudos: 8, story: 5, dm: 1, game_play: 5, game_win: 20, truth: 8, vote: 2, community: 10, topic: 5, daily: 10, nudge: 1, quem: 0 };
const CAP = { post: 6, comment: 20, react: 30, scrap: 10, ask: 10, poke: 10, fan: 10, kudos: 5, story: 5, dm: 30, game_play: 10, game_win: 6, vote: 20, topic: 6, nudge: 5, quem: 3, truth: 3, testimonial: 5, answer: 10, community: 2, feedback: 3 };
const LEVELS = [
  [0, 'Conexão Discada'], [60, 'Novato no Chat'], [160, 'Scrapeiro'], [320, 'Rei do Status'], [520, 'Cutucador Oficial'],
  [800, 'Dono da Comunidade'], [1150, 'Lenda do Mural'], [1600, 'Mestre do Buzz'], [2200, 'Ícone da Rede'], [3000, 'Hive Legend']
];
const MISSIONS = [
  { id: 'scrap', label: 'Deixe 3 scraps no perfil de colegas', action: 'scrap', goal: 3, xp: 30 },
  { id: 'kudos', label: 'Dê 2 Valeus para quem te ajudou', action: 'kudos', goal: 2, xp: 30 },
  { id: 'dm_new', label: 'Converse por DM com 3 pessoas diferentes', action: 'dm_new', goal: 3, xp: 30 },
  { id: 'game', label: "Jogue 2 partidas no Sala de Jogos", action: 'game_play', goal: 2, xp: 25 },
  { id: 'comment', label: 'Comente em 5 posts da timeline', action: 'comment', goal: 5, xp: 20 },
  { id: 'answer', label: 'Responda 1 pergunta anônima', action: 'answer', goal: 1, xp: 20 }
];
const BADGES = [
  { id: 'first_post', icon: '📝', name: 'Primeiro Post', desc: 'Publicou na timeline', test: (u) => st(u, 'post') >= 1 },
  { id: 'scrapeiro', icon: '💌', name: 'Scrapeiro', desc: '10 scraps enviados', test: (u) => st(u, 'scrap') >= 10 },
  { id: 'anon', icon: '🎭', name: 'Voz Anônima', desc: 'Fez um post anônimo', test: (u) => st(u, 'anonPost') >= 1 },
  { id: 'buzz', icon: '📳', name: 'Chamou Atenção', desc: 'Enviou um tremidinha', test: (u) => st(u, 'nudge') >= 1 },
  { id: 'poke', icon: '👉', name: 'Cutucador', desc: '10 cutucadas', test: (u) => st(u, 'poke') >= 10 },
  { id: 'fans', icon: '⭐', name: 'Fã-clube', desc: '5 fãs no perfil', test: (u) => (u.fans || []).length >= 5 },
  { id: 'spy', icon: '🕵️', name: 'Agente Secreto', desc: 'Venceu no Código Secreto', test: (u) => st(u, 'win_codigo') >= 1 },
  { id: 'velha', icon: '⭕', name: 'Velha de Guerra', desc: '3 vitórias no Jogo da Velha', test: (u) => st(u, 'win_velha') >= 3 },
  { id: 'kudos', icon: '🙌', name: 'Gratidão', desc: 'Deu 5 Valeus', test: (u) => st(u, 'kudos') >= 5 },
  { id: 'story', icon: '📸', name: 'Storyteller', desc: '3 stories postados', test: (u) => st(u, 'story') >= 3 },
  { id: 'truth', icon: '🤥', name: 'Mentiroso Honesto', desc: 'Criou um Duas Verdades', test: (u) => st(u, 'truth') >= 1 },
  { id: 'streak7', icon: '🔥', name: 'Sempre Online', desc: '7 dias seguidos de acesso', test: (u) => (u.streak || 0) >= 7 },
  { id: 'community', icon: '🏛️', name: 'Fundador', desc: 'Criou uma comunidade', test: (u) => st(u, 'community') >= 1 },
  { id: 'social', icon: '🦋', name: 'Borboleta Social', desc: 'DM com 10 pessoas', test: (u) => (u.dmPeers || []).length >= 10 },
  { id: 'depo', icon: '💬', name: 'Depoente', desc: 'Escreveu um depoimento', test: (u) => st(u, 'testimonial') >= 1 },
  { id: 'missions', icon: '🎯', name: 'Missão Cumprida', desc: 'Completou todas as missões da semana', test: (u) => st(u, 'allMissions') >= 1 }
];
function st(u, k) { return (u.stats && u.stats[k]) || 0; }
function levelOf(xp) { let i = 0; LEVELS.forEach(([t], k) => { if (xp >= t) i = k; }); const next = LEVELS[i + 1]; return { level: i + 1, title: LEVELS[i][1], floor: LEVELS[i][0], next: next ? next[0] : null }; }
function bump(u, k, n = 1) { u.stats = u.stats || {}; u.stats[k] = (u.stats[k] || 0) + n; }

function award(u, action, opts = {}) {
  if (!u) return;
  u.daily = u.daily && u.daily.day === today() ? u.daily : { day: today(), counts: {} };
  u.week = u.week && u.week.key === weekKey() ? u.week : { key: weekKey(), counts: {}, done: [], dmPeers: [] };
  bump(u, opts.stat || action);
  const c = u.daily.counts[action] || 0;
  if (CAP[action] == null || c < CAP[action]) { u.xp = (u.xp || 0) + (opts.xp != null ? opts.xp : (XP[action] || 0)); }
  u.daily.counts[action] = c + 1;
  const wa = opts.weekAction || action;
  u.week.counts[wa] = (u.week.counts[wa] || 0) + 1;
  for (const m of MISSIONS) {
    if (!u.week.done.includes(m.id) && (u.week.counts[m.action] || 0) >= m.goal) {
      u.week.done.push(m.id); u.xp += m.xp; notify(u, { type: 'mission', text: `🎯 Missão cumprida: ${m.label} (+${m.xp} XP)` });
      if (u.week.done.length === MISSIONS.length) bump(u, 'allMissions');
    }
  }
  checkBadges(u);
  db.save('users', u);
}
function checkBadges(u) {
  u.badges = u.badges || [];
  for (const b of BADGES) if (!u.badges.includes(b.id) && b.test(u)) { u.badges.push(b.id); notify(u, { type: 'badge', text: `${b.icon} Nova conquista: ${b.name}!` }); }
}
function dailyLogin(u) {
  const t = today();
  if (u.lastLoginDay === t) return;
  const y = new Date(Date.parse(t) - 864e5).toISOString().slice(0, 10);
  u.streak = u.lastLoginDay === y ? (u.streak || 0) + 1 : 1;
  u.lastLoginDay = t;
  award(u, 'daily', { xp: 10 + Math.min(u.streak, 7) * 2 });
}

// ---------- Notificações / presença ----------
const sockets = new Map(); // uid -> Set(socket)
function emitTo(uid, ev, data) { (sockets.get(uid) || []).forEach(s => s.emit(ev, data)); }
function notify(u, n) {
  const item = { id: id(), at: now(), read: false, ...n };
  u.notifs = [item, ...(u.notifs || [])].slice(0, 40);
  db.save('users', u);
  emitTo(u.id, 'notify', item);
}
const isOnline = uid => sockets.has(uid) && sockets.get(uid).size > 0;

function pub(u) {
  if (!u) return null;
  const lv = levelOf(u.xp || 0);
  const online = isOnline(u.id) && u.status !== 'invisible';
  return {
    id: u.id, name: u.name, nickname: u.nickname, avatar: u.avatar || null, avatarUrl: u.avatarUrl || null,
    squad: u.squad || '', role: u.role || '', bio: u.bio || '', birthday: u.birthday || '', city: u.city || '',
    status: online ? (u.status || 'online') : 'offline', statusMsg: u.statusMsg || '', listening: u.listening || '',
    song: u.song || '', funFacts: u.funFacts || [], xp: u.xp || 0, ...lv, badges: u.badges || [],
    fansCount: (u.fans || []).length, handle: u.handle || '', followingCount: (u.following || []).length, lastSeen: u.lastSeen || u.createdAt, admin: !!u.admin, createdAt: u.createdAt
  };
}
function broadcastPresence(u) { io.emit('presence', pub(u)); }

// ---------- Auth ----------
function setSession(res, u) {
  const token = jwt.sign({ uid: u.id, pv: u.passVer || 0 }, JWT_SECRET, { expiresIn: '60d' });
  res.cookie('hm_token', token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 60 * 864e5 });
}
function userFromToken(token) {
  try {
    const { uid, pv } = jwt.verify(token, JWT_SECRET); const u = db.get('users', uid);
    return u && (pv || 0) === (u.passVer || 0) ? u : null; // senha redefinida derruba as sessões antigas
  } catch { return null; }
}
function auth(req, res, next) {
  const c = cookie.parse(req.headers.cookie || '');
  const u = userFromToken(c.hm_token);
  if (!u) return res.status(401).json({ error: 'Faça login.' });
  req.user = u; next();
}
const domainOk = email => !ALLOWED.length || ALLOWED.includes(String(email).split('@')[1]?.toLowerCase());
function findByEmail(email) { email = String(email).toLowerCase(); return db.all('users').find(u => u.email === email); }
let m2 = null;
function createUser({ email, name, nickname, passHash = null, provider = 'local', avatarUrl = null }) {
  const first = db.all('users').length === 0;
  return db.save('users', {
    id: id(), email: String(email).toLowerCase(), passHash, provider, name: clean(name, 80) || email.split('@')[0],
    nickname: clean(nickname, 40), avatar: null, avatarUrl, bio: '', squad: '', role: '', status: 'online', statusMsg: '',
    listening: '', xp: 0, badges: [], fans: [], ratings: {}, visitors: [], stats: {}, notifs: [], admin: first,
    createdAt: now(), lastSeen: now(), onboarded: false, following: [],
    handle: m2 ? m2.suggestHandle({ email, name, nickname }) : undefined
  });
}

app.post('/api/auth/register', async (req, res) => {
  const email = clean(req.body.email, 120).toLowerCase(); const password = String(req.body.password || '');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'E-mail inválido.' });
  if (!domainOk(email)) return res.status(403).json({ error: 'Use seu e-mail corporativo.' });
  if (password.length < 6) return res.status(400).json({ error: 'A senha precisa de 6+ caracteres.' });
  if (findByEmail(email)) return res.status(409).json({ error: 'Esse e-mail já tem conta. Faça login.' });
  const u = createUser({ email, name: req.body.name, nickname: req.body.nickname, passHash: await bcrypt.hash(password, 10) });
  dailyLogin(u); setSession(res, u); res.json({ ok: true });
});
app.post('/api/auth/login', async (req, res) => {
  const u = findByEmail(clean(req.body.email, 120));
  if (!u || !u.passHash || !(await bcrypt.compare(String(req.body.password || ''), u.passHash))) return res.status(401).json({ error: 'E-mail ou senha incorretos.' });
  dailyLogin(u); setSession(res, u); res.json({ ok: true });
});
app.post('/api/auth/logout', (req, res) => { res.clearCookie('hm_token'); res.json({ ok: true }); });

// Senhas: ninguém (nem admin) consegue ver uma senha, porque só o hash bcrypt fica salvo.
// O admin gera uma senha temporária; a pessoa é obrigada a trocá-la no próximo acesso.
function tempPassword() {
  const A = 'abcdefghjkmnpqrstuvwxyz23456789'; const b = crypto.randomBytes(10);
  return Array.from(b, x => A[x % A.length]).join('').replace(/^(.{5})/, '$1-');
}
app.post('/api/users/:id/reset-password', auth, async (req, res) => {
  if (!req.user.admin) return res.status(403).json({ error: 'Apenas administradores.' });
  const u = db.get('users', req.params.id); if (!u) return res.status(404).end();
  const temp = tempPassword();
  u.passHash = await bcrypt.hash(temp, 10); u.mustChangePass = true; u.passVer = (u.passVer || 0) + 1; delete u.resetRequestedAt;
  db.save('users', u);
  notify(u, { type: 'admin', text: `🔑 ${req.user.name} redefiniu sua senha.` });
  if (u.id === req.user.id) setSession(res, u);
  res.json({ ok: true, temp, email: u.email });
});
// "Esqueci minha senha": sem servidor de e-mail, o pedido vai para os admins, que geram a senha temporária.
// A resposta é sempre a mesma, para não revelar quais e-mails têm conta.
app.post('/api/auth/forgot', (req, res) => {
  const u = findByEmail(clean(req.body.email, 120));
  if (u && (!u.resetRequestedAt || now() - u.resetRequestedAt > 10 * 60e3)) {
    u.resetRequestedAt = now(); db.save('users', u);
    db.all('users').filter(a => a.admin && a.id !== u.id).forEach(a => notify(a, { type: 'admin', link: '#/cadastro', text: `🔑 ${u.name} esqueceu a senha e pediu uma nova. Abra o Cadastro Geral para redefinir.` }));
  }
  res.json({ ok: true });
});
app.post('/api/me/password', auth, async (req, res) => {
  const u = req.user; const next = String(req.body.next || '');
  if (next.length < 6) return res.status(400).json({ error: 'A nova senha precisa de 6+ caracteres.' });
  if (u.passHash && !u.mustChangePass && !(await bcrypt.compare(String(req.body.current || ''), u.passHash))) return res.status(400).json({ error: 'A senha atual está incorreta.' });
  u.passHash = await bcrypt.hash(next, 10); u.mustChangePass = false; u.passVer = (u.passVer || 0) + 1;
  db.save('users', u); setSession(res, u); res.json({ ok: true });
});

// OAuth (Google / Microsoft) — ativo quando as variáveis de ambiente existem
const OAUTH = {
  google: {
    on: () => process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
    id: () => process.env.GOOGLE_CLIENT_ID, secret: () => process.env.GOOGLE_CLIENT_SECRET,
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth', tokenUrl: 'https://oauth2.googleapis.com/token',
    userUrl: 'https://openidconnect.googleapis.com/v1/userinfo', scope: 'openid email profile', extra: { prompt: 'select_account' }
  },
  microsoft: {
    on: () => process.env.MICROSOFT_CLIENT_ID && process.env.MICROSOFT_CLIENT_SECRET,
    id: () => process.env.MICROSOFT_CLIENT_ID, secret: () => process.env.MICROSOFT_CLIENT_SECRET,
    authUrl: `https://login.microsoftonline.com/${process.env.MICROSOFT_TENANT || 'common'}/oauth2/v2.0/authorize`,
    tokenUrl: `https://login.microsoftonline.com/${process.env.MICROSOFT_TENANT || 'common'}/oauth2/v2.0/token`,
    userUrl: 'https://graph.microsoft.com/oidc/userinfo', scope: 'openid email profile User.Read', extra: { prompt: 'select_account' }
  }
};
const baseUrl = req => process.env.BASE_URL || `${req.protocol}://${req.get('host')}`;
app.get('/api/auth/providers', (req, res) => res.json({ google: !!OAUTH.google.on(), microsoft: !!OAUTH.microsoft.on(), domains: ALLOWED }));
app.get('/auth/:p', (req, res) => {
  const p = OAUTH[req.params.p]; if (!p) return res.status(404).end();
  if (!p.on()) return res.redirect('/#/login?err=' + encodeURIComponent('Login com ' + req.params.p + ' ainda não foi configurado pelo administrador.'));
  const state = crypto.randomBytes(16).toString('hex');
  res.cookie('hm_state', state, { httpOnly: true, sameSite: 'lax', maxAge: 600e3 });
  const q = new URLSearchParams({ client_id: p.id(), redirect_uri: `${baseUrl(req)}/auth/${req.params.p}/callback`, response_type: 'code', scope: p.scope, state, ...p.extra });
  res.redirect(`${p.authUrl}?${q}`);
});
app.get('/auth/:p/callback', async (req, res) => {
  const name = req.params.p; const p = OAUTH[name]; if (!p || !p.on()) return res.status(404).end();
  try {
    const c = cookie.parse(req.headers.cookie || '');
    if (!req.query.state || req.query.state !== c.hm_state) throw new Error('Estado inválido, tente de novo.');
    const tr = await fetch(p.tokenUrl, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: p.id(), client_secret: p.secret(), code: String(req.query.code), grant_type: 'authorization_code', redirect_uri: `${baseUrl(req)}/auth/${name}/callback` }) });
    const tok = await tr.json(); if (!tok.access_token) throw new Error('Falha ao obter token.');
    const info = await (await fetch(p.userUrl, { headers: { Authorization: `Bearer ${tok.access_token}` } })).json();
    const email = (info.email || info.preferred_username || '').toLowerCase();
    if (!email) throw new Error('A conta não informou e-mail.');
    if (!domainOk(email)) throw new Error('Use sua conta corporativa.');
    let u = findByEmail(email);
    if (!u) u = createUser({ email, name: info.name || info.given_name, provider: name, avatarUrl: name === 'google' ? info.picture : null });
    res.clearCookie('hm_state'); dailyLogin(u); setSession(res, u); res.redirect('/');
  } catch (e) { res.redirect('/#/login?err=' + encodeURIComponent(e.message)); }
});

// ---------- Mídia ----------
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_UPLOAD, files: 6 } });
const okMime = m => /^(image\/(png|jpe?g|gif|webp)|video\/(mp4|webm|quicktime))$/.test(m);
async function storeFile(f) {
  if (!okMime(f.mimetype)) throw new Error('Formato não suportado (use imagem PNG/JPG/GIF/WEBP ou vídeo MP4/WEBM/MOV).');
  const mid = id(); await db.putMedia(mid, f.mimetype, f.buffer);
  return { id: mid, type: f.mimetype.startsWith('video') ? 'video' : 'image' };
}
app.post('/api/upload', auth, upload.array('files', 6), async (req, res) => {
  try { res.json(await Promise.all((req.files || []).map(storeFile))); } catch (e) { res.status(400).json({ error: e.message }); }
});
app.get('/media/:id', async (req, res) => {
  const m = await db.getMedia(req.params.id); if (!m || !okMime(m.mime)) return res.status(404).end(); // arquivos do módulo Arquivos só saem por /files/:id (com login)
  res.set('Content-Type', m.mime); res.set('X-Content-Type-Options', 'nosniff'); res.set('Cache-Control', 'public, max-age=31536000, immutable'); res.send(m.data);
});

// ---------- Perfil ----------
function meView(u) {
  const w = u.week && u.week.key === weekKey() ? u.week : { counts: {}, done: [] };
  return {
    ...pub(u), email: u.email, provider: u.provider, mustChangePass: !!u.mustChangePass, hasPass: !!u.passHash, onboarded: !!u.onboarded, statusPref: u.status || 'online',
    notifs: u.notifs || [], streak: u.streak || 0, stats: u.stats || {},
    missions: MISSIONS.map(m => ({ ...m, progress: Math.min(m.goal, w.counts[m.action] || 0), done: (w.done || []).includes(m.id) })),
    visitors: (u.visitors || []).slice(0, 12).map(v => ({ at: v.at, user: pub(db.get('users', v.id)) })).filter(v => v.user)
  };
}
app.get('/api/me', auth, (req, res) => { dailyLogin(req.user); req.user.lastSeen = now(); db.save('users', req.user); res.json(meView(req.user)); });
app.get('/api/meta', (req, res) => res.json({ badges: BADGES.map(({ test, ...b }) => b), levels: LEVELS, missions: MISSIONS }));
app.put('/api/me', auth, (req, res) => {
  const u = req.user; const b = req.body;
  ['name', 'nickname', 'bio', 'squad', 'role', 'statusMsg', 'listening', 'song', 'city'].forEach(k => { if (b[k] !== undefined) u[k] = clean(b[k], k === 'bio' ? 400 : 100); });
  if (b.birthday !== undefined) u.birthday = /^\d{2}-\d{2}$/.test(b.birthday) ? b.birthday : '';
  if (b.status && ['online', 'away', 'busy', 'invisible'].includes(b.status)) u.status = b.status;
  if (Array.isArray(b.funFacts)) u.funFacts = b.funFacts.map(f => clean(f, 140)).filter(Boolean).slice(0, 5);
  if (b.onboarded) u.onboarded = true;
  if (!u.name) u.name = u.email.split('@')[0];
  db.save('users', u); broadcastPresence(u); res.json(meView(u));
});
app.post('/api/me/avatar', auth, upload.single('file'), async (req, res) => {
  try {
    if (!req.file || !req.file.mimetype.startsWith('image/')) throw new Error('Envie uma imagem.');
    const m = await storeFile(req.file); req.user.avatar = m.id; db.save('users', req.user); broadcastPresence(req.user); res.json(meView(req.user));
  } catch (e) { res.status(400).json({ error: e.message }); }
});
app.post('/api/me/notifs/read', auth, (req, res) => { (req.user.notifs || []).forEach(n => (n.read = true)); db.save('users', req.user); res.json({ ok: true }); });

app.get('/api/users', auth, (req, res) => res.json(db.all('users').map(pub).sort((a, b) => a.name.localeCompare(b.name))));
app.get('/api/users/:id', auth, (req, res) => {
  const u = db.get('users', req.params.id); if (!u) return res.status(404).json({ error: 'Perfil não encontrado.' });
  const me = req.user;
  if (u.id !== me.id) { u.visitors = [{ id: me.id, at: now() }, ...(u.visitors || []).filter(v => v.id !== me.id)].slice(0, 30); db.save('users', u); }
  const ratings = Object.values(u.ratings || {});
  const avg = k => ratings.length ? Math.round(ratings.reduce((s, r) => s + (r[k] || 0), 0) / ratings.length * 10) / 10 : 0;
  const scraps = db.all('scraps').filter(s => s.toId === u.id).sort((a, b) => b.createdAt - a.createdAt).slice(0, 50).map(s => ({ ...s, from: pub(db.get('users', s.fromId)) }));
  const testimonials = db.all('testimonials').filter(t => t.toId === u.id && (t.approved || u.id === me.id || t.fromId === me.id)).sort((a, b) => b.createdAt - a.createdAt).map(t => ({ ...t, from: pub(db.get('users', t.fromId)) }));
  const asks = db.all('asks').filter(a => a.toId === u.id && (a.answer || u.id === me.id)).sort((a, b) => b.createdAt - a.createdAt).slice(0, 40);
  const communities = db.all('communities').filter(c => c.members.includes(u.id)).map(c => ({ id: c.id, name: c.name, icon: c.icon, members: c.members.length }));
  const fans = (u.fans || []).map(fid => pub(db.get('users', fid))).filter(Boolean);
  res.json({
    user: pub(u), scraps, testimonials, asks, communities, fans, isFan: (u.fans || []).includes(me.id),
    ratings: { count: ratings.length, trust: avg('trust'), cool: avg('cool'), partner: avg('partner') }, myRating: (u.ratings || {})[me.id] || null,
    visits: (u.visitors || []).length,
    isFollowing: (me.following || []).includes(u.id), followsMe: (u.following || []).includes(me.id),
    followers: db.all('users').filter(x => (x.following || []).includes(u.id)).length, followingCount: (u.following || []).length
  });
});
app.post('/api/users/:id/fan', auth, (req, res) => {
  const u = db.get('users', req.params.id); if (!u || u.id === req.user.id) return res.status(400).json({ error: 'Inválido.' });
  u.fans = u.fans || [];
  if (u.fans.includes(req.user.id)) u.fans = u.fans.filter(f => f !== req.user.id);
  else { u.fans.push(req.user.id); notify(u, { type: 'fan', text: `⭐ ${req.user.name} virou seu fã!`, link: `#/perfil/${req.user.id}` }); award(req.user, 'fan'); checkBadges(u); }
  db.save('users', u); res.json({ fans: u.fans.length, isFan: u.fans.includes(req.user.id) });
});
app.post('/api/users/:id/rate', auth, (req, res) => {
  const u = db.get('users', req.params.id); if (!u || u.id === req.user.id) return res.status(400).json({ error: 'Inválido.' });
  const v = k => Math.max(0, Math.min(3, parseInt(req.body[k], 10) || 0));
  u.ratings = u.ratings || {}; u.ratings[req.user.id] = { trust: v('trust'), cool: v('cool'), partner: v('partner') };
  db.save('users', u); res.json({ ok: true });
});
app.post('/api/users/:id/poke', auth, (req, res) => {
  const u = db.get('users', req.params.id); if (!u || u.id === req.user.id) return res.status(400).json({ error: 'Inválido.' });
  notify(u, { type: 'poke', text: `👉 ${req.user.name} te cutucou!`, link: `#/perfil/${req.user.id}`, from: req.user.id });
  award(req.user, 'poke'); res.json({ ok: true });
});
app.post('/api/users/:id/scraps', auth, (req, res) => {
  const u = db.get('users', req.params.id); const text = clean(req.body.text, 1000);
  if (!u || !text) return res.status(400).json({ error: 'Escreva algo.' });
  const s = db.save('scraps', { id: id(), toId: u.id, fromId: req.user.id, text, createdAt: now() });
  if (u.id !== req.user.id) { notify(u, { type: 'scrap', text: `💌 ${req.user.name} deixou um scrap pra você`, link: `#/perfil/${u.id}` }); award(req.user, 'scrap'); }
  res.json({ ...s, from: pub(req.user) });
});
app.delete('/api/scraps/:id', auth, (req, res) => {
  const s = db.get('scraps', req.params.id); if (!s) return res.status(404).end();
  if (![s.toId, s.fromId].includes(req.user.id) && !req.user.admin) return res.status(403).end();
  db.remove('scraps', s.id); res.json({ ok: true });
});
app.post('/api/users/:id/testimonials', auth, (req, res) => {
  const u = db.get('users', req.params.id); const text = clean(req.body.text, 1500);
  if (!u || u.id === req.user.id || !text) return res.status(400).json({ error: 'Escreva o depoimento.' });
  const t = db.save('testimonials', { id: id(), toId: u.id, fromId: req.user.id, text, approved: false, createdAt: now() });
  notify(u, { type: 'depo', text: `💬 ${req.user.name} escreveu um depoimento pra você. Aprove no seu perfil!`, link: `#/perfil/${u.id}` });
  award(req.user, 'testimonial'); res.json(t);
});
app.post('/api/testimonials/:id/approve', auth, (req, res) => {
  const t = db.get('testimonials', req.params.id); if (!t || t.toId !== req.user.id) return res.status(403).end();
  t.approved = true; db.save('testimonials', t); res.json({ ok: true });
});
app.delete('/api/testimonials/:id', auth, (req, res) => {
  const t = db.get('testimonials', req.params.id); if (!t || ![t.toId, t.fromId].includes(req.user.id)) return res.status(403).end();
  db.remove('testimonials', t.id); res.json({ ok: true });
});
// Perguntas anônimas (o autor não é armazenado)
app.post('/api/users/:id/asks', auth, async (req, res) => {
  const u = db.get('users', req.params.id); const text = clean(req.body.text, 500);
  if (!u || u.id === req.user.id || !text) return res.status(400).json({ error: 'Escreva a pergunta.' });
  { const why = await moderate(text); if (why) return res.status(422).json({ error: `🛡️ Pergunta não enviada: ${why}`, moderation: true }); }
  db.save('asks', { id: id(), toId: u.id, text, answer: '', createdAt: now() });
  notify(u, { type: 'ask', text: '❓ Você recebeu uma pergunta anônima!', link: `#/perfil/${u.id}` });
  award(req.user, 'ask'); res.json({ ok: true });
});
app.post('/api/asks/:id/answer', auth, (req, res) => {
  const a = db.get('asks', req.params.id); if (!a || a.toId !== req.user.id) return res.status(403).end();
  const first = !a.answer; a.answer = clean(req.body.answer, 1000); a.answeredAt = now(); db.save('asks', a);
  if (first && a.answer) award(req.user, 'answer'); res.json(a);
});
app.delete('/api/asks/:id', auth, (req, res) => {
  const a = db.get('asks', req.params.id); if (!a || a.toId !== req.user.id) return res.status(403).end();
  db.remove('asks', a.id); res.json({ ok: true });
});

// ---------- Timeline ----------
let decoratePost = v => v; let moderate = async () => null;
// Comentário anônimo: guarda só um hash (não o id da pessoa), para que o autor consiga apagar sem revelar quem é.
const anonOwner = (uid, cid) => crypto.createHash('sha256').update(uid + ':c:' + cid + ':' + JWT_SECRET).digest('hex').slice(0, 24);
function postView(p, me) {
  return decoratePost({
    ...p, reports: undefined, reported: (p.reports || []).includes(me.id),
    author: p.anon ? null : pub(db.get('users', p.authorId)), to: p.toId ? pub(db.get('users', p.toId)) : null, mine: !p.anon && p.authorId === me.id,
    comments: (p.comments || []).map(c => ({ ...c, owner: undefined, authorId: c.anon ? null : c.authorId, author: c.anon ? null : pub(db.get('users', c.authorId)), mine: c.anon ? c.owner === anonOwner(me.id, c.id) : c.authorId === me.id }))
  }, p, me);
}
app.get('/api/posts', auth, (req, res) => {
  let list = db.all('posts').filter(p => !p.hidden || req.user.admin);
  if (req.query.tag) list = list.filter(p => (p.text || '').toLowerCase().includes('#' + String(req.query.tag).toLowerCase()));
  if (req.query.author) list = list.filter(p => !p.anon && p.authorId === req.query.author);
  if (req.query.anon) list = list.filter(p => p.anon);
  if (req.query.kind) list = list.filter(p => p.kind === req.query.kind);
  if (req.query.following) { const f = new Set([...(req.user.following || []), req.user.id]); list = list.filter(p => !p.anon && f.has(p.authorId)); }
  const before = parseInt(req.query.before, 10) || Infinity;
  const firstPage = !req.query.before && !req.query.author && !req.query.tag;
  list = list.filter(p => p.createdAt < before).sort((a, b) => (firstPage ? (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) : 0) || b.createdAt - a.createdAt).slice(0, 20);
  res.json(list.map(p => postView(p, req.user)));
});
app.post('/api/posts', auth, async (req, res) => {
  const text = clean(req.body.text, 5000); const media = (Array.isArray(req.body.media) ? req.body.media : []).slice(0, 6).filter(m => m && /^[a-f0-9]+$/.test(m.id)).map(m => ({ id: m.id, type: m.type === 'video' ? 'video' : 'image' }));
  const kind = req.body.kind === 'kudos' ? 'kudos' : 'post';
  const anon = kind === 'post' && !!req.body.anon;
  const to = kind === 'kudos' ? db.get('users', req.body.toId) : null;
  if (!text && !media.length) return res.status(400).json({ error: 'O post está vazio.' });
  if (kind === 'kudos' && (!to || to.id === req.user.id)) return res.status(400).json({ error: 'Escolha um colega para o Valeu.' });
  if (anon && text) { const why = await moderate(text); if (why) return res.status(422).json({ error: `🛡️ Post anônimo não publicado: ${why} Ajuste o texto e tente de novo.`, moderation: true }); }
  const p = db.save('posts', { id: id(), authorId: anon ? null : req.user.id, anon, kind, toId: to ? to.id : null, text, media, reactions: {}, comments: [], reports: [], createdAt: now() });
  if (anon) { bump(req.user, 'anonPost'); checkBadges(req.user); db.save('users', req.user); }
  else award(req.user, kind === 'kudos' ? 'kudos' : 'post');
  if (to) { to.xp = (to.xp || 0) + 10; notify(to, { type: 'kudos', text: `🙌 ${req.user.name} te deu um Valeu! (+10 XP)`, link: '#/' }); }
  // menções @apelido
  (text.match(/@([\wÀ-ú.]+)/g) || []).forEach(m => {
    const nick = m.slice(1).toLowerCase();
    const u = db.all('users').find(x => x.handle === nick) || db.all('users').find(x => (x.nickname || '').toLowerCase() === nick);
    if (u && u.id !== req.user.id) notify(u, { type: 'mention', text: `📣 ${anon ? 'Alguém (anônimo)' : req.user.name} mencionou você num post`, link: '#/' });
  });
  const v = postView(p, req.user); io.emit('post:new', { ...v, mine: false }); res.json(v);
});
app.post('/api/posts/:id/react', auth, (req, res) => {
  const p = db.get('posts', req.params.id); const e = clean(req.body.emoji, 16); if (!p || !e) return res.status(400).end();
  p.reactions = p.reactions || {}; const had = (p.reactions[e] || []).includes(req.user.id);
  Object.keys(p.reactions).forEach(k => { p.reactions[k] = p.reactions[k].filter(u => u !== req.user.id); if (!p.reactions[k].length) delete p.reactions[k]; });
  if (!had) { (p.reactions[e] = p.reactions[e] || []).push(req.user.id); award(req.user, 'react'); }
  db.save('posts', p); io.emit('post:update', { id: p.id, reactions: p.reactions }); res.json({ reactions: p.reactions });
});
app.post('/api/posts/:id/comments', auth, async (req, res) => {
  const p = db.get('posts', req.params.id); const text = clean(req.body.text, 1500); if (!p || !text) return res.status(400).end();
  const anon = !!req.body.anon;
  if (anon) { const why = await moderate(text); if (why) return res.status(422).json({ error: `🛡️ Comentário anônimo não publicado: ${why}`, moderation: true }); }
  const c = { id: id(), authorId: anon ? null : req.user.id, anon, text, at: now() };
  if (anon) c.owner = anonOwner(req.user.id, c.id);
  p.comments = [...(p.comments || []), c]; db.save('posts', p);
  if (!anon) award(req.user, 'comment');
  const owner = db.get('users', p.authorId);
  if (owner && owner.id !== req.user.id) notify(owner, { type: 'comment', text: `💬 ${anon ? 'Alguém (anônimo)' : req.user.name} comentou no seu post`, link: '#/' });
  const view = { ...c, owner: undefined, author: anon ? null : pub(req.user) };
  io.emit('post:comment', { id: p.id, comment: view }); res.json({ ...view, mine: true });
});
// Apagar comentário: quem escreveu, o dono do post, quem recebeu o post (Valeu/aniversário) ou admin.
app.delete('/api/posts/:id/comments/:cid', auth, (req, res) => {
  const p = db.get('posts', req.params.id); if (!p) return res.status(404).end();
  const c = (p.comments || []).find(x => x.id === req.params.cid); if (!c) return res.status(404).end();
  const me = req.user.id;
  const ok = req.user.admin || c.authorId === me || (c.anon && c.owner === anonOwner(me, c.id)) || (p.authorId && p.authorId === me) || (p.toId && p.toId === me);
  if (!ok) return res.status(403).json({ error: 'Você não pode apagar este comentário.' });
  p.comments = p.comments.filter(x => x.id !== c.id); db.save('posts', p);
  io.emit('post:comment-del', { id: p.id, cid: c.id }); res.json({ ok: true });
});
app.post('/api/posts/:id/report', auth, (req, res) => {
  const p = db.get('posts', req.params.id); if (!p) return res.status(404).end();
  p.reports = [...new Set([...(p.reports || []), req.user.id])];
  if (p.reports.length >= 3) p.hidden = true;
  db.save('posts', p); res.json({ ok: true, hidden: !!p.hidden });
});
app.delete('/api/posts/:id', auth, (req, res) => {
  const p = db.get('posts', req.params.id); if (!p) return res.status(404).end();
  if (p.authorId !== req.user.id && !req.user.admin) return res.status(403).end();
  db.remove('posts', p.id); io.emit('post:delete', { id: p.id }); res.json({ ok: true });
});
app.get('/api/trending', auth, (req, res) => {
  const cnt = {}; const since = now() - 14 * 864e5;
  db.all('posts').filter(p => p.createdAt > since).forEach(p => (p.text.match(/#[\wÀ-ú]+/g) || []).forEach(t => (cnt[t.toLowerCase()] = (cnt[t.toLowerCase()] || 0) + 1)));
  res.json(Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([tag, n]) => ({ tag, n })));
});

// ---------- Stories (24h) ----------
app.get('/api/stories', auth, (req, res) => {
  const since = now() - 864e5; const groups = {};
  db.all('stories').forEach(s => { if (s.createdAt < since) return db.remove('stories', s.id); (groups[s.authorId] = groups[s.authorId] || []).push(s); });
  res.json(Object.entries(groups).map(([uid, items]) => ({ user: pub(db.get('users', uid)), items: items.sort((a, b) => a.createdAt - b.createdAt).map(s => ({ ...s, seen: (s.views || []).includes(req.user.id), views: uid === req.user.id ? (s.views || []).length : undefined })) })).filter(g => g.user).sort((a, b) => (a.user.id === req.user.id ? -1 : b.user.id === req.user.id ? 1 : 0)));
});
app.post('/api/stories', auth, (req, res) => {
  const text = clean(req.body.text, 200); const media = req.body.media && /^[a-f0-9]+$/.test(req.body.media.id) ? { id: req.body.media.id, type: req.body.media.type === 'video' ? 'video' : 'image' } : null;
  if (!text && !media) return res.status(400).json({ error: 'Story vazio.' });
  const s = db.save('stories', { id: id(), authorId: req.user.id, text, media, bg: clean(req.body.bg, 20) || '#0C0C0C', views: [], createdAt: now() });
  award(req.user, 'story'); io.emit('story:new', { userId: req.user.id }); res.json(s);
});
app.post('/api/stories/:id/view', auth, (req, res) => {
  const s = db.get('stories', req.params.id); if (!s) return res.status(404).end();
  if (!s.views.includes(req.user.id) && s.authorId !== req.user.id) { s.views.push(req.user.id); db.save('stories', s); }
  res.json({ ok: true });
});

// ---------- Comunidades ----------
app.get('/api/communities', auth, (req, res) => res.json(db.all('communities').map(c => ({ id: c.id, name: c.name, desc: c.desc, icon: c.icon, members: c.members.length, joined: c.members.includes(req.user.id), topics: c.topics.length })).sort((a, b) => b.members - a.members)));
app.post('/api/communities', auth, (req, res) => {
  const name = clean(req.body.name, 80); if (!name) return res.status(400).json({ error: 'Dê um nome à comunidade.' });
  const c = db.save('communities', { id: id(), name, desc: clean(req.body.desc, 400), icon: clean(req.body.icon, 8) || '🏛️', ownerId: req.user.id, members: [req.user.id], topics: [], createdAt: now() });
  award(req.user, 'community'); res.json(c);
});
app.get('/api/communities/:id', auth, (req, res) => {
  const c = db.get('communities', req.params.id); if (!c) return res.status(404).end();
  res.json({ ...c, owner: pub(db.get('users', c.ownerId)), joined: c.members.includes(req.user.id), memberList: c.members.slice(0, 24).map(m => pub(db.get('users', m))).filter(Boolean), topics: c.topics.map(t => ({ ...t, author: pub(db.get('users', t.authorId)), replies: t.replies.map(r => ({ ...r, author: pub(db.get('users', r.authorId)) })) })).sort((a, b) => b.lastAt - a.lastAt) });
});
app.post('/api/communities/:id/join', auth, (req, res) => {
  const c = db.get('communities', req.params.id); if (!c) return res.status(404).end();
  c.members = c.members.includes(req.user.id) ? c.members.filter(m => m !== req.user.id) : [...c.members, req.user.id];
  db.save('communities', c); res.json({ joined: c.members.includes(req.user.id), members: c.members.length });
});
app.post('/api/communities/:id/topics', auth, (req, res) => {
  const c = db.get('communities', req.params.id); const title = clean(req.body.title, 140); if (!c || !title) return res.status(400).end();
  if (!c.members.includes(req.user.id)) c.members.push(req.user.id);
  c.topics.push({ id: id(), authorId: req.user.id, title, text: clean(req.body.text, 3000), replies: [], at: now(), lastAt: now() });
  db.save('communities', c); award(req.user, 'topic'); res.json({ ok: true });
});
app.post('/api/communities/:id/topics/:tid/replies', auth, (req, res) => {
  const c = db.get('communities', req.params.id); const t = c && c.topics.find(x => x.id === req.params.tid); const text = clean(req.body.text, 2000);
  if (!t || !text) return res.status(400).end();
  t.replies.push({ id: id(), authorId: req.user.id, text, at: now() }); t.lastAt = now(); db.save('communities', c); award(req.user, 'comment'); res.json({ ok: true });
});

// ---------- DMs ----------
const convId = (a, b) => [a, b].sort().join(':');
app.get('/api/conversations', auth, (req, res) => {
  const me = req.user.id; const convs = {};
  db.all('messages').forEach(m => {
    if (m.fromId !== me && m.toId !== me) return;
    const other = m.fromId === me ? m.toId : m.fromId; const c = convs[other] = convs[other] || { unread: 0, last: null };
    if (!c.last || m.at > c.last.at) c.last = m;
    if (m.toId === me && !m.read) c.unread++;
  });
  res.json(Object.entries(convs).map(([uid, c]) => ({ user: pub(db.get('users', uid)), ...c })).filter(c => c.user).sort((a, b) => b.last.at - a.last.at));
});
app.get('/api/messages/:uid', auth, (req, res) => {
  const cid = convId(req.user.id, req.params.uid); let changed = false;
  const msgs = db.all('messages').filter(m => m.convId === cid).sort((a, b) => a.at - b.at).slice(-200);
  msgs.forEach(m => { if (m.toId === req.user.id && !m.read) { m.read = true; db.save('messages', m); changed = true; } });
  if (changed) emitTo(req.params.uid, 'dm:read', { by: req.user.id });
  res.json(msgs);
});

// ---------- Duas Verdades e Uma Mentira ----------
app.get('/api/truths', auth, (req, res) => res.json(db.all('truths').sort((a, b) => b.createdAt - a.createdAt).slice(0, 50).map(t => {
  const voted = t.votes[req.user.id] != null; const mine = t.authorId === req.user.id; const reveal = voted || mine;
  const tally = [0, 0, 0]; Object.values(t.votes).forEach(v => tally[v]++);
  return { id: t.id, author: pub(db.get('users', t.authorId)), statements: t.statements, myVote: voted ? t.votes[req.user.id] : null, lie: reveal ? t.lie : null, tally: reveal ? tally : null, total: Object.keys(t.votes).length, mine, createdAt: t.createdAt };
})));
app.post('/api/truths', auth, (req, res) => {
  const s = (req.body.statements || []).map(x => clean(x, 160)); const lie = parseInt(req.body.lie, 10);
  if (s.length !== 3 || s.some(x => !x) || ![0, 1, 2].includes(lie)) return res.status(400).json({ error: 'Preencha as 3 frases e marque a mentira.' });
  db.save('truths', { id: id(), authorId: req.user.id, statements: s, lie, votes: {}, createdAt: now() });
  award(req.user, 'truth'); res.json({ ok: true });
});
app.post('/api/truths/:id/vote', auth, (req, res) => {
  const t = db.get('truths', req.params.id); const v = parseInt(req.body.idx, 10);
  if (!t || t.authorId === req.user.id || t.votes[req.user.id] != null || ![0, 1, 2].includes(v)) return res.status(400).json({ error: 'Voto inválido.' });
  t.votes[req.user.id] = v; db.save('truths', t);
  award(req.user, 'vote', { xp: v === t.lie ? 6 : 2 });
  res.json({ correct: v === t.lie, lie: t.lie });
});
app.post('/api/games/quem', auth, (req, res) => {
  const score = Math.max(0, Math.min(10, parseInt(req.body.score, 10) || 0));
  award(req.user, 'quem', { xp: score * 2, weekAction: 'game_play' }); res.json({ ok: true, xp: req.user.xp });
});

// ---------- Ranking ----------
app.get('/api/leaderboard', auth, (req, res) => {
  const users = db.all('users');
  const wk = weekKey();
  res.json({
    allTime: users.map(pub).sort((a, b) => b.xp - a.xp).slice(0, 50),
    fans: users.map(pub).sort((a, b) => b.fansCount - a.fansCount).slice(0, 5),
    missionsWeek: users.filter(u => u.week && u.week.key === wk).map(u => ({ user: pub(u), done: u.week.done.length })).sort((a, b) => b.done - a.done).slice(0, 10)
  });
});

// ---------- Socket.io ----------
io.use((socket, next) => {
  const c = cookie.parse(socket.handshake.headers.cookie || '');
  const u = userFromToken(c.hm_token); if (!u) return next(new Error('unauthorized'));
  socket.uid = u.id; socket.data.uid = u.id; next();
});
io.on('connection', socket => {
  const uid = socket.uid; const U = () => db.get('users', uid);
  const wasOnline = isOnline(uid);
  if (!sockets.has(uid)) sockets.set(uid, new Set());
  sockets.get(uid).add(socket);
  if (!wasOnline) { broadcastPresence(U()); if (U().status !== 'invisible') socket.broadcast.emit('signin', pub(U())); }

  socket.on('disconnect', () => {
    const set = sockets.get(uid); if (set) { set.delete(socket); if (!set.size) sockets.delete(uid); }
    const u = U(); if (u && !isOnline(uid)) { u.lastSeen = now(); db.save('users', u); broadcastPresence(u); }
  });

  socket.on('dm:send', (d, ack) => {
    const me = U(); const to = db.get('users', d && d.to); const text = clean(d && d.text, 4000);
    const media = d && d.media && /^[a-f0-9]+$/.test(d.media.id) ? { id: d.media.id, type: d.media.type === 'video' ? 'video' : 'image' } : null;
    if (!to || (!text && !media)) return ack && ack({ error: 'Mensagem vazia.' });
    const m = db.save('messages', { id: id(), convId: convId(uid, to.id), fromId: uid, toId: to.id, text, media, at: now(), read: false });
    emitTo(to.id, 'dm:new', m); emitTo(uid, 'dm:new', m);
    me.dmPeers = me.dmPeers || [];
    if (!me.dmPeers.includes(to.id)) me.dmPeers.push(to.id);
    me.week = me.week && me.week.key === weekKey() ? me.week : { key: weekKey(), counts: {}, done: [], dmPeers: [] };
    if (!me.week.dmPeers.includes(to.id)) { me.week.dmPeers.push(to.id); award(me, 'dm', { weekAction: 'dm_new' }); }
    else award(me, 'dm', { weekAction: 'dm_msg' });
    ack && ack({ ok: true, message: m });
  });
  socket.on('dm:typing', d => d && emitTo(d.to, 'dm:typing', { from: uid }));
  socket.on('dm:read', d => {
    if (!d) return; const cid = convId(uid, d.with);
    db.all('messages').forEach(m => { if (m.convId === cid && m.toId === uid && !m.read) { m.read = true; db.save('messages', m); } });
    emitTo(d.with, 'dm:read', { by: uid });
  });
  socket.on('dm:nudge', d => {
    const me = U(); if (!d || !db.get('users', d.to)) return;
    emitTo(d.to, 'dm:nudge', { from: uid, name: me.name });
    db.save('messages', { id: id(), convId: convId(uid, d.to), fromId: uid, toId: d.to, text: '', nudge: true, at: now(), read: false });
    award(me, 'nudge');
  });

  // Jogos
  const pushRoom = r => {
    io.in('room:' + r.id).fetchSockets().then(ss => ss.forEach(s => s.emit('game:state', games.viewFor(r, s.data.uid))));
    io.emit('game:list', games.list());
  };
  socket.on('game:list', (_, ack) => ack && ack(games.list()));
  socket.on('game:create', (d, ack) => { const r = games.createRoom(d && d.kind, clean(d && d.name, 40), uid); io.emit('game:list', games.list()); ack && ack({ id: r.id }); });
  socket.on('game:join', (d, ack) => {
    const r = games.rooms.get(d && d.id); if (!r) return ack && ack({ error: 'Sala não encontrada.' });
    socket.join('room:' + r.id); r.watchers = r.watchers || {}; r.watchers[uid] = U().nickname || U().name;
    ack && ack({ ok: true }); pushRoom(r);
  });
  socket.on('game:leave', d => { const r = games.rooms.get(d && d.id); if (r) socket.leave('room:' + r.id); });
  socket.on('game:act', (d, ack) => {
    const r = games.rooms.get(d && d.id); if (!r) return ack && ack({ error: 'Sala não encontrada.' });
    const me = U(); const prevPhase = r.phase; const prevWinner = r.winner;
    const err = games.act(r, uid, me.nickname || me.name.split(' ')[0], d.action || {});
    if (err) return ack && ack({ error: err });
    // XP: participação ao iniciar; vitória ao terminar
    if (r.kind === 'codigo' && d.action.type === 'start') Object.keys(r.players).forEach(pid => { const p = db.get('users', pid); p && award(p, 'game_play'); });
    if (r.kind === 'codigo' && r.phase === 'over' && prevPhase !== 'over') Object.entries(r.players).filter(([, p]) => p.team === r.winner).forEach(([pid]) => { const p = db.get('users', pid); p && award(p, 'game_win', { stat: 'win_codigo' }); });
    if (r.kind === 'velha' && r.winner && !prevWinner) {
      ['X', 'O'].forEach(s => { const p = r.seats[s] && db.get('users', r.seats[s].id); p && award(p, 'game_play'); });
      if (r.winner !== 'draw') { const w = db.get('users', r.seats[r.winner].id); w && award(w, 'game_win', { stat: 'win_velha' }); }
    }
    tableXP(r, prevPhase, d.action.type);
    ack && ack({ ok: true }); pushRoom(r); armTimer(r);
  });
});
// XP dos jogos de mesa: participação ao começar e vitória ao terminar
function tableXP(r, prevPhase, type) {
  if (!games.TABLE.includes(r.kind)) return;
  if (type === 'start' && prevPhase !== 'play') r.seats.forEach(s => { const p = db.get('users', s.id); p && award(p, 'game_play'); });
  if (r.phase === 'over' && prevPhase !== 'over') r.winnerIds.forEach(w => { const p = db.get('users', w); p && award(p, 'game_win', { stat: 'win_' + r.kind }); });
}
// Prazos dos jogos (pergunta do Tabuleiro, rodadas do Stop): o servidor avança sozinho quando o tempo acaba.
const gTimers = new Map();
function armTimer(r) {
  clearTimeout(gTimers.get(r.id)); gTimers.delete(r.id);
  const dl = games.deadline(r); if (!dl) return;
  gTimers.set(r.id, setTimeout(() => {
    gTimers.delete(r.id); if (games.deadline(r) !== dl) return armTimer(r);
    const prev = r.phase; games.act(r, null, '', { type: 'timeout' }); tableXP(r, prev, 'timeout');
    io.in('room:' + r.id).fetchSockets().then(ss => ss.forEach(s => s.emit('game:state', games.viewFor(r, s.data.uid))));
    io.emit('game:list', games.list()); armTimer(r);
  }, Math.max(0, dl - Date.now()) + 300));
}

// ---------- Onda 1 (Arquivos, Cadastro, Retrospectiva, Apresentações) ----------
require('./modules')({ app, db, auth, pub, id, clean, now, notify });
m2 = require('./modules2')({ app, db, auth, pub, id, clean, now, notify, award });
require('./modules3')({ app, db, auth, pub, id, clean, now, notify, award, io, postView, XP, CAP, setPostDecorator: fn => (decoratePost = fn) });
require('./modules4')({ app, db, auth, pub, id, clean, now, notify, io, postView, setModerator: fn => (moderate = fn) });
require('./modules5')({ io, db, clean });
app.get('/vendor/pptxgen.bundle.js', (req, res) => res.sendFile(require.resolve('pptxgenjs/dist/pptxgen.bundle.js')));

// ---------- Estático ----------
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'], setHeaders: (res, f) => { if (/\.(html|js|css)$/.test(f)) res.set('Cache-Control', 'no-cache'); } }));
app.get('/healthz', (req, res) => res.send('ok'));
app.use((err, req, res, next) => { if (err && err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: `Arquivo acima de ${MAX_UPLOAD / 1048576}MB.` }); console.error(err); res.status(500).json({ error: 'Erro interno.' }); });

db.init().then(() => { m2.migrate(); }).then(() => server.listen(PORT, () => console.log(`Hive/Mind rodando em http://localhost:${PORT}`)));
