/* Hive/Mind — cliente (SPA vanilla) */
const S = { me: null, users: {}, meta: null, socket: null, providers: {}, dmWith: null, unreadDM: 0, feedFilter: 'all', tag: null, posts: [], room: null, roomState: null };
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const REACTS = ['👍', '❤️', '😂', '😮', '😢', '🔥', '🙌', '☕'];
const EMOJIS = '😀 😂 🤣 😊 😍 😘 😎 🤓 😉 😛 🤔 😮 😢 😭 😡 😴 🤯 🥳 😇 🤖 👻 👍 👎 👏 🙌 🤝 💪 👀 ❤️ 💔 🔥 ✨ ⭐ 🎉 🎂 ☕ 🍕 🍺 🌹 🎵 📞 ✉️ 💡 🚀 💯 ✅ ❌ ⚡ 🌙 ☀️ 🐢 🦋 🐝 🍯 🎮 🕵️ 🏆 📸 💻 📊 🧠'.split(' ');
const STATUS = { online: 'Disponível', away: 'Ausente', busy: 'Ocupado', invisible: 'Invisível', offline: 'Offline' };
const FORTUNES = ['Hoje é um ótimo dia para mandar um scrap pra alguém que você nunca conversou.', 'Um café na copa vai render a melhor ideia da semana.', 'Alguém do time está precisando do seu Valeu. Descubra quem.', 'Sua próxima reunião vai acabar 5 minutos antes. Acredite.', 'O bug que te persegue some quando você explica pra alguém.', 'Cuidado com a planilha de nome "final_v3_agora_vai".', 'Você vai descobrir um talento escondido de um colega hoje.', 'A sorte sorri para quem responde as perguntas anônimas.', 'Um deploy tranquilo te espera. Ou não.', 'Seu fã secreto está mais perto do que você imagina.', 'Hoje é dia de cutucar um amigo antigo.', 'Quem joga Código Secreto no almoço volta mais criativo.'];

// ---------- utilidades ----------
async function api(path, opts = {}) {
  const o = { method: opts.method || (opts.body ? 'POST' : 'GET'), headers: {}, credentials: 'same-origin' };
  if (opts.body instanceof FormData) o.body = opts.body;
  else if (opts.body) { o.body = JSON.stringify(opts.body); o.headers['Content-Type'] = 'application/json'; }
  const r = await fetch(path, o);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { if (r.status === 401 && !path.startsWith('/api/auth')) { location.hash = '#/login'; } throw new Error(data.error || 'Algo deu errado.'); }
  return data;
}
function ago(t) {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'agora'; if (s < 3600) return `há ${Math.floor(s / 60)} min`; if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  if (s < 604800) return `há ${Math.floor(s / 86400)} d`; return new Date(t).toLocaleDateString('pt-BR');
}
const hhmm = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const avSrc = u => u && (u.avatar ? `/media/${u.avatar}` : u.avatarUrl);
const initials = u => ((u && (u.nickname || u.name)) || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
function av(u, size = 40, dot = true) {
  const src = avSrc(u); const st = u && u.status;
  return `<span class="av" style="width:${size}px;height:${size}px;font-size:${size * 0.38}px">${src ? `<img src="${esc(src)}" alt="" loading="lazy">` : esc(initials(u))}${dot && st ? `<i class="dot ${st === 'invisible' ? 'offline' : st}"></i>` : ''}</span>`;
}
const display = u => u ? (u.nickname ? `${esc(u.nickname)}` : esc(u.name.split(' ')[0])) : 'Anônimo';
function fmt(text) {
  return esc(text)
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener" style="color:var(--ac)">$1</a>')
    .replace(/(^|\s)#([\wÀ-ú]+)/g, '$1<span class="tag" data-act="tag" data-tag="$2">#$2</span>')
    .replace(/(^|\s)@([\wÀ-ú.]+)/g, '$1<span class="mention">@$2</span>');
}
function toast(html, opts = {}) {
  const el = document.createElement('div'); el.className = 'toast' + (opts.ac ? ' ac' : ''); el.innerHTML = html;
  el.onclick = () => { if (opts.link) location.hash = opts.link; el.remove(); };
  $('#toasts').appendChild(el); setTimeout(() => el.remove(), opts.ms || 4500);
}
function modal(html, mount) {
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal">${html}</div>`;
  const close = () => bg.remove();
  bg.addEventListener('mousedown', e => { if (e.target === bg) close(); });
  $('#modal-root').appendChild(bg);
  $$('[data-close]', bg).forEach(b => (b.onclick = close));
  mount && mount(bg.firstChild, close); return close;
}
function lightbox(m) { modal(m.type === 'video' ? `<video src="/media/${m.id}" controls autoplay></video>` : `<img src="/media/${m.id}">`, el => { el.className = 'modal lightbox'; el.style.cssText = 'background:none;border:none;width:auto;padding:0'; }); }
async function uploadFiles(files) {
  const fd = new FormData(); [...files].forEach(f => fd.append('files', f));
  return api('/api/upload', { body: fd });
}
// sons sintetizados (WebAudio)
let AC;
function beep(seq) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    let t = AC.currentTime;
    seq.forEach(([f, d, type = 'sine', v = 0.08]) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d); t += d * 0.8; });
  } catch { }
}
const sndIn = () => beep([[660, .12], [880, .12], [1320, .22]]);
const sndMsg = () => beep([[990, .09], [1320, .14]]);
const sndNudge = () => beep([[120, .1, 'square', .05], [90, .1, 'square', .05], [130, .1, 'square', .05], [80, .18, 'square', .05]]);

