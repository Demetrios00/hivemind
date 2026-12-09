// Onda 1.5 (cliente): módulo de Feedback do sistema. Carrega depois de app.js.
const FB_TYPES = { ideia: '💡 Ideia', melhoria: '🔧 Melhoria', bug: '🐞 Bug', elogio: '💛 Elogio' };
const FB_ORDER = ['novo', 'em_analise', 'aprovado', 'em_desenvolvimento', 'implementado', 'recusado'];
const FB = { status: '', type: '', mine: false, sort: 'votes', open: null };

async function viewFeedback(main) {
  main.innerHTML = `
    <div class="page-h"><div><div class="eyebrow">Me Cont'AI</div><h1>Como melhorar o Xêg'AI?</h1></div><a class="btn" href="/roadmap" target="_blank">🗺️ Ver roadmap</a></div>
    <div class="card" style="margin-bottom:14px">
      <form id="fb-f" class="col" style="gap:10px">
        <div class="row wrap"><select name="type" style="width:auto">${Object.entries(FB_TYPES).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>
          <input name="title" class="grow" maxlength="120" placeholder="Resumo em uma frase. Ex.: Enquetes na timeline" required></div>
        <textarea name="text" maxlength="3000" placeholder="Conte o problema ou a ideia: o que acontece hoje, o que você gostaria, por que ajuda o time."></textarea>
        <div class="row"><label class="toggle" id="fb-anon">🎭 Enviar anônimo</label><span class="small muted grow">Cada feedback vale 15 XP. Se for implementado, +50 XP.</span><button class="btn pri">Enviar feedback</button></div>
      </form>
    </div>
    <div class="fb-pipe" id="fb-pipe"></div>
    <div class="row wrap" style="margin:12px 0">
      <div class="feed-tabs" id="fb-types" style="margin:0"></div><span class="grow"></span>
      <label class="toggle" id="fb-mine">Só os meus</label>
      <select id="fb-sort" style="width:auto"><option value="votes">Mais votados</option><option value="recent">Mais recentes</option></select>
    </div>
    <div id="fb-list" class="col" style="gap:12px"></div>`;
  let anon = false;
  $('#fb-anon').onclick = () => { anon = !anon; $('#fb-anon').classList.toggle('on', anon); };
  $('#fb-mine').classList.toggle('on', FB.mine);
  $('#fb-mine').onclick = () => { FB.mine = !FB.mine; $('#fb-mine').classList.toggle('on', FB.mine); fbLoad(); };
  $('#fb-sort').value = FB.sort; $('#fb-sort').onchange = e => { FB.sort = e.target.value; fbLoad(); };
  $('#fb-f').onsubmit = async e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    try { await api('/api/feedback', { body: { ...f, anon } }); e.target.reset(); if (anon) $('#fb-anon').click(); toast('💡 Feedback enviado! Obrigado (+15 XP)'); FB.status = ''; fbLoad(); refreshMe(); } catch (er) { toast('⚠️ ' + esc(er.message)); }
  };
  fbLoad();
}

