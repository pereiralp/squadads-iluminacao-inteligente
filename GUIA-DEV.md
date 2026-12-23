# Guia para desenvolvedores

Tudo o que você precisa para rodar, entender e alterar o Firefly.

## 1. Rodar o sistema

**Instale:** [Git](https://git-scm.com/downloads) e [Docker Desktop](https://www.docker.com/products/docker-desktop/). Node e PostgreSQL não são necessários para rodar.

Abra o Docker Desktop, espere ele iniciar e, no PowerShell:

```bash
git clone -b feat/api-banco-docker https://github.com/pereiralp/squadads-iluminacao-inteligente.git
cd squadads-iluminacao-inteligente
docker compose up --build
```

A primeira vez demora mais, porque baixa as imagens. Depois, abra **http://localhost:8080**.

| Perfil | E-mail | Senha |
|---|---|---|
| Gestor | `carlos@firefly.local` | `demo123` |
| Técnico | `rafael@firefly.local` | `demo123` |
| Técnico | `equipe@firefly.local` | `demo123` |

Para usar dois perfis ao mesmo tempo, abra o segundo em uma janela anônima.

| Endereço | O que é |
|---|---|
| http://localhost:8080 | Site |
| http://localhost:3000/api/docs | Rotas da API, com botão para testar |
| `localhost:5432` | PostgreSQL (usuário, senha e banco: `firefly`) |

## 2. Comandos do dia a dia

| Quero… | Comando |
|---|---|
| Parar e manter os dados | `docker compose down` |
| **Zerar o banco** (apaga tudo) | `docker compose down -v` |
| Atualizar após um `git pull` | `docker compose down` e `docker compose up --build` |
| Ver os erros da API | `docker compose logs -f api` |
| Abrir o banco no terminal | `docker compose exec banco psql -U firefly` |

Mudou arquivo em `js/`, `css/` ou `index.html`? Basta recarregar a página. Mudou algo em `api/`? Rode `docker compose up --build` de novo.

Senha inicial, portas e acesso pelo Wi-Fi são configurados no `.env`: copie o `.env.example` e edite a cópia. O `.env` nunca vai para o Git.

## 3. Como o sistema funciona

```text
Navegador ──> site (nginx) ──/api──> API (NestJS) ──> banco (PostgreSQL)
```

- **O banco é seu.** Cada pessoa tem o próprio, na própria máquina. O que o time compartilha pelo Git é a estrutura das tabelas.
- **As regras ficam na API.** Esconder um botão na tela não protege nada: quem decide se a ação é permitida é o servidor.
- **As telas se atualizam a cada 5 segundos.**

### Onde mexer

| Quero mudar… | Arquivo |
|---|---|
| Regras e etapas do chamado | `api/src/modules/manutencao/domain/chamado.ts` |
| Contas, login e senhas | `api/src/modules/identidade/` |
| Cadastro de postes | `api/src/modules/ativos/` |
| Comentários e fotos | `api/src/modules/manutencao/application/acompanhamento.service.ts` |
| Números do relatório | `api/src/modules/relatorios/` |
| Tabelas do banco | `api/src/banco/migrations/` |
| Dados de demonstração | `api/src/banco/seed.ts` |
| O que aparece nas telas | `js/telas.js`, `js/chamado.js`, `js/usuarios.js` |
| O que um botão faz | `js/acoes.js`, `js/postes.js`, `js/usuarios.js` |
| Chamadas à API | `js/api.js` |

Em `manutencao`, a pasta `domain` tem as regras puras (sem banco nem HTTP), `application` os casos de uso, `infra` as tabelas e `http` as rotas.

### Etapas do chamado

| Ação | Quem | De | Para |
|---|---|---|---|
| Aprovar | Gestor | aguardando | aprovado |
| Rejeitar | Gestor | aguardando | rejeitado |
| Cancelar | Gestor | aguardando, aprovado | cancelado |
| Reatribuir | Gestor | aprovado, em atendimento, pendente de peça | aprovado |
| Iniciar | Técnico do chamado | aprovado | em atendimento |
| Pausar | Técnico do chamado | em atendimento | pendente de peça |
| Retomar | Técnico do chamado | pendente de peça | em atendimento |
| Finalizar | Técnico do chamado | em atendimento, com checklist | resolvido |

### Contas e senhas

- Só o gestor cria, edita e desativa contas.
- O gestor pode definir uma nova senha para qualquer pessoa, mas **ninguém consegue ver uma senha**: o banco guarda só o hash.
- A senha definida pelo gestor é provisória. A pessoa cria a própria no acesso seguinte.
- Trocar a senha ou desativar a conta encerra as sessões abertas.
- Contas são desativadas, nunca apagadas, para manter o histórico.

## 4. Mudar uma tabela

1. Crie um arquivo em `api/src/banco/migrations/`, no modelo dos que já existem.
2. Registre a migration em `api/src/banco/data-source.ts`.
3. Atualize a entidade (`*.entity.ts`).
4. Suba com `docker compose up --build`: ela é aplicada sozinha, sem perder dados.

**Nunca edite uma migration que já foi para o GitHub.** Quem já a rodou não receberia a mudança. Crie outra.

## 5. Testes

Exigem Node 24.

```bash
cd api
npm ci
npm test            # regras de negócio, sem precisar de banco
npm run test:api    # API em execução
```

> ⚠️ O `test:api` cria usuários e chamados. Rode com o banco recém-criado (`docker compose down -v` e `docker compose up --build`) e zere de novo depois.

## 6. Contribuir

```bash
git switch feat/api-banco-docker
git pull
git switch -c feat/nome-da-tarefa
```

Ao terminar, rode os testes e abra um pull request **para `feat/api-banco-docker`**.

> 🚫 **Não junte com a `main` por enquanto.** O link público usa o GitHub Pages, que não roda API nem banco, e deixaria de funcionar.

## 7. Problemas comuns

| Mensagem | Solução |
|---|---|
| `failed to connect to the docker API` | Abra o Docker Desktop e espere ele iniciar |
| `port is already allocated` | Outro programa usa a porta. Mude `SITE_PORTA`, `API_PORTA` ou `BANCO_PORTA` no `.env` |
| `failed to execute bake` | Acontece no Git Bash. Use o PowerShell |
| Esqueci a senha de gestor | Outro gestor pode definir uma nova. Se não houver outro, zere o banco |
| Tela antiga após atualizar | `docker compose down` e `docker compose up --build` |
| Pediu login de novo sozinho | Normal quando a API reinicia. Para evitar, defina `JWT_SECRET` no `.env` |