// ---------- auth ----------
function viewLogin(params) {
  const err = params.get('err');
  const { google, microsoft, domains } = S.providers;
  $('#app').innerHTML = `
  <div class="auth">
    <section class="auth-hero">
      <div class="row"><img class="logo-img" src="/img/logo-air-everymind.png" alt="AI/R Everymind"><span class="wordmark">Xêg<i>'</i>AI</span></div>
      <div>
        <div class="eyebrow">Rede interna · AI/R Everymind</div>
        <h1>Todo mundo<br>na mesma <span style="color:var(--ac)">colmeia</span>.</h1>
        <p>Timeline, scraps, depoimentos, DMs com tremidinha, comunidades, stories e uma sala de jogos para os dias tranquilos. Feito para o time se conhecer de verdade.</p>
      </div>
      <div class="row" style="align-items:flex-end;justify-content:space-between;gap:24px;flex-wrap:wrap">
        <div class="auth-feats">
          <div><b>💌 Scraps & depoimentos</b>O mural de recados volta, com aprovação.</div>
          <div><b>📳 DM com tremidinha</b>Status, "ouvindo agora" e chamar atenção.</div>
          <div><b>🎭 Posts anônimos</b>Fale o que pensa sem se identificar.</div>
          <div><b>🕵️ Sala de jogos</b>Código Secreto, Quem é Quem e mais.</div>
        </div>
        <div class="grid-motif">${Array.from({ length: 8 }, (_, i) => `<span class="${i === 6 ? 'on' : ''}"></span>`).join('')}</div>
      </div>
    </section>
    <section class="auth-box"><div class="auth-card">
      <div class="eyebrow" id="auth-eb">Entrar</div>
      <h2 id="auth-title">Bem-vindo de volta</h2>
      <a class="btn sso" href="/auth/microsoft">${msIcon()} Entrar com Outlook / Microsoft</a>
      <a class="btn sso" href="/auth/google">${gIcon()} Entrar com Gmail / Google</a>
      ${!google && !microsoft ? '<div class="small muted" style="margin-top:-2px">SSO aparece ativo assim que o administrador cadastrar as chaves. Enquanto isso, use e-mail e senha.</div>' : ''}
      <div class="or">ou com e-mail</div>
      <form id="auth-form" class="col">
        <div class="col hide" id="reg-fields">
          <input name="name" placeholder="Nome completo" autocomplete="name">
          <input name="nickname" placeholder="Apelido (como o time te chama)">
        </div>
        <input name="email" type="email" placeholder="${domains && domains.length ? 'voce@' + esc(domains[0]) : 'seu e-mail'}" required autocomplete="email">
        <input name="password" type="password" placeholder="Senha (mín. 6 caracteres)" required autocomplete="current-password">
        <div class="err" id="auth-err">${esc(err || '')}</div>
        <button class="btn pri" style="justify-content:center;padding:12px" id="auth-submit">Entrar</button>
      </form>
      <p class="small muted center" style="margin-top:16px"><span id="auth-switch-l">Ainda não tem conta?</span> <a href="#" id="auth-switch" style="color:var(--ac);font-weight:700">Criar conta</a></p>
    </div></section>
  </div>`;
  let mode = 'login';
  $('#auth-switch').onclick = e => {
    e.preventDefault(); mode = mode === 'login' ? 'register' : 'login';
    $('#reg-fields').classList.toggle('hide', mode === 'login');
    $('#auth-title').textContent = mode === 'login' ? 'Bem-vindo de volta' : 'Crie sua conta';
    $('#auth-eb').textContent = mode === 'login' ? 'Entrar' : 'Nova conta';
    $('#auth-submit').textContent = mode === 'login' ? 'Entrar' : 'Criar conta';
    $('#auth-switch').textContent = mode === 'login' ? 'Criar conta' : 'Entrar';
    $('#auth-switch-l').textContent = mode === 'login' ? 'Ainda não tem conta?' : 'Já tem conta?';
  };
  $('#auth-form').onsubmit = async e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    try { await api(mode === 'login' ? '/api/auth/login' : '/api/auth/register', { body: f }); await boot(); }
    catch (er) { $('#auth-err').textContent = er.message; }
  };
}
const msIcon = () => `<svg width="18" height="18" viewBox="0 0 21 21"><rect width="10" height="10" fill="#f25022"/><rect x="11" width="10" height="10" fill="#7fba00"/><rect y="11" width="10" height="10" fill="#00a4ef"/><rect x="11" y="11" width="10" height="10" fill="#ffb900"/></svg>`;
const gIcon = () => `<svg width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;

// ---------- shell ----------
// Módulos ocultos (rotas continuam existindo): daily, abelha, apresentacoes
const NAV = [
  ['', '🏠', "Post'AI"], ['pessoas', '👥', "Bisbilhot'AI"], ['mensagens', '💬', "Cham'AI"], ['office', '🏢', 'The Office'], ['eventos', '📅', "Confirm'AI"], ['avisos', '📢', "Avis'AI"], ['comunidades', '🏛️', "Col'AI"],
  ['jogos', '🎮', "Jog'AI"], ['arquivos', '📁', "Arquiv'AI"], ['cadastro', '📋', "Cadastr'AI"],
  ['ranking', '🏆', "Disput'AI"], ['feedback', '💡', "Me Cont'AI"], ['perfil', '👤', "Fuxik'AI"]
];
const offIcon = () => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 3v9"/><path d="M6.3 6.8a8 8 0 1 0 11.4 0"/></svg>`;
function renderShell() {
  if ($('.shell')) return;
  $('#app').innerHTML = `
  <div class="shell">
    <header class="mtop"><button class="btn ghost" data-act="nav-toggle" aria-label="Abrir menu">☰</button><a href="#/" class="wordmark">Xêg<i>'</i>AI</a><span class="row" style="gap:2px"><button class="btn ghost" data-act="notifs" aria-label="Notificações">🔔</button><button class="btn ghost off-btn" data-act="logout" title="Sair da conta" aria-label="Sair da conta">${offIcon()}</button></span></header>
    <div class="nav-bg" data-act="nav-toggle"></div>
    <aside class="side">
      <a class="brand" href="#/"><img class="logo-img" src="/img/logo-air-everymind.png" alt="AI/R Everymind"><span class="wordmark">Xêg<i>'</i>AI</span></a>
      <nav class="nav col" style="gap:2px" id="nav"></nav>
      <div class="me-mini" id="me-mini"></div>
    </aside>
    <main class="main" id="main"></main>
    <aside class="rail" id="rail"></aside>
    <nav class="mtabs" id="mtabs"></nav>
  </div>`;
}
function renderNav() {
  const cur = location.hash.replace(/^#\/?/, '').split('/')[0];
  $('.shell') && $('.shell').classList.remove('nav-open');
  const MT = ['', 'pessoas', 'mensagens', 'jogos', 'perfil'];
  $('#mtabs').innerHTML = NAV.filter(([k]) => MT.includes(k)).map(([k, ic, l]) => `<a href="#/${k}${k === 'perfil' ? '/' + S.me.id : ''}" class="${cur === k ? 'on' : ''}" title="${l}"><span class="ic">${ic}</span><span class="lbl">${l}</span>${k === 'mensagens' && S.unreadDM ? `<span class="badge">${S.unreadDM}</span>` : ''}</a>`).join('');
  $('#nav').innerHTML = NAV.map(([k, ic, l]) => `<a href="#/${k}${k === 'perfil' ? '/' + S.me.id : ''}" class="${cur === k ? 'on' : ''}" title="${l}"><span class="ic">${ic}</span><span class="lbl">${l}</span>${k === 'mensagens' && S.unreadDM ? `<span class="badge">${S.unreadDM}</span>` : ''}${k === 'avisos' && S.unreadNotices ? `<span class="badge">${S.unreadNotices}</span>` : ''}${k === 'office' && S.officeCount ? `<span class="badge" title="pessoas no escritório">${S.officeCount}</span>` : ''}</a>`).join('');
  const m = S.me; const pct = m.next ? Math.round((m.xp - m.floor) / (m.next - m.floor) * 100) : 100;
  $('#me-mini').innerHTML = `<div class="row">${av(m, 38)}<div class="grow"><div style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${display(m)}</div><div class="small muted">${m.handle ? '@' + esc(m.handle) + ' · ' : ''}Nv ${m.level}</div></div><button class="btn ghost off-btn" data-act="logout" title="Sair da conta" aria-label="Sair da conta">${offIcon()}</button></div>
    <div class="xpbar" style="margin-top:10px"><b style="width:${pct}%"></b></div>
    <div class="row small muted" style="justify-content:space-between;margin-top:4px"><span class="mono">${m.xp} XP</span><span class="mono">${m.next ? m.next + ' XP' : 'MAX'}</span></div>
    <div class="row" style="margin-top:8px;justify-content:space-between"><span class="chip">🔥 ${m.streak} dia${m.streak === 1 ? '' : 's'}</span></div>`;
}
function renderRail() {
  const m = S.me; const users = Object.values(S.users).filter(u => u.id !== m.id);
  const on = users.filter(u => u.status !== 'offline').sort((a, b) => a.name.localeCompare(b.name));
  const off = users.filter(u => u.status === 'offline').sort((a, b) => a.name.localeCompare(b.name));
  const unread = (m.notifs || []).filter(n => !n.read).length;
  const month = String(new Date().getMonth() + 1).padStart(2, '0');
  const bdays = Object.values(S.users).filter(u => u.birthday && u.birthday.startsWith(month)).sort((a, b) => a.birthday.localeCompare(b.birthday));
  const dayIdx = Math.floor(Date.now() / 864e5 + m.id.charCodeAt(0)) % FORTUNES.length;
  const c = u => `<div class="contact" data-act="open-dm" data-id="${u.id}">${av(u, 32)}<div class="grow"><div class="nm">${display(u)} <span class="muted small" style="font-weight:400">${u.status !== 'offline' && u.status !== 'online' ? '(' + STATUS[u.status] + ')' : ''}</span></div>${u.listening ? `<div class="sm" style="color:var(--ac)">🎵 ${esc(u.listening)}</div>` : u.statusMsg ? `<div class="sm">${esc(u.statusMsg)}</div>` : ''}</div></div>`;
  $('#rail').innerHTML = `
    <div class="card" style="padding:14px">
      <div class="row">${av(m, 44)}<div class="grow"><div style="font-weight:700">${esc(m.name)}</div>
        <select id="st-sel" style="padding:3px 6px;font-size:12px;width:auto;margin-top:2px">${['online', 'away', 'busy', 'invisible'].map(s => `<option value="${s}" ${m.statusPref === s ? 'selected' : ''}>${STATUS[s]}</option>`).join('')}</select></div>
        <button class="btn ghost sm" data-act="notifs" title="Notificações" style="position:relative;font-size:18px">🔔${unread ? `<span class="chip ac" style="position:absolute;top:-4px;right:-6px;padding:1px 5px">${unread}</span>` : ''}</button></div>
      <input id="st-msg" placeholder="<Digite uma mensagem pessoal>" value="${esc(m.statusMsg)}" style="margin-top:10px;padding:7px 10px;font-size:13px;font-style:italic">
      <input id="st-music" placeholder="🎵 Ouvindo agora..." value="${esc(m.listening)}" style="margin-top:6px;padding:7px 10px;font-size:13px">
    </div>
    <div>
      <div class="group-h"><span>Disponíveis</span><span>${on.length}</span></div>
      <div class="contacts">${on.map(c).join('') || '<div class="small muted" style="padding:4px 8px">Ninguém online agora.</div>'}</div>
      <div class="group-h"><span>Offline</span><span>${off.length}</span></div>
      <div class="contacts" style="opacity:.6">${off.slice(0, 30).map(c).join('')}</div>
    </div>
    ${bdays.length ? `<div class="card"><h3>🎂 Aniversariantes do mês</h3>${bdays.map(u => `<a class="row" href="#/perfil/${u.id}" style="margin-top:6px">${av(u, 28, false)}<span class="grow">${display(u)}</span><span class="mono small muted">${u.birthday.slice(3)}/${u.birthday.slice(0, 2)}</span></a>`).join('')}</div>` : ''}
    <div class="card"><h3>🥠 Sorte do dia</h3><div class="fortune">${FORTUNES[dayIdx]}</div></div>
    <div class="card" id="trending"><h3># Em alta</h3><div class="small muted">Carregando…</div></div>
    <div class="card"><h3>🎯 Missões da semana</h3>${(m.missions || []).slice(0, 4).map(x => `<div class="mission ${x.done ? 'done' : ''}"><div class="row small"><span class="lbl grow">${esc(x.label)}</span><span class="mono muted">${x.progress}/${x.goal}</span></div><div class="xpbar"><b style="width:${x.progress / x.goal * 100}%"></b></div></div>`).join('')}<a href="#/ranking" class="small" style="color:var(--ac)">Ver todas →</a></div>`;
  const save = async body => { S.me = await api('/api/me', { method: 'PUT', body }); };
  $('#st-sel').onchange = e => save({ status: e.target.value });
  $('#st-msg').onchange = e => save({ statusMsg: e.target.value });
  $('#st-music').onchange = e => save({ listening: e.target.value });
  api('/api/trending').then(t => { const el = $('#trending'); if (el) el.innerHTML = `<h3># Em alta</h3>${t.length ? t.map(x => `<div class="row small" style="margin-top:4px"><span class="tag grow" data-act="tag" data-tag="${esc(x.tag.slice(1))}" style="color:var(--ac);cursor:pointer">${esc(x.tag)}</span><span class="mono muted">${x.n}</span></div>`).join('') : '<div class="small muted">Use #hashtags nos posts.</div>'}`; });
}
let railTimer;
const refreshRail = () => { clearTimeout(railTimer); railTimer = setTimeout(() => { if ($('#rail')) renderRail(); }, 150); };

// ---------- router ----------
async function router() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [pathPart, query] = raw.split('?'); const parts = pathPart.split('/'); const params = new URLSearchParams(query || '');
  if (parts[0] === 'login') { if (S.socket) { S.socket.disconnect(); S.socket = null; } S.me = null; return viewLogin(params); }
  if (!S.me) return boot();
  if (S.room && parts[0] !== 'jogo') { S.socket.emit('game:leave', { id: S.room }); S.room = null; }
  if (S.me && !S.me.onboarded && parts[0] !== 'editar') { location.hash = '#/editar'; return; }
  if (parts[0] === 'perfil' && parts[1] && parts[1].startsWith('@')) {
    try { const r = await api('/api/users/by-handle/' + encodeURIComponent(parts[1].slice(1))); location.replace('#/perfil/' + r.id); } catch { toast('⚠️ Ninguém com esse @.'); location.hash = '#/pessoas'; }
    return;
  }
  renderShell(); renderNav();
  const main = $('#main'); main.innerHTML = ''; window.scrollTo(0, 0);
  main.classList.toggle('wide', ['jogo', 'office'].includes(parts[0]));
  main.classList.toggle('office-main', parts[0] === 'office');
  $('.shell').classList.toggle('no-rail', ['jogo', 'office'].includes(parts[0]));
  const V = { '': viewFeed, perfil: viewProfile, editar: viewEdit, pessoas: viewPeople, mensagens: viewDM, comunidades: viewCommunities, comunidade: viewCommunity, jogos: viewGames, jogo: viewRoom, ranking: viewRanking, arquivos: viewFiles, cadastro: viewCadastro, apresentacoes: viewDecks, feedback: viewFeedback, eventos: viewEvents, daily: viewDaily, avisos: viewNotices, abelha: viewAssistant, office: viewOffice };
  (V[parts[0]] || viewFeed)(main, parts.slice(1), params);
}