async function fbLoad() {
  const q = new URLSearchParams({ sort: FB.sort }); if (FB.status) q.set('status', FB.status); if (FB.type) q.set('type', FB.type); if (FB.mine) q.set('mine', 1);
  const d = await api('/api/feedback?' + q); if (!$('#fb-list')) return;
  const total = Object.values(d.counts).reduce((a, b) => a + b, 0);
  $('#fb-pipe').innerHTML = `<button class="fb-st ${!FB.status ? 'on' : ''}" data-st=""><b>${total}</b><span>Todos</span></button>` +
    FB_ORDER.map(k => `<button class="fb-st st-${k} ${FB.status === k ? 'on' : ''}" data-st="${k}"><b>${d.counts[k] || 0}</b><span>${esc(d.statusLabels[k])}</span></button>`).join('');
  $$('#fb-pipe .fb-st').forEach(b => (b.onclick = () => { FB.status = b.dataset.st; fbLoad(); }));
  $('#fb-types').innerHTML = `<button class="${!FB.type ? 'on' : ''}" data-ty="">Todos</button>` + Object.entries(FB_TYPES).map(([k, l]) => `<button class="${FB.type === k ? 'on' : ''}" data-ty="${k}">${l}</button>`).join('');
  $$('#fb-types button').forEach(b => (b.onclick = () => { FB.type = b.dataset.ty; fbLoad(); }));
  $('#fb-list').innerHTML = d.items.map(f => fbCard(f, d.statusLabels)).join('') || '<div class="empty card">Nenhum feedback aqui ainda. Seja o primeiro a sugerir algo!</div>';
  $$('#fb-list [data-fb-vote]').forEach(b => (b.onclick = async () => { const r = await api(`/api/feedback/${b.dataset.fbVote}/vote`, { body: {} }); b.classList.toggle('on', r.voted); $('b', b).textContent = r.votes; }));
  $$('#fb-list [data-fb-open]').forEach(b => (b.onclick = () => { FB.open = FB.open === b.dataset.fbOpen ? null : b.dataset.fbOpen; fbLoad(); }));
  $$('#fb-list [data-fb-del]').forEach(b => (b.onclick = async () => { if (!confirm('Apagar este feedback?')) return; await api(`/api/feedback/${b.dataset.fbDel}`, { method: 'DELETE' }); fbLoad(); }));
  $$('#fb-list form[data-fb-c]').forEach(f => (f.onsubmit = async e => { e.preventDefault(); const t = $('input', f); if (!t.value.trim()) return; await api(`/api/feedback/${f.dataset.fbC}/comments`, { body: { text: t.value } }); fbLoad(); }));
  $$('#fb-list form[data-fb-adm]').forEach(f => (f.onsubmit = async e => { e.preventDefault(); const v = Object.fromEntries(new FormData(f)); await api(`/api/feedback/${f.dataset.fbAdm}`, { method: 'PUT', body: v }); toast('✅ Status atualizado. O autor foi avisado.'); fbLoad(); }));
}

function fbCard(f, L) {
  const open = FB.open === f.id;
  return `<div class="card fb-card">
    <button class="fb-vote ${f.voted ? 'on' : ''}" data-fb-vote="${f.id}" title="Apoiar">▲<b>${f.votes}</b></button>
    <div class="grow" style="min-width:0">
      <div class="row wrap small"><span class="chip">${FB_TYPES[f.type] || f.type}</span><span class="chip st st-${f.status}">${esc(L[f.status])}</span>
        <span class="muted">${f.author ? `por <a href="#/perfil/${f.author.id}">${esc(f.author.name)}</a>` : '🎭 anônimo'} · ${ago(f.createdAt)}</span></div>
      <div class="fb-title">${esc(f.title)}</div>
      ${f.text ? `<div class="small" style="white-space:pre-wrap;color:var(--mg)">${esc(f.text)}</div>` : ''}
      ${f.adminNote ? `<div class="fb-note"><b>Resposta do time Xêg'AI:</b> ${esc(f.adminNote)}</div>` : ''}
      <div class="row small" style="margin-top:8px"><button class="btn ghost sm" data-fb-open="${f.id}">💬 ${f.comments.length} comentário${f.comments.length === 1 ? '' : 's'}</button>${f.mine || S.me.admin ? `<button class="btn ghost sm" data-fb-del="${f.id}">🗑️</button>` : ''}</div>
      ${open ? `<div class="col" style="gap:6px;margin-top:6px">${f.comments.map(c => `<div class="comment">${av(c.author, 28, false)}<div><div class="bub"><b style="font-size:13px">${esc(c.author ? c.author.name : '')}</b>${c.admin ? ' <span class="chip ac">admin</span>' : ''}<br>${esc(c.text)}</div><div class="small muted" style="margin:2px 0 0 10px">${ago(c.at)}</div></div></div>`).join('')}
        <form class="row" data-fb-c="${f.id}"><input placeholder="Comentar…" maxlength="1500"><button class="btn sm">Enviar</button></form></div>` : ''}
      ${S.me.admin ? `<form class="row wrap fb-adm" data-fb-adm="${f.id}"><span class="eyebrow">Admin</span><select name="status" style="width:auto">${FB_ORDER.map(k => `<option value="${k}" ${f.status === k ? 'selected' : ''}>${esc(L[k])}</option>`).join('')}</select><input name="adminNote" class="grow" placeholder="Resposta pública (opcional)" value="${esc(f.adminNote || '')}"><button class="btn sm pri">Salvar</button></form>` : ''}
    </div></div>`;
}
