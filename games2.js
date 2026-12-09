// Jogos de mesa em tempo real: Truco (paulista), Última Carta (descarte por cor/número) e Tabuleir'AI (compra de casas + perguntas).
// Interface comum: create(name, hostId) · act(room, uid, uname, action) -> erro|null · view(room, uid) · summary(room)
const rid = () => Math.random().toString(36).slice(2, 8).toUpperCase();
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const log = (r, msg) => { r.log.push({ t: Date.now(), msg }); if (r.log.length > 60) r.log.shift(); };
const seatOf = (r, uid) => r.seats.findIndex(s => s.id === uid);

function base(kind, name, hostId, min, max) {
  return { id: rid(), kind, name, hostId, seats: [], min, max, phase: 'lobby', winnerIds: [], log: [], createdAt: Date.now() };
}
// Ações de mesa comuns a todos: sentar, levantar, iniciar.
function lobbyAct(r, uid, uname, a, start) {
  if (a.type === 'sit') {
    if (r.phase === 'play') return 'Partida em andamento. Espere acabar para sentar.';
    if (seatOf(r, uid) >= 0) return null;
    if (r.seats.length >= r.max) return 'Mesa cheia.';
    r.seats.push({ id: uid, name: uname }); log(r, `${uname} sentou na mesa.`); return null;
  }
  if (a.type === 'stand') {
    if (r.phase === 'play') return 'Não dá para sair no meio da partida.';
    const i = seatOf(r, uid); if (i >= 0) { r.seats.splice(i, 1); log(r, `${uname} saiu da mesa.`); } return null;
  }
  if (a.type === 'start') {
    if (r.phase === 'play' && uid !== r.hostId) return 'Só quem criou a sala pode reiniciar.';
    if (r.seats.length < r.min) return `Precisa de pelo menos ${r.min} jogadores sentados.`;
    if (seatOf(r, uid) < 0 && uid !== r.hostId) return 'Sente na mesa para iniciar.';
    const err = start(r); if (err) return err;
    r.phase = 'play'; r.winnerIds = []; return null;
  }
  return undefined; // não é ação de mesa
}