// ---------- Timeline ----------
async function viewFeed(main) {
  main.innerHTML = `
    <div class="page-h"><div><div class="eyebrow">Post'AI</div><h1>O que rola no time</h1></div></div>
    <div id="feed-top" class="col" style="gap:10px;margin-bottom:12px"></div>
    <div class="stories" id="stories"></div>
    <div class="card composer">
      <div class="row" style="align-items:flex-start">${av(S.me, 42, false)}<textarea id="c-text" class="grow" placeholder="No que você está pensando, ${display(S.me)}? Use #hashtags e @menções"></textarea></div>
      <div class="previews" id="c-prev"></div>
      <div class="tools">
        <label class="btn ghost sm" title="Foto ou vídeo">📷 Mídia<input type="file" id="c-file" accept="image/*,video/*" multiple hidden></label>
        <span style="position:relative"><button class="btn ghost sm" data-act="emo" data-target="#c-text">😊 Emoticons</button></span>
        <button class="btn ghost sm" data-act="kudos">🙌 Dar um Valeu</button>
        <button class="btn ghost sm" data-act="poll-new">📊 Enquete</button>
        <button class="btn ghost sm" data-act="event-new">📅 Evento</button>
        <span class="toggle" id="c-anon" title="Seu nome não é gravado">🎭 Anônimo</span>
        <span class="grow"></span>
        <button class="btn pri" id="c-send">Publicar</button>
      </div>
    </div>
    <div class="feed-tabs" id="feed-tabs"></div>
    <div id="feed"></div>
    <div class="center" style="margin:16px"><button class="btn" id="more">Carregar mais</button></div>`;
  loadStories();
  let media = []; let anon = false;
  const prev = () => { $('#c-prev').innerHTML = media.map((m, i) => `<div class="pv">${m.type === 'video' ? `<video src="/media/${m.id}" muted></video>` : `<img src="/media/${m.id}">`}<button data-i="${i}">✕</button></div>`).join(''); $$('#c-prev button').forEach(b => (b.onclick = () => { media.splice(+b.dataset.i, 1); prev(); })); };
  $('#c-file').onchange = async e => {
    const files = e.target.files; if (!files.length) return;
    $('#c-send').disabled = true; $('#c-send').textContent = 'Enviando mídia…';
    try { media = media.concat(await uploadFiles(files)).slice(0, 6); prev(); } catch (er) { toast('⚠️ ' + esc(er.message)); }
    $('#c-send').disabled = false; $('#c-send').textContent = 'Publicar'; e.target.value = '';
  };
  $('#c-anon').onclick = () => { anon = !anon; $('#c-anon').classList.toggle('on', anon); $('#c-send').textContent = anon ? 'Publicar anônimo' : 'Publicar'; };
  $('#c-send').onclick = async () => {
    const text = $('#c-text').value.trim(); if (!text && !media.length) return;
    try {
      const p = await api('/api/posts', { body: { text, media, anon } });
      $('#c-text').value = ''; media = []; prev(); if (anon) $('#c-anon').click();
      if (!S.posts.find(x => x.id === p.id)) { S.posts.unshift(p); $('#feed').insertAdjacentHTML('afterbegin', renderPost(p)); }
      refreshMe();
    } catch (er) { toast('⚠️ ' + esc(er.message)); }
  };
  renderFeedTabs(); loadFeed(true); feedTop();
  $('#more').onclick = () => loadFeed(false);
}
function renderFeedTabs() {
  const t = [['all', 'Tudo'], ['following', '👣 Seguindo'], ['poll', '📊 Enquetes'], ['event', '📅 Eventos'], ['anon', '🎭 Anônimos'], ['kudos', '🙌 Valeus']];
  $('#feed-tabs').innerHTML = t.map(([k, l]) => `<button class="${S.feedFilter === k && !S.tag ? 'on' : ''}" data-act="feed-filter" data-f="${k}">${l}</button>`).join('') + (S.tag ? `<button class="on" data-act="feed-filter" data-f="all">#${esc(S.tag)} ✕</button>` : '');
}
async function loadFeed(reset) {
  if (reset) S.posts = [];
  const q = new URLSearchParams(); if (S.tag) q.set('tag', S.tag); if (S.feedFilter === 'anon') q.set('anon', 1); if (['kudos', 'poll', 'event'].includes(S.feedFilter)) q.set('kind', S.feedFilter); if (S.feedFilter === 'following') q.set('following', 1);
  if (S.posts.length) q.set('before', S.posts[S.posts.length - 1].createdAt);
  const list = await api('/api/posts?' + q);
  S.posts = S.posts.concat(list);
  const feed = $('#feed'); if (!feed) return;
  if (reset) feed.innerHTML = '';
  feed.insertAdjacentHTML('beforeend', list.map(renderPost).join(''));
  if (!S.posts.length) feed.innerHTML = `<div class="empty card" style="margin-top:14px">🐝 Nada por aqui ainda. Seja a primeira pessoa a postar!</div>`;
  $('#more').classList.toggle('hide', list.length < 20);
}
function reactsHtml(p) {
  const r = p.reactions || {};
  return Object.entries(r).map(([e, ids]) => `<button class="react ${ids.includes(S.me.id) ? 'on' : ''}" data-act="react" data-id="${p.id}" data-e="${e}" title="${ids.map(i => S.users[i] ? display(S.users[i]) : '').join(', ')}">${e} ${ids.length}</button>`).join('');
}
function canDelComment(c, p) { return !!(p && c.id && (S.me.admin || c.mine || (c.author && c.author.id === S.me.id) || p.mine || (p.to && p.to.id === S.me.id))); }
function commentHtml(c, p) {
  const del = canDelComment(c, p) ? `<button class="c-del" data-act="del-comment" data-id="${p.id}" data-c="${c.id}" title="Apagar comentário" aria-label="Apagar comentário">🗑️</button>` : '';
  return `<div class="comment" ${c.id ? `data-comment="${c.id}"` : ''}>${c.author ? av(c.author, 30, false) : `<span class="av anon-av" style="width:30px;height:30px;font-size:14px">🎭</span>`}<div><div class="bub"><b style="font-size:13px">${c.author ? `<a href="#/perfil/${c.author.id}">${display(c.author)}</a>` : 'Anônimo'}</b><br>${fmt(c.text)}</div><div class="small muted c-meta">${ago(c.at)}${del}</div></div></div>`;
}
function renderPost(p) {
  const a = p.author; const n = (p.media || []).length; const sys = !a && !p.anon;
  return `<article class="card post ${p.anon ? 'anon' : ''} ${p.kind === 'kudos' ? 'kudos' : ''} ${sys ? 'sys' : ''} ${p.kind || ''}" data-post="${p.id}">
    ${p.kind === 'kudos' && p.to ? `<div class="kudos-banner">🙌 Valeu, <a href="#/perfil/${p.to.id}">${esc(p.to.name)}</a>! ${av(p.to, 28, false)}</div>` : ''}
    <div class="hd">${a ? `<a href="#/perfil/${a.id}">${av(a, 42)}</a>` : `<span class="av anon-av" style="width:42px;height:42px;font-size:20px">${sys ? '🐝' : '🎭'}</span>`}
      <div class="grow"><div class="who">${a ? `<a href="#/perfil/${a.id}">${esc(a.name)}</a> ${a.handle ? `<a class="muted small" style="font-weight:400" href="#/perfil/@${esc(a.handle)}">@${esc(a.handle)}</a>` : ''}` : sys ? "Xêg'AI" : 'Anônimo'}</div>
      <div class="small muted">${a ? `Nv ${a.level} · ${esc(a.title)} · ` : sys ? 'post automático · ' : 'post anônimo · '}${ago(p.createdAt)}${p.kind === 'poll' ? ' · 📊 enquete' : p.kind === 'event' ? ' · 📅 criou um evento' : ''}</div></div>
      ${p.pinned ? '<span class="chip ac">📌 Fixado</span>' : ''}
      ${S.me.admin ? `<button class="btn ghost sm" data-act="pin" data-id="${p.id}" title="${p.pinned ? 'Desafixar' : 'Fixar no topo'}">📌</button>` : ''}
      ${p.mine || S.me.admin ? `<button class="btn ghost sm" data-act="del-post" data-id="${p.id}" title="Apagar">🗑️</button>` : ''}
      ${p.anon && !p.reported ? `<button class="btn ghost sm" data-act="report" data-id="${p.id}" title="Denunciar">🚩</button>` : ''}
    </div>
    ${p.text ? `<div class="body">${p.kind === 'poll' ? `<b>${fmt(p.text)}</b>` : fmt(p.text)}</div>` : ''}
    ${p.kind === 'birthday' && p.to ? `<div class="bday"><a href="#/perfil/${p.to.id}">${av(p.to, 64, false)}</a><a class="btn pri sm" href="#/perfil/${p.to.id}">💌 Mandar scrap</a></div>` : ''}
    ${typeof postExtra === 'function' ? postExtra(p) : ''}
    ${n ? `<div class="media-grid n${n}">${p.media.map(m => m.type === 'video' ? `<video src="/media/${m.id}" controls preload="metadata"></video>` : `<img src="/media/${m.id}" loading="lazy" data-act="lightbox" data-id="${m.id}">`).join('')}</div>` : ''}
    <div class="reacts"><span class="reacts-list" style="display:contents">${reactsHtml(p)}</span>
      <span class="react-pick"><button class="btn ghost sm" data-act="react-pick" data-id="${p.id}">😀 Reagir</button></span>
      <button class="btn ghost sm" data-act="focus-comment" data-id="${p.id}">💬 ${(p.comments || []).length || ''} Comentar</button></div>
    <div class="comments">${(p.comments || []).map(c => commentHtml(c, p)).join('')}
      <form class="comment-form" data-cform="${p.id}">${av(S.me, 30, false)}<input placeholder="Escreva um comentário…"><label class="toggle" title="Comentar anônimo" style="padding:5px 8px"><input type="checkbox" hidden>🎭</label><button class="btn sm">Enviar</button></form></div>
  </article>`;
}
async function loadStories() {
  const el = $('#stories'); if (!el) return;
  const groups = await api('/api/stories'); S.stories = groups;
  const mine = groups.find(g => g.user.id === S.me.id);
  el.innerHTML = `<div class="story" data-act="story-new"><span class="ring seen" style="background:var(--s3)"><span class="av" style="width:58px;height:58px;font-size:26px;border:3px solid var(--bg)">＋</span></span><span>Seu story</span></div>` +
    groups.map((g, i) => `<div class="story" data-act="story-open" data-i="${i}"><span class="ring ${g.items.every(s => s.seen) || g.user.id === S.me.id ? 'seen' : ''}">${av(g.user, 58, false)}</span><span>${g.user.id === S.me.id ? 'Você' : display(g.user)}</span></div>`).join('');
}
function storyNew() {
  let media = null; let bg = '#0C0C0C';
  const bgs = ['#0C0C0C', '#383838', '#FF9900', '#E9E9E9'];
  modal(`<h2>Novo story <span class="chip">some em 24h</span></h2>
    <div class="col"><textarea id="s-text" placeholder="Escreva algo curto…" maxlength="200"></textarea>
    <div class="row">${bgs.map(b => `<button class="bdg" data-bg="${b}" style="background:${b};border-color:${b === bg ? 'var(--ac)' : 'var(--s3)'}"></button>`).join('')}<span class="grow"></span>
    <label class="btn sm">📷 Foto/vídeo<input type="file" id="s-file" accept="image/*,video/*" hidden></label></div>
    <div id="s-prev" class="small muted"></div>
    <div class="row" style="justify-content:flex-end"><button class="btn" data-close>Cancelar</button><button class="btn pri" id="s-go">Publicar story</button></div></div>`, (m, close) => {
    $$('[data-bg]', m).forEach(b => (b.onclick = () => { bg = b.dataset.bg; $$('[data-bg]', m).forEach(x => (x.style.borderColor = x === b ? 'var(--ac)' : 'var(--s3)')); }));
    $('#s-file', m).onchange = async e => { $('#s-prev', m).textContent = 'Enviando…'; try { [media] = await uploadFiles(e.target.files); $('#s-prev', m).textContent = '✅ Mídia anexada'; } catch (er) { $('#s-prev', m).textContent = er.message; } };
    $('#s-go', m).onclick = async () => { try { await api('/api/stories', { body: { text: $('#s-text', m).value, media, bg } }); close(); loadStories(); refreshMe(); } catch (er) { toast(esc(er.message)); } };
  });
}
function storyOpen(gi) {
  const g = S.stories[gi]; if (!g) return; let i = Math.max(0, g.items.findIndex(s => !s.seen)); let timer;
  const close = modal('<div id="sv"></div>', m => { m.style.cssText = 'background:none;border:none;padding:0;width:auto'; });
  const show = () => {
    clearTimeout(timer); const s = g.items[i]; const el = $('#sv'); if (!el) return;
    if (!s) { close(); if (S.stories[gi + 1]) storyOpen(gi + 1); else loadStories(); return; }
    api(`/api/stories/${s.id}/view`, { body: {} }).catch(() => { });
    const light = ['#FF9900', '#E9E9E9'].includes(s.bg);
    el.innerHTML = `<div class="story-view" style="background:${esc(s.bg)};color:${light ? '#0C0C0C' : '#fff'}">
      <div class="bars">${g.items.map((_, k) => `<i><b style="width:${k < i ? 100 : 0}%"></b></i>`).join('')}</div>
      <div class="who">${av(g.user, 30, false)} ${display(g.user)} <span class="small" style="opacity:.7;font-weight:400">${ago(s.createdAt)}</span></div>
      ${s.media ? (s.media.type === 'video' ? `<video src="/media/${s.media.id}" autoplay playsinline></video>` : `<img src="/media/${s.media.id}">`) : ''}
      ${s.text ? `<div class="txt">${esc(s.text)}</div>` : ''}
      ${s.views != null ? `<div style="position:absolute;bottom:12px;left:12px" class="chip">👁 ${s.views}</div>` : ''}</div>`;
    const bar = $$('.bars b', el)[i]; requestAnimationFrame(() => { bar.style.transition = 'width 5s linear'; bar.style.width = '100%'; });
    el.onclick = () => { i++; show(); }; timer = setTimeout(() => { i++; show(); }, 5000);
  };
  show();
}
function kudosModal(preset) {
  const users = Object.values(S.users).filter(u => u.id !== S.me.id).sort((a, b) => a.name.localeCompare(b.name));
  modal(`<h2>🙌 Dar um Valeu</h2><p class="muted small">Reconheça publicamente quem te ajudou. A pessoa ganha +10 XP.</p>
    <div class="col"><select id="k-to"><option value="">Para quem?</option>${users.map(u => `<option value="${u.id}" ${preset === u.id ? 'selected' : ''}>${esc(u.name)}${u.nickname ? ' (' + esc(u.nickname) + ')' : ''}</option>`).join('')}</select>
    <textarea id="k-text" placeholder="Valeu por… (ex.: me salvar naquela query de sexta 🙏)"></textarea>
    <div class="row" style="justify-content:flex-end"><button class="btn" data-close>Cancelar</button><button class="btn pri" id="k-go">Enviar Valeu</button></div></div>`, (m, close) => {
    $('#k-go', m).onclick = async () => {
      try { const p = await api('/api/posts', { body: { kind: 'kudos', toId: $('#k-to', m).value, text: $('#k-text', m).value } }); close(); toast('🙌 Valeu enviado!', { ac: true }); if ($('#feed')) { S.posts.unshift(p); $('#feed').insertAdjacentHTML('afterbegin', renderPost(p)); } refreshMe(); }
      catch (er) { toast('⚠️ ' + esc(er.message)); }
    };
  });
}

