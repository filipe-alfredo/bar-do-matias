# Bar do Matias

Bar virtual em HTML/Canvas onde cada frequentador conversa usando um modelo de IA real, escolhido individualmente na tela de configuração.

O site é **100% estático**: não existe backend nem servidor local. Cada visitante usa a própria chave de API (**BYOK**), enviada direto do navegador ao provedor.

Não há mock: se a chave não estiver configurada, o jogo mostra o erro real em vez de inventar uma resposta.

## Como usar

Não há dependências nem etapa de build. Basta abrir `index.html` no navegador ou servir a pasta com qualquer servidor estático.

```bash
npm test               # testes com node --test, sem dependências extras
```

Node.js 18+ é necessário apenas para rodar os testes (`node --test`).

## Publicar no GitHub Pages

1. No `GitFlow`, faça `PR` e merge em `main`; `main` é released/protected. No-`force`, no `pull_request_target`.
2. No GitHub, **Settings → Pages → Build and deployment → Source: `GitHub Actions`**.
3. `.github/workflows/pages.yml` roda `npm test`, monta `_site` mínimo, usa `github-pages`, `_site`, `.nojekyll`, `actions/configure-pages`, `actions/upload-pages-artifact`, `actions/deploy-pages`, OIDC; no `Deploy from a branch`. `CSP`.
4. A URL será `https://SEU-USUARIO.github.io/bar-do-matias/`. `matias.html` → `index.html`. No `PASS` sem run + `page_url`.
5. Repo público no plano gratuito ou `GitHub Pro` repo privado. no secrets.

## Documentação, contribuição e GitFlow

- `docs/README.md` — índice `docs/`.
- `docs/gitflow.md` — `main`, `develop`, `feature`, `fix`, `refactor`, `test`, `release`, `hotfix`, `PR`, `npm test`, `Dependency Review`, `CODEOWNERS`, tag/release só com aprovação.
- `CONTRIBUTING.md` — como contribuir.
- `SECURITY.md` — `GitHub Private vulnerability reporting`, no public exploit, no secret.
- `AGENTS.md` — instrução para agentes; não é enforcement. `@warden-github` para `CI/CD`, `CSP`, `GitFlow`.

## Chaves de IA (BYOK)

Abra **Configurações → 🔑 Chaves de IA** e cole a chave do provedor escolhido.

- Por padrão, a chave fica no **`sessionStorage`** e some quando a aba é fechada.
- Marque **“Lembrar neste navegador”** para guardá-la no **`localStorage`** e não precisar colar de novo.
- A chave é enviada **direto do navegador ao provedor**. Ela não passa por este site, não fica no código e não é registrada em log.
- **Limpar chaves salvas** remove a chave das duas áreas de armazenamento.

A página usa uma **Content-Security-Policy** (`CSP`) restritiva: `script-src 'self'`, `style-src 'self' https://fonts.googleapis.com`, `connect-src` só provedores listados, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`; no `script-src 'unsafe-inline'`, no `style-src 'unsafe-inline'`, no `style=`, no `!important`. O script de inicialização saiu do HTML.

Avisos de segurança:

- Use chaves de **cota gratuita** e com **limite de gasto**, nunca uma chave com cobrança.
- Em `*.github.io`, o `localStorage` é compartilhado entre projetos do mesmo usuário; outra página dessa origem pode, em tese, lê-lo. Para isolar, use um **domínio próprio**.
- A CSP reduz o impacto de XSS, mas **não protege** contra extensões maliciosas do navegador, DevTools ou acesso físico ao computador.
- Se a chave for sua e precisar ficar secreta, um site estático não resolve: seria necessário um backend serverless (por exemplo, um Cloudflare Worker) guardando a chave em secrets.

## Provedores incluídos

Todos os provedores abaixo liberam CORS para chamadas do navegador (testado em 02/12/2026).

| Provedor | Variável da chave | Observações |
| --- | --- | --- |
| Google Gemini | `GEMINI_API_KEY` | Free tier sem cartão; cotas por modelo no AI Studio. Dados do free tier podem ser usados para treino. |
| Groq | `GROQ_API_KEY` | Free: ~30 RPM, 1.000 req/dia e 200k tokens/dia por modelo. |
| OpenRouter | `OPENROUTER_API_KEY` | Modelos `:free`; 20 RPM e 50 req/dia no total até comprar US$ 10. |
| Mistral AI | `MISTRAL_API_KEY` | Plano free com créditos mensais limitados. |
| Cohere | `COHERE_API_KEY` | Trial mensal de chamadas (compatibilidade OpenAI). |
| Hugging Face | `HUGGINGFACE_API_KEY` | Inference Providers com crédito free mensal; IDs usam sufixo `:cheapest`. |
| Requesty | `REQUESTY_API_KEY` | 200 req/dia e 20 RPM nos modelos gratuitos. |
| OVHcloud AI Endpoints | `OVHCLOUD_API_KEY` (opcional) | Sem chave: ~2 req/min por IP. Com chave: cota maior. |
| OpenAI | `OPENAI_API_KEY` | Pago; opcional. |

Ficaram de fora de propósito, por não funcionarem de forma confiável direto no navegador: Cloudflare Workers AI e SambaNova (sem CORS), Cerebras e Z.AI (CORS inconsistente) e Ollama (só local). Sem backend, eles não teriam como funcionar no Pages.

Limites e nomes de modelos mudam com frequência. Se um modelo específico falhar, confira o painel do provedor e ajuste o ID em `assets/js/config/catalog.js`.

## Estrutura do projeto

```text
index.html               # markup do jogo (raiz do GitHub Pages)
matias.html              # redireciona para index.html (links antigos)
.nojekyll                # desativa o Jekyll no GitHub Pages
assets/css/              # base, estilos do jogo e camada de redesign
assets/js/               # front-end em scripts clássicos (namespace window.Boteco)
  config/                # constantes, catálogo de modelos e defaults
  chat/                  # cliente direto, histórico, papo espontâneo e conversa em grupo
  scene/                 # cenário, personagens, balões e renderização do canvas
  ui/                    # tela de configuração e log de conversa
  utils/                 # texto, cores e aleatoriedade
test/                    # testes com node:test, sem dependências extras
```

## Como as chamadas funcionam

Cada personagem escolhe um provedor + modelo. Ao enviar uma mensagem, o front-end monta o prompt, pega a chave da área de armazenamento escolhida e faz um `POST` direto para o endpoint do provedor:

- Gemini: `https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent`
- Demais provedores: endpoint compatível com OpenAI, com `Authorization: Bearer <chave>`

O `connect-src` da CSP lista apenas esses hosts. Se um provedor mudar de domínio, atualize a CSP e o catálogo.

## Problemas comuns

- **“Sem chave para…”**: abra **Configurações → Chaves de IA** e salve a chave do provedor escolhido.
- **Erro de CORS**: o provedor não permite chamada do navegador. Troque de provedor; não há backend para contornar isso neste projeto.
- **HTTP 401/403**: chave inválida, revogada ou sem permissão para aquele modelo.
- **HTTP 429**: cota gratuita atingida. Troque o modelo/provedor daquele cliente ou aguarde a janela de cota.
- **Modelo não encontrado (404/400)**: o ID mudou. Ajuste em `assets/js/config/catalog.js`.
- **Erro de CSP no console**: o host do provedor não está no `connect-src` de `index.html`.
- **Chave sumiu ao fechar a aba**: era o comportamento padrão (`sessionStorage`). Marque “Lembrar neste navegador” antes de salvar.
