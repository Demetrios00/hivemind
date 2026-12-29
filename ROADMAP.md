# Xêg'AI — Roadmap de evoluções

40 evoluções em 8 ondas de 5. A ordem segue duas regras: primeiro o que o time usa toda semana, depois o que depende de dados acumulados. As Ondas 1, 1.5, 2, 3, 3.5 e 3.6 já estão implementadas. A plataforma passou a se chamar **Xêg'AI** (antes HIVE/MIND).

Critério de prioridade em cada item: **Impacto** (quanto aumenta interação ou economiza trabalho) · **Esforço** (P = até 1 dia, M = 2–3 dias, G = 1 semana).

---

## Onda 1 — Base do time (implementada)

| # | Evolução | O que faz | Impacto | Esforço |
|---|---|---|---|---|
| 1 | **Arquivos (bucket)** | Pastas e subpastas, upload de qualquer documento (PDF, Office, ZIP, imagens), download protegido por login, busca por nome. | Alto | M |
| 2 | **Cadastro Geral** | Tabela com os dados de todo o time. Campos sensíveis (endereço, contato de emergência, telefone, restrição alimentar, camiseta) só aparecem para a própria pessoa e para administradores. Exporta CSV. | Alto | M |
| 3 | **Minha Retrospectiva** | Cada pessoa responde 4 perguntas do ano (maior conquista, aprendizado, momento marcante, meta para o próximo ano). Alimenta as apresentações. | Alto | P |
| 4 | **Apresentações → PPTX** | Monta uma retrospectiva com capa, números do time, 1 slide por pessoa, prêmios, momentos e depoimentos. Usa dados do site, permite editar os textos no preview e exporta PPT no padrão AI/R. | Alto | G |
| 5 | **Gestão de admins + posts fixados** | Admin promove outros admins pelo Cadastro e fixa avisos no topo da timeline. | Médio | P |

## Onda 1.5 — Identidade e voz do time (implementada)

| # | Evolução | O que faz | Impacto | Esforço |
|---|---|---|---|---|
| 1.5a | **@ único por perfil** | Cada conta tem um @ exclusivo (ex.: @estevao), checado em tempo real. Vale para busca, menções e link direto `#/perfil/@handle`. Contas antigas recebem um @ automático. | Alto | P |
| 1.5b | **Seguir e seguidores** | Botão Seguir no perfil e em Pessoas, contadores e listas de quem você segue e de quem te segue, aba "Seguindo" na timeline. | Alto | P |
| 1.5c | **Feedback do sistema** | Módulo para sugerir ideias, melhorias e bugs, com votos, comentários e status (novo → em análise → aprovado → em desenvolvimento → implementado). Admin responde e o autor é avisado. | Alto | M |
| 1.5d | **Sair (logoff)** | Ícone discreto de desligar ao lado do seu nome e botão "Sair da conta" no Fuxik'AI (seu perfil), com confirmação. | Médio | P |
| 1.5e | **Roadmap ao vivo** | Esta página: lê o ROADMAP.md direto do servidor e se atualiza sozinha. | Médio | P |

## Onda 2 — Agenda e rituais (implementada)

| # | Evolução | O que faz | Impacto | Esforço |
|---|---|---|---|---|
| 6 | **Eventos com RSVP** | Evento com Vou / Talvez / Não vou, lembretes 1 dia e 1 hora antes e lista de presença em CSV. Substitui a coluna "Confirmou participação" da planilha. | Alto | M |
| 7 | **Enquetes** | Enquete na timeline, com voto aberto ou anônimo e prazo opcional. | Alto | P |
| 8 | **Aniversário automático** | No dia (horário de Brasília), post automático na timeline, notificação para o time e +50 XP para o aniversariante. | Alto | P |
| 9 | **Daily assíncrona** | Check-in diário de 3 linhas (ontem, hoje, bloqueios) com humor, sequência de dias e aviso aos admins quando há bloqueio. | Médio | M |
| 10 | **Mural de avisos do líder** | Comunicados com "Li e entendi", quem falta ler e botão de lembrete. | Médio | P |

## Onda 3 — Inteligência com IA (implementada)

