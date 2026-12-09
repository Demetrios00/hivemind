// Jogos em tempo real (estado em memória): Código Secreto e Jogo da Velha.
const WORDS = `GUARDA MICROSCÓPIO CORPO LAMA TARDE GANHAR CANTO MÉXICO SECRETÁRIA OÁSIS MACACO BATATA VACA BOLSA SAPO PASTA LÂMPADA TOMADA CHINA POEIRA TERRA NYLON TINTA MOSQUITO OBRA
PRAIA FOGUETE PIRATA CASTELO DRAGÃO NUVEM RELÓGIO PONTE ESPELHO CHAVE TROMBONE PINGUIM VULCÃO SEREIA ROBÔ ÂNCORA BALEIA CORUJA FANTASMA DIAMANTE
MOCHILA PIPOCA BIGODE COROA TESOURA AGULHA LANTERNA BÚSSOLA SATÉLITE TECLADO NUVEM SERVIDOR CÓDIGO PLANILHA REUNIÃO CAFÉ CRACHÁ ELEVADOR JANELA
GELADEIRA CAVALO TIGRE ÁGUIA TUBARÃO ABELHA MEL COLMEIA FORMIGA ARANHA POLVO CAMELO GIRAFA LEÃO URSO LOBO RAPOSA COBRA TARTARUGA
BRASIL JAPÃO EGITO PARIS LONDRES ROMA ÁFRICA LUA SOL ESTRELA PLANETA COMETA GALÁXIA ÓRBITA FOGO GELO VENTO RAIO TROVÃO CHUVA
CARTA BARALHO DADO XADREZ BOLA GOL APITO MEDALHA TROFÉU PÓDIO CORRIDA PISCINA SURFE SKATE BICICLETA TREM AVIÃO NAVIO SUBMARINO TÁXI
PIANO VIOLÃO BATERIA MICROFONE PALCO CINEMA PIPA BALÃO CIRCO PALHAÇO MÁGICO VAMPIRO ZUMBI NINJA SAMURAI CAVALEIRO REI RAINHA PRÍNCIPE BRUXA
PIZZA SUSHI QUEIJO PÃO BOLO CHOCOLATE LIMÃO BANANA ABACAXI MELANCIA COCO PIMENTA AÇÚCAR SAL OVO LEITE SORVETE BRIGADEIRO COXINHA PASTEL
BANCO MERCADO HOSPITAL ESCOLA MUSEU BIBLIOTECA FAZENDA FLORESTA DESERTO MONTANHA ILHA LAGO RIO CACHOEIRA CAVERNA TÚNEL TORRE PIRÂMIDE MURO
LÁPIS CANETA LIVRO JORNAL REVISTA CÂMERA FOTO VÍDEO TELA MOUSE CABO BATERIA SINAL ANTENA RADAR LASER ÍMÃ MOLA PARAFUSO MARTELO SERRA
DISCO FITA DISQUETE MODEM ORKUT SCRAP STATUS EMOTICON PAGER WALKMAN VIDEOGAME FLIPERAMA TAMAGOTCHI IOIÔ PIÃO BOLINHA ÁLBUM FIGURINHA`.split(/\s+/).filter(Boolean);

const uniq = [...new Set(WORDS)];
const rid = () => Math.random().toString(36).slice(2, 8).toUpperCase();
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const { ENGINES } = require('./games2');
const rooms = new Map();

function newCodigo(name, hostId) {
  return { id: rid(), kind: 'codigo', name: name || 'Sala secreta', hostId, players: {}, phase: 'lobby', board: [], turn: 'A', clue: null, guessesLeft: 0, winner: null, log: [], createdAt: Date.now() };
}
function newVelha(name, hostId) {
  return { id: rid(), kind: 'velha', name: name || 'Jogo da velha', hostId, players: {}, seats: { X: null, O: null }, board: Array(9).fill(null), turn: 'X', winner: null, line: null, createdAt: Date.now() };
}