// =====================================================================
// TRUCO PAULISTA — 2 ou 4 jogadores (duplas: lugares 1+3 contra 2+4). Partida até 12 pontos.
// =====================================================================
const T_RANKS = ['4', '5', '6', '7', 'Q', 'J', 'K', 'A', '2', '3'];
const T_SUITS = ['♦', '♠', '♥', '♣']; // força das manilhas: ouros < espadas < copas < paus (zap)
const T_NEXT = { 1: 3, 3: 6, 6: 9, 9: 12 };
const T_NAME = { 3: 'TRUCO', 6: 'SEIS', 9: 'NOVE', 12: 'DOZE' };
const tTeam = (r, seat) => seat % 2;
function tPower(t, c) { return c.r === t.manilha ? 100 + T_SUITS.indexOf(c.s) : T_RANKS.indexOf(c.r); }
function tDeal(r) {
  const t = r.t; const n = r.seats.length;
  const deck = shuffle(T_RANKS.flatMap(rk => T_SUITS.map(s => ({ r: rk, s }))));
  t.hands = {}; r.seats.forEach(s => (t.hands[s.id] = deck.splice(0, 3)));
  t.vira = deck.pop(); t.manilha = T_RANKS[(T_RANKS.indexOf(t.vira.r) + 1) % 10];
  t.table = []; t.tricks = []; t.value = 1; t.pending = null; t.lastRaise = null;
  t.starter = (t.dealer + 1) % n; t.turn = t.starter;
  log(r, `Nova mão. Vira: ${t.vira.r}${t.vira.s} · manilha: ${t.manilha}.`);
}
function tHandWinner(tr) {
  const w = [0, 1].map(k => tr.filter(x => x === k).length);
  if (w[0] >= 2) return 0; if (w[1] >= 2) return 1;
  if (tr.length >= 2) {
    if (tr[0] === -1 && tr[1] !== -1) return tr[1];
    if (tr[0] !== -1 && tr[1] === -1) return tr[0];
  }
  if (tr.length === 3) {
    if (tr[2] === -1) return tr[0] !== -1 ? tr[0] : (tr[1] !== -1 ? tr[1] : null);
    return tr[2];
  }
  return undefined; // a mão continua
}
function tEndHand(r, team, pts, why) {
  const t = r.t;
  if (team === null) log(r, 'Mão empatada: ninguém pontua.');
  else { t.score[team] += pts; log(r, `${why ? why + ' ' : ''}Dupla ${tTeamLabel(r, team)} leva ${pts} ponto${pts > 1 ? 's' : ''}. Placar ${t.score[0]} × ${t.score[1]}.`); }
  if (team !== null && t.score[team] >= 12) {
    r.phase = 'over'; r.winnerIds = r.seats.filter((s, i) => tTeam(r, i) === team).map(s => s.id);
    log(r, `🏆 ${tTeamLabel(r, team)} venceu a partida!`); return;
  }
  t.dealer = (t.dealer + 1) % r.seats.length; tDeal(r);
}
const tTeamLabel = (r, team) => r.seats.filter((s, i) => tTeam(r, i) === team).map(s => s.name).join(' e ');
const truco = {
  title: 'Truco', icon: '🃏',
  create: (name, hostId) => base('truco', name, hostId, 2, 4),
  start(r) {
    if (r.seats.length === 3) return 'Truco é com 2 ou 4 jogadores.';
    r.t = { score: [0, 0], dealer: Math.floor(Math.random() * r.seats.length) }; tDeal(r); return null;
  },
  act(r, uid, uname, a) {
    const L = lobbyAct(r, uid, uname, a, truco.start); if (L !== undefined) return L;
    if (r.phase !== 'play') return 'A partida não começou.';
    const t = r.t; const me = seatOf(r, uid); if (me < 0) return 'Você não está na mesa.';
    const myTeam = tTeam(r, me); const n = r.seats.length;
    if (a.type === 'play') {
      if (t.pending) return 'Responda o truco primeiro.';
      if (t.turn !== me) return 'Não é sua vez.';
      const h = t.hands[uid]; const c = h[a.index]; if (!c) return 'Carta inválida.';
      h.splice(a.index, 1); t.table.push({ seat: me, card: c, hidden: !!a.hidden && t.tricks.length > 0 });
      if (t.table.length < n) { t.turn = (t.turn + 1) % n; return null; }
      // fecha a vaza
      const pw = t.table.map(x => (x.hidden ? -1 : tPower(t, x.card)));
      const max = Math.max(...pw); const tops = t.table.filter((x, i) => pw[i] === max);
      const teams = [...new Set(tops.map(x => tTeam(r, x.seat)))];
      const res = teams.length === 1 ? teams[0] : -1;
      t.tricks.push(res); t.last = t.table; t.table = [];
      log(r, res === -1 ? `Vaza ${t.tricks.length}: empachou.` : `Vaza ${t.tricks.length}: ${r.seats[tops[0].seat].name} fez.`);
      t.starter = tops[0].seat; t.turn = t.starter;
      const hw = tHandWinner(t.tricks);
      if (hw !== undefined) tEndHand(r, hw, t.value);
      return null;
    }
    if (a.type === 'truco') {
      if (t.pending) return 'Já tem um pedido na mesa.';
      if (t.turn !== me) return 'Peça truco na sua vez.';
      if (t.value >= 12) return 'A mão já vale o máximo.';
      if (t.lastRaise === myTeam) return 'Sua dupla já aumentou. Agora é com o adversário.';
      if (t.score[0] === 11 || t.score[1] === 11) return 'Mão de onze: não vale pedir truco.';
      t.pending = { byTeam: myTeam, value: T_NEXT[t.value], by: uname };
      log(r, `🗣️ ${uname}: ${T_NAME[t.pending.value]}!`); return null;
    }
    if (['accept', 'raise', 'run'].includes(a.type)) {
      if (!t.pending) return 'Não há pedido de truco.';
      if (t.pending.byTeam === myTeam) return 'Quem responde é a outra dupla.';
      if (a.type === 'accept') { t.value = t.pending.value; t.lastRaise = t.pending.byTeam; log(r, `${uname}: desce! Mão valendo ${t.value}.`); t.pending = null; return null; }
      if (a.type === 'run') { const p = t.pending; t.pending = null; tEndHand(r, p.byTeam, t.value, `${uname} correu.`); return null; }
      if (t.pending.value >= 12) return 'Não dá para aumentar além de 12.';
      t.value = t.pending.value; t.lastRaise = t.pending.byTeam;
      t.pending = { byTeam: myTeam, value: T_NEXT[t.value], by: uname };
      log(r, `🗣️ ${uname}: ${T_NAME[t.pending.value]}!`); return null;
    }
    return 'Ação desconhecida.';
  },
  view(r, uid) {
    const out = { ...r, t: undefined };
    if (r.t) {
      const t = r.t; const me = seatOf(r, uid);
      out.t = { score: t.score, vira: t.vira, manilha: t.manilha, value: t.value, pending: t.pending, turn: t.turn, tricks: t.tricks, dealer: t.dealer,
        table: t.table.map(x => ({ seat: x.seat, card: x.hidden ? null : x.card })), last: (t.last || []).map(x => ({ seat: x.seat, card: x.hidden ? null : x.card })),
        counts: r.seats.map(s => (t.hands[s.id] || []).length), hand: me >= 0 ? t.hands[uid] : null, me,
        canRaise: me >= 0 && !t.pending && t.turn === me && t.value < 12 && t.lastRaise !== tTeam(r, me) && t.score[0] !== 11 && t.score[1] !== 11 };
    }
    return out;
  }
};

