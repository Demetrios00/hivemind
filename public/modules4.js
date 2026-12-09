// Jog'AI (cliente): Truco, Última Carta e Tabuleir'AI. Usa act(), S.roomState, modal(), toast() e esc() do app.js.
GAMES.push(
  { k: 'truco', ic: '🃏', n: 'Truco', d: 'Truco paulista com vira e manilha. Em dupla (4) ou mano a mano (2). Peça truco, aumente para seis, nove, doze… ou corra. Quem fizer 12 pontos vence.', p: '2 ou 4 jogadores · tempo real' },
  { k: 'ultima', ic: '🎴', n: 'Última Carta', d: 'Descarte combinando cor ou número. Tem bloqueio, inverter, +2, coringa e +4. Com uma carta na mão, grite "Última!" ou os outros te pegam.', p: '2 a 8 jogadores · tempo real' },
  { k: 'tabuleiro', ic: '🎲', n: "Tabuleir'AI", d: 'Ande pelo tabuleiro e acerte perguntas de conhecimentos gerais para comprar lugares. Quem cai na casa do outro paga aluguel, e acertar a pergunta corta o aluguel pela metade.', p: '2 a 6 jogadores · tempo real' }
);
const G_META = Object.fromEntries(GAMES.map(g => [g.k, g]));
G_META.codigo = G_META.codigo || { ic: '🕵️', n: 'Código Secreto' }; G_META.velha = G_META.velha || { ic: '⭕', n: 'Jogo da Velha' };
GAMES.push({ k: 'stop', ic: '✋', n: 'Stop', d: 'Sorteia uma letra e todo mundo corre para preencher as categorias (nome, animal, cor…). Quem completar tudo grita STOP. Depois o time vota nas respostas: única vale 10, repetida 5.', p: '2 a 10 jogadores · tempo real' });
G_META.stop = GAMES[GAMES.length - 1];
const TABLE_GAMES = ['truco', 'ultima', 'tabuleiro', 'stop'];

drawRooms = function (list) {
  const el = $('#rooms'); if (!el) return;
  el.innerHTML = list.map(r => { const g = G_META[r.kind] || {}; return `<div class="room"><span style="font-size:22px">${g.ic || '🎮'}</span><div class="grow"><b>${esc(r.name)}</b><div class="small muted">${g.n || r.kind} · ${r.players} jogador${r.players === 1 ? '' : 'es'} · ${r.phase === 'lobby' ? 'aguardando' : r.phase === 'over' ? 'encerrada' : 'em jogo'}</div></div><span class="mono small muted room-id">#${r.id}</span><a class="btn pri sm" href="#/jogo/${r.id}">Entrar</a></div>`; }).join('') || '<div class="small muted">Nenhuma sala aberta. Crie uma escolhendo um jogo acima.</div>';
};
const _gamePick = gamePick;
gamePick = function (k) {
  if (!TABLE_GAMES.includes(k)) return _gamePick(k);
  const g = G_META[k];
  modal(`<h2>${g.ic} Nova sala: ${g.n}</h2><div class="col"><input id="rm-name" maxlength="40" placeholder="Nome da sala" value="${esc(g.n)} de ${esc(display(S.me))}"><div class="small muted">${esc(g.p)}. Depois de criar, mande o link para o time.</div><div class="row" style="justify-content:flex-end"><button class="btn" data-close>Cancelar</button><button class="btn pri" id="rm-go">Criar e entrar</button></div></div>`, (m, close) => {
    $('#rm-go', m).onclick = () => S.socket.emit('game:create', { kind: k, name: $('#rm-name', m).value }, r => { close(); location.hash = '#/jogo/' + r.id; });
  });
};
const _drawRoom = drawRoom;
drawRoom = function () {
  const r = S.roomState; const main = $('#main');
  if (!r || !main || !TABLE_GAMES.includes(r.kind)) return _drawRoom();
  const keep = main.scrollTop;
  ({ truco: drawTruco, ultima: drawUltima, tabuleiro: drawTab, stop: drawStop })[r.kind](main, r);
  main.scrollTop = keep;
};

