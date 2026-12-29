/* HIVE/MIND — Onda 1: Arquivos, Cadastro Geral, Retrospectiva e Apresentações (usa helpers globais do app.js) */
const fmtSize = b => b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(0) + ' KB' : (b / 1048576).toFixed(1) + ' MB';
const fileIcon = (name, mime) => /image\//.test(mime) ? '🖼️' : /video\//.test(mime) ? '🎬' : /pdf/.test(mime) ? '📕' : /\.(xlsx?|csv)$/i.test(name) ? '📊' : /\.(pptx?|key)$/i.test(name) ? '📽️' : /\.(docx?|txt|md)$/i.test(name) ? '📄' : /\.(zip|rar|7z)$/i.test(name) ? '🗜️' : '📎';

// ================= ARQUIVOS =================
async function viewFiles(main, [folder]) {
  folder = folder || null;
  main.innerHTML = `<div class="page-h"><div><div class="eyebrow">Arquivos</div><h1>📁 Arquivos</h1></div>
    <div class="row"><button class="btn" data-act="folder-new" data-parent="${folder || ''}">＋ Pasta</button><label class="btn pri">⬆ Enviar arquivos<input type="file" id="f-up" multiple hidden></label></div></div>
    <div class="row" style="margin-bottom:12px"><input id="f-q" placeholder="Buscar em todos os arquivos…" class="grow"></div>
    <div id="f-drop" class="card files-card"><div class="empty">Carregando…</div></div>`;
  const draw = async () => {
    const q = $('#f-q').value.trim();
    const d = await api('/api/files?' + new URLSearchParams(q ? { q } : folder ? { folder } : {}));
    const crumbs = `<div class="crumbs"><a href="#/arquivos">Arquivos</a>${d.path.map(p => ` / <a href="#/arquivos/${p.id}">${esc(p.name)}</a>`).join('')}</div>`;
    $('#f-drop').innerHTML = `${q ? `<div class="crumbs">Resultados para “${esc(q)}”</div>` : crumbs}
      ${d.folders.length ? `<div class="folder-grid">${d.folders.map(f => `<a class="folder" href="#/arquivos/${f.id}"><span style="font-size:28px">📁</span><div class="grow"><b>${esc(f.name)}</b><div class="small muted">${f.count} ite${f.count === 1 ? 'm' : 'ns'}</div></div>${f.ownerId === S.me.id || S.me.admin ? `<button class="btn ghost sm" data-act="folder-del" data-id="${f.id}" title="Apagar pasta">🗑️</button>` : ''}</a>`).join('')}</div>` : ''}
      ${d.files.length ? `<table class="tbl"><thead><tr><th>Nome</th><th>Tamanho</th><th>Enviado por</th><th>Quando</th><th></th></tr></thead><tbody>${d.files.map(f => `<tr>
        <td><div class="row"><span style="font-size:20px">${fileIcon(f.name, f.mime)}</span><div style="min-width:0"><a href="/files/${f.id}${/^(image|video)\/|pdf/.test(f.mime) ? '?inline=1' : ''}" target="_blank" rel="noopener" class="fname">${esc(f.name)}</a>${f.path != null ? `<div class="small muted">${esc(f.path || 'Raiz')}</div>` : ''}</div></div></td>
        <td class="mono small">${fmtSize(f.size)}</td><td class="small">${f.owner ? display(f.owner) : '—'}</td><td class="small muted">${ago(f.createdAt)}</td>
        <td class="right"><a class="btn ghost sm" href="/files/${f.id}" title="Baixar">⬇</a>${f.ownerId === S.me.id || S.me.admin ? `<button class="btn ghost sm" data-act="file-del" data-id="${f.id}" title="Apagar">🗑️</button>` : ''}</td></tr>`).join('')}</tbody></table>` : ''}
      ${!d.folders.length && !d.files.length ? `<div class="empty">${q ? 'Nada encontrado.' : '📂 Pasta vazia. Arraste arquivos para cá ou use "Enviar arquivos".'}</div>` : ''}
      ${d.used != null ? `<div class="small muted mono" style="margin-top:12px">Uso total: ${fmtSize(d.used)} · limite de 25 MB por arquivo</div>` : ''}`;
  };
  const send = async files => {
    if (!files.length) return;
    const fd = new FormData(); [...files].forEach(f => fd.append('files', f)); if (folder) fd.append('folderId', folder);
    toast(`⬆ Enviando ${files.length} arquivo(s)…`);
    try { await api('/api/files', { body: fd }); toast('✅ Arquivos enviados', { ac: true }); draw(); } catch (e) { toast('⚠️ ' + esc(e.message)); }
  };
  $('#f-up').onchange = e => { send(e.target.files); e.target.value = ''; };
  let t; $('#f-q').oninput = () => { clearTimeout(t); t = setTimeout(draw, 250); };
  const drop = $('#f-drop');
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('drag'); };
  drop.ondragleave = () => drop.classList.remove('drag');
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove('drag'); send(e.dataTransfer.files); };
  main._redraw = draw; draw();
}
Object.assign(ACTIONS, {
  'folder-new': t => modal(`<h2>Nova pasta</h2><div class="col"><input id="fd-n" placeholder="Nome da pasta"><div class="row" style="justify-content:flex-end"><button class="btn" data-close>Cancelar</button><button class="btn pri" id="fd-go">Criar</button></div></div>`, (m, close) => {
    $('#fd-n', m).focus();
    $('#fd-go', m).onclick = async () => { try { await api('/api/folders', { body: { name: $('#fd-n', m).value, parentId: t.dataset.parent || null } }); close(); $('#main')._redraw(); } catch (e) { toast(esc(e.message)); } };
  }),
  'folder-del': async (t, e) => { e.preventDefault(); e.stopPropagation(); if (!confirm('Apagar esta pasta?')) return; await api('/api/folders/' + t.dataset.id, { method: 'DELETE' }); $('#main')._redraw(); },
  'file-del': async t => { if (!confirm('Apagar este arquivo? Não dá para desfazer.')) return; await api('/api/files/' + t.dataset.id, { method: 'DELETE' }); $('#main')._redraw(); }
});