// =====================================================================
// ÚLTIMA CARTA — 2 a 8 jogadores. Descarte combinando cor ou valor; quem zerar a mão vence.
// =====================================================================
const U_COLORS = ['laranja', 'azul', 'verde', 'roxo'];
function uDeck() {
  let n = 0; const d = []; const c = (col, v) => d.push({ id: 'c' + (n++), c: col, v });
  U_COLORS.forEach(col => { c(col, '0'); for (let k = 1; k <= 9; k++) { c(col, String(k)); c(col, String(k)); } ['bloq', 'volta', '+2'].forEach(v => { c(col, v); c(col, v); }); });
  for (let k = 0; k < 4; k++) { c(null, 'cor'); c(null, '+4'); }
  return shuffle(d);
}
const U_LBL = { bloq: '⊘', volta: '⇄', '+2': '+2', cor: '◐', '+4': '+4' };
const uName = card => `${U_LBL[card.v] || card.v}${card.c ? ' ' + card.c : ''}`;
function uDraw(u, uid, k) {
  for (let i = 0; i < k; i++) {
    if (!u.deck.length) { const top = u.discard.pop(); u.deck = shuffle(u.discard.map(x => ({ ...x, chosen: undefined }))); u.discard = [top]; }
    if (!u.deck.length) break; u.hands[uid].push(u.deck.pop());
  }
}
const uNext = (r, from, steps = 1) => { const n = r.seats.length; return ((from + r.u.dir * steps) % n + n) % n; };
const uCanPlay = (u, card) => !card.c || card.c === u.color || card.v === u.discard[u.discard.length - 1].v;
const ultima = {
  title: 'Última Carta', icon: '🎴',
  create: (name, hostId) => base('ultima', name, hostId, 2, 8),
  start(r) {
    const u = r.u = { deck: uDeck(), discard: [], hands: {}, dir: 1, turn: 0, drawn: null, declared: {}, exposed: {} };
    r.seats.forEach(s => { u.hands[s.id] = []; uDraw(u, s.id, 7); });
    let first; do { first = u.deck.pop(); if (!/^\d$/.test(first.v)) u.deck.unshift(first); } while (!/^\d$/.test(first.v));
    u.discard.push(first); u.color = first.c; u.turn = Math.floor(Math.random() * r.seats.length);
    log(r, `Começou! Primeira carta: ${uName(first)}. ${r.seats[u.turn].name} abre.`); return null;
  },
  act(r, uid, uname, a) {
    const L = lobbyAct(r, uid, uname, a, ultima.start); if (L !== undefined) return L;
    if (r.phase !== 'play') return 'A partida não começou.';
    const u = r.u; const me = seatOf(r, uid); if (me < 0) return 'Você não está na mesa.';
    const hand = u.hands[uid];
    if (a.type === 'ultima') { if (hand.length > 2) return 'Só dá para gritar com 2 cartas ou menos.'; u.declared[uid] = true; delete u.exposed[uid]; log(r, `📣 ${uname}: ÚLTIMA!`); return null; }
    if (a.type === 'catch') {
      const target = r.seats.find(s => s.id === a.target); if (!target || !u.exposed[target.id]) return 'Não dá para pegar essa pessoa agora.';
      delete u.exposed[target.id]; uDraw(u, target.id, 2); log(r, `🫵 ${uname} pegou ${target.name} sem gritar "última": +2 cartas.`); return null;
    }
    if (u.turn !== me) return 'Não é sua vez.';
    if (a.type === 'draw') {
      if (u.drawn) return 'Você já comprou nesta vez.';
      uDraw(u, uid, 1); const card = hand[hand.length - 1];
      if (card && uCanPlay(u, card)) { u.drawn = card.id; log(r, `${uname} comprou uma carta.`); }
      else { log(r, `${uname} comprou e passou.`); u.turn = uNext(r, me); u.drawn = null; }
      return null;
    }
    if (a.type === 'pass') { if (!u.drawn) return 'Compre uma carta antes de passar.'; u.drawn = null; u.turn = uNext(r, me); log(r, `${uname} passou.`); return null; }
    if (a.type === 'play') {
      const i = hand.findIndex(c => c.id === a.cardId); const card = hand[i]; if (!card) return 'Carta inválida.';
      if (u.drawn && card.id !== u.drawn) return 'Depois de comprar, só dá para jogar a carta comprada.';
      if (!uCanPlay(u, card)) return 'Essa carta não combina com a cor nem com o valor da mesa.';
      if (!card.c && !U_COLORS.includes(a.color)) return 'Escolha a próxima cor.';
      hand.splice(i, 1); u.discard.push({ ...card, chosen: card.c ? undefined : a.color }); u.color = card.c || a.color; u.drawn = null;
      log(r, `${uname} jogou ${uName(card)}${card.c ? '' : ' → ' + a.color}.`);
      if (!hand.length) { r.phase = 'over'; r.winnerIds = [uid]; log(r, `🏆 ${uname} zerou a mão e venceu!`); return null; }
      if (hand.length === 1 && !u.declared[uid]) u.exposed[uid] = true; else delete u.exposed[uid];
      if (hand.length > 1) delete u.declared[uid];
      const n = r.seats.length;
      if (card.v === 'volta') { u.dir *= -1; u.turn = n === 2 ? me : uNext(r, me); }
      else if (card.v === 'bloq') u.turn = uNext(r, me, 2);
      else if (card.v === '+2' || card.v === '+4') { const vic = uNext(r, me); uDraw(u, r.seats[vic].id, card.v === '+2' ? 2 : 4); log(r, `${r.seats[vic].name} compra ${card.v.slice(1)} e perde a vez.`); u.turn = uNext(r, me, 2); }
      else u.turn = uNext(r, me);
      return null;
    }
    return 'Ação desconhecida.';
  },
  view(r, uid) {
    const out = { ...r, u: undefined };
    if (r.u) {
      const u = r.u; const me = seatOf(r, uid);
      out.u = { top: u.discard[u.discard.length - 1], color: u.color, dir: u.dir, turn: u.turn, deck: u.deck.length, counts: r.seats.map(s => u.hands[s.id].length),
        exposed: Object.keys(u.exposed), declared: Object.keys(u.declared), me, hand: me >= 0 ? u.hands[uid].map(c => ({ ...c, ok: u.turn === me && uCanPlay(u, c) && (!u.drawn || u.drawn === c.id) })) : null, drawn: u.turn === me ? u.drawn : null };
    }
    return out;
  }
};

