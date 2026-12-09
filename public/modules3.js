// Ondas 2 e 3 (cliente): Eventos, Enquetes, Daily, Avisos, Abelha (assistente IA), resumo semanal, busca IA nos Arquivos e textos IA nas Apresentações.
const TZ_BR = 'America/Sao_Paulo';
const fmtWhen = t => new Date(t).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const until = t => { const m = Math.max(1, Math.round((t - Date.now()) / 6e4)); return m < 60 ? `em ${m} min` : m < 1440 ? `em ${Math.round(m / 60)} h` : `em ${Math.round(m / 1440)} dia${Math.round(m / 1440) === 1 ? '' : 's'}`; };
const RSVP_L ={ sim: '✅ Vou', talvez: '🤔 Talvez', nao: '❌ Não vou' };
S.ai = null; S.unreadNotices = 0;
const aiStatus = async () => (S.ai = S.ai || await api('/api/ai/status').catch(() => ({ enabled: false })));
const aiOffMsg = () => `<div class="card ai-off">🐝 A IA está desligada. ${S.me.admin ? 'Para ligar, crie a variável <code>ANTHROPIC_API_KEY</code> no Render (passo a passo no README).' : 'Peça para um admin configurar a chave no Render.'}</div>`;
const avatarsRow = (list, max = 8) => `<span class="av-row">${list.slice(0, max).map(u => av(u, 26, false)).join('')}${list.length > max ? `<span class="chip">+${list.length - max}</span>` : ''}</span>`;

