# HIVE/MIND — Roadmap de evoluções

40 evoluções em 8 ondas de 5. A ordem segue duas regras: primeiro o que o time usa toda semana, depois o que depende de dados acumulados. A Onda 1 já está implementada.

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
| 1.5d | **Sair (logoff)** | Botão Sair no menu lateral e no topo do celular, com confirmação. | Médio | P |
| 1.5e | **Roadmap ao vivo** | Esta página: lê o ROADMAP.md direto do servidor e se atualiza sozinha. | Médio | P |

## Onda 2 — Agenda e rituais

| # | Evolução | O que faz | Impacto | Esforço |
|---|---|---|---|---|
| 6 | **Eventos com RSVP** | Criar evento (happy hour, confra, kickoff) com confirmação de presença. Substitui a coluna "Confirmou participação" da planilha. | Alto | M |
| 7 | **Enquetes** | Post do tipo enquete com votação (anônima ou não). | Alto | P |
| 8 | **Aniversário automático** | No dia, post automático na timeline e notificação para o time mandar scrap. | Alto | P |
| 9 | **Daily assíncrona** | Check-in diário de 3 linhas (ontem, hoje, bloqueios), com resumo do time. | Médio | M |
| 10 | **Mural de avisos do líder** | Comunicados com confirmação de leitura ("li e entendi"). | Médio | P |

## Onda 3 — Inteligência com IA

| # | Evolução | O que faz | Impacto | Esforço |
|---|---|---|---|---|
| 11 | **Textos da apresentação com IA** | Claude escreve a "caminhada no ano" de cada pessoa a partir da retrospectiva, posts e Valeus. Requer chave da API. | Alto | M |
| 12 | **Resumo semanal da colmeia** | Toda segunda: o que rolou na semana, mais comentados, novos membros. | Alto | M |
| 13 | **Busca semântica nos Arquivos** | Perguntar "qual o último relatório da RedeDor?" e achar o documento. | Médio | G |
| 14 | **Assistente do time** | Chat que responde com base nos posts, comunidades e arquivos. | Médio | G |
| 15 | **Moderação assistida** | Sinaliza post anônimo ofensivo antes de publicar. | Médio | M |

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
| 28 | **Stop / Adedonha** | Clássico em tempo real. | Médio | M |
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

## Recomendação para amanhã

1. Peça para o time preencher **Cadastro Geral** e **Minha Retrospectiva**. Sem isso a apresentação de fim de ano sai vazia, porque o HIVE/MIND começou agora e ainda não tem histórico do ano.
2. Gere a apresentação em **Apresentações**, revise os textos no preview e exporte o PPT.
3. Comece a Onda 2 por **Eventos com RSVP** e **Enquetes**: a confraternização de fim de ano é o caso de uso imediato.