// ---------- peças comuns ----------
const mySeat = r => r.seats.findIndex(s => s.id === S.me.id);
function tableHead(r, extra = '') {
  const g = G_META[r.kind];
  return `<div class="g-head"><a href="#/jogos" class="btn ghost sm">← Jog'AI</a><b class="grow g-title">${g.ic} ${esc(r.name)}</b>${extra}<button class="btn ghost sm" data-act="copy-room" title="Copiar link da sala">🔗 <span class="hide-xs">Convidar</span></button></div>`;
}
function lobby(r, note) {
  const me = mySeat(r); const g = G_META[r.kind];
  const ranking = r.kind === 'tabuleiro' && r.b && r.b.ranking ? `<div class="card"><h3>Resultado</h3>${r.b.ranking.map((x, i) => `<div class="row small" style="margin-top:6px"><b class="mono">${i + 1}º</b><span class="grow">${esc(x.name)}</span><span class="mono">${x.worth < 0 ? 'faliu' : x.worth}</span></div>`).join('')}</div>` : '';
  return `${tableHead(r)}
    ${r.phase === 'over' ? `<div class="g-status g-win">🏆 ${r.winnerIds.map(id => esc((r.seats.find(s => s.id === id) || {}).name || '')).join(' e ')} venceu!</div>` : ''}
    <div class="g-lobby">
      <div class="card"><h3>Mesa · ${r.seats.length}/${r.max}</h3>
        <div class="g-seats">${r.seats.map((s, i) => `<div class="g-seat ${s.id === S.me.id ? 'me' : ''}"><span class="g-tok t${i}">${esc(s.name[0] || '?')}</span>${esc(s.name)}${r.kind === 'truco' && r.seats.length === 4 ? `<span class="chip">Dupla ${i % 2 ? 'B' : 'A'}</span>` : ''}</div>`).join('') || '<div class="small muted">Ninguém sentado ainda.</div>'}</div>
        <div class="row wrap" style="margin-top:12px">${me < 0 ? `<button class="btn" data-act="g-do" data-a="sit" ${r.seats.length >= r.max ? 'disabled' : ''}>🪑 Sentar</button>` : `<button class="btn ghost" data-act="g-do" data-a="stand">Levantar</button>`}
          <button class="btn pri" data-act="g-do" data-a="start" ${r.seats.length < r.min ? 'disabled' : ''}>${r.phase === 'over' ? '🔁 Jogar de novo' : '▶ Começar'}</button></div>
        <div class="small muted" style="margin-top:8px">${note}</div></div>
      ${ranking}
      <div class="card"><h3>Como jogar</h3><div class="small muted">${esc(g.d)}</div></div>
    </div>
    ${logBox(r)}`;
}
const logBox = r => `<details class="card g-log"><summary><b>Registro da partida</b></summary><div class="cs-log">${r.log.slice().reverse().map(l => `<div>${esc(l.msg)}</div>`).join('') || '—'}</div></details>`;
ACTIONS['g-do'] = t => act({ type: t.dataset.a });