// ---------- Perfil ----------
async function viewProfile(main, [uid]) {
  uid = uid || S.me.id; const isMe = uid === S.me.id;
  const d = await api('/api/users/' + uid); const u = d.user;
  const rIcons = (k, val, ic) => `<span class="icons">${[1, 2, 3].map(n => isMe ? `<span class="${n <= Math.round(val) ? '' : 'off'}">${ic}</span>` : `<button data-act="rate" data-k="${k}" data-v="${n}" class="${n <= ((d.myRating || {})[k] || 0) ? '' : 'off'}">${ic}</button>`).join('')}</span>`;
  const allBadges = S.meta.badges;
  const tabsDef = [['scraps', `💌 Scraps (${d.scraps.length})`], ['depo', `💬 Depoimentos (${d.testimonials.filter(t => t.approved).length})`], ['asks', `❓ Perguntas anônimas`], ['posts', '📝 Posts']];
  main.innerHTML = `
  <div class="profile">
    <div class="col" style="gap:12px">
      ${avSrc(u) ? `<img class="pic" src="${esc(avSrc(u))}">` : `<div class="pic">${esc(initials(u))}</div>`}
      ${isMe ? `<a class="btn" href="#/editar" style="justify-content:center">✏️ Editar perfil</a><button class="btn ghost" data-act="logout" style="justify-content:center">${offIcon()} Sair da conta</button>` : `
        <button class="btn pri" data-act="open-dm" data-id="${u.id}" style="justify-content:center">💬 Mandar mensagem</button>
        <button class="btn ${d.isFollowing ? '' : 'pri'}" data-act="follow" data-id="${u.id}" style="justify-content:center">${d.isFollowing ? '✓ Seguindo' : (d.followsMe ? '👣 Seguir de volta' : '👣 Seguir')}</button>
        <div class="row"><button class="btn grow" data-act="fan" data-id="${u.id}" style="justify-content:center">${d.isFan ? '★ Você é fã' : '☆ Virar fã'}</button><button class="btn" data-act="poke" data-id="${u.id}" title="Cutucar">👉</button><button class="btn" data-act="kudos" data-id="${u.id}" title="Dar Valeu">🙌</button></div>`}
      <div class="card"><div class="stat-row"><button class="stat linkish" data-act="follows" data-id="${u.id}" data-tab="followers"><b id="fw-count">${d.followers}</b><span>Seguidores</span></button><button class="stat linkish" data-act="follows" data-id="${u.id}" data-tab="following"><b>${d.followingCount}</b><span>Seguindo</span></button></div><div class="stat-row" style="margin-top:10px"><div class="stat"><b>${u.fansCount}</b><span>Fãs</span></div><div class="stat"><b>${d.visits}</b><span>Visitas</span></div><div class="stat"><b>${u.xp}</b><span>XP</span></div></div></div>
      <div class="card rating"><h3 style="margin:0">Avaliações ${d.ratings.count ? `<span class="muted small">(${d.ratings.count})</span>` : ''}</h3>
        <div class="r"><span>Confiável</span>${rIcons('trust', d.ratings.trust, '🛡️')}</div>
        <div class="r"><span>Gente boa</span>${rIcons('cool', d.ratings.cool, '😎')}</div>
        <div class="r"><span>Parceiro de projeto</span>${rIcons('partner', d.ratings.partner, '🤝')}</div>
        ${isMe ? '' : '<div class="small muted">Clique para avaliar. Só a média aparece.</div>'}</div>
      <div class="card"><h3>Conquistas</h3><div class="badges">${allBadges.map(b => `<span class="bdg ${u.badges.includes(b.id) ? '' : 'off'}" title="${esc(b.name)} — ${esc(b.desc)}">${b.icon}</span>`).join('')}</div></div>
      <div class="card"><h3>Fãs (${d.fans.length})</h3>${d.fans.length ? `<div class="fan-grid">${d.fans.slice(0, 9).map(f => `<a href="#/perfil/${f.id}">${av(f, 48, false)}${display(f)}</a>`).join('')}</div>` : '<div class="small muted">Nenhum fã ainda.</div>'}</div>
      <div class="card"><h3>Comunidades (${d.communities.length})</h3>${d.communities.map(c => `<a class="row small" href="#/comunidade/${c.id}" style="margin-top:6px"><span class="bdg" style="width:30px;height:30px;font-size:16px">${esc(c.icon)}</span><span class="grow">${esc(c.name)}</span></a>`).join('') || '<div class="small muted">Nenhuma.</div>'}</div>
      ${isMe ? `<div class="card"><h3>👀 Quem visitou seu perfil</h3>${(S.me.visitors || []).map(v => `<a class="row small" href="#/perfil/${v.user.id}" style="margin-top:6px">${av(v.user, 28, false)}<span class="grow">${display(v.user)}</span><span class="muted">${ago(v.at)}</span></a>`).join('') || '<div class="small muted">Ninguém ainda. Mande scraps para atrair visitas!</div>'}</div>` : ''}
    </div>
    <div class="col" style="gap:0">
      <div class="card">
        <div class="eyebrow">Nv ${u.level} · ${esc(u.title)}</div>
        <h2>${esc(u.name)} ${u.nickname ? `<span class="muted" style="font-weight:400;font-size:18px">“${esc(u.nickname)}”</span>` : ''}</h2>
        ${u.handle ? `<div class="handle-line">@${esc(u.handle)}${!isMe && d.followsMe ? ' <span class="chip">segue você</span>' : ''}</div>` : ''}
        <div class="row small muted wrap"><span class="row" style="gap:6px"><i class="dot ${u.status === 'invisible' ? 'offline' : u.status}" style="position:static;display:inline-block;width:9px;height:9px;border-radius:50%;border:none"></i>${STATUS[u.status] || 'Offline'}</span>${u.squad ? `<span>· ${esc(u.squad)}</span>` : ''}${u.role ? `<span>· ${esc(u.role)}</span>` : ''}${u.city ? `<span>· 📍 ${esc(u.city)}</span>` : ''}${u.birthday ? `<span>· 🎂 ${u.birthday.slice(3)}/${u.birthday.slice(0, 2)}</span>` : ''}</div>
        ${u.statusMsg ? `<div class="msn-status" style="margin-top:8px">“${esc(u.statusMsg)}”</div>` : ''}
        ${u.listening ? `<div class="listening" style="margin-top:4px">🎵 Ouvindo agora: ${esc(u.listening)}</div>` : ''}
        ${u.bio ? `<div class="sep"></div><div style="white-space:pre-wrap">${esc(u.bio)}</div>` : ''}
        ${u.funFacts.length ? `<div class="sep"></div><div class="eyebrow" style="margin-bottom:6px">Sobre mim</div>${u.funFacts.map(f => `<div class="small" style="margin-top:4px">▸ ${esc(f)}</div>`).join('')}` : ''}
        ${u.song ? `<div class="sep"></div><div class="small">🎶 Música do perfil: <b>${esc(u.song)}</b></div>` : ''}
      </div>
      <div class="tabs" id="p-tabs">${tabsDef.map(([k, l], i) => `<button data-tab="${k}" class="${i === 0 ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div id="p-body"></div>
    </div>
  </div>`;
  const body = $('#p-body');
  const tabs = {
    scraps: () => {
      body.innerHTML = `<div class="card"><form id="scrap-f" class="col"><textarea placeholder="Deixe um scrap para ${display(u)}… 💌" maxlength="1000"></textarea><div class="row" style="justify-content:space-between"><span style="position:relative"><button type="button" class="btn ghost sm" data-act="emo" data-target="#scrap-f textarea">😊</button></span><button class="btn pri">Enviar scrap</button></div></form></div>
        <div class="card" style="margin-top:12px" id="scrap-list">${d.scraps.map(scrapHtml).join('') || '<div class="empty">Nenhum scrap ainda. Seja o primeiro!</div>'}</div>`;
      $('#scrap-f').onsubmit = async e => { e.preventDefault(); const t = $('textarea', e.target); if (!t.value.trim()) return; const s = await api(`/api/users/${u.id}/scraps`, { body: { text: t.value } }); d.scraps.unshift(s); t.value = ''; tabs.scraps(); refreshMe(); };
    },
    depo: () => {
      const list = d.testimonials;
      body.innerHTML = `${!isMe ? `<div class="card"><form id="depo-f" class="col"><textarea placeholder="Escreva um depoimento sobre ${display(u)}. Ele só aparece depois que a pessoa aprovar."></textarea><div class="row" style="justify-content:flex-end"><button class="btn pri">Enviar depoimento</button></div></form></div>` : ''}
        <div class="card" style="margin-top:12px">${list.map(t => `<div class="scrap">${av(t.from, 40, false)}<div class="grow"><div class="row small"><a href="#/perfil/${t.from.id}"><b>${esc(t.from.name)}</b></a><span class="muted">${ago(t.createdAt)}</span>${!t.approved ? '<span class="chip">aguardando aprovação</span>' : ''}</div><div class="txt" style="margin-top:4px">${esc(t.text)}</div>
          ${isMe ? `<div class="row" style="margin-top:6px">${!t.approved ? `<button class="btn pri sm" data-act="depo-ok" data-id="${t.id}">Aprovar</button>` : ''}<button class="btn ghost sm" data-act="depo-del" data-id="${t.id}">Remover</button></div>` : ''}</div></div>`).join('') || '<div class="empty">Nenhum depoimento ainda.</div>'}</div>`;
      const f = $('#depo-f'); if (f) f.onsubmit = async e => { e.preventDefault(); const t = $('textarea', e.target); if (!t.value.trim()) return; await api(`/api/users/${u.id}/testimonials`, { body: { text: t.value } }); toast('💬 Depoimento enviado! Aparece quando for aprovado.'); viewProfile(main, [uid]); };
    },
    asks: () => {
      body.innerHTML = `${!isMe ? `<div class="card"><form id="ask-f" class="col"><textarea placeholder="Pergunte qualquer coisa para ${display(u)}. Ninguém fica sabendo que foi você. 🤫" maxlength="500"></textarea><div class="row" style="justify-content:space-between"><span class="small muted">🔒 O autor da pergunta não é gravado.</span><button class="btn pri">Perguntar anonimamente</button></div></form></div>` : '<div class="card small muted">Perguntas anônimas que você recebeu. Só as respondidas ficam públicas.</div>'}
        <div class="col" style="margin-top:12px">${d.asks.map(a => `<div class="card"><div class="row small muted">🎭 Anônimo · ${ago(a.createdAt)}</div><div style="font-weight:700;margin:6px 0">${esc(a.text)}</div>
          ${a.answer ? `<div class="row" style="align-items:flex-start">${av(u, 28, false)}<div class="comment"><div class="bub">${esc(a.answer)}</div></div></div>` : ''}
          ${isMe ? `<form class="row" data-askf="${a.id}" style="margin-top:8px"><input placeholder="${a.answer ? 'Editar resposta' : 'Responder…'}" value="${esc(a.answer)}"><button class="btn pri sm">Responder</button><button type="button" class="btn ghost sm" data-act="ask-del" data-id="${a.id}">🗑️</button></form>` : ''}</div>`).join('') || '<div class="empty card">Nenhuma pergunta respondida ainda.</div>'}</div>`;
      const f = $('#ask-f'); if (f) f.onsubmit = async e => { e.preventDefault(); const t = $('textarea', e.target); if (!t.value.trim()) return; await api(`/api/users/${u.id}/asks`, { body: { text: t.value } }); t.value = ''; toast('🤫 Pergunta enviada anonimamente!'); };
      $$('[data-askf]').forEach(f => (f.onsubmit = async e => { e.preventDefault(); await api(`/api/asks/${f.dataset.askf}/answer`, { body: { answer: $('input', f).value } }); viewProfile(main, [uid]).then(() => $('[data-tab=asks]').click()); refreshMe(); }));
    },
    posts: async () => {
      const posts = await api('/api/posts?author=' + u.id); S.posts = posts;
      body.innerHTML = posts.map(renderPost).join('') || '<div class="empty card">Nenhum post ainda.</div>';
    }
  };
  $$('#p-tabs button').forEach(b => (b.onclick = () => { $$('#p-tabs button').forEach(x => x.classList.toggle('on', x === b)); tabs[b.dataset.tab](); }));
  tabs.scraps();
  main.dataset.profile = uid;
}
function scrapHtml(s) {
  return `<div class="scrap">${av(s.from, 40, false)}<div class="grow"><div class="row small"><a href="#/perfil/${s.from.id}"><b>${esc(s.from.name)}</b></a><span class="muted">${ago(s.createdAt)}</span><span class="grow"></span>${s.from.id === S.me.id || s.toId === S.me.id ? `<button class="btn ghost sm" data-act="scrap-del" data-id="${s.id}">🗑️</button>` : ''}${s.from.id !== S.me.id ? `<a class="btn ghost sm" href="#/perfil/${s.from.id}">↩ responder</a>` : ''}</div><div class="txt" style="margin-top:4px">${fmt(s.text)}</div></div></div>`;
}

// ---------- Editar perfil / onboarding ----------
function viewEdit(main) {
  const m = S.me; const first = !m.onboarded;
  const bd = m.birthday ? `${m.birthday.slice(3)}/${m.birthday.slice(0, 2)}` : '';
  main.innerHTML = `
    <div class="page-h"><div><div class="eyebrow">${first ? 'Bem-vindo à colmeia 🐝' : 'Perfil'}</div><h1>${first ? 'Monte seu perfil' : 'Editar perfil'}</h1></div></div>
    ${first ? '<div class="card" style="border-color:var(--ac);margin-bottom:14px">Capricha: foto, apelido e 3 fatos sobre você ajudam o time a te conhecer (e alimentam o jogo <b>Quem é Quem?</b>). Ganha XP ao completar.</div>' : ''}
    <form id="edit-f" class="card col" style="gap:14px">
      <div class="row" style="gap:16px"><div id="ed-av">${av(m, 96, false)}</div><div class="col" style="gap:6px"><label class="btn">📷 Enviar foto<input type="file" id="ed-file" accept="image/*" hidden></label><span class="small muted">PNG, JPG, GIF ou WEBP</span></div></div>
      <div class="row wrap" style="align-items:flex-start"><label class="grow col" style="gap:4px"><span class="eyebrow">Nome</span><input name="name" value="${esc(m.name)}" required></label><label class="grow col" style="gap:4px"><span class="eyebrow">Apelido</span><input name="nickname" value="${esc(m.nickname)}" placeholder="Como te chamam"></label></div>
      <label class="col" style="gap:4px"><span class="eyebrow">Seu @ (identidade única na plataforma)</span><div class="handle-in"><span>@</span><input name="handle" id="ed-handle" value="${esc(m.handle || '')}" maxlength="20" autocomplete="off" placeholder="seu.apelido"></div><span class="small muted" id="ed-handle-msg">3 a 20 caracteres: letras minúsculas, números, ponto ou _.</span></label>
      <div class="row wrap" style="align-items:flex-start"><label class="grow col" style="gap:4px"><span class="eyebrow">Squad / Time</span><input name="squad" value="${esc(m.squad)}" placeholder="Ex.: CRM, Data, Growth"></label><label class="grow col" style="gap:4px"><span class="eyebrow">Cargo</span><input name="role" value="${esc(m.role)}"></label></div>
      <div class="row wrap" style="align-items:flex-start"><label class="grow col" style="gap:4px"><span class="eyebrow">Cidade</span><input name="city" value="${esc(m.city)}"></label><label class="grow col" style="gap:4px"><span class="eyebrow">Aniversário (dd/mm)</span><input name="bday" value="${bd}" placeholder="25/12" maxlength="5"></label></div>
      <label class="col" style="gap:4px"><span class="eyebrow">Quem sou eu</span><textarea name="bio" maxlength="400" placeholder="Conte um pouco sobre você…">${esc(m.bio)}</textarea></label>
      <div class="col" style="gap:6px"><span class="eyebrow">3 fatos sobre mim</span>${[0, 1, 2].map(i => `<input name="ff${i}" value="${esc((m.funFacts || [])[i] || '')}" placeholder="${['Ex.: Já morei no Japão', 'Ex.: Toco bateria nas horas vagas', 'Ex.: Tenho 3 gatos chamados Byte, Bit e Pixel'][i]}">`).join('')}</div>
      <label class="col" style="gap:4px"><span class="eyebrow">Música do perfil</span><input name="song" value="${esc(m.song)}" placeholder="Artista — Música"></label>
      <div class="row" style="justify-content:flex-end">${first ? '' : '<a class="btn" href="#/perfil/' + m.id + '">Cancelar</a>'}<button class="btn pri">${first ? 'Entrar na colmeia →' : 'Salvar'}</button></div>
    </form>`;
  $('#ed-file').onchange = async e => {
    const fd = new FormData(); fd.append('file', e.target.files[0]);
    try { S.me = await api('/api/me/avatar', { body: fd }); $('#ed-av').innerHTML = av(S.me, 96, false); renderNav(); } catch (er) { toast('⚠️ ' + esc(er.message)); }
  };
  let hOk = true, hT;
  $('#ed-handle').oninput = e => {
    const el = e.target; el.value = el.value.toLowerCase().replace(/[^a-z0-9._]/g, ''); clearTimeout(hT);
    const msg = $('#ed-handle-msg');
    if (el.value === (m.handle || '')) { hOk = true; msg.textContent = 'Esse é o seu @ atual.'; msg.style.color = ''; return; }
    hT = setTimeout(async () => { const r = await api('/api/handle/check?h=' + encodeURIComponent(el.value)); hOk = r.ok; msg.innerHTML = r.ok ? '✅ Disponível' : `⚠️ ${esc(r.error)} Sugestão: <a href="#" id="ed-sug">@${esc(r.suggestion)}</a>`; msg.style.color = r.ok ? '#7fd17f' : 'var(--ac)'; const sg = $('#ed-sug'); if (sg) sg.onclick = ev => { ev.preventDefault(); el.value = r.suggestion; el.oninput({ target: el }); }; }, 300);
  };
  $('#edit-f').onsubmit = async e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    if (f.handle !== (m.handle || '')) { if (!hOk) return toast('⚠️ Escolha um @ disponível.'); try { await api('/api/me/handle', { method: 'PUT', body: { handle: f.handle } }); } catch (er) { return toast('⚠️ ' + esc(er.message)); } }
    const [dd, mm] = (f.bday || '').split('/');
    const body = { name: f.name, nickname: f.nickname, squad: f.squad, role: f.role, city: f.city, bio: f.bio, song: f.song, funFacts: [f.ff0, f.ff1, f.ff2], birthday: dd && mm ? `${mm.padStart(2, '0')}-${dd.padStart(2, '0')}` : '', onboarded: true };
    try { S.me = await api('/api/me', { method: 'PUT', body }); toast('✅ Perfil salvo!'); location.hash = first ? '#/' : '#/perfil/' + S.me.id; } catch (er) { toast('⚠️ ' + esc(er.message)); }
  };
}

// ---------- Pessoas ----------
function viewPeople(main) {
  const squads = [...new Set(Object.values(S.users).map(u => u.squad).filter(Boolean))].sort();
  main.innerHTML = `<div class="page-h"><div><div class="eyebrow">Bisbilhot'AI</div><h1>Pessoas do time</h1></div><span class="chip">${Object.keys(S.users).length} na colmeia</span></div>
    <div class="row" style="margin-bottom:14px"><input id="pp-q" placeholder="Buscar por @, nome, apelido, squad, cargo…" class="grow"><select id="pp-sq" style="width:auto"><option value="">Todos os squads</option>${squads.map(s => `<option>${esc(s)}</option>`).join('')}</select></div>
    <div class="people" id="pp-list"></div>`;
  const draw = () => {
    const q = $('#pp-q').value.toLowerCase(); const sq = $('#pp-sq').value;
    const list = Object.values(S.users).filter(u => (!sq || u.squad === sq) && [u.name, u.nickname, '@' + (u.handle || ''), u.squad, u.role, u.bio].join(' ').toLowerCase().includes(q.trim()))
      .sort((a, b) => (a.status === 'offline') - (b.status === 'offline') || a.name.localeCompare(b.name));
    $('#pp-list').innerHTML = list.map(u => `<div class="card person"><a href="#/perfil/${u.id}">${av(u, 72)}</a><div><a href="#/perfil/${u.id}" class="nm">${esc(u.name)}</a>${u.handle ? `<div class="small" style="color:var(--ac)">@${esc(u.handle)}</div>` : ''}${u.nickname ? `<div class="small muted">“${esc(u.nickname)}”</div>` : ''}</div>
      <div class="small muted">${[u.squad, u.role].filter(Boolean).map(esc).join(' · ') || '&nbsp;'}</div>${u.statusMsg ? `<div class="small msn-status">${esc(u.statusMsg)}</div>` : ''}
      <div class="row"><span class="chip">Nv ${u.level}</span><span class="chip">⭐ ${u.fansCount}</span></div>
      ${u.id !== S.me.id ? `<div class="row"><button class="btn sm ${(S.me.following || []).includes(u.id) ? '' : 'pri'}" data-act="follow" data-id="${u.id}">${(S.me.following || []).includes(u.id) ? '✓ Seguindo' : '👣 Seguir'}</button><button class="btn sm" data-act="open-dm" data-id="${u.id}">💬 DM</button><button class="btn sm" data-act="poke" data-id="${u.id}">👉 Cutucar</button></div>` : '<span class="chip ac">Você</span>'}</div>`).join('') || '<div class="empty">Ninguém encontrado.</div>';
  };
  $('#pp-q').oninput = draw; $('#pp-sq').onchange = draw; draw();
}

// ---------- DMs ----------
async function viewDM(main, [uid]) {
  S.dmWith = uid || null;
  main.innerHTML = `<div class="page-h"><div><div class="eyebrow">Cham'AI</div><h1>Conversas</h1></div><button class="btn" data-act="dm-new">✏️ Nova conversa</button></div>
    <div class="dm ${uid ? 'has-open' : ''}"><div class="dm-list" id="dm-list"></div><div class="dm-win" id="dm-win"><div class="empty" style="margin:auto">💬 Escolha uma conversa ou comece uma nova.<br><span class="small">Dica: o botão 📳 chama atenção, igual nos velhos tempos.</span></div></div></div>`;
  await loadConvs();
  if (uid) openConv(uid);
}
async function loadConvs() {
  const convs = await api('/api/conversations'); const el = $('#dm-list'); if (!el) return convs;
  S.unreadDM = convs.reduce((s, c) => s + c.unread, 0); renderNav();
  el.innerHTML = convs.map(c => `<div class="dm-item ${S.dmWith === c.user.id ? 'on' : ''}" data-act="open-dm" data-id="${c.user.id}">${av(c.user, 40)}<div class="grow" style="min-width:0"><div class="row"><b class="grow" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${display(c.user)}</b><span class="small muted">${ago(c.last.at)}</span></div><div class="small muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${c.last.nudge ? '📳 chamou atenção' : c.last.media ? '📷 mídia' : esc(c.last.text)}</div></div>${c.unread ? `<span class="unread">${c.unread}</span>` : ''}</div>`).join('') || '<div class="empty small">Nenhuma conversa ainda.</div>';
  return convs;
}
async function openConv(uid) {
  const u = S.users[uid]; if (!u) return;
  const win = $('#dm-win'); if (!win) return;
  $('.dm').classList.add('has-open');
  win.innerHTML = `<div class="dm-head"><button class="btn ghost sm topbar-m" style="display:none" data-act="dm-back">←</button>${av(u, 42)}<div class="grow"><a href="#/perfil/${u.id}" style="font-weight:700">${esc(u.name)}</a><div class="small muted">${STATUS[u.status]}${u.statusMsg ? ' · ' + esc(u.statusMsg) : ''}${u.listening ? ' · 🎵 ' + esc(u.listening) : ''}</div></div>
    <button class="btn sm" data-act="nudge" data-id="${u.id}" title="Chamar atenção">📳 Chamar atenção</button></div>
    <div class="dm-msgs" id="dm-msgs"></div><div class="typing" id="dm-typing"></div>
    <form class="dm-form" id="dm-f" style="position:relative"><button type="button" class="btn ghost sm" data-act="emo" data-target="#dm-input">😊</button><label class="btn ghost sm">📷<input type="file" id="dm-file" accept="image/*,video/*" hidden></label><input id="dm-input" placeholder="Digite uma mensagem…" autocomplete="off"><button class="btn pri">Enviar</button></form>`;
  if (window.innerWidth <= 820) $('[data-act=dm-back]').style.display = 'inline-flex';
  const msgs = await api('/api/messages/' + uid);
  $('#dm-msgs').innerHTML = msgs.map(msgHtml).join(''); scrollDM();
  loadConvs();
  const send = (payload) => S.socket.emit('dm:send', { to: uid, ...payload }, r => r && r.error && toast(esc(r.error)));
  $('#dm-f').onsubmit = e => { e.preventDefault(); const t = $('#dm-input').value.trim(); if (!t) return; send({ text: t }); $('#dm-input').value = ''; };
  let tt = 0; $('#dm-input').oninput = () => { if (Date.now() - tt > 1500) { tt = Date.now(); S.socket.emit('dm:typing', { to: uid }); } };
  $('#dm-file').onchange = async e => { try { const [m] = await uploadFiles(e.target.files); send({ media: m }); } catch (er) { toast(esc(er.message)); } };
  $('#dm-input').focus();
}
function msgHtml(m) {
  const me = m.fromId === S.me.id;
  if (m.nudge) return `<div class="msg-sys">📳 ${me ? 'Você chamou atenção' : display(S.users[m.fromId]) + ' chamou sua atenção!'} · ${hhmm(m.at)}</div>`;
  return `<div class="msg ${me ? 'me' : ''}">${m.text ? fmt(m.text) : ''}${m.media ? (m.media.type === 'video' ? `<video src="/media/${m.media.id}" controls></video>` : `<img src="/media/${m.media.id}" data-act="lightbox" data-id="${m.media.id}">`) : ''}<div class="t">${hhmm(m.at)}${me ? (m.read ? ' ✓✓' : ' ✓') : ''}</div></div>`;
}
const scrollDM = () => { const el = $('#dm-msgs'); if (el) el.scrollTop = el.scrollHeight; };
function openDM(uid) { if (uid === S.me.id) return; location.hash = '#/mensagens/' + uid; }