// ---------- Timeline: enquetes, eventos e posts do sistema ----------
function postExtra(p) {
  let h = '';
  if (p.poll) {
    const P = p.poll; const showRes = P.mine || P.closed;
    h += `<div class="poll" data-poll="${p.id}">${P.options.map(o => `<button class="poll-opt ${P.mine === o.id ? 'on' : ''}" data-act="poll-vote" data-id="${p.id}" data-o="${o.id}" ${P.closed ? 'disabled' : ''}>
        ${showRes ? `<i style="width:${o.pct}%"></i>` : ''}<span class="grow">${esc(o.text)}${P.mine === o.id ? ' ✓' : ''}</span>${showRes ? `<b>${o.pct}%</b>` : ''}</button>${showRes && o.voters.length ? `<div class="small muted poll-who">${o.voters.map(esc).join(', ')}</div>` : ''}`).join('')}
      <div class="small muted">${P.total} voto${P.total === 1 ? '' : 's'} · ${P.anon ? '🔒 votação anônima' : 'voto aberto'}${P.closesAt ? (P.closed ? ' · encerrada' : ' · encerra ' + until(P.closesAt)) : ''}${!showRes ? ' · vote para ver o resultado' : ''}</div></div>`;
  }
  if (p.kind === 'event') {
    const e = p.event;
    h += e ? `<div class="ev-card"><div class="ev-date"><b>${new Date(e.when).getDate()}</b><span>${new Date(e.when).toLocaleString('pt-BR', { month: 'short' }).replace('.', '')}</span></div>
      <div class="grow"><div class="ev-t">${esc(e.icon)} ${esc(e.title)}</div><div class="small muted">🕒 ${fmtWhen(e.when)}${e.where ? ' · 📍 ' + esc(e.where) : ''}</div>${e.desc ? `<div class="small" style="margin-top:4px;white-space:pre-wrap">${esc(e.desc)}</div>` : ''}
      <div class="row wrap" style="margin-top:8px">${Object.entries(RSVP_L).map(([k, l]) => `<button class="btn sm ${e.myRsvp === k ? 'pri' : ''}" data-act="rsvp" data-id="${e.id}" data-s="${k}">${l}</button>`).join('')}<span class="small muted">${e.going.length} confirmad${e.going.length === 1 ? 'o' : 'os'}</span>${avatarsRow(e.going, 6)}</div></div></div>` : '<div class="small muted">Evento removido.</div>';
  }
  return h;
}
ACTIONS['poll-vote'] = async t => {
  try {
    const r = await api(`/api/polls/${t.dataset.id}/vote`, { body: { optionId: t.dataset.o } });
    const p = S.posts.find(x => x.id === t.dataset.id); if (p) p.poll = r;
    const el = $(`[data-poll="${t.dataset.id}"]`); if (el && p) el.outerHTML = postExtra({ poll: r, id: p.id });
  } catch (er) { toast('⚠️ ' + esc(er.message)); }
};
ACTIONS.rsvp = async t => {
  try {
    await api(`/api/events/${t.dataset.id}/rsvp`, { body: { status: t.dataset.s } }); toast(RSVP_L[t.dataset.s] + ' — presença registrada');
    if (location.hash.startsWith('#/eventos')) viewEvents($('#main')); else loadFeed(true);
  } catch (er) { toast('⚠️ ' + esc(er.message)); }
};
ACTIONS['poll-new'] = () => modal(`<h2>📊 Nova enquete</h2>
  <form id="pl-f" class="col" style="gap:10px"><input name="q" maxlength="300" placeholder="Pergunta. Ex.: Onde fazemos a confra?" required>
    <div id="pl-opts" class="col" style="gap:6px">${[1, 2, 3].map(i => `<input name="o" maxlength="120" placeholder="Opção ${i}">`).join('')}</div>
    <button type="button" class="btn ghost sm" id="pl-add" style="align-self:flex-start">＋ opção</button>
    <div class="row wrap"><label class="toggle" id="pl-anon">🔒 Votação anônima</label><select name="h" style="width:auto"><option value="0">Sem prazo</option><option value="24">Encerra em 24h</option><option value="72">Encerra em 3 dias</option><option value="168">Encerra em 7 dias</option></select><span class="grow"></span><button class="btn pri">Publicar enquete</button></div>
    <div class="small muted">Na votação anônima ninguém, nem os admins, consegue ver quem votou em quê.</div></form>`, (m, close) => {
  let anon = false; $('#pl-anon', m).onclick = () => { anon = !anon; $('#pl-anon', m).classList.toggle('on', anon); };
  $('#pl-add', m).onclick = () => { const n = $$('#pl-opts input', m).length; if (n < 8) $('#pl-opts', m).insertAdjacentHTML('beforeend', `<input name="o" maxlength="120" placeholder="Opção ${n + 1}">`); };
  $('#pl-f', m).onsubmit = async e => {
    e.preventDefault(); const fd = new FormData(e.target);
    try { const p = await api('/api/polls', { body: { question: fd.get('q'), options: fd.getAll('o'), anon, hours: fd.get('h') } }); close(); toast('📊 Enquete publicada!'); if ($('#feed') && !S.posts.find(x => x.id === p.id)) { S.posts.unshift(p); $('#feed').insertAdjacentHTML('afterbegin', renderPost(p)); } refreshMe(); }
    catch (er) { toast('⚠️ ' + esc(er.message)); }
  };
});
function eventForm(e, done) {
  const d = e ? new Date(e.when) : null; const pad = n => String(n).padStart(2, '0');
  modal(`<h2>${e ? '✏️ Editar evento' : '📅 Novo evento'}</h2>
  <form id="ev-f" class="col" style="gap:10px">
    <div class="row"><select name="icon" style="width:auto">${['📅', '🎉', '🍻', '🍕', '🎄', '🚀', '🎓', '⚽', '🎮', '☕'].map(i => `<option ${e && e.icon === i ? 'selected' : ''}>${i}</option>`).join('')}</select><input name="title" class="grow" maxlength="120" placeholder="Ex.: Confraternização de fim de ano" value="${esc(e ? e.title : '')}" required></div>
    <div class="row wrap"><label class="col grow" style="gap:4px"><span class="eyebrow">Data</span><input type="date" name="d" required value="${d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : ''}"></label><label class="col grow" style="gap:4px"><span class="eyebrow">Hora</span><input type="time" name="t" required value="${d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : '19:00'}"></label></div>
    <input name="where" maxlength="200" placeholder="Local ou 'Online'" value="${esc(e ? e.where : '')}">
    <input name="link" maxlength="300" placeholder="Link (Teams, Meet, mapa) — opcional" value="${esc(e ? e.link : '')}">
    <textarea name="desc" maxlength="2000" placeholder="Detalhes: o que levar, valor, dress code…">${esc(e ? e.desc : '')}</textarea>
    <div class="row" style="justify-content:flex-end"><button class="btn pri">${e ? 'Salvar' : 'Criar e avisar o time'}</button></div></form>`, (m, close) => {
    $('#ev-f', m).onsubmit = async ev => {
      ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target)); const when = new Date(`${f.d}T${f.t}`).getTime();
      try { await api(e ? `/api/events/${e.id}` : '/api/events', { method: e ? 'PUT' : 'POST', body: { ...f, when } }); close(); toast(e ? '✅ Evento atualizado' : '📅 Evento criado! O time foi avisado.'); done && done(); refreshMe(); }
      catch (er) { toast('⚠️ ' + esc(er.message)); }
    };
  });
}
ACTIONS['event-new'] = () => eventForm(null, () => { if (location.hash.startsWith('#/eventos')) viewEvents($('#main')); else if ($('#feed')) loadFeed(true); });