// ---------- Truco ----------
const RED = s => s === '♥' || s === '♦';
const pcard = (c, attrs = '', cls = '') => c ? `<div class="pc ${RED(c.s) ? 'red' : ''} ${cls}" ${attrs}><b>${c.r}</b><span>${c.s}</span></div>` : `<div class="pc back ${cls}" ${attrs}></div>`;
function drawTruco(main, r) {
  if (r.phase !== 'play') { main.innerHTML = lobby(r, 'Truco é com 2 ou 4 pessoas. Com 4, quem senta em 1º e 3º joga junto contra 2º e 4º.'); return; }
  const t = r.t; const me = t.me; const n = r.seats.length; const myTeam = me >= 0 ? me % 2 : 0;
  const pts = [t.score[myTeam], t.score[1 - myTeam]];
  const teamLbl = k => r.seats.filter((s, i) => i % 2 === k).map(s => esc(s.name)).join(' + ');
  const order = me >= 0 ? [...Array(n)].map((_, k) => (me + k) % n) : [...Array(n).keys()];
  const others = order.slice(me >= 0 ? 1 : 0);
  const name = i => esc(r.seats[i].name);
  const tableCards = t.table.map(x => `<div class="pc-slot"><div class="small muted">${name(x.seat)}</div>${pcard(x.card)}</div>`).join('');
  const trick = k => t.tricks[k] === undefined ? '<i></i>' : t.tricks[k] === -1 ? '<i class="tie" title="empate">=</i>' : `<i class="${t.tricks[k] === myTeam ? 'us' : 'them'}"></i>`;
  const pend = t.pending; const mustAnswer = pend && me >= 0 && pend.byTeam !== myTeam;
  let status;
  if (pend) status = mustAnswer ? `🗣️ ${esc(pend.by)} pediu <b>${({ 3: 'TRUCO', 6: 'SEIS', 9: 'NOVE', 12: 'DOZE' })[pend.value]}</b>! Sua dupla responde.` : `🗣️ Esperando a resposta para ${pend.value} pontos…`;
  else status = t.turn === me ? '<b>Sua vez</b>: escolha uma carta.' : `Vez de ${name(t.turn)}`;
  main.innerHTML = `${tableHead(r, `<span class="chip ac">Mão vale ${t.value}</span>`)}
    <div class="tr-score"><div><div class="eyebrow">${me >= 0 ? 'Nós' : 'Dupla A'}</div><b>${pts[0]}</b><div class="small muted">${teamLbl(myTeam)}</div></div><span class="muted">×</span><div><div class="eyebrow">${me >= 0 ? 'Eles' : 'Dupla B'}</div><b>${pts[1]}</b><div class="small muted">${teamLbl(1 - myTeam)}</div></div></div>
    <div class="tr-table card">
      <div class="tr-opps">${others.map(i => `<div class="tr-opp ${t.turn === i && !pend ? 'turn' : ''}"><span class="g-tok t${i}">${esc(r.seats[i].name[0])}</span><div><b>${name(i)}</b><div class="small muted">${i % 2 === myTeam && me >= 0 ? 'parceiro' : 'adversário'} · ${t.counts[i]} carta${t.counts[i] === 1 ? '' : 's'}${t.dealer === i ? ' · deu as cartas' : ''}</div></div></div>`).join('')}</div>
      <div class="tr-mid">
        <div class="tr-vira"><div class="small muted">Vira</div>${pcard(t.vira, '', 'sm')}<div class="small">Manilha: <b>${t.manilha}</b></div></div>
        <div class="tr-played">${tableCards || `<span class="muted small">${t.last && t.last.length ? 'Última vaza: ' + t.last.map(x => x.card ? x.card.r + x.card.s : '🂠').join(' · ') : 'Mesa vazia'}</span>`}</div>
        <div class="tr-tricks"><div class="small muted">Vazas</div><div class="tr-dots">${trick(0)}${trick(1)}${trick(2)}</div></div>
      </div>
      <div class="g-status" style="margin:10px 0 0">${status}</div>
    </div>
    ${me >= 0 ? `<div class="tr-hand">${t.hand.map((c, i) => pcard(c, t.turn === me && !pend ? `data-act="tr-play" data-i="${i}" tabindex="0"` : '', t.turn === me && !pend ? 'can' : 'dim')).join('')}</div>
    <div class="row wrap g-actions">
      ${mustAnswer ? `<button class="btn pri" data-act="g-do" data-a="accept">✅ Desce!</button>${pend.value < 12 ? `<button class="btn" data-act="g-do" data-a="raise">⬆️ ${({ 3: 'SEIS', 6: 'NOVE', 9: 'DOZE' })[pend.value]}!</button>` : ''}<button class="btn ghost" data-act="g-do" data-a="run">🏃 Correr</button>` : ''}
      ${t.canRaise ? `<button class="btn pri" data-act="g-do" data-a="truco">🗣️ ${({ 1: 'TRUCO', 3: 'SEIS', 6: 'NOVE', 9: 'DOZE' })[t.value]}!</button>` : ''}
      ${t.turn === me && !pend && t.tricks.length > 0 ? `<label class="row small muted tr-hide"><input type="checkbox" id="tr-hidden" style="width:auto"> jogar coberta</label>` : ''}
    </div>` : '<div class="center small muted" style="margin-top:12px">Você está assistindo.</div>'}
    ${logBox(r)}`;
}
ACTIONS['tr-play'] = t => { const h = $('#tr-hidden'); act({ type: 'play', index: +t.dataset.i, hidden: !!(h && h.checked) }); };

