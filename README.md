# Cloud & Infra Roadmap

Tracker de estudos em português com consulta pública e edição pelo GitHub para a conta proprietária. O Cloudflare Pages hospeda os assets e executa as Pages Functions. O D1 guarda o progresso e as sessões do site. A trilha CCDV-F fica em `/tracker/?view=anthropic`.

## Desenvolvimento

```bash
npm ci
npm test
npm run build
```

Para rodar as funções localmente, copie `wrangler.example.toml` para `wrangler.toml` e rode `npx wrangler d1 migrations apply cloud-infra-roadmap --local` e `npx wrangler pages dev dist`. Para testar OAuth real, use um app GitHub exclusivo do ambiente de teste com a URL de callback correspondente.

## Cloudflare Pages

1. Crie o banco D1 e aplique `migrations/0001_roadmap.sql` ao banco de produção.
2. Crie um projeto Pages conectado a este repositório, com a branch `cloudflare-pages` como branch de produção. Use `npm run build` como comando e `dist` como diretório de saída.
3. Vincule o D1 ao projeto Pages com o nome `DB`. Configure `OWNER_GITHUB_ID` com o ID numérico da conta proprietária.
4. No GitHub, registre um OAuth App para produção. Use a origem Pages efetivamente atribuída como Homepage URL e a mesma origem terminada em `/auth/callback` como Authorization callback URL.
5. Adicione `GITHUB_CLIENT_ID` e o secret `GITHUB_CLIENT_SECRET` aos bindings de produção e publique novamente. O OAuth consulta a identidade do GitHub e o servidor só cria sessão para o ID autorizado.

Transfira o progresso da API de origem diretamente ao D1 de produção antes de divulgar o novo endereço. Guarde o JSON em `roadmap_progress` com `id = 1`. Compare a resposta de `/api/progress` entre as origens antes de apontar o endereço antigo para o novo.

O `deploy.sh` é a opção de publicação com Wrangler quando o projeto já existe, a conta está autenticada e há um `wrangler.toml` local com o ID do D1 real. As credenciais do GitHub ficam nos bindings de produção.

## Cloudflare Workers

Para usar um projeto Workers já conectado a este repositório, selecione a branch
`cloudflare-pages`, com `npm run build` e `npx wrangler deploy`. O build
usa o arquivo de configuração do Worker quando executado pelo Workers Builds.
Para testar a publicação localmente, rode `npm run build` seguido de
`npx wrangler deploy --config wrangler.worker.jsonc --dry-run`.

O Wrangler pode provisionar o D1 na primeira publicação. A primeira consulta
a `/api/progress` cria as tabelas, se necessário, e importa o progresso do
endereço anterior quando o banco está vazio. Use a URL pública do Worker para
registrar o callback `/auth/callback`. Configure
`GITHUB_CLIENT_ID` e `GITHUB_CLIENT_SECRET` nos bindings de produção.