// ---------- Eventos ----------
async function viewEvents(main) {
  const [up, past] = await Promise.all([api('/api/events'), api('/api/events?past=1')]);
  const card = e => `<div class="card ev-full">
    <div class="ev-date big"><b>${new Date(e.when).getDate()}</b><span>${new Date(e.when).toLocaleString('pt-BR', { month: 'short' }).replace('.', '')}</span></div>
    <div class="grow" style="min-width:0"><div class="row wrap"><h3 style="margin:0">${esc(e.icon)} ${esc(e.title)}</h3><span class="grow"></span>
      ${e.mine || S.me.admin ? `<button class="btn ghost sm" data-act="event-edit" data-id="${e.id}">✏️</button><a class="btn ghost sm" href="/api/events/${e.id}/csv" title="Lista de presença (CSV)">⬇ CSV</a><button class="btn ghost sm" data-act="event-del" data-id="${e.id}">🗑️</button>` : ''}</div>
      <div class="small muted">🕒 ${fmtWhen(e.when)}${e.where ? ' · 📍 ' + esc(e.where) : ''} · criado por ${esc(e.createdBy ? e.createdBy.name : '')}</div>
      ${e.link ? `<a class="small" style="color:var(--ac)" href="${esc(e.link)}" target="_blank" rel="noopener">🔗 ${esc(e.link)}</a>` : ''}
      ${e.desc ? `<div style="white-space:pre-wrap;margin-top:6px">${esc(e.desc)}</div>` : ''}
      <div class="row wrap" style="margin-top:10px">${Object.entries(RSVP_L).map(([k, l]) => `<button class="btn sm ${e.myRsvp === k ? 'pri' : ''}" data-act="rsvp" data-id="${e.id}" data-s="${k}">${l}</button>`).join('')}</div>
      <div class="ev-lists">${[['Vão', e.going], ['Talvez', e.maybe], ['Não vão', e.notGoing]].map(([l, list]) => `<div><div class="eyebrow">${l} (${list.length})</div>${list.length ? avatarsRow(list, 10) : '<span class="small muted">—</span>'}</div>`).join('')}</div>
    </div></div>`;
  main.innerHTML = `<div class="page-h"><div><div class="eyebrow">Confirm'AI</div><h1>📅 Eventos</h1></div><button class="btn pri" data-act="event-new">＋ Novo evento</button></div>
    <div class="col" style="gap:12px">${up.map(card).join('') || '<div class="empty card">Nenhum evento marcado. Que tal criar a confra? 🎉</div>'}</div>
    ${past.length ? `<h3 style="margin:26px 0 10px">Já aconteceram</h3><div class="col" style="gap:12px;opacity:.7">${past.slice(0, 10).map(card).join('')}</div>` : ''}`;
  S.eventsCache = [...up, ...past];
}
ACTIONS['event-edit'] = t => eventForm(S.eventsCache.find(e => e.id === t.dataset.id), () => viewEvents($('#main')));
ACTIONS['event-del'] = async t => { if (!confirm('Apagar este evento? O post na timeline também some.')) return; await api(`/api/events/${t.dataset.id}`, { method: 'DELETE' }); viewEvents($('#main')); };

