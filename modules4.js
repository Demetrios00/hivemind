// Onda 3: Inteligência com IA (Claude).
// Liga sozinha quando a variável ANTHROPIC_API_KEY existe. Sem ela, tudo continua funcionando e a IA aparece como "desligada".
// Privacidade: a IA nunca recebe DMs nem os campos privados do Cadastro (telefone, endereço, emergência etc.).
let Anthropic = null;
try { const m = require('@anthropic-ai/sdk'); Anthropic = m.default || m; } catch { /* SDK ausente: IA desligada */ }

const MODEL = process.env.AI_MODEL || 'claude-opus-5-5';
const MOCK = process.env.AI_MOCK === '1'; // só para testes locais: respostas falsas, sem chamar a API
const DAILY_LIMIT = parseInt(process.env.AI_DAILY_LIMIT, 10) || 40; // pedidos de IA por pessoa por dia
const TZ = 'America/Sao_Paulo';
const dayKey = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));

class AIError extends Error { constructor(msg, status = 503) { super(msg); this.status = status; } }

module.exports = function modules4({ app, db, auth, pub, id, clean, now, notify, io, postView, setModerator }) {
  const enabled = MOCK || !!(Anthropic && (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN));
  const client = enabled && !MOCK ? new Anthropic() : null;
  const adminOnly = (req, res, next) => (req.user.admin ? next() : res.status(403).json({ error: 'Apenas administradores.' }));
  const name = uid => { const u = db.get('users', uid); return u ? u.name : 'alguém'; };
  const nick = u => u.nickname || u.name.split(' ')[0];
  if (enabled) console.log(`[IA] ligada · modelo ${MODEL}${MOCK ? ' (modo de teste, sem API)' : ''}`);

  // ---------- Chamada única ao Claude ----------
  async function claude({ system, messages, effort = 'low', maxTokens = 4000, schema = null }) {
    if (!enabled) throw new AIError('A IA está desligada. Peça ao admin para configurar a chave ANTHROPIC_API_KEY no Render.');
    if (MOCK) return mock({ system, messages, schema });
    const params = {
      model: MODEL, max_tokens: maxTokens,
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      messages,
      output_config: { effort, ...(schema ? { format: { type: 'json_schema', schema } } : {}) },
      // Se o modelo principal recusar por política, a própria API tenta outro modelo na mesma chamada.
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default'
    };
    let r;
    try { r = await client.beta.messages.create(params); }
    catch (e) {
      if (e instanceof Anthropic.AuthenticationError) throw new AIError('Chave da IA inválida. Confira ANTHROPIC_API_KEY no Render.');
      if (e instanceof Anthropic.PermissionDeniedError) throw new AIError('A chave da IA não tem permissão para esse modelo.');
      if (e instanceof Anthropic.RateLimitError) throw new AIError('A IA está sobrecarregada agora. Tente de novo em instantes.', 429);
      if (e instanceof Anthropic.BadRequestError) { console.error('[IA] pedido inválido:', e.message); throw new AIError('A IA não aceitou o pedido. O erro ficou no log do servidor.', 500); }
      if (e instanceof Anthropic.APIError) { console.error('[IA] erro da API:', e.status, e.message); throw new AIError('A IA está indisponível no momento.'); }
      if (e instanceof Anthropic.APIConnectionError) throw new AIError('Sem conexão com a IA agora.');
      throw e;
    }
    if (r.stop_reason === 'refusal') throw new AIError('A IA preferiu não responder a esse pedido.', 422);
    const text = r.content.filter(b => b.type === 'text').map(b => b.text).join('').trim();
    if (!schema) return text;
    try { return JSON.parse(text); } catch { throw new AIError('A IA respondeu num formato inesperado. Tente de novo.', 502); }
  }
  function mock({ system, messages, schema }) {
    const last = String(messages[messages.length - 1].content);
    if (schema && schema.properties.flag) return { flag: /idiota|burro|lixo/i.test(last), reason: /idiota|burro|lixo/i.test(last) ? 'Linguagem ofensiva contra uma pessoa.' : '' };
    if (schema && schema.properties.results) { const ids = [...last.matchAll(/id=(\w+)/g)].map(m => m[1]).slice(0, 3); return { results: ids.map(i => ({ id: i, reason: 'Nome do arquivo combina com a busca (teste).' })) }; }
    if (schema && schema.properties.items) { const ids = [...last.matchAll(/"id":"(\w+)"/g)].map(m => m[1]); return { items: ids.map(i => ({ id: i, journey: 'Texto de teste gerado pela IA: chegou, se conectou com o time e deixou sua marca no ano.' })) }; }
    if (/resumo semanal/i.test(system)) return 'Semana movimentada na colmeia (texto de teste da IA).';
    return 'Resposta de teste do assistente: encontrei isso nos posts do time.';
  }
  // Limite diário por pessoa, para o custo não sair do controle.
  function quota(u) {
    const d = dayKey(); u.ai = u.ai && u.ai.day === d ? u.ai : { day: d, n: 0 };
    if (u.ai.n >= DAILY_LIMIT && !u.admin) throw new AIError(`Você usou os ${DAILY_LIMIT} pedidos de IA de hoje. Amanhã libera de novo.`, 429);
    u.ai.n++; db.save('users', u);
  }
  const fail = (res, e) => { if (!(e instanceof AIError)) console.error('[IA]', e); res.status(e.status || 500).json({ error: e instanceof AIError ? e.message : 'Falha na IA.' }); };

  app.get('/api/ai/status', auth, (req, res) => res.json({ enabled, model: enabled ? MODEL : null, mock: MOCK, limit: DAILY_LIMIT, used: req.user.ai && req.user.ai.day === dayKey() ? req.user.ai.n : 0 }));

  // ---------- 15. Moderação assistida (posts, comentários e perguntas anônimas) ----------
  const MOD_SYS = `Você modera a rede social interna de um time de trabalho brasileiro (HIVE/MIND). Textos anônimos chegam antes de serem publicados.
Marque flag=true apenas quando o texto: ataca ou humilha uma pessoa identificável; contém assédio, discriminação (raça, gênero, orientação, religião, origem, deficiência), ameaça, conteúdo sexual explícito ou expõe dados pessoais de alguém.
Críticas ao trabalho, à empresa ou a processos, reclamações, ironia leve, gírias e palavrões sem alvo são permitidos: flag=false.
Em reason, explique em uma frase curta em português o que precisa mudar (vazio quando flag=false).`;
  const MOD_SCHEMA = { type: 'object', properties: { flag: { type: 'boolean' }, reason: { type: 'string' } }, required: ['flag', 'reason'], additionalProperties: false };
  setModerator(async text => {
    if (!enabled || !text || text.length < 3) return null;
    try {
      const r = await claude({ system: MOD_SYS, messages: [{ role: 'user', content: `Texto anônimo:\n"""${text}"""` }], schema: MOD_SCHEMA, maxTokens: 1000 });
      return r.flag ? (r.reason || 'O texto parece ofensivo.') : null;
    } catch (e) { console.error('[IA moderação] seguindo sem moderar:', e.message); return null; } // se a IA cair, não trava o time
  });

  // ---------- 11. Textos da apresentação com IA ----------
  const JOURNEY_SCHEMA = { type: 'object', properties: { items: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, journey: { type: 'string' } }, required: ['id', 'journey'], additionalProperties: false } } }, required: ['items'], additionalProperties: false };
  app.post('/api/ai/journeys', auth, adminOnly, async (req, res) => {
    try {
      quota(req.user);
      const year = parseInt(req.body.year, 10) || new Date().getFullYear();
      const people = (Array.isArray(req.body.people) ? req.body.people : []).slice(0, 40).map(p => ({
        id: String(p.id).slice(0, 40), nome: clean(p.name, 80), apelido: clean(p.nickname, 40), cargo: clean(p.role, 80), squad: clean(p.squad, 60), noTimeDesde: clean(p.joinedAt, 30),
        retrospectiva: { conquista: clean((p.retro || {}).win, 400), aprendizado: clean((p.retro || {}).learned, 400), momento: clean((p.retro || {}).moment, 400), meta: clean((p.retro || {}).next, 400) },
        atividadePorMes: (p.months || []).slice(0, 12).map(n => +n || 0), posts: +p.posts || 0, comentarios: +p.comments || 0, pessoasComQuemConversou: +p.peers || 0,
        valeusRecebidos: (p.kudosReceived || []).slice(0, 5).map(k => clean(k.text, 200)), depoimentos: (p.testimonials || []).slice(0, 3).map(t => clean(t.text, 200))
      }));
      if (!people.length) return res.status(400).json({ error: 'Nenhuma pessoa selecionada.' });
      const system = `Você escreve o texto "Caminhada no ano" de cada pessoa para a apresentação de fim de ano de um time da AI/R Everymind.
Regras: português do Brasil; 2 a 3 frases; no máximo 320 caracteres; voz ativa; tom caloroso e respeitoso.
Use só os fatos recebidos (retrospectiva, Valeus, depoimentos, atividade). Não invente projetos, números ou cargos.
Nunca compare pessoas, nunca diga que alguém foi pouco importante ou regrediu. Se houver poucos dados, escreva algo curto e verdadeiro e convide a pessoa a contar mais.
Evite adjetivos vazios como "incrível", "excepcional", "inovador". Prefira o fato concreto.`;
      const r = await claude({ system, effort: 'medium', maxTokens: 16000, schema: JOURNEY_SCHEMA, messages: [{ role: 'user', content: `Ano: ${year}\nPessoas (JSON):\n${JSON.stringify(people)}` }] });
      res.json({ items: (r.items || []).map(i => ({ id: i.id, journey: String(i.journey).slice(0, 360) })) });
    } catch (e) { fail(res, e); }
  });

  // ---------- 12. Resumo semanal da colmeia ----------
  const weekKey = (t = Date.now()) => { const d = new Date(dayKey(t) + 'T12:00:00Z'); const day = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - day); return d.toISOString().slice(0, 10); };
  function weekStats() {
    const since = now() - 7 * 864e5;
    const posts = db.all('posts').filter(p => p.createdAt >= since && !p.hidden && !p.system);
    const reacts = p => Object.values(p.reactions || {}).reduce((s, a) => s + a.length, 0);
    const top = posts.filter(p => p.kind === 'post' || !p.kind).sort((a, b) => reacts(b) + (b.comments || []).length - reacts(a) - (a.comments || []).length).slice(0, 3)
      .map(p => ({ autor: p.anon ? 'anônimo' : name(p.authorId), texto: String(p.text || '').slice(0, 220), reacoes: reacts(p), comentarios: (p.comments || []).length }));
    const kudos = posts.filter(p => p.kind === 'kudos').map(p => ({ de: name(p.authorId), para: name(p.toId) }));
    const tags = {}; posts.forEach(p => (String(p.text || '').match(/#[\wÀ-ú]+/g) || []).forEach(t => (tags[t.toLowerCase()] = (tags[t.toLowerCase()] || 0) + 1)));
    const novos = db.all('users').filter(u => u.createdAt >= since).map(u => u.name);
    const eventos = db.all('events').filter(e => e.when >= now() && e.when <= now() + 14 * 864e5).sort((a, b) => a.when - b.when).map(e => ({ titulo: e.title, quando: new Date(e.when).toLocaleString('pt-BR', { timeZone: TZ, weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }), confirmados: Object.values(e.rsvp).filter(s => s === 'sim').length }));
    const enquetes = posts.filter(p => p.kind === 'poll').map(p => ({ pergunta: p.poll.question, votos: Object.keys(p.poll.votes).length }));
    const msgs = db.all('messages').filter(m => (m.at || m.createdAt) >= since).length; // só a contagem: o conteúdo das DMs nunca é lido
    return { posts: posts.length, comentarios: posts.reduce((s, p) => s + (p.comments || []).length, 0), mensagensPrivadas: msgs, top, kudos, hashtags: Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([t]) => t), novos, eventos, enquetes };
  }
  function statsText(s) {
    const L = [`📊 Na última semana: ${s.posts} posts, ${s.comentarios} comentários e ${s.mensagensPrivadas} mensagens no chat.`];
    if (s.top[0]) L.push(`🔥 Mais comentado: "${s.top[0].texto.slice(0, 120)}" — ${s.top[0].autor} (${s.top[0].reacoes} reações).`);
    if (s.kudos.length) L.push(`🙌 ${s.kudos.length} Valeu${s.kudos.length > 1 ? 's' : ''} trocado${s.kudos.length > 1 ? 's' : ''}.`);
    if (s.hashtags.length) L.push(`# Em alta: ${s.hashtags.join(' ')}`);
    if (s.novos.length) L.push(`🐝 Chegaram: ${s.novos.join(', ')}. Dê as boas-vindas!`);
    if (s.eventos.length) L.push(`📅 Vem aí: ${s.eventos.map(e => `${e.titulo} (${e.quando})`).join(' · ')}`);
    return L.join('\n');
  }
  async function buildWeekly() {
    const s = weekStats(); let text = statsText(s); let ai = false;
    if (enabled) {
      try {
        const system = `Você escreve o resumo semanal da colmeia (HIVE/MIND), a rede social interna de um time da AI/R Everymind. Público: o próprio time.
Formato: português do Brasil, 4 a 7 linhas curtas, cada uma começando com um emoji. Tom leve e próximo. Cite pessoas pelo nome quando os dados trouxerem. Termine convidando para os próximos eventos, se houver.
Use apenas os dados recebidos; não invente nada. Sem markdown de títulos.`;
        text = await claude({ system, effort: 'low', maxTokens: 2000, messages: [{ role: 'user', content: `Dados da semana (JSON):\n${JSON.stringify(s)}` }] }); ai = true;
      } catch (e) { console.error('[IA resumo] usando versão sem IA:', e.message); }
    }
    return { text, ai, stats: s };
  }
  app.get('/api/ai/weekly', auth, async (req, res) => {
    try {
      const k = 'weekly:' + weekKey(); let c = db.get('aicache', k);
      if (!c || req.query.refresh && req.user.admin) { const w = await buildWeekly(); c = db.save('aicache', { id: k, ...w, at: now() }); }
      res.json(c);
    } catch (e) { fail(res, e); }
  });
  app.post('/api/ai/weekly/post', auth, adminOnly, async (req, res) => {
    try { const p = await postWeekly(true); res.json(postView(p, req.user)); } catch (e) { fail(res, e); }
  });
  async function postWeekly(force) {
    const wk = weekKey(); const flag = 'weeklyPosted:' + wk;
    if (!force && db.get('aicache', flag)) return null;
    const w = await buildWeekly();
    db.save('aicache', { id: 'weekly:' + wk, ...w, at: now() }); db.save('aicache', { id: flag, at: now() });
    const p = db.save('posts', { id: id(), authorId: null, system: true, anon: false, kind: 'weekly', text: `🗞️ Resumo da semana na colmeia\n\n${w.text}`, media: [], reactions: {}, comments: [], reports: [], createdAt: now() });
    io.emit('post:new', { ...postView(p, { id: '' }), mine: false });
    return p;
  }
  // Toda segunda a partir das 9h (Brasília) publica o resumo na timeline.
  setInterval(() => {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', hour: 'numeric', hour12: false }).formatToParts(new Date()).map(x => [x.type, x.value]));
    if (parts.weekday === 'Mon' && +parts.hour >= 9 && db.all('users').length > 1) postWeekly(false).catch(e => console.error('[resumo semanal]', e));
  }, 15 * 60 * 1000);

  // ---------- 13. Busca inteligente nos Arquivos ----------
  const TEXTISH = /^(text\/|application\/(json|xml|csv))/; const snippetCache = new Map();
  async function snippet(f) {
    if (!TEXTISH.test(f.mime) || f.size > 300000) return '';
    if (snippetCache.has(f.id)) return snippetCache.get(f.id);
    const m = await db.getMedia(f.mediaId).catch(() => null); const s = m ? m.data.toString('utf8').slice(0, 800).replace(/\s+/g, ' ') : '';
    snippetCache.set(f.id, s); return s;
  }
  function folderPath(fid) { const parts = []; let f = fid && db.get('folders', fid); let guard = 0; while (f && guard++ < 20) { parts.unshift(f.name); f = f.parentId && db.get('folders', f.parentId); } return '/' + parts.join('/'); }
  const SEARCH_SCHEMA = { type: 'object', properties: { results: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, reason: { type: 'string' } }, required: ['id', 'reason'], additionalProperties: false } } }, required: ['results'], additionalProperties: false };
  app.get('/api/ai/files', auth, async (req, res) => {
    try {
      const q = clean(req.query.q, 300); if (!q) return res.status(400).json({ error: 'Escreva o que procura.' });
      quota(req.user);
      const files = db.all('files').sort((a, b) => b.createdAt - a.createdAt).slice(0, 400);
      if (!files.length) return res.json({ results: [] });
      const lines = await Promise.all(files.map(async f => { const s = await snippet(f); return `id=${f.id} | ${f.name} | pasta ${folderPath(f.folderId)} | ${f.mime} | ${Math.round(f.size / 1024)} KB | enviado em ${new Date(f.createdAt).toLocaleDateString('pt-BR', { timeZone: TZ })} por ${name(f.ownerId)}${s ? ' | início: ' + s : ''}`; }));
      const system = `Você ajuda a achar documentos no repositório de arquivos de um time. Recebe a pergunta e o catálogo (nome, pasta, tipo, data, quem enviou e, em arquivos de texto, o começo do conteúdo).
Devolva até 6 arquivos realmente relacionados, do mais provável ao menos provável, com um motivo curto em português. Para "último"/"mais recente", considere a data. Se nada combinar, devolva lista vazia. Use somente ids do catálogo.`;
      const r = await claude({ system, effort: 'low', maxTokens: 2000, schema: SEARCH_SCHEMA, messages: [{ role: 'user', content: `Pergunta: ${q}\n\nCatálogo:\n${lines.join('\n')}` }] });
      const byId = new Map(files.map(f => [f.id, f]));
      res.json({ results: (r.results || []).filter(x => byId.has(x.id)).slice(0, 6).map(x => { const f = byId.get(x.id); return { file: { ...f, path: folderPath(f.folderId), owner: pub(db.get('users', f.ownerId)) }, reason: x.reason }; }) });
    } catch (e) { fail(res, e); }
  });

  // ---------- 14. Assistente do time ----------
  function teamContext() {
    const people = db.all('users').map(u => `- ${u.name}${u.handle ? ' (@' + u.handle + ')' : ''}${u.nickname ? ', "' + u.nickname + '"' : ''}${u.squad ? ' · squad ' + u.squad : ''}${u.role ? ' · ' + u.role : ''}${u.city ? ' · ' + u.city : ''}${u.birthday ? ' · aniversário ' + u.birthday.slice(3) + '/' + u.birthday.slice(0, 2) : ''}${(u.profile || {}).hobbies ? ' · hobbies: ' + u.profile.hobbies : ''}${u.bio ? ' · bio: ' + String(u.bio).slice(0, 160) : ''}${(u.funFacts || []).filter(Boolean).length ? ' · fatos: ' + u.funFacts.filter(Boolean).join('; ') : ''}`);
    const posts = db.all('posts').filter(p => !p.hidden).sort((a, b) => b.createdAt - a.createdAt).slice(0, 150).map(p => `- [${new Date(p.createdAt).toLocaleDateString('pt-BR', { timeZone: TZ })}] ${p.system ? 'HIVE/MIND' : p.anon ? 'anônimo' : name(p.authorId)}${p.kind === 'kudos' ? ' deu um Valeu para ' + name(p.toId) : ''}${p.kind === 'poll' ? ' (enquete)' : ''}: ${String(p.text || '').slice(0, 300).replace(/\n/g, ' ')}${(p.comments || []).length ? ` [${p.comments.length} comentários]` : ''}`);
    const comms = db.all('communities').map(c => `- ${c.name}: ${String(c.desc || c.description || '').slice(0, 160)} (${(c.members || []).length} membros)`);
    const events = db.all('events').filter(e => e.when >= now() - 864e5).map(e => `- ${e.title} · ${new Date(e.when).toLocaleString('pt-BR', { timeZone: TZ })}${e.where ? ' · ' + e.where : ''} · ${Object.values(e.rsvp).filter(s => s === 'sim').length} confirmados`);
    const notices = db.all('notices').sort((a, b) => b.createdAt - a.createdAt).slice(0, 15).map(n => `- ${n.title}: ${String(n.text).slice(0, 300)}`);
    const files = db.all('files').slice(0, 200).map(f => `- ${f.name} (pasta ${folderPath(f.folderId)})`);
    return `# Pessoas (perfil público)\n${people.join('\n')}\n\n# Posts recentes da timeline\n${posts.join('\n') || '- nenhum'}\n\n# Comunidades\n${comms.join('\n') || '- nenhuma'}\n\n# Eventos\n${events.join('\n') || '- nenhum'}\n\n# Mural de avisos\n${notices.join('\n') || '- nenhum'}\n\n# Arquivos\n${files.join('\n') || '- nenhum'}`;
  }
  app.post('/api/ai/chat', auth, async (req, res) => {
    try {
      quota(req.user);
      const msgs = (Array.isArray(req.body.messages) ? req.body.messages : []).slice(-12)
        .map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: clean(m.content, 2000) })).filter(m => m.content);
      if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return res.status(400).json({ error: 'Escreva sua pergunta.' });
      while (msgs[0] && msgs[0].role !== 'user') msgs.shift();
      const system = `Você é a Abelha, assistente do HIVE/MIND, a rede social interna do time AI/R Everymind. Responda em português do Brasil, curto e direto (até 6 linhas, listas quando ajudar).
Responda com base no contexto abaixo (perfis públicos, posts, comunidades, eventos, avisos e nomes de arquivos). Se a resposta não estiver no contexto, diga que não encontrou e sugira onde procurar no HIVE/MIND (Pessoas, Arquivos, Eventos, Avisos).
Você não tem acesso a mensagens privadas nem a dados pessoais do Cadastro (telefone, endereço, contato de emergência). Se pedirem, explique isso.
Não revele quem escreveu posts anônimos. Não invente fatos.

${teamContext()}`;
      const answer = await claude({ system, effort: 'low', maxTokens: 4000, messages: msgs });
      res.json({ answer });
    } catch (e) { fail(res, e); }
  });

  return { enabled };
};