// =====================================================================
// TABULEIR'AI — 2 a 6 jogadores. Ande pelo tabuleiro, acerte perguntas para comprar casas e pagar menos aluguel.
// =====================================================================
const CATS = ['Geografia', 'História', 'Ciência', 'Esportes', 'Cinema e TV', 'Tecnologia', 'Música', 'Comida e Bebida'];
const Q = {
  'Geografia': [
    ['Qual é a capital da Austrália?', ['Sydney', 'Melbourne', 'Camberra', 'Perth'], 2],
    ['Qual é o maior oceano do planeta?', ['Atlântico', 'Índico', 'Pacífico', 'Ártico'], 2],
    ['Em que continente fica o Egito?', ['Ásia', 'África', 'Europa', 'Oceania'], 1],
    ['Qual rio que passa pelo Brasil é o mais extenso?', ['São Francisco', 'Paraná', 'Amazonas', 'Tocantins'], 2],
    ['Qual é a capital do Canadá?', ['Toronto', 'Ottawa', 'Vancouver', 'Montreal'], 1],
    ['Qual estado brasileiro tem a maior área?', ['Pará', 'Mato Grosso', 'Amazonas', 'Minas Gerais'], 2],
    ['Qual país tem o mapa em formato de bota?', ['Grécia', 'Itália', 'Portugal', 'Chile'], 1],
    ['Qual é a montanha mais alta do mundo?', ['K2', 'Aconcágua', 'Everest', 'Kilimanjaro'], 2],
    ['Qual é a capital da Argentina?', ['Montevidéu', 'Buenos Aires', 'Santiago', 'Assunção'], 1],
    ['Quantos estados tem o Brasil, sem contar o Distrito Federal?', ['24', '25', '26', '27'], 2]
  ],
  'História': [
    ['Em que ano a esquadra de Cabral chegou ao Brasil?', ['1492', '1500', '1520', '1600'], 1],
    ['Quem proclamou a independência do Brasil?', ['Dom Pedro I', 'Dom Pedro II', 'Tiradentes', 'Deodoro da Fonseca'], 0],
    ['Em que ano a Lei Áurea aboliu a escravidão no Brasil?', ['1822', '1850', '1888', '1889'], 2],
    ['Qual muro caiu em 1989, símbolo do fim da Guerra Fria?', ['Muralha da China', 'Muro de Berlim', 'Muralha de Adriano', 'Muro das Lamentações'], 1],
    ['Quem foi o primeiro ser humano a pisar na Lua?', ['Yuri Gagarin', 'Buzz Aldrin', 'Neil Armstrong', 'Michael Collins'], 2],
    ['Qual civilização construiu Machu Picchu?', ['Astecas', 'Maias', 'Incas', 'Olmecas'], 2],
    ['Em que ano começou a Segunda Guerra Mundial?', ['1914', '1929', '1939', '1945'], 2],
    ['Qual cidade era a capital do Brasil antes de Brasília?', ['Salvador', 'São Paulo', 'Rio de Janeiro', 'Belo Horizonte'], 2],
    ['Em que ano Brasília foi inaugurada?', ['1950', '1960', '1964', '1970'], 1],
    ['Qual navegador chegou à América em 1492?', ['Vasco da Gama', 'Pedro Álvares Cabral', 'Cristóvão Colombo', 'Fernão de Magalhães'], 2]
  ],
  'Ciência': [
    ['Qual é o símbolo químico do ouro?', ['Ag', 'Au', 'Go', 'Or'], 1],
    ['Qual planeta é conhecido como Planeta Vermelho?', ['Vênus', 'Júpiter', 'Marte', 'Saturno'], 2],
    ['Quantos ossos tem, em média, o corpo humano adulto?', ['106', '206', '306', '406'], 1],
    ['Qual gás as plantas absorvem na fotossíntese?', ['Oxigênio', 'Nitrogênio', 'Gás carbônico', 'Hélio'], 2],
    ['Qual é o maior planeta do Sistema Solar?', ['Saturno', 'Júpiter', 'Netuno', 'Terra'], 1],
    ['Ao nível do mar, a água ferve a quantos graus Celsius?', ['90', '100', '110', '120'], 1],
    ['Qual órgão bombeia o sangue pelo corpo?', ['Pulmão', 'Fígado', 'Coração', 'Rim'], 2],
    ['Qual é a fórmula química da água?', ['CO2', 'H2O', 'O2', 'NaCl'], 1],
    ['Quem formulou a teoria da relatividade?', ['Isaac Newton', 'Albert Einstein', 'Galileu Galilei', 'Nikola Tesla'], 1],
    ['Qual é, aproximadamente, a velocidade da luz no vácuo?', ['300 mil km/s', '30 mil km/s', '3 mil km/s', '3 milhões de km/s'], 0]
  ],
  'Esportes': [
    ['Quantas Copas do Mundo masculinas o Brasil venceu?', ['3', '4', '5', '6'], 2],
    ['Quantos jogadores cada time tem em campo no futebol?', ['9', '10', '11', '12'], 2],
    ['Em que categoria Ayrton Senna foi campeão mundial?', ['Fórmula Indy', 'Fórmula 1', 'MotoGP', 'Rali'], 1],
    ['De quantos em quantos anos acontecem os Jogos Olímpicos de Verão?', ['2', '3', '4', '5'], 2],
    ['Qual país sediou a Copa do Mundo de 2014?', ['Alemanha', 'África do Sul', 'Brasil', 'Rússia'], 2],
    ['Quantos sets um time precisa vencer para ganhar uma partida de vôlei?', ['2', '3', '4', '5'], 1],
    ['Que lance do futebol foi popularizado por Leônidas da Silva?', ['Chapéu', 'Bicicleta', 'Elástico', 'Lambreta'], 1],
    ['Quem é a maior medalhista olímpica do Brasil, após Paris 2024?', ['Daiane dos Santos', 'Rebeca Andrade', 'Marta', 'Rayssa Leal'], 1],
    ['Em que esporte se disputa o torneio de Wimbledon?', ['Golfe', 'Tênis', 'Críquete', 'Polo'], 1],
    ['Em quais esportes um saque que o adversário não devolve se chama "ace"?', ['Tênis e vôlei', 'Futebol e futsal', 'Basquete e handebol', 'Natação e remo'], 0]
  ],
  'Cinema e TV': [
    ['Qual filme brasileiro ganhou o Oscar de Melhor Filme Internacional em 2025?', ['Central do Brasil', 'Cidade de Deus', 'Ainda Estou Aqui', 'O Auto da Compadecida'], 2],
    ['Quem dirigiu "Titanic" (1997)?', ['Steven Spielberg', 'James Cameron', 'Ridley Scott', 'Martin Scorsese'], 1],
    ['Em que cidade fictícia o Batman protege os moradores?', ['Metrópolis', 'Gotham', 'Springfield', 'Star City'], 1],
    ['Que personagem de "Toy Story" diz "Ao infinito e além"?', ['Woody', 'Buzz Lightyear', 'Rex', 'Slinky'], 1],
    ['Qual série se passa na cidade fictícia de Hawkins?', ['Dark', 'Stranger Things', 'Lost', 'Twin Peaks'], 1],
    ['Como se chama o leãozinho protagonista de "O Rei Leão"?', ['Mufasa', 'Scar', 'Simba', 'Nala'], 2],
    ['Em que novela aparece a vilã Nazaré Tedesco?', ['Avenida Brasil', 'Senhora do Destino', 'O Clone', 'Laços de Família'], 1],
    ['Quantos filmes tem a saga principal de "Harry Potter"?', ['6', '7', '8', '9'], 2],
    ['Em "Star Wars", quem é o pai de Luke Skywalker?', ['Obi-Wan Kenobi', 'Darth Vader', 'Yoda', 'Han Solo'], 1],
    ['Qual programa infantil da TV brasileira foi apresentado por Xuxa a partir de 1986?', ['Bom Dia & Cia', 'Xou da Xuxa', 'TV Colosso', 'Castelo Rá-Tim-Bum'], 1]
  ],
  'Tecnologia': [
    ['O que significa a sigla PDF?', ['Portable Document Format', 'Printed Data File', 'Personal Document File', 'Public Data Format'], 0],
    ['Quem fundou a Microsoft ao lado de Paul Allen?', ['Steve Jobs', 'Bill Gates', 'Mark Zuckerberg', 'Larry Page'], 1],
    ['Qual linguagem define o estilo visual das páginas web?', ['HTML', 'CSS', 'SQL', 'Python'], 1],
    ['Em que ano foi lançado o primeiro iPhone?', ['2005', '2007', '2009', '2010'], 1],
    ['Quantos bits tem um byte?', ['4', '8', '16', '32'], 1],
    ['Qual rede social dos anos 2000 tinha scraps e depoimentos?', ['Fotolog', 'Orkut', 'MySpace', 'Hi5'], 1],
    ['O que significa a sigla IA?', ['Internet Avançada', 'Inteligência Artificial', 'Interface Automática', 'Integração Aplicada'], 1],
    ['Qual comando SQL consulta dados de uma tabela?', ['INSERT', 'UPDATE', 'SELECT', 'DELETE'], 2],
    ['Qual empresa comprou o Android em 2005?', ['Apple', 'Google', 'Samsung', 'Microsoft'], 1],
    ['O que é phishing?', ['Golpe que imita alguém confiável para roubar dados', 'Defeito físico no disco', 'Backup na nuvem', 'Linguagem de programação'], 0]
  ],
  'Música': [
    ['Quem ficou conhecido como "Rei do Pop"?', ['Elvis Presley', 'Michael Jackson', 'Prince', 'Freddie Mercury'], 1],
    ['Que gênero nasceu no Rio no fim dos anos 1950, com João Gilberto?', ['Samba-enredo', 'Bossa nova', 'Axé', 'Forró'], 1],
    ['Quantas cordas tem um violão tradicional?', ['4', '5', '6', '7'], 2],
    ['Qual banda gravou "Hey Jude"?', ['Rolling Stones', 'The Beatles', 'Queen', 'The Who'], 1],
    ['Quem compôs "Garota de Ipanema" com Vinicius de Moraes?', ['Tom Jobim', 'Chico Buarque', 'Caetano Veloso', 'Gilberto Gil'], 0],
    ['Qual cantor é chamado de "Rei" no Brasil?', ['Roberto Carlos', 'Erasmo Carlos', 'Tim Maia', 'Ney Matogrosso'], 0],
    ['Qual instrumento tem teclas brancas e pretas?', ['Violino', 'Piano', 'Flauta', 'Bateria'], 1],
    ['Freddie Mercury era vocalista de qual banda?', ['Queen', 'Kiss', 'U2', 'Aerosmith'], 0],
    ['Qual ritmo embala as festas juninas nordestinas?', ['Funk', 'Forró', 'Rock', 'Tango'], 1],
    ['Luiz Gonzaga ficou conhecido como o Rei do...', ['Samba', 'Baião', 'Rock', 'Pagode'], 1]
  ],
  'Comida e Bebida': [
    ['De que país vem a pizza margherita?', ['França', 'Itália', 'Espanha', 'Grécia'], 1],
    ['Qual é o ingrediente principal do guacamole?', ['Tomate', 'Abacate', 'Pimentão', 'Milho'], 1],
    ['Qual feijão é usado na feijoada tradicional?', ['Carioca', 'Preto', 'Branco', 'Fradinho'], 1],
    ['O açaí é nativo de qual região do Brasil?', ['Sul', 'Nordeste', 'Norte', 'Centro-Oeste'], 2],
    ['O sushi é um prato típico de qual país?', ['China', 'Coreia do Sul', 'Japão', 'Tailândia'], 2],
    ['Qual drinque leva cachaça, limão, açúcar e gelo?', ['Mojito', 'Caipirinha', 'Margarita', 'Cuba Libre'], 1],
    ['Pão de queijo é um quitute típico de qual estado?', ['Bahia', 'Minas Gerais', 'Rio Grande do Sul', 'Pará'], 1],
    ['Qual grão é a base do risoto?', ['Quinoa', 'Arroz', 'Trigo', 'Cevada'], 1],
    ['O acarajé é típico de qual estado?', ['Pernambuco', 'Bahia', 'Ceará', 'Maranhão'], 1],
    ['Além do chocolate, qual é o ingrediente principal do brigadeiro?', ['Leite condensado', 'Creme de leite', 'Doce de leite', 'Leite de coco'], 0]
  ]
};
// 24 casas em volta do tabuleiro (cantos: 0 Início, 6 Café, 12 Pergunta bônus, 18 Reunião)
const PROPS = [['Monte Everest', 0], ['Rio Amazonas', 0], ['Pirâmides', 1], ['Muro de Berlim', 1], ['Laboratório', 2], ['Telescópio', 2], ['Maracanã', 3], ['Wimbledon', 3],
  ['Hollywood', 4], ['Cannes', 4], ['Vale do Silício', 5], ['Data Center', 5], ['Abbey Road', 6], ['Sambódromo', 6], ['Mercadão', 7], ['Cantina', 7]];