// ---------- Daily assíncrona ----------
async function viewDaily(main, [day]) {
  const d = await api('/api/daily' + (day ? '?day=' + day : ''));
  const mine = d.items.find(x => x.uid === S.me.id); const isToday = d.day === d.today;
  const shift = n => { const x = new Date(d.day + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
  const label = new Date(d.day + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
  main.innerHTML = `<div class="page-h"><div><div class="eyebrow">Check-in diário · 3 linhas</div><h1>☀️ Daily do time</h1></div><span class="chip ac">🔥 ${d.myStreak} dia${d.myStreak === 1 ? '' : 's'} seguidos</span></div>
    <div class="row" style="margin-bottom:12px"><a class="btn sm" href="#/daily/${shift(-1)}">←</a><b class="grow center" style="text-transform:capitalize">${label}</b>${isToday ? '<span class="btn sm" style="visibility:hidden">→</span>' : `<a class="btn sm" href="#/daily/${shift(1)}">→</a>`}</div>
    ${isToday ? `<form id="dl-f" class="card col" style="gap:10px;margin-bottom:14px">
      <div class="row"><b class="grow">${mine ? '✏️ Atualizar meu check-in' : 'Meu check-in de hoje'}</b>${['😄', '🙂', '😐', '😩', '🔥'].map(m => `<label class="mood"><input type="radio" name="mood" value="${m}" ${mine && mine.mood === m ? 'checked' : ''} hidden><span>${m}</span></label>`).join('')}</div>
      <input name="yesterday" maxlength="400" placeholder="✅ Ontem eu…" value="${esc(mine ? mine.yesterday : '')}">
      <input name="today" maxlength="400" placeholder="🎯 Hoje vou…" value="${esc(mine ? mine.today : '')}" required>
      <input name="blockers" maxlength="400" placeholder="🚧 Bloqueios (deixe vazio se não tiver)" value="${esc(mine ? mine.blockers : '')}">
      <div class="row"><span class="small muted grow">Vale 10 XP por dia. Bloqueios avisam os admins.</span><button class="btn pri">${mine ? 'Atualizar' : 'Enviar check-in'}</button></div></form>` : ''}
    <div class="row wrap" style="margin-bottom:12px"><span class="chip">${d.items.length} check-ins</span>${d.blockers ? `<span class="chip ac">🚧 ${d.blockers} com bloqueio</span>` : ''}${isToday && d.missing.length ? `<span class="small muted">Faltam: ${d.missing.slice(0, 12).map(u => display(u)).join(', ')}${d.missing.length > 12 ? '…' : ''}</span>` : ''}</div>
    <div class="daily-grid">${d.items.map(x => `<div class="card daily ${x.blockers ? 'blocked' : ''}"><div class="row">${av(x.user, 34, false)}<div class="grow"><b>${esc(x.user ? x.user.name : '')}</b><div class="small muted">${new Date(x.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}${x.editedAt ? ' · editado' : ''}</div></div><span style="font-size:22px">${x.mood || ''}</span></div>
      ${x.yesterday ? `<div class="dl-l"><span>✅</span>${esc(x.yesterday)}</div>` : ''}<div class="dl-l"><span>🎯</span>${esc(x.today)}</div>${x.blockers ? `<div class="dl-l blk"><span>🚧</span>${esc(x.blockers)}</div>` : ''}</div>`).join('') || '<div class="empty card">Ninguém fez check-in nesse dia.</div>'}</div>`;
  const f = $('#dl-f'); if (f) f.onsubmit = async e => { e.preventDefault(); try { await api('/api/daily', { body: Object.fromEntries(new FormData(e.target)) }); toast('☀️ Check-in registrado!'); viewDaily(main, []); refreshMe(); } catch (er) { toast('⚠️ ' + esc(er.message)); } };
}

// ---------- Mural de avisos ----------
async function refreshNotices() { const u = await api('/api/notices/unread').catch(() => []); S.unreadNotices = u.length; S.unreadNoticeList = u; renderNav(); return u; }
async function viewNotices(main) {
  const list = await api('/api/notices');
  main.innerHTML = `<div class="page-h"><div><div class="eyebrow">Avis'AI</div><h1>📢 Mural de avisos</h1></div>${S.me.admin ? '<button class="btn pri" data-act="notice-new">＋ Novo aviso</button>' : ''}</div>
    <div class="col" style="gap:12px">${list.map(n => `<div class="card notice ${n.important ? 'imp' : ''} ${n.read ? '' : 'unread'}">
      <div class="row wrap">${n.important ? '<span class="chip ac">IMPORTANTE</span>' : ''}<h3 style="margin:0" class="grow">${esc(n.title)}</h3>${S.me.admin ? `<button class="btn ghost sm" data-act="notice-del" data-id="${n.id}">🗑️</button>` : ''}</div>
      <div class="small muted">${esc(n.author ? n.author.name : '')} · ${ago(n.createdAt)}</div>
      <div style="white-space:pre-wrap;margin:10px 0">${fmt(n.text)}</div>
      <div class="row wrap">${n.read ? '<span class="chip">✓ Você confirmou a leitura</span>' : `<button class="btn pri sm" data-act="notice-read" data-id="${n.id}">👍 Li e entendi</button>`}<span class="grow"></span><span class="small muted">${n.readCount}/${n.total} confirmaram</span></div>
      ${S.me.admin ? `<details class="small" style="margin-top:8px"><summary>Quem ainda não leu (${n.pending.length})</summary><div style="margin-top:6px">${n.pending.map(u => esc(u.name)).join(', ') || 'Todo mundo leu 🎉'}</div>${n.pending.length ? `<button class="btn sm" style="margin-top:8px" data-act="notice-remind" data-id="${n.id}">⏰ Lembrar quem falta</button>` : ''}</details>` : ''}
    </div>`).join('') || '<div class="empty card">Nenhum aviso por enquanto.</div>'}</div>`;
}
ACTIONS['notice-new'] = () => modal(`<h2>📢 Novo aviso</h2><form id="nt-f" class="col" style="gap:10px"><input name="title" maxlength="140" placeholder="Título" required><textarea name="text" maxlength="4000" placeholder="Texto do comunicado" required style="min-height:140px"></textarea><div class="row"><label class="toggle" id="nt-imp">⚠️ Importante</label><span class="grow"></span><button class="btn pri">Publicar e notificar</button></div></form>`, (m, close) => {
  let imp = false; $('#nt-imp', m).onclick = () => { imp = !imp; $('#nt-imp', m).classList.toggle('on', imp); };
  $('#nt-f', m).onsubmit = async e => { e.preventDefault(); try { await api('/api/notices', { body: { ...Object.fromEntries(new FormData(e.target)), important: imp } }); close(); toast('📢 Aviso publicado'); viewNotices($('#main')); } catch (er) { toast('⚠️ ' + esc(er.message)); } };
});
ACTIONS['notice-read'] = async t => { await api(`/api/notices/${t.dataset.id}/read`, { body: {} }); await refreshNotices(); if (location.hash.startsWith('#/avisos')) viewNotices($('#main')); else feedTop(); };
ACTIONS['notice-remind'] = async t => { const r = await api(`/api/notices/${t.dataset.id}/remind`, { body: {} }); toast(`⏰ ${r.reminded} pessoa${r.reminded === 1 ? '' : 's'} lembrada${r.reminded === 1 ? '' : 's'}`); };
ACTIONS['notice-del'] = async t => { if (!confirm('Apagar este aviso?')) return; await api(`/api/notices/${t.dataset.id}`, { method: 'DELETE' }); viewNotices($('#main')); refreshNotices(); };

// ---------- Topo da timeline: avisos pendentes + resumo da semana ----------
async function feedTop() {
  const el = $('#feed-top'); if (!el) return;
  const [unread, ai] = await Promise.all([refreshNotices(), aiStatus()]);
  const w = await api('/api/ai/weekly').catch(() => null);
  if (!$('#feed-top')) return;
  el.innerHTML = `${unread.length ? `<div class="card notice-banner">📢 <b>${unread.length === 1 ? 'Aviso novo' : unread.length + ' avisos novos'}:</b> ${unread.slice(0, 2).map(n => esc(n.title)).join(' · ')}<span class="grow"></span><a class="btn pri sm" href="#/avisos">Ler</a></div>` : ''}
    ${w ? `<details class="card weekly" ${localStorage.getItem('hm_weekly_closed') === w.id ? '' : 'open'}><summary><b>🗞️ Resumo da semana</b> <span class="small muted">${w.ai ? '· escrito pela IA' : ''}</span></summary><div class="weekly-txt">${fmt(w.text)}</div>${S.me.admin ? `<div class="row" style="margin-top:8px"><button class="btn ghost sm" data-act="weekly-refresh">↻ Atualizar</button><button class="btn ghost sm" data-act="weekly-post">📌 Publicar na timeline</button></div>` : ''}</details>` : ''}`;
  const det = $('.weekly', el); if (det && w) det.ontoggle = () => localStorage.setItem('hm_weekly_closed', det.open ? '' : w.id);
}
ACTIONS['weekly-refresh'] = async () => { toast('↻ Gerando resumo…'); await api('/api/ai/weekly?refresh=1').catch(er => toast('⚠️ ' + esc(er.message))); feedTop(); };
ACTIONS['weekly-post'] = async () => { try { await api('/api/ai/weekly/post', { body: {} }); toast('🗞️ Resumo publicado'); loadFeed(true); } catch (er) { toast('⚠️ ' + esc(er.message)); } };

// ---------- Abelha: assistente do time (IA) ----------
S.chat = S.chat || [];
async function viewAssistant(main) {
  const st = await aiStatus();
  main.innerHTML = `<div class="page-h"><div><div class="eyebrow">Inteligência da colmeia</div><h1>🐝 Abelha, a assistente do time</h1></div>${st.enabled ? `<span class="chip">${st.used || 0}/${st.limit} pedidos hoje</span>` : ''}</div>
    ${st.enabled ? '' : aiOffMsg()}
    <div class="card chat-box"><div id="ab-log" class="ab-log">${S.chat.length ? '' : `<div class="ab-hello">Pergunte sobre o time: <i>quem sabe Data Cloud?</i>, <i>quando é a confra?</i>, <i>o que rolou essa semana?</i>, <i>quem faz aniversário em dezembro?</i><div class="small muted" style="margin-top:6px">A Abelha lê perfis públicos, posts, eventos, avisos e nomes de arquivos. Ela não lê DMs nem dados privados do Cadastro.</div></div>`}</div>
      <form id="ab-f" class="row" style="margin-top:10px"><input id="ab-q" class="grow" maxlength="2000" placeholder="${st.enabled ? 'Pergunte algo para a Abelha…' : 'IA desligada'}" ${st.enabled ? '' : 'disabled'}><button class="btn pri" ${st.enabled ? '' : 'disabled'}>Perguntar</button>${S.chat.length ? '<button type="button" class="btn ghost" data-act="ab-clear" title="Nova conversa">🧹</button>' : ''}</form></div>`;
  const log = $('#ab-log');
  const draw = () => { if (S.chat.length) log.innerHTML = S.chat.map(m => `<div class="ab-msg ${m.role}">${m.role === 'assistant' ? '<span class="ab-av">🐝</span>' : ''}<div class="ab-bub">${fmt(m.content)}</div></div>`).join(''); log.scrollTop = log.scrollHeight; };
  draw();
  $('#ab-f').onsubmit = async e => {
    e.preventDefault(); const q = $('#ab-q').value.trim(); if (!q) return;
    S.chat.push({ role: 'user', content: q }); $('#ab-q').value = ''; draw();
    log.insertAdjacentHTML('beforeend', '<div class="ab-msg assistant" id="ab-wait"><span class="ab-av">🐝</span><div class="ab-bub muted">pensando…</div></div>'); log.scrollTop = log.scrollHeight;
    try { const r = await api('/api/ai/chat', { body: { messages: S.chat } }); S.chat.push({ role: 'assistant', content: r.answer }); S.ai = null; }
    catch (er) { S.chat.pop(); toast('⚠️ ' + esc(er.message)); $('#ab-q').value = q; }
    draw();
  };
}
ACTIONS['ab-clear'] = () => { S.chat = []; viewAssistant($('#main')); };

// ---------- Arquivos: busca com IA ----------
const _viewFiles = viewFiles;
viewFiles = async function (main, args) {
  await _viewFiles(main, args);
  const row = $('#f-q') && $('#f-q').parentElement; if (!row) return;
  row.insertAdjacentHTML('afterend', `<form id="f-ai" class="row ai-search" style="margin:-4px 0 12px"><span>✨</span><input id="f-ai-q" class="grow" maxlength="300" placeholder="Busca com IA: “qual o último relatório da RedeDor?”"><button class="btn sm">Perguntar</button></form><div id="f-ai-res"></div>`);
  $('#f-ai').onsubmit = async e => {
    e.preventDefault(); const q = $('#f-ai-q').value.trim(); if (!q) return; const box = $('#f-ai-res');
    const st = await aiStatus(); if (!st.enabled) { box.innerHTML = aiOffMsg(); return; }
    box.innerHTML = '<div class="card small muted" style="margin-bottom:12px">✨ Procurando…</div>';
    try {
      const r = await api('/api/ai/files?q=' + encodeURIComponent(q));
      box.innerHTML = `<div class="card ai-res" style="margin-bottom:12px"><div class="row"><b class="grow">✨ Resultado da IA para “${esc(q)}”</b><button class="btn ghost sm" onclick="this.closest('.ai-res').remove()">✕</button></div>${r.results.length ? r.results.map(x => `<div class="row" style="margin-top:8px"><span style="font-size:20px">${fileIcon(x.file.name, x.file.mime)}</span><div class="grow" style="min-width:0"><a class="fname" href="/files/${x.file.id}${/^(image|video)\/|pdf/.test(x.file.mime) ? '?inline=1' : ''}" target="_blank" rel="noopener">${esc(x.file.name)}</a><div class="small muted">${esc(x.file.path)} · ${esc(x.reason)}</div></div><a class="btn ghost sm" href="/files/${x.file.id}">⬇</a></div>`).join('') : '<div class="small muted" style="margin-top:6px">Nenhum arquivo parece responder a isso.</div>'}</div>`;
    } catch (er) { box.innerHTML = ''; toast('⚠️ ' + esc(er.message)); }
  };
};

// ---------- Apresentações: "Caminhada no ano" escrita pela IA ----------
const _viewDecks = viewDecks;
viewDecks = async function (main, args) {
  await _viewDecks(main, args);
  const exp = $('#dk-export'); if (!exp) return;
  exp.insertAdjacentHTML('beforebegin', '<button class="btn" id="dk-ai" disabled title="Gere o preview primeiro">✨ Escrever caminhadas com IA</button>');
  const prev = $('#dk-prev'); const ai = $('#dk-ai');
  new MutationObserver(() => { ai.disabled = !(S.deck && S.deck.slides.some(s => s.type === 'person')); }).observe($('#dk-preview') || main, { childList: true, subtree: false });
  prev && prev.addEventListener('click', () => setTimeout(() => { ai.disabled = !(S.deck && S.deck.slides.some(s => s.type === 'person')); }, 1500));
  ai.onclick = async () => {
    const st = await aiStatus(); if (!st.enabled) return toast('🐝 A IA está desligada. Configure ANTHROPIC_API_KEY no Render.');
    const pids = S.deck.slides.filter(s => s.type === 'person').map(s => s.pid);
    ai.disabled = true; ai.textContent = `✨ Escrevendo ${pids.length} texto${pids.length === 1 ? '' : 's'}…`;
    try {
      const d = await api('/api/deck-data?year=' + ($('#dk-year') ? $('#dk-year').value : YEAR));
      const people = d.people.filter(p => pids.includes(p.id));
      const r = await api('/api/ai/journeys', { body: { year: d.year, people } });
      const map = new Map(r.items.map(i => [i.id, i.journey]));
      S.deck.slides.forEach(s => { if (s.type === 'person' && map.has(s.pid)) s.journey = map.get(s.pid); });
      renderDeckPreview(); toast(`✨ ${map.size} caminhada${map.size === 1 ? '' : 's'} reescrita${map.size === 1 ? '' : 's'}. Revise antes de exportar.`);
    } catch (er) { toast('⚠️ ' + esc(er.message)); }
    ai.disabled = false; ai.textContent = '✨ Escrever caminhadas com IA';
  };
};