// ---------- Última Carta ----------
const U_LBL = { bloq: '⊘', volta: '⇄', '+2': '+2', cor: '◐', '+4': '+4' };
const U_COLS = ['laranja', 'azul', 'verde', 'roxo'];
const ucard = (c, attrs = '', cls = '') => `<div class="uc ${c.c || 'wild'} ${c.chosen ? 'ch-' + c.chosen : ''} ${cls}" ${attrs}><b>${U_LBL[c.v] || c.v}</b></div>`;
function drawUltima(main, r) {
  if (r.phase !== 'play') { main.innerHTML = lobby(r, 'De 2 a 8 pessoas. Cada um começa com 7 cartas.'); return; }
  const u = r.u; const me = u.me; const n = r.seats.length;
  const myTurn = u.turn === me;
  main.innerHTML = `${tableHead(r, `<span class="chip">${u.dir === 1 ? '↻ horário' : '↺ anti-horário'}</span>`)}
    <div class="uc-players">${r.seats.map((s, i) => `<div class="tr-opp ${u.turn === i ? 'turn' : ''} ${s.id === S.me.id ? 'me' : ''}"><span class="g-tok t${i}">${esc(s.name[0])}</span><div><b>${esc(s.name)}</b><div class="small muted">${u.counts[i]} carta${u.counts[i] === 1 ? '' : 's'}${u.declared.includes(s.id) ? ' · 📣' : ''}</div></div>${u.exposed.includes(s.id) && s.id !== S.me.id && me >= 0 ? `<button class="btn sm pri" data-act="uc-catch" data-id="${s.id}">🫵 Pegar!</button>` : ''}</div>`).join('')}</div>
    <div class="card uc-mid">
      <button class="uc-deck" data-act="g-do" data-a="draw" ${myTurn && !u.drawn ? '' : 'disabled'} title="Comprar"><span>${u.deck}</span><small>comprar</small></button>
      ${ucard(u.top, '', 'big')}
      <div class="uc-color"><div class="small muted">Cor da vez</div><span class="uc-dot ${u.color}"></span><b>${esc(u.color)}</b></div>
    </div>
    <div class="g-status">${me < 0 ? 'Você está assistindo.' : myTurn ? (u.drawn ? 'Você comprou uma carta que serve: jogue ou passe.' : '<b>Sua vez</b>: jogue uma carta que combine ou compre.') : `Vez de ${esc(r.seats[u.turn].name)}`}</div>
    ${me >= 0 ? `<div class="uc-hand">${u.hand.map(c => ucard(c, c.ok ? `data-act="uc-play" data-id="${c.id}" data-w="${c.c ? '' : 1}" tabindex="0"` : '', c.ok ? 'can' : 'dim')).join('')}</div>
    <div class="row wrap g-actions">
      ${u.hand.length <= 2 && !u.declared.includes(S.me.id) ? `<button class="btn pri" data-act="g-do" data-a="ultima">📣 Última!</button>` : ''}
      ${myTurn && u.drawn ? `<button class="btn" data-act="g-do" data-a="pass">Passar</button>` : ''}
    </div>` : ''}
    ${logBox(r)}`;
}
ACTIONS['uc-catch'] = t => act({ type: 'catch', target: t.dataset.id });
ACTIONS['uc-play'] = t => {
  if (!t.dataset.w) return act({ type: 'play', cardId: t.dataset.id });
  modal(`<h2>Escolha a próxima cor</h2><div class="uc-pick">${U_COLS.map(c => `<button class="uc-dot big ${c}" data-c="${c}" title="${c}"></button>`).join('')}</div>`, (m, close) => {
    $$('[data-c]', m).forEach(b => (b.onclick = () => { close(); act({ type: 'play', cardId: t.dataset.id, color: b.dataset.c }); }));
  });
};