// ---------- Comunidades ----------
async function viewCommunities(main) {
  const list = await api('/api/communities');
  main.innerHTML = `<div class="page-h"><div><div class="eyebrow">Col'AI</div><h1>Encontre sua turma</h1></div><button class="btn pri" data-act="comm-new">＋ Criar comunidade</button></div>
    <div class="games-grid">${list.map(c => `<a class="card game-card" href="#/comunidade/${c.id}"><div class="gi">${esc(c.icon)}</div><h3>${esc(c.name)}</h3><div class="small muted">${esc(c.desc) || '&nbsp;'}</div><div class="row" style="margin-top:auto"><span class="chip">👥 ${c.members}</span><span class="chip">💬 ${c.topics} tópicos</span>${c.joined ? '<span class="chip ac">membro</span>' : ''}</div></a>`).join('') || '<div class="empty card">Nenhuma comunidade ainda. Que tal criar "Eu odeio acordar cedo" ou "Viciados em café ☕"?</div>'}</div>`;
}
function commNew() {
  modal(`<h2>Nova comunidade</h2><div class="col"><div class="row"><input id="cm-icon" value="🏛️" style="width:64px;text-align:center;font-size:20px" maxlength="4"><input id="cm-name" placeholder="Nome (ex.: Eu amo SQL às sextas)" class="grow"></div><textarea id="cm-desc" placeholder="Descrição"></textarea>
    <div class="row" style="justify-content:flex-end"><button class="btn" data-close>Cancelar</button><button class="btn pri" id="cm-go">Criar</button></div></div>`, (m, close) => {
    $('#cm-go', m).onclick = async () => { try { const c = await api('/api/communities', { body: { name: $('#cm-name', m).value, desc: $('#cm-desc', m).value, icon: $('#cm-icon', m).value } }); close(); location.hash = '#/comunidade/' + c.id; refreshMe(); } catch (er) { toast(esc(er.message)); } };
  });
}
async function viewCommunity(main, [cid]) {
  const c = await api('/api/communities/' + cid);
  main.innerHTML = `<div class="card row" style="gap:16px;align-items:flex-start"><div class="bdg" style="width:72px;height:72px;font-size:38px">${esc(c.icon)}</div><div class="grow"><div class="eyebrow">Comunidade · criada por ${esc(c.owner ? c.owner.name : '—')}</div><h1 style="margin:4px 0">${esc(c.name)}</h1><div class="muted">${esc(c.desc)}</div>
    <div class="row" style="margin-top:10px">${c.memberList.slice(0, 12).map(u => `<a href="#/perfil/${u.id}" title="${esc(u.name)}">${av(u, 30, false)}</a>`).join('')}<span class="small muted">${c.members.length} membros</span></div></div>
    <button class="btn ${c.joined ? '' : 'pri'}" data-act="comm-join" data-id="${c.id}">${c.joined ? 'Sair' : 'Participar'}</button></div>
    <div class="card" style="margin-top:14px"><h3>Novo tópico no fórum</h3><form id="tp-f" class="col"><input name="title" placeholder="Título do tópico" required><textarea name="text" placeholder="Escreva…"></textarea><div class="row" style="justify-content:flex-end"><button class="btn pri">Criar tópico</button></div></form></div>
    <div class="col" style="margin-top:14px">${c.topics.map(t => `<div class="card"><div class="row">${av(t.author, 36, false)}<div class="grow"><b>${esc(t.title)}</b><div class="small muted">${t.author ? esc(t.author.name) : ''} · ${ago(t.at)} · ${t.replies.length} respostas</div></div></div>${t.text ? `<div style="margin-top:8px;white-space:pre-wrap">${fmt(t.text)}</div>` : ''}
      <div class="comments">${t.replies.map(r => commentHtml({ ...r, at: r.at })).join('')}<form class="comment-form" data-tpr="${t.id}">${av(S.me, 30, false)}<input placeholder="Responder…"><button class="btn sm">Enviar</button></form></div></div>`).join('') || '<div class="empty card">Nenhum tópico ainda.</div>'}</div>`;
  $('#tp-f').onsubmit = async e => { e.preventDefault(); await api(`/api/communities/${cid}/topics`, { body: Object.fromEntries(new FormData(e.target)) }); viewCommunity(main, [cid]); refreshMe(); };
  $$('[data-tpr]').forEach(f => (f.onsubmit = async e => { e.preventDefault(); const v = $('input', f).value.trim(); if (!v) return; await api(`/api/communities/${cid}/topics/${f.dataset.tpr}/replies`, { body: { text: v } }); viewCommunity(main, [cid]); }));
}

