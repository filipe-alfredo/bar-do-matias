# Boteco do Matias

Simulação de boteco em HTML/Canvas onde cada frequentador conversa usando um modelo de IA real, escolhido individualmente na tela de configuração.

Não há mock: se o provedor não estiver configurado, o jogo mostra o erro do backend em vez de inventar uma resposta.

## Como rodar

Requisitos: Node.js 18+ (fetch nativo).

```bash
npm install
cp .env.example .env   # se ainda não existir
# edite o .env e preencha as chaves que você tiver
npm start              # ou: node server.js
npm test               # testes do backend e das regras de bebida
```

Abra <http://localhost:8080>. O próprio servidor entrega o `matias.html` e os assets em `/assets/*`.

Também é possível abrir o `matias.html` direto (`file://`): nesse caso o front-end usa `http://localhost:8080/api/chat`, e o backend responde com os cabeçalhos CORS necessários. Se você abrir o HTML por outro servidor (por exemplo, a extensão Live Server, em outra porta), use `?backend=http://localhost:8080/api/chat` na URL. Para apontar para outro backend, o mesmo parâmetro serve.

## Estrutura do projeto

```text
matias.html              # markup do jogo (mantém a URL original)
assets/css/              # base, estilos do jogo e camada de redesign
assets/js/               # front-end em scripts clássicos (namespace window.Boteco)
  config/                # constantes, catálogo de modelos e defaults
  chat/                  # envio, histórico, papo espontâneo e conversa em grupo
  scene/                 # cenário, personagens, balões e renderização do canvas
  ui/                    # tela de configuração e log de conversa
  utils/                 # texto, cores e aleatoriedade
server/                  # backend CommonJS (HTTP, rotas, provedores, prompts e IA)
server.js                # bootstrap do servidor
test/                    # testes com node:test, sem dependências extras
```

O catálogo de modelos do front-end fica em `assets/js/config/catalog.js`. O catálogo de provedores do backend fica em `server/providers.js`; mantenha os dois separados.

## Como as chaves funcionam

As chaves ficam **somente no `.env` do servidor**. O navegador conversa apenas com o backend local, então não existe CORS entre o jogo e Gemini/Groq/OpenRouter/etc. O endpoint `GET /api/providers` informa quais provedores estão prontos, sem revelar nenhuma chave.

Cada cliente pode escolher um provedor + modelo diferente. O seletor na tela de configuração está agrupado por provedor e mostra uma dica de cota gratuita.

## Provedores incluídos

| Provedor | Variáveis no `.env` | Observações |
| --- | --- | --- |
| Google Gemini | `GEMINI_API_KEY` | Free tier sem cartão; cotas por modelo no AI Studio. Dados do free tier podem ser usados para treino. |
| Groq | `GROQ_API_KEY` | Free: ~30 RPM, 1.000 req/dia e 200k tokens/dia por modelo. |
| OpenRouter | `OPENROUTER_API_KEY` | Modelos `:free`; 20 RPM e 50 req/dia no total até comprar US$ 10. |
| Mistral AI | `MISTRAL_API_KEY` | Plano free com créditos mensais limitados. |
| Cloudflare Workers AI | `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN` | ~10.000 neurons/dia. Precisa dos dois valores. |
| SambaNova Cloud | `SAMBANOVA_API_KEY` | Cota gratuita por modelo (req/dia e tokens/dia). |
| Cerebras | `CEREBRAS_API_KEY` | Trial com crédito e prazo; cartão para ativar. |
| Cohere | `COHERE_API_KEY` | Trial mensal de chamadas (compatibilidade OpenAI). |
| Z.AI (GLM) | `ZAI_API_KEY` | Modelos `glm-*-flash` gratuitos. |
| Hugging Face | `HUGGINGFACE_API_KEY` | Inference Providers com crédito free mensal; IDs usam sufixo `:cheapest`. |
| Requesty | `REQUESTY_API_KEY` | 200 req/dia e 20 RPM nos modelos gratuitos. |
| OVHcloud AI Endpoints | `OVHCLOUD_API_KEY` (opcional) | Sem chave: ~2 req/min por IP. Com chave: cota maior. |
| Ollama (local) | `OLLAMA_URL` | Sem cota. Rode `ollama serve` e baixe os modelos com `ollama pull`. |
| OpenAI | `OPENAI_API_KEY` | Pago; opcional. |

NVIDIA NIM não está incluído de propósito: o endpoint público dele causa problemas de CORS/instabilidade quando chamado do navegador, e não queremos depender de gambiarras.

Limites e nomes de modelos mudam com frequência. Se um modelo específico falhar, confira o painel do provedor e ajuste o ID em `assets/js/config/catalog.js`; se o provedor ou a URL mudarem, ajuste também `server/providers.js`.

## Endpoints do backend

| Método | Rota | Descrição |
| --- | --- | --- |
| `GET` | `/` | Serve o jogo. |
| `GET` | `/assets/*` | Entrega CSS e JavaScript do jogo, com proteção contra path traversal. |
| `GET` | `/api/providers` | Lista provedores e se estão configurados. |
| `POST` | `/api/chat` | Recebe `{ provider, model, agent, message, history, cast }` e devolve `{ reply }`. |
| `OPTIONS` | qualquer | Preflight CORS. |

Variáveis opcionais:

- `PORT` (padrão `8080`)
- `AI_TIMEOUT_MS` (padrão `45000`)
- `AI_MAX_TOKENS` (padrão `350`)
- `OPENROUTER_SITE_URL` (cabeçalho de identificação do OpenRouter)
- `*_URL` para sobrescrever o endpoint padrão de qualquer provedor

## Problemas comuns

- **"Não consegui falar com o backend"**: o servidor não está rodando ou a porta está diferente. Rode `node server.js` e confira a URL mostrada na tela de configuração.
- **HTTP 401/403**: chave inválida ou ausente no `.env`. Reinicie o servidor depois de alterar o `.env`.
- **HTTP 429**: cota gratuita atingida. Troque o modelo/provedor daquele cliente ou aguarde a janela de cota.
- **Modelo não encontrado (404/400)**: o ID mudou. Ajuste em `assets/js/config/catalog.js`.
- **Cloudflare**: confirme `CLOUDFLARE_ACCOUNT_ID` e `CLOUDFLARE_API_TOKEN`; o token precisa da permissão de Workers AI.
- **Ollama**: confirme que `ollama serve` está ativo e que o modelo foi baixado (`ollama pull llama3.2:3b`).