| # | Evolução | O que faz | Impacto | Esforço |
|---|---|---|---|---|
| 11 | **Textos da apresentação com IA** | Botão ✨ nas Apresentações: o Claude escreve a "caminhada no ano" de cada pessoa a partir da retrospectiva, Valeus e depoimentos. Requer `ANTHROPIC_API_KEY`. | Alto | M |
| 12 | **Resumo semanal da colmeia** | Card no topo da timeline e post automático toda segunda às 9h. Sem chave de IA, sai a versão só com números. | Alto | M |
| 13 | **Busca inteligente nos Arquivos** | Caixa ✨ em Arquivos: perguntar "qual o último relatório da RedeDor?" e achar o documento pelo nome, pasta, data e conteúdo de arquivos de texto. | Médio | G |
| 14 | **Abelha, assistente do time** | Chat que responde com base em perfis públicos, posts, comunidades, eventos, avisos e arquivos. Não lê DMs nem dados privados. Limite diário por pessoa. | Médio | G |
| 15 | **Moderação assistida** | Post, comentário e pergunta anônimos com ataque pessoal, assédio ou discriminação voltam com o motivo antes de publicar. | Médio | M |

## Onda 3.5 — Xêg'AI: nova cara e mais jogos (implementada)

| # | Evolução | O que faz | Impacto | Esforço |
|---|---|---|---|---|
| 3.5a | **Novo nome: Xêg'AI** | Título da plataforma trocado. Módulos renomeados: Post'AI, Bisbilhot'AI, Cham'AI, Confirm'AI, Avis'AI, Col'AI, Jog'AI, Arquiv'AI, Cadastr'AI, Disput'AI, Me Cont'AI e Fuxik'AI. | Alto | P |
| 3.5b | **Menu mais enxuto** | Daily, Abelha IA e Apresentações saíram do menu. Os dados e as rotas continuam guardados para quando voltarem. Sair virou um ícone discreto e uma opção dentro do Fuxik'AI. | Médio | P |
| 3.5c | **Truco** | Truco paulista com vira e manilha, para 2 ou 4 pessoas (em dupla). Tem truco, seis, nove e doze, correr, carta coberta e partida até 12 pontos. | Alto | M |
| 3.5d | **Última Carta** | Jogo de descarte por cor ou número, de 2 a 8 pessoas, com bloqueio, inverter, +2, coringa e +4. Quem fica com uma carta grita "Última!" ou pode ser pego e compra 2. | Alto | M |
| 3.5e | **Tabuleir'AI** | Tabuleiro de compra de lugares para 2 a 6 pessoas, com 80 perguntas de 8 temas. Acertar libera a compra e corta o aluguel pela metade. Vence o maior patrimônio em 12 rodadas. | Alto | G |
| 3.5f | **Responsivo em qualquer tela** | Celular de qualquer tamanho (a partir de 320px), tablet, notebook, monitor e TV. No celular: barra no topo, menu em gaveta e abas embaixo. No tablet: menu só com ícones. Na TV: letras e jogos maiores. | Alto | M |
| 3.5g | **Apagar comentário** | Lixeira discreta em cada comentário para quem escreveu (inclusive anônimo, sem revelar quem é), para o dono do post e para quem recebeu o Valeu ou o post de aniversário. Admins também podem apagar. | Médio | P |

## Onda 3.6 — The Office e Stop (implementada)

| # | Evolução | O que faz | Impacto | Esforço |
|---|---|---|---|---|
| 3.6a | **The Office** | Escritório virtual em tempo real: cada pessoa vira um bonequinho com a própria foto e anda pelo andar (setas, W A S D ou toque). Tem 4 salas de reunião, salas de COO, Head, TI e RH, 4 baias para reuniões rápidas, bancadas com cadeiras dos dois lados e divisória de vidro, cozinha, espaço gourmet com máquinas de café, banheiros e recepção. | Alto | G |
| 3.6b | **Ações no escritório** | Sentar na mesa ou na sala de reunião, tomar cafezinho ou água, esquentar a marmita, jogar pebolim, ir ao banheiro. O status aparece para todo mundo ("☕ cafezinho · Espaço gourmet"). Balões de fala, lista de quem está no escritório e botão "Ir até" um colega. | Alto | M |
| 3.6c | **Lousas compartilhadas** | 8 lousas (uma por sala de reunião, 3 na divisória central das mesas e o Mural do café). Desenho em tempo real com cores, borracha, desfazer e apagar tudo; o desenho fica salvo. | Médio | M |
| 3.6d | **Stop** | Letra sorteada, categorias escolhidas por quem cria a sala (16 opções), botão STOP para quem completar tudo, votação para anular respostas e placar (única 10, repetida 5). De 2 a 10 pessoas, até 10 rodadas. | Alto | M |
| 3.6e | **Nomes originais de volta** | O time preferiu os nomes clássicos: Timeline, Pessoas, Mensagens, Eventos, Avisos, Comunidades, Sala de Jogos, Arquivos, Cadastro Geral, Ranking, Feedback e Meu Perfil. O título Xêg'AI continua. | Médio | P |
| 3.6f | **Senhas** | Admin redefine a senha de qualquer pessoa pelo Cadastro Geral (🔑): sai uma senha temporária, a pessoa é desconectada e cria uma senha nova no próximo acesso. Todos podem trocar a própria senha no perfil. | Alto | P |