// ---------- Jogos ----------
const GAMES = [
  { k: 'codigo', ic: '🕵️', n: 'Código Secreto', d: 'Dois times, 25 palavras. O mestre-espião dá uma dica de uma palavra e um número; os agentes tentam achar as cartas do seu time sem tocar no assassino.', p: '4+ jogadores · tempo real' },
  { k: 'velha', ic: '⭕', n: 'Jogo da Velha', d: 'O clássico 1x1 em tempo real. Desafie um colega no intervalo do café.', p: '2 jogadores · tempo real' },
  { k: 'quem', ic: '🧑‍🤝‍🧑', n: 'Quem é Quem?', d: 'Aparece uma foto ou um fato curioso: adivinhe qual colega é. O jeito mais rápido de aprender o nome de todo mundo.', p: 'solo · 10 rodadas' },
  { k: 'verdades', ic: '🤥', n: 'Duas Verdades e Uma Mentira', d: 'Escreva três fatos sobre você, um deles falso. O time vota em qual é a mentira.', p: 'assíncrono · todo o time' }
];
async function viewGames(main, [sub]) {
  if (sub === 'quem') return viewQuem(main);
  if (sub === 'verdades') return viewTruths(main);
  main.innerHTML = `<div class="page-h"><div><div class="eyebrow">Jog'AI</div><h1>Bora jogar? 🎮</h1></div></div>
    <div class="games-grid">${GAMES.map(g => `<div class="card game-card" data-act="game-pick" data-k="${g.k}"><div class="gi">${g.ic}</div><h3>${g.n}</h3><div class="small muted">${g.d}</div><div style="margin-top:auto"><span class="chip">${g.p}</span></div></div>`).join('')}</div>
    <div class="card" style="margin-top:16px"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Salas abertas</h3><span class="small muted">atualiza ao vivo</span></div><div class="rooms" id="rooms" style="margin-top:10px"></div></div>`;
  S.socket.emit('game:list', null, drawRooms);
}
function drawRooms(list) {
  const el = $('#rooms'); if (!el) return;
  el.innerHTML = list.map(r => `<div class="room"><span style="font-size:22px">${r.kind === 'velha' ? '⭕' : '🕵️'}</span><div class="grow"><b>${esc(r.name)}</b><div class="small muted">${r.kind === 'velha' ? 'Jogo da Velha' : 'Código Secreto'} · ${r.players} jogador${r.players === 1 ? '' : 'es'} · ${r.phase === 'lobby' ? 'aguardando' : r.phase === 'over' ? 'encerrada' : 'em jogo'}</div></div><span class="mono small muted">#${r.id}</span><a class="btn pri sm" href="#/jogo/${r.id}">Entrar</a></div>`).join('') || '<div class="small muted">Nenhuma sala aberta. Crie uma escolhendo um jogo acima.</div>';
}
function gamePick(k) {
  if (k === 'quem' || k === 'verdades') { location.hash = '#/jogos/' + k; return; }
  const g = GAMES.find(x => x.k === k);
  modal(`<h2>${g.ic} Nova sala — ${g.n}</h2><div class="col"><input id="rm-name" placeholder="Nome da sala" value="${k === 'velha' ? 'Desafio de ' : 'Agentes de '}${esc(display(S.me))}"><div class="row" style="justify-content:flex-end"><button class="btn" data-close>Cancelar</button><button class="btn pri" id="rm-go">Criar e entrar</button></div></div>`, (m, close) => {
    $('#rm-go', m).onclick = () => S.socket.emit('game:create', { kind: k, name: $('#rm-name', m).value }, r => { close(); location.hash = '#/jogo/' + r.id; });
  });
}
function viewRoom(main, [rid]) {
  S.room = rid; S.roomState = null;
  main.innerHTML = '<div class="empty">Entrando na sala…</div>';
  S.socket.emit('game:join', { id: rid }, r => { if (r.error) { main.innerHTML = `<div class="empty">${esc(r.error)} <a href="#/jogos" style="color:var(--ac)">Voltar</a></div>`; } });
}
function act(action) { S.socket.emit('game:act', { id: S.room, action }, r => r && r.error && toast('⚠️ ' + esc(r.error))); }
function drawRoom() {
  const r = S.roomState; const main = $('#main'); if (!r || !main) return;
  const share = `<span class="small muted">Convide: <span class="mono">#${r.id}</span> <button class="btn ghost sm" data-act="copy-room">🔗 copiar link</button></span>`;
  if (r.kind === 'velha') return drawVelha(main, r, share);
  const me = r.players[S.me.id] || null; const T = { A: 'Laranja', B: 'Branco' };
  const team = t => { const ps = Object.entries(r.players).filter(([, p]) => p.team === t);
    const spy = ps.find(([, p]) => p.role === 'spy'); const ags = ps.filter(([, p]) => p.role === 'agent');
    return `<div class="cs-team ${t} ${r.turn === t && ['clue', 'guess'].includes(r.phase) ? 'turn' : ''}"><div class="eyebrow">Time ${T[t]}</div><div class="big">${r.phase === 'lobby' ? '—' : (t === 'A' ? r.remainingA : r.remainingB)}</div>
      <div class="small muted" style="margin-top:8px">Mestre-espião</div><div style="font-weight:700">${spy ? '🕶️ ' + esc(spy[1].name) : '<span class="muted">vago</span>'}</div>
      <div class="small muted" style="margin-top:8px">Agentes</div>${ags.map(([, p]) => `<div class="small">🔎 ${esc(p.name)}</div>`).join('') || '<div class="small muted">ninguém</div>'}
      <div class="col" style="gap:6px;margin-top:10px"><button class="btn sm" data-act="cs-join" data-t="${t}" data-r="agent">Entrar como agente</button>${!spy ? `<button class="btn sm" data-act="cs-join" data-t="${t}" data-r="spy">Ser mestre-espião</button>` : ''}</div></div>`; };
  let top = '';
  if (r.phase === 'lobby') top = `Escolham times e um mestre-espião para cada lado`;
  else if (r.phase === 'over') top = `🏆 Time ${T[r.winner]} venceu!`;
  else if (r.phase === 'clue') top = me && me.role === 'spy' && me.team === r.turn ? `Sua vez de dar a dica, mestre-espião` : `Aguardando a dica do time ${T[r.turn]}…`;
  else top = `<span class="cs-clue">${esc(r.clue.word)} · ${r.clue.count}</span><span class="small muted">${me && me.team === r.turn && me.role === 'agent' ? 'Clique nas cartas!' : `Time ${T[r.turn]} chutando`} · ${r.guessesLeft >= 25 ? '∞' : r.guessesLeft} chute(s)</span>`;
  const spyView = me && me.role === 'spy';
  main.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:10px"><a href="#/jogos" class="btn ghost sm">← Jog'AI</a><b>${esc(r.name)}</b>${share}</div>
    <div class="cs-top">${top}</div>
    <div class="cs">${team('A')}
      <div>${r.board.length ? `<div class="cs-board">${r.board.map((c, i) => `<div class="cs-card ${c.revealed ? 'rev ' + c.type : spyView && c.type ? 'hint-' + c.type : ''}" ${!c.revealed ? `data-act="cs-guess" data-i="${i}"` : ''} title="${c.by ? 'revelada por ' + esc(c.by) : ''}"><span>${esc(c.word)}</span></div>`).join('')}</div>` : `<div class="card empty">🕵️ O tabuleiro aparece quando a partida começar.<br><br><button class="btn pri" data-act="cs-start">Iniciar partida</button></div>`}
        <div class="row" style="justify-content:center;margin-top:12px;gap:8px">
          ${r.phase === 'clue' && spyView && me.team === r.turn ? `<form id="clue-f" class="row"><input name="w" placeholder="Dica (1 palavra)" style="width:200px"><select name="n" style="width:80px">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(n => `<option value="${n}">${n === 0 ? '∞' : n}</option>`).join('')}</select><button class="btn pri">Dar dica</button></form>` : ''}
          ${r.phase === 'guess' && me && me.team === r.turn ? `<button class="btn" data-act="cs-end">Encerrar vez</button>` : ''}
          ${r.phase === 'over' ? `<button class="btn pri" data-act="cs-start">Nova partida</button>` : ''}
        </div></div>
      <div class="col">${team('B')}<div class="card"><h3>Registro</h3><div class="cs-log">${r.log.slice().reverse().map(l => `<div>${esc(l.msg)}</div>`).join('') || '—'}</div></div></div>
    </div>`;
  const f = $('#clue-f'); if (f) f.onsubmit = e => { e.preventDefault(); const d = Object.fromEntries(new FormData(f)); act({ type: 'clue', word: d.w, count: d.n }); };
}
function drawVelha(main, r, share) {
  const mySeat = ['X', 'O'].find(s => r.seats[s] && r.seats[s].id === S.me.id);
  const seat = s => r.seats[s] ? `<b>${esc(r.seats[s].name)}</b>` : `<button class="btn sm" data-act="v-sit" data-s="${s}">Sentar como ${s}</button>`;
  const status = r.winner ? (r.winner === 'draw' ? 'Deu velha! 🤝' : `🏆 ${esc(r.seats[r.winner].name)} venceu!`) : !r.seats.X || !r.seats.O ? 'Aguardando jogadores…' : `Vez de ${esc(r.seats[r.turn].name)} (${r.turn})${mySeat === r.turn ? ' — é você!' : ''}`;
  main.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:10px"><a href="#/jogos" class="btn ghost sm">← Jog'AI</a><b>${esc(r.name)}</b>${share}</div>
    <div class="row" style="justify-content:center;gap:24px;margin:16px 0"><span style="color:var(--ac);font-weight:800;font-size:22px">X</span> ${seat('X')} <span class="muted">vs</span> ${seat('O')} <span style="font-weight:800;font-size:22px">O</span></div>
    <div class="cs-top">${status}</div>
    <div class="velha">${r.board.map((v, i) => `<button class="${v || ''} ${r.line && r.line.includes(i) ? 'win' : ''}" data-act="v-move" data-i="${i}">${v || ''}</button>`).join('')}</div>
    <div class="center" style="margin-top:16px">${r.winner ? '<button class="btn pri" data-act="v-reset">Revanche</button>' : ''}</div>`;
}
function viewQuem(main) {
  const others = Object.values(S.users).filter(u => u.id !== S.me.id);
  const pool = others.filter(u => avSrc(u) || (u.funFacts && u.funFacts.length));
  if (others.length < 2 || !pool.length) { main.innerHTML = `<a href="#/jogos" class="btn ghost sm">← Jog'AI</a><div class="empty card" style="margin-top:12px">🧑‍🤝‍🧑 Precisamos de mais colegas com foto ou "3 fatos sobre mim" preenchidos para este jogo. Convide o time!</div>`; return; }
  let round = 0, score = 0; const total = Math.min(10, pool.length * 2);
  const next = () => {
    if (round >= total) {
      api('/api/games/quem', { body: { score: Math.round(score / total * 10) } }).then(refreshMe);
      main.innerHTML = `<a href="#/jogos" class="btn ghost sm">← Jog'AI</a><div class="card center" style="margin-top:12px;padding:40px"><div class="eyebrow">Resultado</div><div style="font-size:64px;font-weight:800;color:var(--ac)">${score}/${total}</div><p>${score === total ? 'Você conhece todo mundo! 🏆' : score > total / 2 ? 'Mandou bem! Mais um pouco e decora a colmeia inteira.' : 'Bora mandar uns scraps e conhecer melhor o time 😉'}</p><button class="btn pri" id="q-again">Jogar de novo</button></div>`;
      $('#q-again').onclick = () => viewQuem(main); return;
    }
    const target = pool[Math.floor(Math.random() * pool.length)];
    const usePhoto = avSrc(target) && (!target.funFacts.length || Math.random() < 0.6);
    const opts = [target, ...others.filter(u => u.id !== target.id).sort(() => Math.random() - 0.5).slice(0, 3)].sort(() => Math.random() - 0.5);
    main.innerHTML = `<div class="row" style="justify-content:space-between"><a href="#/jogos" class="btn ghost sm">← Jog'AI</a><span class="chip">Rodada ${round + 1}/${total} · ${score} acertos</span></div>
      <div class="card center" style="margin-top:12px"><div class="eyebrow">Quem é quem?</div>
      ${usePhoto ? `<img src="${esc(avSrc(target))}" style="width:220px;height:220px;object-fit:cover;border-radius:16px;margin:16px auto">` : `<div style="font-size:22px;font-weight:700;margin:28px 10px">“${esc(target.funFacts[Math.floor(Math.random() * target.funFacts.length)])}”</div>`}
      <div class="quiz-opts">${opts.map(o => `<button data-id="${o.id}">${esc(o.name)}</button>`).join('')}</div></div>`;
    $$('.quiz-opts button').forEach(b => (b.onclick = () => {
      const ok = b.dataset.id === target.id; if (ok) score++;
      $$('.quiz-opts button').forEach(x => { x.disabled = true; x.classList.add(x.dataset.id === target.id ? 'ok' : 'bad'); });
      round++; setTimeout(next, 1100);
    }));
  };
  next();
}
async function viewTruths(main) {
  const list = await api('/api/truths');
  main.innerHTML = `<div class="row" style="justify-content:space-between"><a href="#/jogos" class="btn ghost sm">← Jog'AI</a></div>
    <div class="page-h" style="margin-top:8px"><div><div class="eyebrow">Jogo assíncrono</div><h1>🤥 Duas Verdades e Uma Mentira</h1></div></div>
    <div class="card"><h3>Crie o seu</h3><form id="tr-f" class="col">${[0, 1, 2].map(i => `<label class="row"><input type="radio" name="lie" value="${i}" style="width:auto" ${i === 2 ? 'checked' : ''}><input name="s${i}" placeholder="Frase ${i + 1}" class="grow"></label>`).join('')}<div class="row" style="justify-content:space-between"><span class="small muted">Marque a bolinha da frase que é <b>mentira</b>.</span><button class="btn pri">Publicar</button></div></form></div>
    <div class="col" style="margin-top:14px">${list.map(t => `<div class="card"><div class="row">${av(t.author, 36, false)}<div class="grow"><b>${t.author ? esc(t.author.name) : ''}</b><div class="small muted">${ago(t.createdAt)} · ${t.total} voto(s)</div></div></div>
      ${t.statements.map((s, i) => { const pct = t.tally && t.total ? Math.round(t.tally[i] / t.total * 100) : 0; return `<button class="truth-opt ${t.lie === i ? 'lie' : ''}" ${t.lie == null ? `data-act="truth-vote" data-id="${t.id}" data-i="${i}"` : 'disabled'}>${t.tally ? `<i class="fill" style="width:${pct}%"></i>` : ''}<span class="grow">${esc(s)}</span>${t.lie === i ? '<span class="chip ac">MENTIRA</span>' : ''}${t.myVote === i ? '<span class="chip">seu voto</span>' : ''}${t.tally ? `<span class="mono small">${pct}%</span>` : ''}</button>`; }).join('')}</div>`).join('') || '<div class="empty card">Ninguém criou ainda. Seja o primeiro!</div>'}</div>`;
  $('#tr-f').onsubmit = async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); try { await api('/api/truths', { body: { statements: [f.s0, f.s1, f.s2], lie: f.lie } }); viewTruths(main); refreshMe(); } catch (er) { toast(esc(er.message)); } };
}