const BOARD = (() => {
  const b = []; let p = 0; const prop = () => { const [n, cat] = PROPS[p]; const price = 100 + p * 20; p++; return { type: 'prop', name: n, cat, price, rent: Math.round(price * 0.35 / 10) * 10 }; };
  const side = mid => [prop(), prop(), mid, prop(), prop()];
  b.push({ type: 'start', name: 'Início' }, ...side({ type: 'luck', name: 'Sorte ou revés' }));
  b.push({ type: 'cafe', name: 'Café ☕' }, ...side({ type: 'quiz', name: 'Pergunta' }));
  b.push({ type: 'quiz', name: 'Pergunta bônus', bonus: true }, ...side({ type: 'luck', name: 'Sorte ou revés' }));
  b.push({ type: 'meeting', name: 'Reunião longa' }, ...side({ type: 'quiz', name: 'Pergunta' }));
  return b;
})();
const LUCK = [['Entrega no prazo: bônus de 100.', 100], ['O cliente elogiou seu trabalho: ganhe 150.', 150], ['Esqueceu a reunião: pague 80.', -80], ['Licença de software vencida: pague 120.', -120],
  ['Recebeu um Valeu do time: ganhe 50.', 50], ['Hora extra paga: ganhe 80.', 80], ['Notebook caiu da mesa: pague 100.', -100], ['Avance até o Início e receba 150.', 'start'], ['Vá direto para o Café.', 'cafe']];