function createRoom(kind, name, hostId) {
  const r = ENGINES[kind] ? ENGINES[kind].create(name || ENGINES[kind].title, hostId) : kind === 'velha' ? newVelha(name, hostId) : newCodigo(name, hostId);
  rooms.set(r.id, r); return r;
}

function startCodigo(r) {
  const first = Math.random() < 0.5 ? 'A' : 'B';
  const second = first === 'A' ? 'B' : 'A';
  const types = [...Array(9).fill(first), ...Array(8).fill(second), ...Array(7).fill('N'), 'X'];
  const words = shuffle([...uniq]).slice(0, 25);
  r.board = shuffle(types).map((t, i) => ({ word: words[i], type: t, revealed: false }));
  r.turn = first; r.phase = 'clue'; r.clue = null; r.guessesLeft = 0; r.winner = null;
  r.log = [{ t: Date.now(), msg: `Nova partida! Time ${first === 'A' ? 'Laranja' : 'Branco'} começa (9 cartas).` }];
}

const teamName = t => (t === 'A' ? 'Laranja' : 'Branco');
function remaining(r, t) { return r.board.filter(c => c.type === t && !c.revealed).length; }

// Retorna string de erro ou null.
function actCodigo(r, uid, uname, a) {
  const p = r.players[uid];
  switch (a.type) {
    case 'join': {
      const team = a.team === 'B' ? 'B' : 'A';
      const role = a.role === 'spy' ? 'spy' : 'agent';
      if (role === 'spy' && Object.entries(r.players).some(([id, q]) => id !== uid && q.team === team && q.role === 'spy')) return 'Esse time já tem mestre-espião.';
      r.players[uid] = { team, role, name: uname };
      return null;
    }
    case 'start': {
      if (!['lobby', 'over'].includes(r.phase) && uid !== r.hostId) return 'Partida em andamento: só quem criou a sala pode reiniciar.';
      const spies = ['A', 'B'].every(t => Object.values(r.players).some(q => q.team === t && q.role === 'spy'));
      if (!spies) return 'Cada time precisa de um mestre-espião.';
      startCodigo(r); return null;
    }
    case 'clue': {
      if (r.phase !== 'clue') return 'Não é hora de dica.';
      if (!p || p.role !== 'spy' || p.team !== r.turn) return 'Só o mestre-espião do time da vez dá a dica.';
      const word = String(a.word || '').trim().toUpperCase().slice(0, 30);
      const count = Math.max(0, Math.min(9, parseInt(a.count, 10) || 0));
      if (!word || /\s/.test(word)) return 'A dica é uma única palavra.';
      if (r.board.some(c => !c.revealed && c.word === word)) return 'A dica não pode ser uma palavra do tabuleiro.';
      r.clue = { word, count }; r.guessesLeft = count === 0 ? 25 : count + 1; r.phase = 'guess';
      r.log.push({ t: Date.now(), msg: `${uname} (${teamName(p.team)}): ${word} — ${count}` });
      return null;
    }
    case 'guess': {
      if (r.phase !== 'guess') return 'Aguardando a dica.';
      if (!p || p.role !== 'agent' || p.team !== r.turn) return 'Só agentes do time da vez podem chutar.';
      const c = r.board[a.index]; if (!c || c.revealed) return 'Carta inválida.';
      c.revealed = true; c.by = uname;
      const other = r.turn === 'A' ? 'B' : 'A';
      r.log.push({ t: Date.now(), msg: `${uname} revelou ${c.word}` });
      if (c.type === 'X') { r.winner = other; r.phase = 'over'; r.log.push({ t: Date.now(), msg: `💀 Assassino! Time ${teamName(other)} vence.` }); return null; }
      if (remaining(r, 'A') === 0) { r.winner = 'A'; r.phase = 'over'; }
      else if (remaining(r, 'B') === 0) { r.winner = 'B'; r.phase = 'over'; }
      if (r.phase === 'over') { r.log.push({ t: Date.now(), msg: `🏆 Time ${teamName(r.winner)} vence!` }); return null; }
      if (c.type !== r.turn) { endTurn(r); return null; }
      r.guessesLeft--; if (r.guessesLeft <= 0) endTurn(r);
      return null;
    }
    case 'end': {
      if (r.phase !== 'guess' || !p || p.team !== r.turn) return 'Não é sua vez.';
      endTurn(r); return null;
    }
  }
  return 'Ação desconhecida.';
}
function endTurn(r) { r.turn = r.turn === 'A' ? 'B' : 'A'; r.phase = 'clue'; r.clue = null; r.guessesLeft = 0; r.log.push({ t: Date.now(), msg: `Vez do time ${teamName(r.turn)}.` }); }

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
function actVelha(r, uid, uname, a) {
  if (a.type === 'sit') {
    const s = a.seat === 'O' ? 'O' : 'X';
    if (r.seats[s] && r.seats[s].id !== uid) return 'Lugar ocupado.';
    ['X', 'O'].forEach(k => { if (r.seats[k] && r.seats[k].id === uid) r.seats[k] = null; });
    r.seats[s] = { id: uid, name: uname }; return null;
  }
  if (a.type === 'reset') { r.board = Array(9).fill(null); r.turn = 'X'; r.winner = null; r.line = null; return null; }
  if (a.type === 'move') {
    if (r.winner) return 'Partida encerrada.';
    const seat = r.seats[r.turn]; if (!seat || seat.id !== uid) return 'Não é sua vez.';
    if (!r.seats.X || !r.seats.O) return 'Aguardando oponente.';
    if (r.board[a.index] !== null || a.index < 0 || a.index > 8) return 'Casa inválida.';
    r.board[a.index] = r.turn;
    const l = LINES.find(([x, y, z]) => r.board[x] && r.board[x] === r.board[y] && r.board[y] === r.board[z]);
    if (l) { r.winner = r.turn; r.line = l; }
    else if (r.board.every(Boolean)) r.winner = 'draw';
    else r.turn = r.turn === 'X' ? 'O' : 'X';
    return null;
  }
  return 'Ação desconhecida.';
}

