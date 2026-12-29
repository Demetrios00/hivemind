# Xêg'AI — rede social interna do time AI/R Everymind

> Antes chamada HIVE/MIND. O nome mudou só na interface: o código, o banco e as variáveis de ambiente continuam iguais.

Timeline com posts (texto, fotos, vídeos, emoticons), posts anônimos, DMs em tempo real, perfis no estilo Orkut, comunidades, stories de 24h, gamificação e sala de jogos.

## 10 opções de nome

| # | Nome | A sacada |
|---|---|---|
| 1 | **HIVE/MIND** *(usado no protótipo)* | "Mente de colmeia" = inteligência coletiva. Rima com Every**mind** e usa a barra do AI**/**R. |
| 2 | **É NÓIS** | Gíria de pertencimento. Nome curto, impossível de esquecer, zero cara de ferramenta corporativa. |
| 3 | **MIND/R** | Lê-se "minder". Mistura Every*mind* com AI/*R*; soa como app de conexão entre pessoas. |
| 4 | **EVERYONE** | Every**mind** vira every**one**: a rede onde todo mundo está. |
| 5 | **BUZZ** | O "chamar atenção" do MSN + o zumbido da colmeia. Um verbo pronto: "me dá um buzz". |
| 6 | **CAFEZINHO** | A conversa de corredor que o remoto matou, trazida de volta. |
| 7 | **SCRAP/MIND** | Homenagem direta ao scrap do Orkut, com a barra da marca. |
| 8 | **PANELINHA** | Ironia: a empresa inteira vira uma panelinha só. Gera conversa no primeiro dia. |
| 9 | **LOBBY** | Sala de espera de jogo online + saguão do escritório: o lugar onde todo mundo se esbarra. |
| 10 | **KERNEL** | O núcleo do sistema. Nome técnico para um time de dados e tecnologia, com duplo sentido de "núcleo de pessoas". |

## Varredura de plataformas: o que entrou e por quê

| Origem | Feature | Como entrou no HIVE/MIND | Objetivo |
|---|---|---|---|
| Orkut | Scraps | Mural de recados no perfil | Conversa pública e leve entre colegas |
| Orkut | Depoimentos | Só aparecem após aprovação do dono | Reconhecimento entre pares |
| Orkut | Fãs ("sou fã") | Botão ☆ Virar fã + contador | Visibilidade para quem ajuda o time |
| Orkut | Avaliações (confiável, legal, sexy) | Confiável 🛡️ · Gente boa 😎 · Parceiro de projeto 🤝; só a média aparece | Reputação de colaboração |
| Orkut | Comunidades + fórum | Comunidades com tópicos e respostas | Grupos por interesse fora do squad |
| Orkut | Quem visitou seu perfil | Lista de visitantes no próprio perfil | Curiosidade que puxa conversa |
| Orkut | Sorte do dia | Frase diária no painel lateral | Ritual de acesso diário |
| MSN | Status (Disponível, Ausente, Ocupado, Invisível) | Pontinho de presença em tempo real | Saber quem está por perto |
| MSN | Mensagem pessoal + "Ouvindo agora" | Campos no painel de contatos | Assunto para puxar conversa |
| MSN | Chamar atenção | Botão 📳 que treme a tela do colega com som | Nostalgia e diversão |
| MSN | "Fulano acabou de entrar" | Toast com som ao conectar | Sensação de escritório cheio |
| MSN | "Digitando…" | Indicador nas DMs | Conversa mais viva |
| Facebook | Cutucar | Botão 👉 no perfil e no diretório | Primeiro contato sem barreira |
| Facebook | Reações | 👍 ❤️ 😂 😮 😢 🔥 🙌 ☕ | Interação de baixo esforço |
| Facebook | Aniversários | Aniversariantes do mês no painel | Celebrar pessoas |
| Instagram | Stories 24h | Texto ou mídia, com contador de visualizações | Bastidores do dia a dia |
| Twitter | #hashtags e @menções | Filtro por tag, "Em alta", notificação de menção | Descoberta de assuntos |
| Formspring / ask.fm | Perguntas anônimas | Caixa de perguntas no perfil; o autor não é gravado | Quebra-gelo seguro |
| MySpace | Música do perfil | Campo "Música do perfil" | Personalidade |
| Foursquare / jogos | Prefeito, conquistas | Badges e níveis com títulos nostálgicos | Gamificação |

## Gamificação

- **XP** por interação (post, scrap, comentário, DM, jogo), com teto diário por ação para evitar farm.
- **10 níveis**: Conexão Discada → Novato no Chat → Scrapeiro → Rei do Status → Cutucador Oficial → Dono da Comunidade → Lenda do Mural → Mestre do Buzz → Ícone da Rede → Hive Legend.
- **16 conquistas** (Primeiro Post, Voz Anônima, Chamou Atenção, Agente Secreto, Borboleta Social…).
- **Missões semanais** que forçam contato com gente nova: scraps para 3 colegas, DM com 3 pessoas diferentes, 2 Valeus, 2 partidas, 5 comentários, 1 pergunta anônima respondida.
- **Valeu**: post de reconhecimento público que dá +10 XP a quem recebe.
- **Sequência de dias** (streak) com bônus diário.

## Sala de jogos

- **Código Secreto** — dedução por palavras em times, tempo real, salas com link de convite. Mestre-espião vê as cores; agentes só as cartas reveladas. Nome, visual e lista de palavras são próprios.
- **Jogo da Velha** — 1x1 em tempo real.
- **Quem é Quem?** — foto ou fato curioso de um colega; adivinhe quem é.
- **Duas Verdades e Uma Mentira** — assíncrono, todo o time vota.

## Rodar local

```powershell
npm install
npm start
```
Abre em http://localhost:3000. Sem `DATABASE_URL`, os dados ficam em `./data`.

## Publicar (Render)

1. Suba esta pasta para um repositório no GitHub.
2. No Render: **New > Blueprint**, escolha o repositório. O `render.yaml` cria o web service e o Postgres.
3. Preencha `ALLOWED_DOMAINS` com os domínios corporativos (ex.: `everymind.com.br`) para barrar e-mails de fora.

### Login com Outlook (Microsoft)
1. portal.azure.com > Microsoft Entra ID > Registros de aplicativo > Novo registro.
2. URI de redirecionamento (Web): `https://SEU-DOMINIO/auth/microsoft/callback`.
3. Certificados e segredos > Novo segredo. Copie ID do aplicativo e o segredo para `MICROSOFT_CLIENT_ID` e `MICROSOFT_CLIENT_SECRET`.
4. Para aceitar só contas da empresa, coloque o ID do diretório (tenant) em `MICROSOFT_TENANT`.

### Login com Gmail (Google)
1. console.cloud.google.com > APIs e serviços > Credenciais > Criar ID do cliente OAuth (Aplicativo da Web).
2. URI de redirecionamento: `https://SEU-DOMINIO/auth/google/callback`.
3. Copie para `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`.

Enquanto as chaves não existem, os botões de SSO avisam que o login ainda não foi configurado e o cadastro por e-mail e senha funciona normalmente.

## Variáveis de ambiente

| Variável | Uso |
|---|---|
| `PORT` | Porta HTTP (o Render define sozinho) |
| `JWT_SECRET` | Assina as sessões. Obrigatório em produção |
| `DATABASE_URL` | Postgres. Sem ela, grava em disco local |
| `ALLOWED_DOMAINS` | Domínios de e-mail aceitos, separados por vírgula |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Login Google |
| `MICROSOFT_CLIENT_ID` / `MICROSOFT_CLIENT_SECRET` / `MICROSOFT_TENANT` | Login Microsoft |
| `MAX_UPLOAD_MB` | Limite por arquivo (padrão 30) |
| `BASE_URL` | URL pública, se o proxy não informar o host correto |
| `ANTHROPIC_API_KEY` | Liga os recursos de IA (Abelha, resumo semanal, busca nos Arquivos, textos da apresentação, moderação). Sem ela, a IA fica desligada e o resto funciona |
| `AI_MODEL` | Modelo Claude usado pela IA (padrão `claude-opus-5-5`) |
| `AI_DAILY_LIMIT` | Pedidos de IA por pessoa por dia (padrão 40; admins não têm limite) |

## Ligar a IA (Onda 3)

1. Crie uma chave em [platform.claude.com](https://platform.claude.com) → **API Keys** (a conta precisa de créditos).
2. No Render, abra o serviço **hivemind** → **Environment** → **Add Environment Variable**: `ANTHROPIC_API_KEY` = a chave. Salve; o Render reinicia sozinho.
3. Pronto: a Abelha, o resumo semanal com texto da IA, a busca ✨ nos Arquivos, o botão ✨ nas Apresentações e a moderação de posts anônimos passam a funcionar.

O que a IA recebe: perfis públicos, posts da timeline (anônimos sem autor), comunidades, eventos, avisos e nomes de arquivos. **Nunca** recebe DMs nem os campos privados do Cadastro. Se o modelo principal recusar um pedido por política, a própria API tenta outro modelo na mesma chamada (fallback do servidor). Se a API cair, a moderação deixa o post passar em vez de travar o time.

## Privacidade e moderação

- Posts, comentários e perguntas anônimas **não gravam o autor** no banco. Nem o administrador consegue descobrir quem escreveu.
- Três denúncias ocultam um post anônimo automaticamente.
- Com a IA ligada, posts, comentários e perguntas anônimas passam por uma moderação antes de publicar: ataques pessoais, assédio e discriminação voltam com o motivo para a pessoa ajustar. Críticas ao trabalho continuam liberadas.
- Enquetes anônimas guardam só um código embaralhado por voto: impede voto duplo e ninguém vê quem votou em quê.
- A primeira conta criada vira administradora e pode apagar qualquer post.
- Fotos e vídeos ficam no Postgres (até 30 MB por arquivo). Para times grandes ou muitos vídeos, troque por um storage de objetos (S3, Azure Blob).

## Senhas
- **Esqueci minha senha** (tela de login): o pedido vai para os admins, que geram uma senha temporária.
- **Admin:** botão 🔑 no Cadastro Geral ou "Redefinir senha (admin)" no perfil da pessoa.
- **Direto no banco (emergência):** `DATABASE_URL="<External Database URL do Render>" node scripts/reset-senha.js pessoa@empresa.com` (acrescente `--admin` para virar admin). Depois, reinicie o serviço no Render.