const START_MONEY = 1500, PASS_START = 150, MAX_ROUNDS = 12, Q_TIME = 40000;
function bAsk(r, cat, purpose) {
  const b = r.b; const pool = Q[CATS[cat]]; b.used[cat] = b.used[cat] || [];
  if (b.used[cat].length >= pool.length) b.used[cat] = [];
  let i; do { i = Math.floor(Math.random() * pool.length); } while (b.used[cat].includes(i)); b.used[cat].push(i);
  const [text, opts, ans] = pool[i]; const order = shuffle([0, 1, 2, 3]);
  b.q = { cat, catName: CATS[cat], text, options: order.map(k => opts[k]), answer: order.indexOf(ans), purpose, deadline: Date.now() + Q_TIME };
  b.phase = 'question';
}
const bPlayer = (r, i) => r.b.players[r.seats[i].id];
function bNextTurn(r) {
  const b = r.b; const n = r.seats.length; b.q = null; b.offer = null;
  const alive = r.seats.filter(s => !b.players[s.id].out);
  if (alive.length <= 1) return bFinish(r);
  let t = b.turn;
  for (let k = 0; k < n; k++) {
    t = (t + 1) % n; if (t === 0) b.round++;
    if (b.round > MAX_ROUNDS) return bFinish(r);
    const p = bPlayer(r, t); if (p.out) continue;
    if (p.skip) { p.skip = false; log(r, `☕ ${r.seats[t].name} ainda está na reunião e perde a vez.`); continue; }
    break;
  }
  b.turn = t; b.phase = 'roll'; b.dice = null;
}
function bWorth(r, uid) { const b = r.b; return b.players[uid].money + BOARD.reduce((s, c, i) => s + (b.owner[i] === uid ? c.price : 0), 0); }
function bFinish(r) {
  r.phase = 'over'; const ranking = r.seats.map(s => ({ s, w: r.b.players[s.id].out ? -1 : bWorth(r, s.id) })).sort((a, b) => b.w - a.w);
  r.winnerIds = [ranking[0].s.id]; r.b.phase = 'over'; r.b.ranking = ranking.map(x => ({ name: x.s.name, worth: x.w }));
  log(r, `🏆 ${ranking[0].s.name} venceu com patrimônio de ${ranking[0].w}!`);
}
function bPay(r, uid, amount, toUid) {
  const b = r.b; const p = b.players[uid]; p.money -= amount; if (toUid) b.players[toUid].money += amount;
  if (p.money < 0) {
    p.out = true; Object.keys(b.owner).forEach(i => { if (b.owner[i] === uid) delete b.owner[i]; });
    log(r, `💸 ${r.seats[seatOf(r, uid)].name} faliu e saiu do jogo.`);
  }
}
function bLand(r) {
  const b = r.b; const uid = r.seats[b.turn].id; const p = b.players[uid]; const cell = BOARD[p.pos]; const name = r.seats[b.turn].name;
  if (cell.type === 'prop') {
    const owner = b.owner[p.pos];
    if (!owner) { if (p.money < cell.price) { log(r, `${name} parou em ${cell.name}, mas não tem dinheiro para comprar.`); return bNextTurn(r); } return bAsk(r, cell.cat, 'buy'); }
    if (owner === uid) { log(r, `${name} descansou na própria casa ${cell.name}.`); return bNextTurn(r); }
    return bAsk(r, cell.cat, 'rent');
  }
  if (cell.type === 'quiz') return bAsk(r, Math.floor(Math.random() * CATS.length), cell.bonus ? 'bonus2' : 'bonus');
  if (cell.type === 'luck') {
    const [txt, eff] = LUCK[Math.floor(Math.random() * LUCK.length)]; log(r, `🍀 ${name}: ${txt}`);
    if (eff === 'start') { p.pos = 0; p.money += PASS_START; }
    else if (eff === 'cafe') p.pos = 6;
    else if (eff > 0) p.money += eff; else bPay(r, uid, -eff);
    return bNextTurn(r);
  }
  if (cell.type === 'meeting') { p.skip = true; log(r, `😴 ${name} caiu numa reunião longa e perde a próxima vez.`); return bNextTurn(r); }
  log(r, `${name} parou no ${cell.name}.`); return bNextTurn(r);
}
function bAnswer(r, chosen) {
  const b = r.b; const uid = r.seats[b.turn].id; const p = b.players[uid]; const cell = BOARD[p.pos]; const q = b.q; const ok = chosen === q.answer; const name = r.seats[b.turn].name;
  b.lastQ = { text: q.text, options: q.options, answer: q.answer, chosen, ok, name };
  log(r, `${ok ? '✅' : '❌'} ${name} ${ok ? 'acertou' : 'errou'} (${q.catName}).`);
  if (q.purpose === 'buy') { if (ok) { b.phase = 'buy'; b.q = null; b.offer = { pos: p.pos, price: cell.price }; return; } return bNextTurn(r); }
  if (q.purpose === 'rent') {
    const owner = b.owner[p.pos]; const both = BOARD.every((c, i) => c.type !== 'prop' || c.cat !== cell.cat || b.owner[i] === owner);
    const rent = cell.rent * (both ? 2 : 1); const due = ok ? Math.round(rent / 2) : rent;
    log(r, `${name} paga ${due} de aluguel para ${r.seats[seatOf(r, owner)].name}${ok ? ' (metade, acertou!)' : ''}.`); bPay(r, uid, due, owner); return bNextTurn(r);
  }
  const win = q.purpose === 'bonus2' ? 200 : 100;
  if (ok) p.money += win; else bPay(r, uid, 50);
  return bNextTurn(r);
}
const tabuleiro = {
  title: "Tabuleir'AI", icon: '🎲',
  create: (name, hostId) => base('tabuleiro', name, hostId, 2, 6),
  start(r) {
    r.b = { players: {}, owner: {}, turn: 0, round: 1, phase: 'roll', dice: null, q: null, lastQ: null, offer: null, used: {} };
    r.seats.forEach((s, i) => (r.b.players[s.id] = { money: START_MONEY, pos: 0, skip: false, out: false, color: i }));
    r.b.turn = Math.floor(Math.random() * r.seats.length);
    log(r, `Começou! Cada um tem ${START_MONEY}. ${r.seats[r.b.turn].name} joga primeiro. Fim em ${MAX_ROUNDS} rodadas.`); return null;
  },
  act(r, uid, uname, a) {
    const L = lobbyAct(r, uid, uname, a, tabuleiro.start); if (L !== undefined) return L;
    if (r.phase !== 'play') return 'A partida não começou.';
    const b = r.b; const me = seatOf(r, uid);
    if (a.type === 'timeout') { if (b.phase !== 'question' || Date.now() < b.q.deadline - 1500) return null; bAnswer(r, -1); return null; }
    if (me !== b.turn) return 'Não é sua vez.';
    const p = b.players[uid];
    if (a.type === 'roll') {
      if (b.phase !== 'roll') return 'Agora não é hora de rolar o dado.';
      const d1 = 1 + Math.floor(Math.random() * 6), d2 = 1 + Math.floor(Math.random() * 6); b.dice = [d1, d2];
      const to = p.pos + d1 + d2; if (to >= BOARD.length) { p.money += PASS_START; log(r, `${uname} passou pelo Início: +${PASS_START}.`); }
      p.pos = to % BOARD.length; log(r, `🎲 ${uname} tirou ${d1}+${d2} e foi para ${BOARD[p.pos].name}.`);
      bLand(r); return null;
    }
    if (a.type === 'answer') { if (b.phase !== 'question') return 'Não há pergunta.'; bAnswer(r, Math.max(-1, Math.min(3, parseInt(a.index, 10)))); return null; }
    if (a.type === 'buy' || a.type === 'skip') {
      if (b.phase !== 'buy') return 'Nada para comprar agora.';
      if (a.type === 'buy') { const c = BOARD[b.offer.pos]; if (p.money < c.price) return 'Dinheiro insuficiente.'; p.money -= c.price; b.owner[b.offer.pos] = uid; log(r, `🏠 ${uname} comprou ${c.name} por ${c.price}.`); }
      else log(r, `${uname} preferiu não comprar.`);
      bNextTurn(r); return null;
    }
    return 'Ação desconhecida.';
  },
  view(r) {
    const out = { ...r, b: undefined, board: BOARD, cats: CATS, maxRounds: MAX_ROUNDS };
    if (r.b) { const b = r.b; out.b = { ...b, used: undefined, q: b.q ? { ...b.q, answer: undefined } : null, worth: Object.fromEntries(r.seats.map(s => [s.id, bWorth(r, s.id)])) }; }
    return out;
  }
};