// ---------- Tabuleir'AI ----------
// 24 casas num anel 7×7: 0 no canto inferior direito, anda para a esquerda, sobe, vai para a direita e desce.
function cellRC(i) {
  if (i <= 6) return [7, 7 - i];
  if (i <= 12) return [7 - (i - 6), 1];
  if (i <= 18) return [1, 1 + (i - 12)];
  return [1 + (i - 18), 7];
}
const CAT_IC = ['🌍', '📜', '🔬', '⚽', '🎬', '💻', '🎵', '🍲'];
let tabTimer = null;
function drawTab(main, r) {
  clearInterval(tabTimer);
  if (r.phase !== 'play') { main.innerHTML = lobby(r, `De 2 a 6 pessoas. Cada um começa com 1.500. Depois de ${r.maxRounds} rodadas, vence o maior patrimônio (dinheiro + casas).`); return; }
  const b = r.b; const me = mySeat(r); const myTurn = b.turn === me; const seatIdx = Object.fromEntries(r.seats.map((s, i) => [s.id, i]));
  const cells = r.board.map((c, i) => {
    const [row, col] = cellRC(i); const owner = b.owner[i]; const here = r.seats.map((s, k) => b.players[s.id].pos === i && !b.players[s.id].out ? `<span class="g-tok sm t${k}" title="${esc(s.name)}">${esc(s.name[0])}</span>` : '').join('');
    const ic = c.type === 'prop' ? CAT_IC[c.cat] : ({ start: '🏁', cafe: '☕', quiz: '❓', luck: '🍀', meeting: '😴' })[c.type];
    return `<div class="tb-cell ${c.type} ${owner ? 'own o' + seatIdx[owner] : ''} ${i === b.players[r.seats[b.turn].id].pos ? 'cur' : ''}" style="grid-row:${row};grid-column:${col}" title="${esc(c.name)}${c.type === 'prop' ? ` · ${r.cats[c.cat]} · preço ${c.price} · aluguel ${c.rent}` : ''}">
      <div class="tb-ic">${ic}</div><div class="tb-n">${esc(c.name)}</div>${c.type === 'prop' ? `<div class="tb-p mono">${owner ? '🏠 ' + esc(r.seats[seatIdx[owner]].name.split(' ')[0]) : c.price}</div>` : ''}<div class="tb-toks">${here}</div></div>`;
  }).join('');
  let center = '';
  const turnName = esc(r.seats[b.turn].name);
  if (b.phase === 'roll') center = myTurn ? `<div class="tb-big">Sua vez!</div><button class="btn pri" data-act="g-do" data-a="roll">🎲 Rolar os dados</button>` : `<div class="tb-big">Vez de ${turnName}</div><div class="small muted">aguardando os dados…</div>`;
  if (b.phase === 'question' && b.q) {
    const q = b.q; const why = { buy: 'Acerte para poder comprar esta casa.', rent: 'Acerte e pague só metade do aluguel.', bonus: 'Acerte e ganhe 100. Errou, paga 50.', bonus2: 'Pergunta bônus: acerte e ganhe 200. Errou, paga 50.' }[q.purpose];
    center = `<div class="tb-q"><div class="row" style="justify-content:space-between"><span class="chip">${CAT_IC[q.cat]} ${esc(q.catName)}</span><span class="mono small" id="tb-clock"></span></div>
      <div class="tb-qt">${esc(q.text)}</div><div class="small muted">${myTurn ? why : `${turnName} está respondendo. ${why}`}</div>
      <div class="quiz-opts">${q.options.map((o, i) => `<button ${myTurn ? `data-act="tb-ans" data-i="${i}"` : 'disabled'}>${esc(o)}</button>`).join('')}</div></div>`;
  }
  if (b.phase === 'buy' && b.offer) {
    const c = r.board[b.offer.pos];
    center = myTurn ? `<div class="tb-big">✅ Acertou!</div><div>Comprar <b>${esc(c.name)}</b> por <b>${c.price}</b>?</div><div class="row" style="justify-content:center;margin-top:10px"><button class="btn pri" data-act="g-do" data-a="buy">🏠 Comprar</button><button class="btn" data-act="g-do" data-a="skip">Agora não</button></div>` : `<div class="tb-big">${turnName} acertou</div><div class="small muted">decidindo se compra ${esc(c.name)}…</div>`;
  }
  const lq = b.lastQ && b.phase !== 'question' ? `<div class="tb-last small"><b>${esc(b.lastQ.name)}</b> ${b.lastQ.ok ? 'acertou ✅' : 'errou ❌'} · “${esc(b.lastQ.text)}” Resposta: <b>${esc(b.lastQ.options[b.lastQ.answer])}</b></div>` : '';
  main.innerHTML = `${tableHead(r, `<span class="chip">Rodada ${Math.min(b.round, r.maxRounds)}/${r.maxRounds}</span>`)}
    <div class="tb-wrap">
      <div class="tb-board">${cells}<div class="tb-center">${b.dice ? `<div class="tb-dice">${b.dice.map(d => `<span>${'⚀⚁⚂⚃⚄⚅'[d - 1]}</span>`).join('')}</div>` : ''}${center}${lq}</div></div>
      <div class="col tb-side">
        <div class="card"><h3>Jogadores</h3>${r.seats.map((s, i) => { const p = b.players[s.id]; return `<div class="tb-pl ${b.turn === i ? 'turn' : ''} ${p.out ? 'out' : ''}"><span class="g-tok t${i}">${esc(s.name[0])}</span><div class="grow"><b>${esc(s.name)}</b>${p.skip ? ' <span class="chip">😴 na reunião</span>' : ''}<div class="small muted">${p.out ? 'faliu' : `💰 ${p.money} · patrimônio ${b.worth[s.id]}`}</div></div></div>`; }).join('')}</div>
        ${logBox(r)}
      </div>
    </div>`;
  if (b.phase === 'question' && b.q) {
    const tick = () => {
      const left = Math.max(0, Math.ceil((b.q.deadline - Date.now()) / 1000)); const el = $('#tb-clock');
      if (el) el.textContent = `⏱ ${left}s`;
      if (left <= 0) { clearInterval(tabTimer); if (me >= 0) setTimeout(() => act({ type: 'timeout' }), 300 + Math.random() * 900); }
    };
    tick(); tabTimer = setInterval(tick, 1000);
  }
}
ACTIONS['tb-ans'] = t => { $$('[data-act="tb-ans"]').forEach(x => (x.disabled = true)); act({ type: 'answer', index: +t.dataset.i }); };