// ---------- Ranking ----------
async function viewRanking(main) {
  const lb = await api('/api/leaderboard'); const m = S.me;
  main.innerHTML = `<div class="page-h"><div><div class="eyebrow">Disput'AI</div><h1>Ranking da colmeia</h1></div><span class="chip ac">Você: Nv ${m.level} · ${m.xp} XP</span></div>
    <div class="card"><h3>🎯 Missões da semana</h3><div class="small muted" style="margin-top:-6px;margin-bottom:6px">Renovam toda segunda-feira. Cada missão foi pensada para você interagir com alguém novo.</div>${m.missions.map(x => `<div class="mission ${x.done ? 'done' : ''}"><div class="row"><span class="lbl grow">${x.done ? '✅' : '⬜'} ${esc(x.label)}</span><span class="chip">+${x.xp} XP</span><span class="mono small muted">${x.progress}/${x.goal}</span></div><div class="xpbar"><b style="width:${x.progress / x.goal * 100}%"></b></div></div>`).join('')}</div>
    <div class="row" style="align-items:flex-start;margin-top:14px;gap:14px;flex-wrap:wrap">
      <div class="card grow" style="min-width:300px"><h3>🏆 Top XP</h3>${lb.allTime.map((u, i) => `<a class="lb-row ${i < 3 ? 'top' : ''}" href="#/perfil/${u.id}"><span class="lb-pos">${i + 1}</span>${av(u, 34)}<div class="grow"><b>${esc(u.name)}</b><div class="small muted">Nv ${u.level} · ${esc(u.title)}</div></div><span class="mono">${u.xp} XP</span></a>`).join('')}</div>
      <div class="col" style="flex:0 1 300px;min-width:260px">
        <div class="card"><h3>⭐ Mais fãs</h3>${lb.fans.map(u => `<a class="row small" href="#/perfil/${u.id}" style="margin-top:6px">${av(u, 28, false)}<span class="grow">${esc(u.name)}</span><span class="mono">${u.fansCount}</span></a>`).join('')}</div>
        <div class="card"><h3>🎯 Missões cumpridas (semana)</h3>${lb.missionsWeek.map(x => `<a class="row small" href="#/perfil/${x.user.id}" style="margin-top:6px">${av(x.user, 28, false)}<span class="grow">${esc(x.user.name)}</span><span class="mono">${x.done}/6</span></a>`).join('') || '<div class="small muted">Ninguém ainda.</div>'}</div>
      </div></div>
    <div class="card" style="margin-top:14px"><h3>Conquistas</h3><div class="col" style="gap:8px">${S.meta.badges.map(b => `<div class="row"><span class="bdg ${m.badges.includes(b.id) ? '' : 'off'}">${b.icon}</span><div class="grow"><b>${esc(b.name)}</b><div class="small muted">${esc(b.desc)}</div></div>${m.badges.includes(b.id) ? '<span class="chip ac">desbloqueada</span>' : ''}</div>`).join('')}</div></div>
    <div class="card" style="margin-top:14px"><h3>Níveis</h3><div class="col" style="gap:4px">${S.meta.levels.map(([xp, t], i) => `<div class="row small ${m.level === i + 1 ? '' : 'muted'}"><span class="mono" style="width:60px">Nv ${i + 1}</span><span class="grow" style="${m.level === i + 1 ? 'color:var(--ac);font-weight:700' : ''}">${esc(t)}</span><span class="mono">${xp} XP</span></div>`).join('')}</div></div>`;
}

// ---------- notificações ----------
function notifsModal() {
  const list = S.me.notifs || [];
  modal(`<h2>🔔 Notificações</h2>${list.map(n => `<a class="notif ${n.read ? '' : 'unread'}" href="${n.link || '#/'}" data-close><span class="grow">${esc(n.text)}</span><span class="small muted">${ago(n.at)}</span></a>`).join('') || '<div class="empty">Nada novo.</div>'}<div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn" data-close>Fechar</button></div>`);
  api('/api/me/notifs/read', { body: {} }).then(() => { list.forEach(n => (n.read = true)); refreshRail(); });
}