function act(r, uid, uname, a) { if (ENGINES[r.kind]) return ENGINES[r.kind].act(r, uid, uname, a); return r.kind === 'velha' ? actVelha(r, uid, uname, a) : actCodigo(r, uid, uname, a); }

// Visão por jogador: mestre-espião vê as cores; os demais só as cartas reveladas.
function viewFor(r, uid) {
  if (ENGINES[r.kind]) return ENGINES[r.kind].view(r, uid);
  if (r.kind !== 'codigo') return r;
  const p = r.players[uid];
  const seeAll = (p && p.role === 'spy') || r.phase === 'over';
  return { ...r, board: r.board.map(c => ({ word: c.word, revealed: c.revealed, by: c.by, type: seeAll || c.revealed ? c.type : null })), remainingA: r.board.length ? remaining(r, 'A') : 0, remainingB: r.board.length ? remaining(r, 'B') : 0 };
}

function list() {
  // limpa salas velhas (12h)
  for (const [id, r] of rooms) if (Date.now() - r.createdAt > 12 * 3600e3) rooms.delete(id);
  return [...rooms.values()].map(r => ({ id: r.id, kind: r.kind, name: r.name, players: ENGINES[r.kind] ? r.seats.length : r.kind === 'velha' ? ['X', 'O'].filter(s => r.seats[s]).length : Object.keys(r.players).length, phase: r.phase || (r.winner ? 'over' : 'play') }));
}

const deadline = r => (ENGINES[r.kind] && ENGINES[r.kind].deadline ? ENGINES[r.kind].deadline(r) : null);
module.exports = { rooms, createRoom, act, viewFor, list, deadline, TABLE: Object.keys(ENGINES) };