// ================= CADASTRO GERAL =================
const CAD_FIELDS = [
  ['name', 'Nome'], ['nickname', 'Apelido'], ['squad', 'Squad'], ['role', 'Cargo'], ['city', 'Cidade'], ['state', 'UF'],
  ['birthday', 'Aniversário'], ['joinedAt', 'No time desde'], ['hobbies', 'Hobbies'], ['linkedin', 'LinkedIn'],
  ['phone', 'Telefone', 1], ['address', 'Endereço', 1], ['emergency', 'Contato de emergência', 1], ['diet', 'Restrição alimentar', 1], ['shirt', 'Camiseta', 1]
];
const bdayFmt = b => b ? `${b.slice(3)}/${b.slice(0, 2)}` : '';
async function viewCadastro(main) {
  const d = await api('/api/cadastro'); S.cad = d;
  const me = d.rows.find(r => r.id === S.me.id);
  main.classList.add('wide');
  main.innerHTML = `<div class="page-h"><div><div class="eyebrow">Cadastro Geral</div><h1>📋 Informações do time</h1></div>
    <div class="row"><button class="btn" data-act="cad-csv">⬇ Exportar CSV</button><button class="btn pri" data-act="cad-edit" data-id="${S.me.id}">✏️ Meu cadastro</button></div></div>
    <div class="card row wrap" style="margin-bottom:12px;gap:18px">
      <div class="grow" style="min-width:220px"><div class="small muted">Seu cadastro</div><div class="xpbar" style="margin:6px 0"><b style="width:${me.completion}%"></b></div><div class="small mono">${me.completion}% completo</div></div>
      <div class="small muted" style="max-width:520px">🔒 Telefone, endereço, contato de emergência, restrição alimentar e camiseta aparecem só para você e para os administradores. O resto fica visível para o time.</div>
    </div>
    ${d.isAdmin ? d.rows.filter(r => r.resetRequestedAt).map(r => `<div class="card row wrap" style="margin-bottom:10px;gap:10px;border-color:var(--ac)">${av(r, 34, false)}<div class="grow"><b>🔑 ${esc(r.name)}</b> esqueceu a senha e pediu uma nova <span class="small muted">· ${ago(r.resetRequestedAt)}</span></div><button class="btn pri sm" data-act="cad-pass" data-id="${r.id}">Gerar senha temporária</button></div>`).join('') : ''}
    <div class="row" style="margin-bottom:12px"><input id="cad-q" placeholder="Buscar por nome, squad, cidade, hobby…" class="grow"></div>
    <div class="card" style="padding:0;overflow:auto"><table class="tbl cad"><thead><tr><th></th>${CAD_FIELDS.map(([, l, p]) => `<th>${p ? '🔒 ' : ''}${l}</th>`).join('')}<th>Retro</th>${d.isAdmin ? '<th>Admin</th>' : ''}<th></th></tr></thead><tbody id="cad-body"></tbody></table></div>`;
  const draw = () => {
    const q = $('#cad-q').value.toLowerCase();
    $('#cad-body').innerHTML = d.rows.filter(r => !q || Object.values(r).join(' ').toLowerCase().includes(q)).map(r => `<tr>
      <td>${av(r, 34, false)}</td>
      ${CAD_FIELDS.map(([k, , p]) => `<td class="${k === 'address' || k === 'hobbies' ? 'wide-cell' : ''}">${p && !r.private ? '<span class="muted">🔒</span>' : k === 'birthday' ? bdayFmt(r[k]) : k === 'linkedin' && r[k] ? `<a href="${esc(/^https?:/.test(r[k]) ? r[k] : 'https://' + r[k])}" target="_blank" rel="noopener" style="color:var(--ac)">perfil ↗</a>` : k === 'name' ? `<a href="#/perfil/${r.id}"><b>${esc(r[k])}</b></a>` : esc(r[k] || '')}</td>`).join('')}
      <td>${r.retroDone ? '<span class="chip ac">✓</span>' : '<span class="chip">—</span>'}</td>
      ${d.isAdmin ? `<td><button class="btn sm ${r.admin ? 'pri' : ''}" data-act="cad-admin" data-id="${r.id}">${r.admin ? '🛡️ Sim' : 'Não'}</button> <button class="btn ghost sm" data-act="cad-pass" data-id="${r.id}" title="Redefinir senha">🔑</button></td>` : ''}
      <td>${r.canEdit ? `<button class="btn ghost sm" data-act="cad-edit" data-id="${r.id}">✏️</button>` : ''}</td></tr>`).join('');
  };
  $('#cad-q').oninput = draw; draw();
}
function cadEdit(uid) {
  const r = S.cad.rows.find(x => x.id === uid); if (!r) return;
  modal(`<h2>✏️ Cadastro — ${esc(r.name)}</h2><form id="cad-f" class="col">
    ${CAD_FIELDS.map(([k, l, p]) => `<label class="col" style="gap:4px"><span class="eyebrow">${p ? '🔒 ' : ''}${l}</span>${k === 'address' ? `<textarea name="${k}" rows="2">${esc(r[k] || '')}</textarea>` : `<input name="${k}" value="${esc(k === 'birthday' ? bdayFmt(r[k]) : r[k] || '')}" placeholder="${{ birthday: 'dd/mm', joinedAt: 'mm/aaaa', state: 'SP', shirt: 'P, M, G, GG', linkedin: 'linkedin.com/in/…', emergency: 'Nome (parentesco) — telefone', diet: 'Ex.: vegetariano, sem lactose' }[k] || ''}">`}</label>`).join('')}
    <div class="row" style="justify-content:flex-end"><button type="button" class="btn" data-close>Cancelar</button><button class="btn pri">Salvar</button></div></form>`, (m, close) => {
    $('#cad-f', m).onsubmit = async e => {
      e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
      const [dd, mm] = (f.birthday || '').split('/'); f.birthday = dd && mm ? `${mm.padStart(2, '0')}-${dd.padStart(2, '0')}` : '';
      try { await api('/api/cadastro/' + uid, { method: 'PUT', body: f }); close(); toast('✅ Cadastro salvo'); refreshMe(); viewCadastro($('#main')); } catch (er) { toast('⚠️ ' + esc(er.message)); }
    };
  });
}
Object.assign(ACTIONS, {
  'cad-edit': t => cadEdit(t.dataset.id),
  'cad-pass': t => resetPassword(t.dataset.id),
  'cad-admin': async t => { if (!confirm('Alterar permissão de administrador desta pessoa?')) return; await api(`/api/users/${t.dataset.id}/admin`, { body: {} }); viewCadastro($('#main')); },
  'cad-csv': () => {
    const rows = S.cad.rows; const cols = CAD_FIELDS.filter(([, , p]) => !p || rows.some(r => r.private));
    const cell = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    const csv = [['E-mail', ...cols.map(c => c[1])].map(cell).join(';'), ...rows.map(r => [r.email, ...cols.map(([k, , p]) => p && !r.private ? '' : k === 'birthday' ? bdayFmt(r[k]) : r[k])].map(cell).join(';'))].join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })); a.download = `cadastro-time-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  }
});

// ================= APRESENTAÇÕES =================
const YEAR = new Date().getFullYear();
const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const trunc = (s, n) => { s = String(s || '').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
async function viewDecks(main) {
  const r = await api('/api/retro/' + YEAR); const mine = r.mine;
  main.innerHTML = `<div class="page-h"><div><div class="eyebrow">Apresentações</div><h1>🎞️ Retrospectiva ${YEAR}</h1></div><span class="chip">${r.answered}/${r.total} responderam</span></div>
    <div class="card"><h3>✍️ Minha retrospectiva ${YEAR}</h3><div class="small muted" style="margin:-4px 0 10px">Suas respostas entram no seu slide da apresentação de fim de ano. Escreva como se estivesse contando para o time.</div>
      <form id="retro-f" class="col">
        <label class="col" style="gap:4px"><span class="eyebrow">Minha maior conquista no ano</span><textarea name="win" maxlength="500" placeholder="Ex.: Coloquei no ar a jornada de boas-vindas da RedeDor">${esc(mine.win || '')}</textarea></label>
        <label class="col" style="gap:4px"><span class="eyebrow">O que aprendi</span><textarea name="learned" maxlength="500" placeholder="Ex.: Data Cloud, segmentação, falar menos e ouvir mais">${esc(mine.learned || '')}</textarea></label>
        <label class="col" style="gap:4px"><span class="eyebrow">Um momento marcante com o time</span><textarea name="moment" maxlength="500" placeholder="Ex.: A virada de sexta que salvou o go-live">${esc(mine.moment || '')}</textarea></label>
        <label class="col" style="gap:4px"><span class="eyebrow">Meta para ${YEAR + 1}</span><input name="next" maxlength="500" value="${esc(mine.next || '')}" placeholder="Ex.: Tirar a certificação de Data Cloud"></label>
        <div class="row" style="justify-content:flex-end"><button class="btn pri">Salvar retrospectiva</button></div></form></div>
    ${S.me.admin ? `<div class="card" style="margin-top:14px" id="builder"><h3>🛠️ Gerar apresentação</h3>
      <div class="row wrap" style="align-items:flex-end">
        <label class="col grow" style="gap:4px;min-width:220px"><span class="eyebrow">Título</span><input id="dk-title" value="Retrospectiva ${YEAR}"></label>
        <label class="col grow" style="gap:4px;min-width:220px"><span class="eyebrow">Subtítulo</span><input id="dk-sub" value="Time AI/R Everymind"></label>
        <label class="col" style="gap:4px"><span class="eyebrow">Ano dos dados</span><select id="dk-year">${[YEAR, YEAR - 1].map(y => `<option>${y}</option>`).join('')}</select></label>
      </div>
      <div class="eyebrow" style="margin:14px 0 6px">Seções</div>
      <div class="row wrap">${[['cover', 'Capa'], ['numbers', 'Números do time'], ['person', '1 slide por pessoa'], ['awards', 'Prêmios'], ['moments', 'Momentos da timeline'], ['quotes', 'O que o time disse'], ['closing', 'Encerramento']].map(([k, l]) => `<label class="toggle on"><input type="checkbox" data-sec="${k}" checked hidden>${l}</label>`).join('')}</div>
      <div class="eyebrow" style="margin:14px 0 6px">Pessoas</div><div class="row wrap" id="dk-people"><span class="small muted">Carregando…</span></div>
      <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn" id="dk-prev">👁 Gerar preview</button><button class="btn pri" id="dk-export" disabled>⬇ Exportar PPTX</button></div>
      <div class="small muted" style="margin-top:8px">Os textos do preview são editáveis: clique e ajuste antes de exportar. Conteúdo de DMs nunca entra na apresentação, só a contagem.</div>
    </div><div id="dk-preview" class="col" style="margin-top:14px;gap:14px"></div>` : `<div class="card small muted" style="margin-top:14px">A apresentação é montada pelos administradores com as respostas de todo o time.</div>`}`;
  $('#retro-f').onsubmit = async e => { e.preventDefault(); try { await api('/api/retro/' + YEAR, { method: 'PUT', body: Object.fromEntries(new FormData(e.target)) }); toast('✅ Retrospectiva salva!', { ac: true }); } catch (er) { toast(esc(er.message)); } };
  if (!S.me.admin) return;
  $$('#builder .toggle input').forEach(i => (i.onchange = () => i.parentElement.classList.toggle('on', i.checked)));
  const people = Object.values(S.users).sort((a, b) => a.name.localeCompare(b.name));
  $('#dk-people').innerHTML = people.map(u => `<label class="toggle on"><input type="checkbox" data-pid="${u.id}" checked hidden>${av(u, 20, false)} ${display(u)}</label>`).join('');
  $$('#dk-people input').forEach(i => (i.onchange = () => i.parentElement.classList.toggle('on', i.checked)));
  $('#dk-prev').onclick = async () => {
    $('#dk-prev').disabled = true; $('#dk-prev').textContent = 'Montando…';
    try {
      const d = await api('/api/deck-data?year=' + $('#dk-year').value);
      const secs = Object.fromEntries($$('[data-sec]').map(i => [i.dataset.sec, i.checked]));
      const sel = new Set($$('[data-pid]').filter(i => i.checked).map(i => i.dataset.pid));
      S.deck = buildDeckModel(d, { title: $('#dk-title').value, subtitle: $('#dk-sub').value, secs, sel });
      renderDeckPreview(); $('#dk-export').disabled = false;
    } catch (er) { toast('⚠️ ' + esc(er.message)); }
    $('#dk-prev').disabled = false; $('#dk-prev').textContent = '👁 Gerar preview';
  };
  $('#dk-export').onclick = async () => {
    $('#dk-export').disabled = true; $('#dk-export').textContent = 'Gerando PPTX…';
    try { await exportDeck(S.deck); toast('✅ PPTX gerado!', { ac: true }); } catch (er) { console.error(er); toast('⚠️ Falha ao gerar: ' + esc(er.message)); }
    $('#dk-export').disabled = false; $('#dk-export').textContent = '⬇ Exportar PPTX';
  };
}

function journeyText(p, year) {
  const n = p.nickname || p.name.split(' ')[0];
  const h1 = p.months.slice(0, 6).reduce((a, b) => a + b, 0), h2 = p.months.slice(6).reduce((a, b) => a + b, 0);
  const activeMonths = p.months.filter(Boolean).length;
  const trend = activeMonths < 3 ? '' : h2 > h1 * 1.2 && h1 > 0 ? ` Ficou mais presente no 2º semestre (+${Math.round((h2 - h1) / h1 * 100)}% de interações).` : h1 > h2 * 1.2 && h2 > 0 ? ' Teve um 1º semestre mais movimentado que o 2º.' : ' Manteve o ritmo ao longo do ano.';
  const parts = [];
  if (p.joinedAt) parts.push(`${n} está no time desde ${p.joinedAt}.`);
  const acts = [p.posts && `${p.posts} post${p.posts > 1 ? 's' : ''}`, p.kudosReceived.length && `${p.kudosReceived.length} Valeu${p.kudosReceived.length > 1 ? 's' : ''} recebido${p.kudosReceived.length > 1 ? 's' : ''}`, p.peers && `conversas com ${p.peers} pessoa${p.peers > 1 ? 's' : ''}`].filter(Boolean);
  if (acts.length) parts.push(`Em ${year} no HIVE/MIND: ${acts.join(', ')}.`);
  if (trend) parts.push(trend.trim());
  if (p.retro.next) parts.push(`Meta para ${year + 1}: ${p.retro.next.replace(/[.!]?$/, '.')}`);
  return parts.join(' ').trim() || `Escreva aqui a caminhada de ${n} em ${year}.`;
}
function buildDeckModel(d, o) {
  const slides = []; const Y = d.year; const people = d.people.filter(p => o.sel.has(p.id));
  const mediaUrl = p => p.avatar ? `/media/${p.avatar}` : p.avatarUrl || null;
  if (o.secs.cover) slides.push({ type: 'cover', title: o.title, subtitle: o.subtitle, date: `Dezembro de ${Y}` });
  if (o.secs.numbers) {
    const t = d.team;
    slides.push({ type: 'numbers', title: `${Y} em números`, lead: t.topTags.length ? `Assuntos mais falados: ${t.topTags.join('  ')}` : 'Fonte: HIVE/MIND, interações registradas no ano.', months: d.teamMonths,
      stats: [[t.members, 'pessoas no time'], [t.posts, 'posts na timeline'], [t.kudos, 'Valeus trocados'], [t.messages, 'mensagens no chat'], [t.scraps, 'scraps deixados'], [t.comments, 'comentários']] });
  }
  if (o.secs.person) people.forEach(p => {
    const quote = p.testimonials[0] || p.kudosReceived[0] || (p.retro.moment ? { text: p.retro.moment, from: 'Momento do ano' } : null);
    slides.push({
      type: 'person', pid: p.id, name: p.nickname || p.name.split(' ')[0], full: p.name, sub: [p.squad, p.role].filter(Boolean).join(' · ') || 'Time AI/R Everymind', avatar: mediaUrl(p), initials: initials(p),
      personal: trunc([p.hobbies && `Hobbies: ${p.hobbies}`, ...p.funFacts].filter(Boolean).join('\n') || p.bio || 'Hobbies e curiosidades: preencha no Cadastro Geral.', 260),
      professional: trunc([p.retro.win && `Conquista: ${p.retro.win}`, p.retro.learned && `Aprendeu: ${p.retro.learned}`].filter(Boolean).join('\n') || `${p.role || 'Função'}${p.squad ? ' no squad ' + p.squad : ''}. Peça para ${p.nickname || p.name.split(' ')[0]} responder a retrospectiva.`, 260),
      journey: trunc(journeyText(p, Y), 340),
      stats: [[p.posts + p.comments, 'posts e comentários'], [p.kudosReceived.length, 'Valeus recebidos'], [p.peers, 'pessoas no chat'], [p.scrapsReceived + p.testimonials.length, 'recados recebidos']],
      months: p.months, quote: quote ? { text: trunc(quote.text, 150), from: quote.from } : null
    });
  });
  if (o.secs.awards) {
    const top = (fn, min = 1) => { const best = people.slice().sort((a, b) => fn(b) - fn(a))[0]; return best && fn(best) >= min ? best : null; };
    const nm = p => p.nickname || p.name.split(' ')[0];
    const items = [
      ['Mais reconhecido', top(p => p.kudosReceived.length), p => pl(p.kudosReceived.length, 'Valeu recebido', 'Valeus recebidos')],
      ['Rei do Scrap', top(p => p.scrapsSent), p => pl(p.scrapsSent, 'scrap enviado', 'scraps enviados')],
      ['Mais conectado', top(p => p.peers), p => 'conversou com ' + pl(p.peers, 'pessoa', 'pessoas')],
      ['Lenda dos Jogos', top(p => p.wins), p => pl(p.wins, 'vitória', 'vitórias') + " no Sala de Jogos"],
      ['Fã-clube', top(p => p.fans), p => pl(p.fans, 'fã', 'fãs') + ' no perfil'],
      ['Post do ano', top(p => p.topPost ? p.topPost.reactions : 0), p => pl(p.topPost.reactions, 'reação', 'reações') + ' num post']
    ].filter(([, p]) => p).map(([title, p, det]) => ({ title, name: nm(p), detail: det(p) }));
    slides.push({ type: 'awards', title: `Prêmios HIVE/MIND ${Y}`, items: items.length ? items : [{ title: 'Prêmios', name: 'Em breve', detail: 'Os prêmios aparecem conforme o time usa o HIVE/MIND.' }] });
  }
  if (o.secs.moments && d.moments.length) slides.push({ type: 'moments', title: 'Momentos da timeline', items: d.moments.slice(0, 3).map(m => ({ text: trunc(m.text, 180), author: m.author, meta: `${m.reactions} reações · ${m.comments} comentários`, img: m.media ? `/media/${m.media.id}` : null })) });
  if (o.secs.quotes) {
    const qs = []; people.forEach(p => [...p.testimonials, ...p.kudosReceived].forEach(q => qs.push({ text: trunc(q.text, 170), from: q.from, to: p.nickname || p.name.split(' ')[0] })));
    if (qs.length) slides.push({ type: 'quotes', title: 'O que o time disse', items: qs.slice(0, 4) });
  }
  if (o.secs.closing) slides.push({ type: 'closing', title: 'Obrigado, time.', subtitle: `Que venha ${Y + 1}.` });
  return { title: o.title, subtitle: o.subtitle, slides };
}

// Preview editável (o modelo é a fonte; o PPTX é gerado a partir dele)
function ed(i, path, val, cls = '') { return `<div class="ed ${cls}" contenteditable="true" data-i="${i}" data-path="${path}">${esc(val)}</div>`; }
function renderDeckPreview() {
  const el = $('#dk-preview'); const D = S.deck;
  const chart = ms => { const mx = Math.max(1, ...ms); return `<div class="mini-chart">${ms.map((v, k) => `<i style="height:${Math.max(3, v / mx * 100)}%" title="${MONTHS[k]}: ${v}"></i>`).join('')}</div>`; };
  el.innerHTML = `<div class="row" style="justify-content:space-between"><h3 style="margin:0">Preview · ${D.slides.length} slides</h3><span class="small muted">Clique nos textos para editar · ✕ remove o slide</span></div>` + D.slides.map((s, i) => {
    let body = '';
    if (s.type === 'cover' || s.type === 'closing') body = `<div class="sp-cover"><img src="/img/logo-air-everymind.png" class="sp-logo">${ed(i, 'title', s.title, 'sp-h1')}${ed(i, 'subtitle', s.subtitle, 'sp-lead')}${s.date ? ed(i, 'date', s.date, 'sp-eb') : ''}<div class="grid-motif sp-grid">${Array.from({ length: 8 }, (_, k) => `<span class="${k === 6 ? 'on' : ''}"></span>`).join('')}</div></div>`;
    else if (s.type === 'numbers') body = `${ed(i, 'title', s.title, 'sp-h2')}${ed(i, 'lead', s.lead, 'sp-lead')}<div class="sp-split"><div class="sp-stats">${s.stats.map(([n, l]) => `<div class="sp-stat"><b>${n}</b><span>${esc(l)}</span></div>`).join('')}</div><div><div class="sp-eb">Atividade por mês</div>${chart(s.months)}</div></div>`;
    else if (s.type === 'person') body = `<div class="sp-eb">${esc(s.sub)}</div>${ed(i, 'name', s.name, 'sp-h2')}<div class="sp-person">
        <div>${s.avatar ? `<img src="${esc(s.avatar)}" class="sp-photo">` : `<div class="sp-photo sp-ini">${esc(s.initials)}</div>`}<div class="small muted" style="margin-top:6px">${esc(s.full)}</div></div>
        <div class="col" style="gap:8px"><div class="sp-eb">Pessoal</div>${ed(i, 'personal', s.personal, 'sp-txt')}<div class="sp-eb">Profissional</div>${ed(i, 'professional', s.professional, 'sp-txt')}<div class="sp-eb">Caminhada no ano</div>${ed(i, 'journey', s.journey, 'sp-txt')}</div>
        <div class="col" style="gap:8px"><div class="sp-stats two">${s.stats.map(([n, l]) => `<div class="sp-stat"><b>${n}</b><span>${esc(l)}</span></div>`).join('')}</div>${chart(s.months)}${s.quote ? `<div class="sp-quote">${ed(i, 'quote.text', s.quote.text)}<span>— ${esc(s.quote.from)}</span></div>` : ''}</div></div>`;
    else if (s.type === 'awards') body = `${ed(i, 'title', s.title, 'sp-h2')}<div class="sp-cards">${s.items.map((a, k) => `<div class="sp-card ${k === 0 ? 'hl' : ''}"><div class="sp-eb">${esc(a.title)}</div>${ed(i, `items.${k}.name`, a.name, 'sp-big')}${ed(i, `items.${k}.detail`, a.detail, 'small')}</div>`).join('')}</div>`;
    else if (s.type === 'moments') body = `${ed(i, 'title', s.title, 'sp-h2')}<div class="sp-cards three">${s.items.map((m, k) => `<div class="sp-card">${m.img ? `<img src="${m.img}" class="sp-mimg">` : ''}${ed(i, `items.${k}.text`, m.text, 'sp-txt')}<div class="small muted">${esc(m.author)} · ${esc(m.meta)}</div></div>`).join('')}</div>`;
    else if (s.type === 'quotes') body = `${ed(i, 'title', s.title, 'sp-h2')}<div class="sp-cards two">${s.items.map((q, k) => `<div class="sp-card">${ed(i, `items.${k}.text`, '“' + q.text + '”', 'sp-txt')}<div class="small muted">${esc(q.from)} → ${esc(q.to)}</div></div>`).join('')}</div>`;
    return `<div class="sp"><button class="sp-x" data-act="dk-rm" data-i="${i}" title="Remover slide">✕</button><span class="sp-n mono">${String(i + 1).padStart(2, '0')}</span>${body}</div>`;
  }).join('');
  $$('.ed', el).forEach(n => (n.oninput = () => {
    const s = S.deck.slides[+n.dataset.i]; const keys = n.dataset.path.split('.'); let o = s;
    keys.slice(0, -1).forEach(k => (o = o[k])); o[keys[keys.length - 1]] = n.innerText.replace(/^“|”$/g, '');
  }));
}
ACTIONS['dk-rm'] = t => { S.deck.slides.splice(+t.dataset.i, 1); renderDeckPreview(); };

// ---------- Exportação PPTX (padrão AI/R: Arial, 0C0C0C, acento único FF9900) ----------
function loadScript(src) { return new Promise((ok, no) => { if ([...document.scripts].some(s => s.src.endsWith(src))) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('não carregou ' + src)); document.head.appendChild(s); }); }
async function toDataURL(url) {
  try {
    const r = await fetch(url, { credentials: 'same-origin' }); if (!r.ok) return null;
    const b = await r.blob(); if (!/^image\//.test(b.type)) return null;
    return await new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(b); });
  } catch { return null; }
}
async function exportDeck(D) {
  await loadScript('/vendor/pptxgen.bundle.js');
  const p = new PptxGenJS(); p.layout = 'LAYOUT_WIDE'; p.title = D.title; p.company = 'AI/R Everymind';
  const K = '0C0C0C', D2 = '383838', D1 = '646464', GR = 'A7A7A7', MG = 'BDBDBD', FT = '8F8F8F', W = 'FFFFFF', AC = 'FF9900', F = 'Arial', M = 0.62;
  const logo = await toDataURL('/img/logo-air-everymind.png');
  let PN = 0;
  const base = () => { PN++; const s = p.addSlide(); s.background = { color: K }; return s; };
  const foot = s => {
    s.addText(`${D.title} — ${D.subtitle}   |   HIVE/MIND · AI/R Everymind`, { x: M, y: 6.98, w: 9, h: 0.26, fontFace: F, fontSize: 8, color: FT, margin: 0 });
    s.addText(String(PN).padStart(2, '0'), { x: 12.1, y: 6.98, w: 0.6, h: 0.26, fontFace: F, fontSize: 8, bold: true, color: GR, align: 'right', margin: 0 });
  };
  const eyebrow = (s, t, x, y, w) => s.addText(String(t).toUpperCase(), { x, y, w, h: 0.24, fontFace: F, fontSize: 9.5, bold: true, color: GR, charSpacing: 2, margin: 0 });
  const title = (s, t) => s.addText(t, { x: M, y: 0.7, w: 12.1, h: 0.6, fontFace: F, fontSize: 30, bold: true, color: W, margin: 0 });
  const grid = (s, x, y) => { for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) s.addShape(p.ShapeType.rect, { x: x + c * 0.5, y: y + r * 0.5, w: 0.4, h: 0.4, fill: { color: r === 1 && c === 2 ? AC : D2 }, line: { color: r === 1 && c === 2 ? AC : D2 } }); };
  const statCard = (s, x, y, w, h, n, l) => {
    s.addShape(p.ShapeType.rect, { x, y, w, h, fill: { color: D2 }, line: { color: D2 } });
    s.addText(String(n), { x: x + 0.15, y: y + 0.1, w: w - 0.3, h: h * 0.55, fontFace: F, fontSize: 28, bold: true, color: AC, margin: 0, valign: 'bottom' });
    s.addText(l, { x: x + 0.15, y: y + h * 0.62, w: w - 0.3, h: h * 0.32, fontFace: F, fontSize: 9.5, color: MG, margin: 0, valign: 'top' });
  };
  const chart = (s, ms, x, y, w, h) => s.addChart(p.ChartType.bar, [{ name: 'Atividade', labels: MONTHS, values: ms }], {
    x, y, w, h, chartColors: [AC], barGapWidthPct: 45, valAxisHidden: true, valGridLine: { style: 'none' }, catGridLine: { style: 'none' },
    catAxisLabelColor: GR, catAxisLabelFontFace: F, catAxisLabelFontSize: 8, catAxisLineShow: false, showLegend: false, showValue: false
  });
  for (const sl of D.slides) {
    const s = base();
    if (sl.type === 'cover' || sl.type === 'closing') {
      if (logo) s.addImage({ data: logo, x: M, y: 0.55, w: 0.9, h: 0.9 });
      s.addText(sl.title, { x: M, y: 2.5, w: 8.6, h: 1.3, fontFace: F, fontSize: 48, bold: true, color: W, margin: 0, valign: 'bottom' });
      s.addText(sl.subtitle || '', { x: M, y: 3.95, w: 8.6, h: 0.5, fontFace: F, fontSize: 18, color: MG, margin: 0 });
      if (sl.date) eyebrow(s, sl.date, M, 4.65, 6);
      grid(s, 10.4, 5.5); foot(s); continue;
    }
    if (sl.type === 'numbers') {
      eyebrow(s, 'Visão do time', M, 0.42, 6); title(s, sl.title);
      s.addText(sl.lead, { x: M, y: 1.44, w: 12.1, h: 0.32, fontFace: F, fontSize: 12, color: MG, margin: 0 });
      sl.stats.forEach(([n, l], k) => statCard(s, M + (k % 3) * 2.45, 1.95 + Math.floor(k / 3) * 2.3, 2.25, 2.1, n, l));
      eyebrow(s, 'Atividade por mês', 8.25, 1.95, 4.4);
      chart(s, sl.months, 8.15, 2.25, 4.6, 3.95);
      foot(s); continue;
    }
    if (sl.type === 'person') {
      eyebrow(s, sl.sub, M, 0.42, 12); title(s, sl.name);
      const img = sl.avatar && await toDataURL(sl.avatar);
      if (img) s.addImage({ data: img, x: M, y: 1.6, w: 2.6, h: 2.6, sizing: { type: 'cover', w: 2.6, h: 2.6 }, rounding: true });
      else { s.addShape(p.ShapeType.ellipse, { x: M, y: 1.6, w: 2.6, h: 2.6, fill: { color: D2 }, line: { color: D2 } }); s.addText(sl.initials, { x: M, y: 1.6, w: 2.6, h: 2.6, fontFace: F, fontSize: 54, bold: true, color: W, align: 'center', valign: 'middle', margin: 0 }); }
      s.addText(sl.full, { x: M, y: 4.35, w: 2.6, h: 0.3, fontFace: F, fontSize: 10, color: GR, align: 'center', margin: 0 });
      const cx = 3.6, cw = 4.95;
      eyebrow(s, 'Pessoal', cx, 1.6, cw); s.addText(sl.personal, { x: cx, y: 1.86, w: cw, h: 1.25, fontFace: F, fontSize: 10.5, color: W, margin: 0, valign: 'top', fit: 'shrink' });
      eyebrow(s, 'Profissional', cx, 3.2, cw); s.addText(sl.professional, { x: cx, y: 3.46, w: cw, h: 1.15, fontFace: F, fontSize: 10.5, color: W, margin: 0, valign: 'top', fit: 'shrink' });
      eyebrow(s, 'Caminhada no ano', cx, 4.7, cw); s.addText(sl.journey, { x: cx, y: 4.96, w: cw, h: 1.7, fontFace: F, fontSize: 10.5, color: MG, margin: 0, valign: 'top', fit: 'shrink' });
      const rx = 8.85;
      sl.stats.forEach(([n, l], k) => statCard(s, rx + (k % 2) * 1.98, 1.6 + Math.floor(k / 2) * 1.12, 1.86, 1.0, n, l));
      eyebrow(s, 'Interações por mês', rx, 3.92, 3.8);
      chart(s, sl.months, rx - 0.1, 4.12, 4.0, 1.3);
      if (sl.quote) {
        s.addShape(p.ShapeType.rect, { x: rx, y: 5.55, w: 3.84, h: 1.15, fill: { color: D2 }, line: { color: D2 } });
        s.addText([{ text: `“${sl.quote.text}”`, options: { italic: true, color: W, breakLine: true } }, { text: `— ${sl.quote.from}`, options: { color: GR, fontSize: 8.5 } }], { x: rx + 0.12, y: 5.6, w: 3.6, h: 1.05, fontFace: F, fontSize: 9.5, margin: 0, valign: 'middle', fit: 'shrink' });
      }
      foot(s); continue;
    }
    if (sl.type === 'awards') {
      eyebrow(s, 'Reconhecimento', M, 0.42, 6); title(s, sl.title);
      sl.items.slice(0, 6).forEach((a, k) => {
        const x = M + (k % 3) * 4.08, y = 1.9 + Math.floor(k / 3) * 2.45, hl = k === 0;
        s.addShape(p.ShapeType.rect, { x, y, w: 3.9, h: 2.25, fill: { color: hl ? AC : D2 }, line: { color: hl ? AC : D2 } });
        s.addText(a.title.toUpperCase(), { x: x + 0.25, y: y + 0.25, w: 3.4, h: 0.3, fontFace: F, fontSize: 9.5, bold: true, charSpacing: 2, color: hl ? K : GR, margin: 0 });
        s.addText(a.name, { x: x + 0.25, y: y + 0.65, w: 3.4, h: 0.8, fontFace: F, fontSize: 26, bold: true, color: hl ? K : W, margin: 0, valign: 'middle', fit: 'shrink' });
        s.addText(a.detail, { x: x + 0.25, y: y + 1.5, w: 3.4, h: 0.5, fontFace: F, fontSize: 10.5, color: hl ? K : MG, margin: 0, valign: 'top' });
      });
      foot(s); continue;
    }
    if (sl.type === 'moments') {
      eyebrow(s, 'Timeline', M, 0.42, 6); title(s, sl.title);
      for (let k = 0; k < sl.items.length; k++) {
        const m = sl.items[k]; const x = M + k * 4.08, y = 1.9;
        s.addShape(p.ShapeType.rect, { x, y, w: 3.9, h: 4.8, fill: { color: D2 }, line: { color: D2 } });
        const img = m.img && await toDataURL(m.img); let ty = y + 0.25;
        if (img) { s.addImage({ data: img, x: x + 0.2, y: y + 0.2, w: 3.5, h: 2.1, sizing: { type: 'cover', w: 3.5, h: 2.1 } }); ty = y + 2.45; }
        s.addText(m.text, { x: x + 0.25, y: ty, w: 3.4, h: y + 4.0 - ty, fontFace: F, fontSize: 11, color: W, margin: 0, valign: 'top', fit: 'shrink' });
        s.addText(`${m.author} · ${m.meta}`, { x: x + 0.25, y: y + 4.2, w: 3.4, h: 0.4, fontFace: F, fontSize: 9, color: GR, margin: 0 });
      }
      foot(s); continue;
    }
    if (sl.type === 'quotes') {
      eyebrow(s, 'Depoimentos e Valeus', M, 0.42, 6); title(s, sl.title);
      sl.items.forEach((q, k) => {
        const x = M + (k % 2) * 6.13, y = 1.9 + Math.floor(k / 2) * 2.45;
        s.addShape(p.ShapeType.rect, { x, y, w: 5.95, h: 2.25, fill: { color: D2 }, line: { color: D2 } });
        s.addText(`“${q.text}”`, { x: x + 0.3, y: y + 0.25, w: 5.35, h: 1.4, fontFace: F, fontSize: 12, italic: true, color: W, margin: 0, valign: 'top', fit: 'shrink' });
        s.addText(`${q.from} → ${q.to}`, { x: x + 0.3, y: y + 1.75, w: 5.35, h: 0.3, fontFace: F, fontSize: 9.5, bold: true, color: AC, margin: 0 });
      });
      foot(s); continue;
    }
  }
  await p.writeFile({ fileName: `${D.title.replace(/[^\wÀ-ú -]/g, '').trim() || 'apresentacao'}.pptx` });
}

// ---------- Senhas ----------
// Admin: gera uma senha temporária (a senha atual nunca pode ser vista, só o hash fica salvo).
async function resetPassword(uid) {
  const u = S.users[uid] || {}; const nome = esc(u.name || 'esta pessoa');
  if (!confirm(`Redefinir a senha de ${u.name || 'esta pessoa'}?\n\nA senha atual deixa de funcionar e a pessoa sai de todos os aparelhos.`)) return;
  try {
    const r = await api(`/api/users/${uid}/reset-password`, { body: {} });
    if (location.hash.startsWith('#/cadastro')) viewCadastro($('#main'));
    modal(`<h3>🔑 Senha temporária de ${nome}</h3>
      <p class="small muted">Passe esta senha para a pessoa por um canal privado (Teams, WhatsApp). No primeiro acesso ela vai ser obrigada a criar uma senha nova.</p>
      <div class="row" style="gap:8px;margin:14px 0"><input class="grow mono" id="tp-val" readonly value="${esc(r.temp)}" style="font-size:18px;text-align:center"><button class="btn pri" id="tp-copy">📋 Copiar</button></div>
      <div class="small muted">Login: <b>${esc(r.email)}</b> · esta senha não aparece de novo depois que você fechar.</div>
      <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn" data-close>Fechar</button></div>`, el => {
      $('#tp-copy', el).onclick = () => { navigator.clipboard?.writeText(r.temp).then(() => toast('📋 Senha copiada'), () => { $('#tp-val', el).select(); }); };
    });
  } catch (er) { toast('⚠️ ' + esc(er.message)); }
}
// Trocar a própria senha (obrigatório depois de um reset feito pelo admin).
function changePassword(forced) {
  const needCur = S.me.hasPass && !forced;
  const close = modal(`<h3>🔑 ${forced ? 'Crie sua nova senha' : 'Trocar senha'}</h3>
    ${forced ? '<p class="small muted">Um administrador redefiniu sua senha. Para continuar, escolha uma senha só sua.</p>' : ''}
    <form id="pw-f" class="col" style="gap:10px;margin-top:10px">
      ${needCur ? '<input type="password" name="current" placeholder="Senha atual" autocomplete="current-password" required>' : ''}
      <input type="password" name="next" placeholder="Nova senha (6+ caracteres)" minlength="6" autocomplete="new-password" required>
      <input type="password" name="again" placeholder="Repita a nova senha" minlength="6" autocomplete="new-password" required>
      <div class="row" style="justify-content:flex-end;gap:8px">${forced ? '' : '<button type="button" class="btn" data-close>Cancelar</button>'}<button class="btn pri">Salvar senha</button></div>
    </form>`, (el, done) => {
    let unlock = () => {};
    if (forced) { const root = $('#modal-root'), bg = el.parentNode, stop = e => { if (e.target === bg) e.stopPropagation(); }; root.addEventListener('mousedown', stop, true); unlock = () => root.removeEventListener('mousedown', stop, true); }
    $('#pw-f', el).onsubmit = async e => {
      e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
      if (f.next !== f.again) return toast('⚠️ As senhas não conferem.');
      try { await api('/api/me/password', { body: { current: forced ? '' : f.current, next: f.next } }); S.me.mustChangePass = false; S.me.hasPass = true; unlock(); done(); toast('✅ Senha atualizada!'); }
      catch (er) { toast('⚠️ ' + esc(er.message)); }
    };
  });
  return close;
}
// Tela de login: "Esqueci minha senha" avisa os admins.
function forgotPassword(email) {
  modal(`<h3>🔑 Esqueci minha senha</h3>
    <p class="small muted">Digite seu e-mail. Os administradores recebem o pedido, geram uma senha temporária e te passam por Teams ou WhatsApp. No primeiro acesso você cria uma senha nova.</p>
    <form id="fg-f" class="col" style="gap:10px;margin-top:10px">
      <input type="email" name="email" placeholder="seu e-mail" value="${esc(email || '')}" required autocomplete="email">
      <div class="row" style="justify-content:flex-end;gap:8px"><button type="button" class="btn" data-close>Cancelar</button><button class="btn pri">Pedir nova senha</button></div>
    </form>`, (el, done) => {
    $('#fg-f', el).onsubmit = async e => {
      e.preventDefault();
      try { await api('/api/auth/forgot', { body: { email: e.target.email.value } }); done(); toast('📨 Pedido enviado. Se o e-mail tiver conta, um admin vai te passar a senha temporária.'); }
      catch (er) { toast('⚠️ ' + esc(er.message)); }
    };
  });
}