## Onda 4 — Colaboração no trabalho

| # | Evolução | O que faz | Impacto | Esforço |
|---|---|---|---|---|
| 16 | **Pedir ajuda / Bounty** | Post "preciso de ajuda com X" que vale XP para quem resolver. | Alto | M |
| 17 | **Mapa de skills** | Cada um marca o que sabe (SQL, AMPscript, Data Cloud...). Busca "quem sabe X?". | Alto | M |
| 18 | **Wiki do time** | Páginas de processos e tutoriais, com histórico de edição. | Médio | G |
| 19 | **Kanban leve por squad** | Quadro simples de tarefas visível para o time. | Médio | G |
| 20 | **Canais em grupo** | Chat em grupo por squad ou projeto, além das DMs. | Alto | M |

## Onda 5 — Mais nostalgia e diversão

| # | Evolução | O que faz | Impacto | Esforço |
|---|---|---|---|---|
| 21 | **Winks e emoticons animados** | Animações em tela cheia na DM (originais, estilo MSN). | Médio | M |
| 22 | **Temas de perfil** | Cor e capa do perfil, como no Orkut e MySpace. | Médio | P |
| 23 | **Top 8 amigos** | Destaque de colegas no perfil. | Baixo | P |
| 24 | **Bichinho virtual do time** | Mascote coletivo (abelha) que cresce com a interação do time. | Médio | M |
| 25 | **Cápsula do tempo** | Mensagem que só abre daqui a 1 ano. | Médio | P |

## Onda 6 — Novos jogos

| # | Evolução | O que faz | Impacto | Esforço |
|---|---|---|---|---|
| 26 | **Desenha aí** | Desenho e adivinhação em tempo real. | Alto | G |
| 27 | **Quiz do time** | Admin cria perguntas sobre a empresa e o time; ranking ao vivo. | Alto | M |
| 29 | **Bolão** | Palpites (Copa, Fórmula 1, Brasileirão) com ranking. | Alto | M |
| 30 | **Torneios** | Chaveamento semanal de Código Secreto e Jogo da Velha. | Médio | M |

## Onda 7 — Integrações

| # | Evolução | O que faz | Impacto | Esforço |
|---|---|---|---|---|
| 31 | **Login Outlook/Gmail** | Configuração das chaves (o código já existe). | Alto | P |
| 32 | **Notificações por e-mail e push** | Avisar DM e menção quando a pessoa está offline. | Alto | M |
| 33 | **App instalável (PWA)** | Ícone na tela do celular e notificação push. | Alto | M |
| 34 | **Integração Teams/Slack** | Espelhar avisos e Valeus num canal. | Médio | M |
| 35 | **Storage externo** | Mover arquivos e mídias para S3 ou Azure Blob (sem limite do banco). | Alto | M |

## Onda 8 — Gestão e cultura

| # | Evolução | O que faz | Impacto | Esforço |
|---|---|---|---|---|
| 36 | **Painel do líder** | Engajamento por pessoa e squad, quem está isolado, tendência mensal. | Alto | M |
| 37 | **Pulso de humor** | Check-in semanal anônimo de humor com série histórica. | Alto | P |
| 38 | **Onboarding guiado** | Trilha para quem chega: conhecer 5 pessoas, entrar em 2 comunidades, primeiro post. | Alto | M |
| 39 | **Loja de XP** | Trocar XP por recompensas definidas pelo líder (folga de sexta, café pago). | Médio | M |
| 40 | **Backup e LGPD** | Exportar e apagar os próprios dados, backup diário, termo de uso. | Alto | M |

---

## Próximos passos

1. Configure `ANTHROPIC_API_KEY` no Render para ligar a IA (passo a passo no README).
2. Crie o evento da confraternização em **Eventos** e acompanhe as confirmações.
3. Ajustar o **The Office** à planta real (nomes das salas e posição das áreas ficam no início de `public/office.js`).
4. Chame o time para estrear o **Truco** e o **Tabuleir'AI** no Jog'AI.
5. Comece a Onda 4 por **Mapa de skills** e **Canais em grupo**, que tiram conversas de grupo do WhatsApp.