// ---------- Stop ----------
let stTimer = null, stSendT = null;
const stNorm = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const stOk = (t, L) => { const n = stNorm(t); return !!n && n[0] === L.toLowerCase(); };
function stClock(deadline) {
  clearInterval(stTimer); if (!deadline) return;
  const tick = () => { const el = $('#st-clock'); if (!el) return clearInterval(stTimer); const s = Math.max(0, Math.ceil((deadline - Date.now()) / 1000)); el.textContent = `⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; el.classList.toggle('hot', s <= 15); };
  tick(); stTimer = setInterval(tick, 500);
}
const stInputs = () => $$('#st-form input').map(i => i.value);
const stSend = () => { clearTimeout(stSendT); stSendT = null; act({ type: 'answers', list: stInputs() }); };
function drawStop(main, r) {
  const st = r.st; const me = mySeat(r); const isHost = r.hostId === S.me.id;
  if (r.phase !== 'play') {
    clearInterval(stTimer);
    const cfg = r.cfg; const final = st && st.phase === 'final';
    main.innerHTML = lobby(r, `De 2 a 10 pessoas. ${cfg.rounds} rodada${cfg.rounds > 1 ? 's' : ''}, ${cfg.cats.length} categorias.`);
    const extra = `${final ? `<div class="card"><h3>Placar final</h3>${stRanking(r)}</div>` : ''}
      <div class="card"><h3>Regras da sala</h3>${isHost ? '<div class="small muted">Você criou a sala: escolha as categorias (3 a 12) e o número de rodadas.</div>' : '<div class="small muted">Quem criou a sala escolhe as categorias.</div>'}
        <div class="st-cats">${r.catsAll.map((c, i) => `<button class="st-cat ${cfg.cats.includes(i) ? 'on' : ''}" ${isHost ? `data-act="st-cat" data-i="${i}"` : 'disabled'}>${esc(c)}</button>`).join('')}</div>
        <label class="row small" style="margin-top:10px;gap:8px">Rodadas <select id="st-rounds" style="width:auto" ${isHost ? '' : 'disabled'}>${[1, 2, 3, 4, 5, 6, 7, 8, 10].map(n => `<option ${n === cfg.rounds ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>`;
    $('.g-lobby', main).insertAdjacentHTML('beforeend', extra);
    const sel = $('#st-rounds'); if (sel && isHost) sel.onchange = () => act({ type: 'config', cats: cfg.cats, rounds: +sel.value });
    return;
  }
  const head = tableHead(r, `<span class="chip">Rodada ${st.round}/${st.rounds}</span>`);
  const players = r.seats.map((s, i) => `<span class="st-pl ${st.ready && st.ready[s.id] ? 'ready' : ''}"><span class="g-tok sm t${i}">${esc(s.name[0])}</span>${esc(s.name)}${st.phase === 'answer' ? ` <b class="mono">${st.filled[s.id]}/${st.cats.length}</b>` : st.phase === 'review' && st.ready[s.id] ? ' ✓' : ''}</span>`).join('');
  if (st.phase === 'answer' || st.phase === 'stopping') {
    const key = st.round + st.letter; const form = $('#st-form');
    if (form && form.dataset.key === key) { // não redesenha os campos para não perder o que a pessoa está digitando
      $('#st-players').innerHTML = players;
      if (st.phase === 'stopping') { $('#st-status').innerHTML = `✋ <b>STOP${st.stoppedBy ? ' de ' + esc(st.stoppedBy) : ''}!</b> Enviando respostas…`; $$('#st-form input').forEach(i => (i.disabled = true)); $('#st-stop') && ($('#st-stop').disabled = true); if (stSendT !== 'sent') { stSend(); stSendT = 'sent'; } }
      stClock(st.deadline); return;
    }
    const mine = (st.answers[S.me.id] || []);
    main.innerHTML = `${head}
      <div class="st-top"><div class="st-letter" aria-label="Letra da rodada">${st.letter}</div><div class="grow"><div class="eyebrow">Letra da rodada</div><div id="st-status" class="small muted">${st.phase === 'stopping' ? '✋ STOP! Enviando respostas…' : 'Preencha tudo começando com a letra e grite STOP.'}</div></div><span class="st-clock mono" id="st-clock"></span></div>
      <div class="st-players" id="st-players">${players}</div>
      ${me >= 0 ? `<form id="st-form" data-key="${key}" class="st-form" autocomplete="off">${st.cats.map((c, i) => `<label class="st-field"><span>${esc(c)}</span><input data-i="${i}" maxlength="40" value="${esc(mine[i] || '')}" placeholder="${st.letter}…" ${st.phase !== 'answer' ? 'disabled' : ''} autocapitalize="words"></label>`).join('')}
        <button class="btn pri st-stop" id="st-stop" type="submit" disabled>✋ STOP!</button></form>` : '<div class="card empty">Você está assistindo esta rodada.</div>'}
      ${logBox(r)}`;
    stSendT = null;
    const f = $('#st-form');
    if (f) {
      const upd = () => { const v = stInputs(); $('#st-stop').disabled = !v.every(x => stOk(x, st.letter)); $$('#st-form input').forEach(i => i.classList.toggle('bad', !!i.value.trim() && !stOk(i.value, st.letter))); };
      f.oninput = () => { upd(); clearTimeout(stSendT); stSendT = setTimeout(stSend, 400); };
      f.onsubmit = e => { e.preventDefault(); act({ type: 'stop', list: stInputs() }); };
      f.onkeydown = e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); const n = $(`#st-form input[data-i="${+e.target.dataset.i + 1}"]`); n ? n.focus() : $('#st-stop').disabled || f.requestSubmit(); } };
      upd(); const first = $$('#st-form input').find(i => !i.value); first && innerWidth > 820 && first.focus();
    }
    stClock(st.deadline); return;
  }
  if (st.phase === 'review') {
    main.innerHTML = `${head}
      <div class="st-top"><div class="st-letter">${st.letter}</div><div class="grow"><div class="eyebrow">Hora de conferir</div><div class="small muted">Toque em 👎 nas respostas que não valem. Se mais da metade votar contra, a resposta é anulada.</div></div><span class="st-clock mono" id="st-clock"></span></div>
      <div class="st-players">${players}</div>
      <div class="st-review">${st.cats.map((c, ci) => `<div class="card"><h3>${esc(c)}</h3>${r.seats.map((s, i) => { const a = (st.answers[s.id] || [])[ci] || ''; const v = (st.votes[s.id + '|' + ci] || []); const okL = st.valid[s.id][ci]; const mineVote = v.includes(S.me.id); const killed = okL && v.length * 2 > r.seats.length - 1;
        return `<div class="st-ans ${!okL || killed ? 'bad' : ''}"><span class="g-tok sm t${i}">${esc(s.name[0])}</span><span class="grow">${a ? esc(a) : '<i class="muted">em branco</i>'}${a && !okL ? ' <span class="chip">letra errada</span>' : ''}</span>${okL && s.id !== S.me.id && me >= 0 ? `<button class="btn sm ${mineVote ? 'pri' : 'ghost'}" data-act="st-vote" data-t="${s.id}" data-c="${ci}" title="Não vale">👎 ${v.length || ''}</button>` : v.length ? `<span class="small muted">👎 ${v.length}</span>` : ''}</div>`; }).join('')}</div>`).join('')}</div>
      ${me >= 0 ? `<div class="row g-actions"><button class="btn ${st.ready[S.me.id] ? '' : 'pri'}" data-act="g-do" data-a="ready">${st.ready[S.me.id] ? '↩ Ainda não terminei' : '✅ Terminei de conferir'}</button></div>` : ''}
      ${logBox(r)}`;
    stClock(st.deadline); return;
  }
  clearInterval(stTimer);
  main.innerHTML = `${head}
    <div class="g-status g-win">Rodada ${st.round} · letra ${st.letter}</div>
    <div class="card st-table-wrap"><table class="tbl st-table"><thead><tr><th>Jogador</th>${st.cats.map(c => `<th>${esc(c)}</th>`).join('')}<th>Rodada</th><th>Total</th></tr></thead><tbody>
      ${r.seats.map(s => { const p = st.roundPts[s.id]; return `<tr><td><b>${esc(s.name)}</b></td>${st.cats.map((c, ci) => `<td class="pts p${p[ci]}">${esc((st.answers[s.id] || [])[ci] || '—')}<small>${p[ci]}</small></td>`).join('')}<td class="mono">${p.reduce((a, b) => a + b, 0)}</td><td class="mono"><b>${st.total[s.id] || 0}</b></td></tr>`; }).join('')}</tbody></table></div>
    <div class="card"><h3>Placar</h3>${stRanking(r)}</div>
    ${me >= 0 ? `<div class="row g-actions"><button class="btn pri" data-act="g-do" data-a="next">▶ Próxima rodada</button></div>` : ''}
    ${logBox(r)}`;
}
function stRanking(r) {
  const st = r.st; return r.seats.map((s, i) => ({ s, i, t: st.total[s.id] || 0 })).sort((a, b) => b.t - a.t).map((x, k) => `<div class="row small" style="margin-top:6px"><b class="mono">${k + 1}º</b><span class="g-tok sm t${x.i}">${esc(x.s.name[0])}</span><span class="grow">${esc(x.s.name)}</span><b class="mono">${x.t}</b></div>`).join('');
}
ACTIONS['st-vote'] = t => act({ type: 'vote', target: t.dataset.t, ci: +t.dataset.c });
ACTIONS['st-cat'] = t => { const r = S.roomState; const i = +t.dataset.i; const cats = r.cfg.cats.includes(i) ? r.cfg.cats.filter(x => x !== i) : [...r.cfg.cats, i]; act({ type: 'config', cats, rounds: r.cfg.rounds }); };