// ---------- ações (delegação) ----------
const ACTIONS = {
  'nav-toggle': () => $('.shell').classList.toggle('nav-open'),
  logout: async () => { if (!confirm('Sair da sua conta?')) return; await api('/api/auth/logout', { body: {} }).catch(() => {}); if (S.socket) { S.socket.disconnect(); S.socket = null; } S.me = null; location.hash = '#/login'; },
  notifs: notifsModal,
  'open-dm': t => openDM(t.dataset.id),
  'dm-new': () => { const us = Object.values(S.users).filter(u => u.id !== S.me.id).sort((a, b) => a.name.localeCompare(b.name)); modal(`<h2>Nova conversa</h2><input id="nd-q" placeholder="Buscar…"><div id="nd-l" class="contacts" style="margin-top:8px;max-height:50vh;overflow:auto"></div>`, (m, close) => { const draw = () => { const q = $('#nd-q', m).value.toLowerCase(); $('#nd-l', m).innerHTML = us.filter(u => (u.name + u.nickname + ' @' + (u.handle || '')).toLowerCase().includes(q)).map(u => `<div class="contact" data-id="${u.id}">${av(u, 32)}<span class="nm">${esc(u.name)}</span></div>`).join(''); $$('.contact', m).forEach(c => (c.onclick = () => { close(); openDM(c.dataset.id); })); }; $('#nd-q', m).oninput = draw; draw(); }); },
  'dm-back': () => { location.hash = '#/mensagens'; },
  nudge: t => { S.socket.emit('dm:nudge', { to: t.dataset.id }); $('#dm-msgs') && $('#dm-msgs').insertAdjacentHTML('beforeend', msgHtml({ nudge: true, fromId: S.me.id, at: Date.now() })); scrollDM(); },
  poke: async t => { await api(`/api/users/${t.dataset.id}/poke`, { body: {} }); toast('👉 Cutucada enviada!'); refreshMe(); },
  follow: async t => {
    const r = await api(`/api/users/${t.dataset.id}/follow`, { body: {} });
    S.me.following = r.following ? [...(S.me.following || []), t.dataset.id] : (S.me.following || []).filter(x => x !== t.dataset.id);
    t.classList.toggle('pri', !r.following); t.textContent = r.following ? '✓ Seguindo' : '👣 Seguir';
    const c = $('#fw-count'); if (c && $('#main').dataset.profile === t.dataset.id) c.textContent = r.followers;
    toast(r.following ? '👣 Agora você segue essa pessoa' : 'Você deixou de seguir');
  },
  follows: async t => {
    const d = await api(`/api/users/${t.dataset.id}/follows`); let tab = t.dataset.tab;
    modal(`<div class="tabs" id="fl-tabs"><button data-t="followers">Seguidores (${d.followers.length})</button><button data-t="following">Seguindo (${d.following.length})</button></div><div id="fl-l" class="contacts" style="max-height:55vh;overflow:auto;margin-top:8px"></div>`, (m, close) => {
      const draw = () => { $$('#fl-tabs button', m).forEach(b => b.classList.toggle('on', b.dataset.t === tab)); const l = d[tab]; $('#fl-l', m).innerHTML = l.map(u => `<a class="contact" href="#/perfil/${u.id}">${av(u, 34)}<div class="grow"><div class="nm">${esc(u.name)}</div><div class="small muted">${u.handle ? '@' + esc(u.handle) : ''}</div></div></a>`).join('') || `<div class="empty">${tab === 'followers' ? 'Ninguém segue ainda.' : 'Não segue ninguém ainda.'}</div>`; $$('#fl-l a', m).forEach(a => (a.onclick = () => close())); };
      $$('#fl-tabs button', m).forEach(b => (b.onclick = () => { tab = b.dataset.t; draw(); })); draw();
    });
  },
  fan: async t => { const r = await api(`/api/users/${t.dataset.id}/fan`, { body: {} }); t.textContent = r.isFan ? '★ Você é fã' : '☆ Virar fã'; refreshMe(); },
  rate: async t => {
    const uid = $('#main').dataset.profile; const cur = {};
    $$('[data-act=rate]').forEach(b => { if (!b.classList.contains('off')) cur[b.dataset.k] = Math.max(cur[b.dataset.k] || 0, +b.dataset.v); });
    cur[t.dataset.k] = +t.dataset.v; await api(`/api/users/${uid}/rate`, { body: cur });
    $$(`[data-act=rate][data-k=${t.dataset.k}]`).forEach(b => b.classList.toggle('off', +b.dataset.v > +t.dataset.v)); toast('Avaliação salva');
  },
  kudos: t => kudosModal(t.dataset.id),
  'scrap-del': async t => { await api('/api/scraps/' + t.dataset.id, { method: 'DELETE' }); t.closest('.scrap').remove(); },
  'depo-ok': async t => { await api(`/api/testimonials/${t.dataset.id}/approve`, { body: {} }); router(); },
  'depo-del': async t => { await api('/api/testimonials/' + t.dataset.id, { method: 'DELETE' }); t.closest('.scrap').remove(); },
  'ask-del': async t => { await api('/api/asks/' + t.dataset.id, { method: 'DELETE' }); t.closest('.card').remove(); },
  tag: t => { S.tag = t.dataset.tag; S.feedFilter = 'all'; if (location.hash !== '#/' && location.hash !== '') location.hash = '#/'; else { renderFeedTabs(); loadFeed(true); } },
  'feed-filter': t => { S.feedFilter = t.dataset.f; S.tag = null; renderFeedTabs(); loadFeed(true); },
  react: async t => { await api(`/api/posts/${t.dataset.id}/react`, { body: { emoji: t.dataset.e } }); },
  'react-pick': t => {
    const ex = $('.react-pop'); if (ex) { ex.remove(); return; }
    t.parentElement.insertAdjacentHTML('beforeend', `<div class="react-pop">${REACTS.map(e => `<button data-act="react" data-id="${t.dataset.id}" data-e="${e}">${e}</button>`).join('')}</div>`);
  },
  'focus-comment': t => $(`[data-cform="${t.dataset.id}"] input`).focus(),
  pin: async t => { const r = await api(`/api/posts/${t.dataset.id}/pin`, { body: {} }); toast(r.pinned ? '📌 Post fixado no topo' : 'Post desafixado'); if ($('#feed')) loadFeed(true); },
  'del-comment': async t => { if (!confirm('Apagar este comentário?')) return; try { await api(`/api/posts/${t.dataset.id}/comments/${t.dataset.c}`, { method: 'DELETE' }); } catch (er) { toast('⚠️ ' + esc(er.message)); } },
  'del-post': async t => { if (!confirm('Apagar este post?')) return; await api('/api/posts/' + t.dataset.id, { method: 'DELETE' }); },
  report: async t => { if (!confirm('Denunciar este post anônimo? Com 3 denúncias ele é ocultado.')) return; await api(`/api/posts/${t.dataset.id}/report`, { body: {} }); t.remove(); toast('🚩 Denúncia registrada.'); },
  lightbox: t => lightbox({ id: t.dataset.id, type: 'image' }),
  'story-new': storyNew,
  'story-open': t => storyOpen(+t.dataset.i),
  emo: t => {
    const ex = $('.emo-pop'); if (ex) { ex.remove(); return; }
    const target = $(t.dataset.target);
    t.parentElement.insertAdjacentHTML('beforeend', `<div class="emo-pop" style="bottom:40px">${EMOJIS.map(e => `<button type="button" data-emo="${e}">${e}</button>`).join('')}</div>`);
    $$('.emo-pop [data-emo]').forEach(b => (b.onclick = ev => { ev.stopPropagation(); target.value += b.dataset.emo; target.focus(); }));
  },
  'comm-new': commNew,
  'comm-join': async t => { await api(`/api/communities/${t.dataset.id}/join`, { body: {} }); router(); },
  'game-pick': t => gamePick(t.dataset.k),
  'copy-room': () => { navigator.clipboard.writeText(location.href); toast('🔗 Link da sala copiado!'); },
  'cs-join': t => act({ type: 'join', team: t.dataset.t, role: t.dataset.r }),
  'cs-start': () => act({ type: 'start' }),
  'cs-guess': t => act({ type: 'guess', index: +t.dataset.i }),
  'cs-end': () => act({ type: 'end' }),
  'v-sit': t => act({ type: 'sit', seat: t.dataset.s }),
  'v-move': t => act({ type: 'move', index: +t.dataset.i }),
  'v-reset': () => act({ type: 'reset' }),
  'truth-vote': async t => { const r = await api(`/api/truths/${t.dataset.id}/vote`, { body: { idx: +t.dataset.i } }); toast(r.correct ? '🎯 Acertou a mentira! +6 XP' : '😅 Errou! Era outra.', { ac: r.correct }); viewTruths($('#main')); refreshMe(); }
};
document.addEventListener('click', e => {
  if (!e.target.closest('.react-pop,[data-act=react-pick]')) $$('.react-pop').forEach(x => x.remove());
  if (!e.target.closest('.emo-pop,[data-act=emo]')) $$('.emo-pop').forEach(x => x.remove());
  const t = e.target.closest('[data-act]'); if (!t) return;
  const fn = ACTIONS[t.dataset.act]; if (!fn) return;
  e.preventDefault(); Promise.resolve(fn(t, e)).catch(er => toast('⚠️ ' + esc(er.message)));
});
document.addEventListener('submit', async e => {
  const f = e.target.closest('[data-cform]'); if (!f) return; e.preventDefault();
  const inp = $('input:not([type=checkbox])', f); const anon = $('input[type=checkbox]', f).checked; const text = inp.value.trim(); if (!text) return;
  inp.value = ''; const v = await api(`/api/posts/${f.dataset.cform}/comments`, { body: { text, anon } }).catch(er => { toast(esc(er.message)); return null; });
  if (v && v.id) { // garante que o próprio autor (inclusive anônimo) veja a lixeira no comentário que acabou de escrever
    const p = S.posts.find(x => x.id === f.dataset.cform);
    if (p) { const c = p.comments.find(x => x.id === v.id); if (c) c.mine = true; else p.comments.push(v); }
    const el = $(`[data-comment="${v.id}"]`); const html = commentHtml(v, p || { id: f.dataset.cform });
    if (el) el.outerHTML = html; else f.insertAdjacentHTML('beforebegin', html);
  }
  refreshMe();
});
document.addEventListener('change', e => { if (e.target.matches('.comment-form input[type=checkbox]')) e.target.parentElement.classList.toggle('on', e.target.checked); });

// ---------- tempo real ----------
function connect() {
  const s = io({ withCredentials: true }); S.socket = s;
  s.on('presence', u => { const old = S.users[u.id]; S.users[u.id] = u; if (u.id === S.me.id) Object.assign(S.me, u); if (!old || old.status !== u.status || old.statusMsg !== u.statusMsg || old.listening !== u.listening) refreshRail(); });
  s.on('signin', u => { if (u.id === S.me.id) return; sndIn(); toast(`${av(u, 32)}<div><b>${display(u)}</b> acabou de entrar.<div class="small muted">${u.statusMsg ? esc(u.statusMsg) : 'Diga oi!'}</div></div>`, { link: '#/mensagens/' + u.id }); });
  s.on('notice:new', () => { if (typeof refreshNotices === 'function') refreshNotices(); });
  s.on('notify', n => { S.me.notifs = [n, ...(S.me.notifs || [])]; toast(esc(n.text), { link: n.link, ac: ['badge', 'mission', 'kudos'].includes(n.type) }); if (n.type === 'poke') beep([[300, .08], [450, .1]]); refreshRail(); if (['badge', 'mission', 'kudos'].includes(n.type)) refreshMe(); });
  s.on('post:new', p => { if (!$('#feed') || (p.author && p.author.id === S.me.id) || S.posts.find(x => x.id === p.id) || S.tag || S.feedFilter !== 'all') return; S.posts.unshift(p); $('#feed').insertAdjacentHTML('afterbegin', renderPost(p)); const e = $('#feed .empty'); e && e.remove(); });
  s.on('post:update', d => { const p = S.posts.find(x => x.id === d.id); if (p) p.reactions = d.reactions; const el = $(`[data-post="${d.id}"] .reacts-list`); if (el) el.innerHTML = reactsHtml({ id: d.id, reactions: d.reactions }); });
  s.on('post:comment', d => { const p = S.posts.find(x => x.id === d.id); if (p && !p.comments.some(c => c.id === d.comment.id)) p.comments.push(d.comment); const f = $(`[data-cform="${d.id}"]`); if (f && !$(`[data-comment="${d.comment.id}"]`)) f.insertAdjacentHTML('beforebegin', commentHtml(d.comment, p)); });
  s.on('post:comment-del', d => { const p = S.posts.find(x => x.id === d.id); if (p) p.comments = p.comments.filter(c => c.id !== d.cid); const el = $(`[data-comment="${d.cid}"]`); el && el.remove(); const b = $(`[data-post="${d.id}"] [data-act="focus-comment"]`); if (b && p) b.textContent = `💬 ${p.comments.length || ''} Comentar`; });
  s.on('post:delete', d => { S.posts = S.posts.filter(x => x.id !== d.id); const el = $(`[data-post="${d.id}"]`); el && el.remove(); });
  s.on('story:new', () => loadStories());
  s.on('dm:new', m => {
    const other = m.fromId === S.me.id ? m.toId : m.fromId;
    if (S.dmWith === other && $('#dm-msgs')) { $('#dm-msgs').insertAdjacentHTML('beforeend', msgHtml(m)); scrollDM(); $('#dm-typing').textContent = ''; if (m.fromId !== S.me.id) { s.emit('dm:read', { with: other }); sndMsg(); } loadConvs(); }
    else if (m.fromId !== S.me.id) { sndMsg(); S.unreadDM++; renderNav(); toast(`${av(S.users[m.fromId], 30)}<div><b>${display(S.users[m.fromId])}</b> diz:<div class="small">${m.media ? '📷 mídia' : esc(m.text.slice(0, 80))}</div></div>`, { link: '#/mensagens/' + m.fromId }); if ($('#dm-list')) loadConvs(); }
  });
  s.on('dm:typing', d => { if (S.dmWith === d.from && $('#dm-typing')) { $('#dm-typing').textContent = `${display(S.users[d.from])} está digitando…`; clearTimeout(S.typT); S.typT = setTimeout(() => { const el = $('#dm-typing'); if (el) el.textContent = ''; }, 3000); } });
  s.on('dm:read', d => { if (S.dmWith === d.by) $$('.msg.me .t').forEach(t => (t.textContent = t.textContent.replace(/ ✓$/, ' ✓✓'))); });
  s.on('dm:nudge', d => {
    sndNudge(); const sh = $('.shell'); sh.classList.remove('shake'); void sh.offsetWidth; sh.classList.add('shake');
    if (S.dmWith === d.from && $('#dm-msgs')) { $('#dm-msgs').insertAdjacentHTML('beforeend', msgHtml({ nudge: true, fromId: d.from, at: Date.now() })); scrollDM(); }
    else toast(`📳 <b>${esc(d.name)}</b> chamou sua atenção!`, { link: '#/mensagens/' + d.from, ac: true });
  });
  s.on('game:list', drawRooms);
  s.on('office:count', n => { S.officeCount = n; if (S.me && $('#nav')) renderNav(); });
  s.on('connect', () => typeof officeRejoin === 'function' && officeRejoin());
  s.on('game:state', r => { if (r.id !== S.room) return; S.roomState = r; drawRoom(); });
  s.on('connect_error', () => { });
}

// ---------- boot ----------
async function refreshMe() { try { S.me = await api('/api/me'); S.users[S.me.id] = { ...S.users[S.me.id], ...S.me }; renderNav(); refreshRail(); } catch { } }
function boot() { if (!S.booting) S.booting = doBoot().finally(() => { S.booting = null; }); return S.booting; }
async function doBoot() {
  S.providers = await api('/api/auth/providers').catch(() => ({}));
  try { S.me = await api('/api/me'); } catch { location.hash = '#/login'; return router(); }
  const [users, meta] = await Promise.all([api('/api/users'), api('/api/meta')]);
  S.users = Object.fromEntries(users.map(u => [u.id, u])); S.meta = meta;
  if (!S.socket) connect();
  const conv = await api('/api/conversations').catch(() => []); S.unreadDM = conv.reduce((s, c) => s + c.unread, 0);
  if (typeof refreshNotices === 'function') refreshNotices();
  if (location.hash.startsWith('#/login')) location.hash = '#/';
  router(); renderRail();
}
window.addEventListener('hashchange', router);
boot();