// =====================================================================
// STOP — 2 a 10 jogadores. Sorteia uma letra, todos preenchem as categorias; quem completar tudo pode dar STOP.
// Depois cada um revisa e vota nas respostas dos outros. Resposta única vale 10, repetida 5, inválida 0.
// =====================================================================
const STOP_CATS = ['Nome', 'Animal', 'Cidade, estado ou país', 'Cor', 'Fruta, verdura ou legume', 'Objeto', 'Marca', 'Termo de tecnologia',
  'Profissão', 'Filme ou série', 'Comida', 'Parte do corpo', 'Esporte', 'Famoso(a)', 'Coisa de escritório', 'Música ou banda'];
const STOP_LETTERS = 'ABCDEFGHIJLMNOPRSTUV'.split('');
const ROUND_MS = 150000, GRACE_MS = 2500, REVIEW_MS = 90000;
const norm = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const okLetter = (t, L) => { const n = norm(t); return !!n && n[0] === L.toLowerCase(); };
function stNewRound(r) {
  const st = r.st; st.round++;
  const free = STOP_LETTERS.filter(l => !st.used.includes(l)); st.letter = free[Math.floor(Math.random() * free.length)] || 'A'; st.used.push(st.letter);
  st.phase = 'answer'; st.deadline = Date.now() + ROUND_MS; st.answers = {}; st.votes = {}; st.ready = {}; st.stoppedBy = null; st.roundPts = null;
  log(r, `Rodada ${st.round}/${st.rounds}: letra ${st.letter}!`);
}
function stScore(r) {
  const st = r.st; const ids = r.seats.map(s => s.id); const pts = {}; ids.forEach(id => (pts[id] = st.cats.map(() => 0)));
  st.cats.forEach((c, ci) => {
    const valid = ids.filter(id => { const a = (st.answers[id] || [])[ci]; if (!okLetter(a, st.letter)) return false; const v = (st.votes[id + '|' + ci] || []).length; return !(v > 0 && v * 2 > ids.length - 1); }); // anulada quando mais da metade dos outros vota contra
    valid.forEach(id => { const me = norm(st.answers[id][ci]); const rep = valid.some(o => o !== id && norm(st.answers[o][ci]) === me); pts[id][ci] = rep ? 5 : 10; });
  });
  st.roundPts = pts; ids.forEach(id => (st.total[id] = (st.total[id] || 0) + pts[id].reduce((a, b) => a + b, 0)));
  if (st.round >= st.rounds) {
    st.phase = 'final'; r.phase = 'over'; const best = Math.max(...ids.map(id => st.total[id] || 0)); r.winnerIds = ids.filter(id => (st.total[id] || 0) === best);
    log(r, `🏆 Fim de jogo! ${r.winnerIds.map(id => r.seats.find(s => s.id === id).name).join(' e ')} venceu com ${best} pontos.`);
  } else { st.phase = 'scores'; st.deadline = null; log(r, `Rodada ${st.round} encerrada.`); }
}
const stopGame = {
  title: 'Stop', icon: '✋',
  create: (name, hostId) => ({ ...base('stop', name, hostId, 2, 10), cfg: { cats: [0, 1, 2, 3, 4, 5, 6, 7], rounds: 5 } }),
  start(r) {
    const cats = r.cfg.cats.map(i => STOP_CATS[i]).filter(Boolean); if (cats.length < 3) return 'Escolha pelo menos 3 categorias.';
    r.st = { cats, rounds: r.cfg.rounds, round: 0, used: [], total: {} }; stNewRound(r); return null;
  },
  deadline: r => (r.phase === 'play' && r.st && r.st.deadline) || null,
  act(r, uid, uname, a) {
    const st = r.st;
    if (a.type === 'timeout') {
      if (r.phase !== 'play' || !st.deadline || Date.now() < st.deadline - 1500) return null;
      if (st.phase === 'answer') { st.phase = 'stopping'; st.deadline = Date.now() + GRACE_MS; log(r, '⏰ Tempo esgotado!'); }
      else if (st.phase === 'stopping') { st.phase = 'review'; st.deadline = Date.now() + REVIEW_MS; }
      else if (st.phase === 'review') stScore(r);
      return null;
    }
    if (a.type === 'config') {
      if (r.phase === 'play') return 'A partida já começou.'; if (uid !== r.hostId) return 'Só quem criou a sala muda as regras.';
      const cats = [...new Set((a.cats || []).map(Number).filter(i => i >= 0 && i < STOP_CATS.length))].sort((x, y) => x - y);
      if (cats.length < 3 || cats.length > 12) return 'Escolha de 3 a 12 categorias.';
      r.cfg = { cats, rounds: Math.max(1, Math.min(10, parseInt(a.rounds, 10) || 5)) }; return null;
    }
    const L = lobbyAct(r, uid, uname, a, stopGame.start); if (L !== undefined) return L;
    if (r.phase !== 'play') return 'A partida não começou.';
    if (seatOf(r, uid) < 0) return 'Você não está na mesa.';
    if (a.type === 'answers') {
      if (!['answer', 'stopping'].includes(st.phase)) return null;
      st.answers[uid] = st.cats.map((_, i) => String((a.list || [])[i] || '').slice(0, 40)); return null;
    }
    if (a.type === 'stop') {
      if (st.phase !== 'answer') return 'Agora não dá para dar STOP.';
      if (a.list) st.answers[uid] = st.cats.map((_, i) => String(a.list[i] || '').slice(0, 40));
      const mine = st.answers[uid] || []; if (!st.cats.every((_, i) => okLetter(mine[i], st.letter))) return `Preencha todas as categorias com a letra ${st.letter} para dar STOP.`;
      st.phase = 'stopping'; st.deadline = Date.now() + GRACE_MS; st.stoppedBy = uname; log(r, `✋ ${uname} deu STOP!`); return null;
    }
    if (a.type === 'vote') {
      if (st.phase !== 'review') return 'A votação ainda não começou.';
      const ci = parseInt(a.ci, 10); if (a.target === uid) return 'Não dá para votar na própria resposta.';
      if (!r.seats.some(s => s.id === a.target) || !(ci >= 0 && ci < st.cats.length)) return 'Voto inválido.';
      const k = a.target + '|' + ci; const v = st.votes[k] = st.votes[k] || []; const i = v.indexOf(uid); if (i >= 0) v.splice(i, 1); else v.push(uid); return null;
    }
    if (a.type === 'ready') {
      if (st.phase !== 'review') return null; st.ready[uid] = !st.ready[uid];
      if (r.seats.every(s => st.ready[s.id])) stScore(r); return null;
    }
    if (a.type === 'next') { if (st.phase !== 'scores') return 'A rodada ainda não acabou.'; stNewRound(r); return null; }
    return 'Ação desconhecida.';
  },
  view(r, uid) {
    const out = { ...r, st: undefined, catsAll: STOP_CATS };
    if (r.st) {
      const st = r.st; const open = !['answer', 'stopping'].includes(st.phase);
      out.st = { ...st, used: undefined, answers: open ? st.answers : { [uid]: st.answers[uid] || [] }, filled: Object.fromEntries(r.seats.map(s => [s.id, (st.answers[s.id] || []).filter(x => okLetter(x, st.letter)).length])),
        valid: open ? Object.fromEntries(r.seats.map(s => [s.id, st.cats.map((_, i) => okLetter((st.answers[s.id] || [])[i], st.letter))])) : null };
    }
    return out;
  }
};

tabuleiro.deadline = r => (r.phase === 'play' && r.b && r.b.phase === 'question' && r.b.q && r.b.q.deadline) || null;
const ENGINES = { truco, ultima, tabuleiro, stop: stopGame };
module.exports = { ENGINES };
