# Roadmap de Produto — Bar do Matias

> Documento vivo de produto/UX. Itens são hipóteses baseadas no estado atual do repositório (evidência de código) e devem ser validados com uso real/feedback antes de implementação.

## Base observada (evidências)

- **Produto:** bar virtual estático (HTML/CSS/Canvas + JS vanilla) com IA BYOK (`index.html`, `assets/js/*`).
- **Proposta:** cada frequentador conversa com IA real escolhida por personagem; sem backend; chave vai direto do navegador ao provedor.
- **Estado atual (v1.3.2):** lobby + editor (elenco/chaves/avançado), 9 provedores (`config/catalog.js`), chat direto/grupo/papo espontâneo, retry de erro, embriaguez/drinks, histórico local, cena canvas com personagens/balões/ficha, modo econômico, export/import de configuração (sem chaves), keystore criptografado (PBKDF2-SHA-256/AES-256-GCM) + “Bloquear sessão”, confirmação inline para ações destrutivas, CSP restrita + `referrer=no-referrer`, testes `node:test` (19), CI/Pages/CodeQL/dependency review/npm audit.
- **Lacunas observadas:** sem PWA/manifest/SW, sem streaming (`chat/direct.js`), sem teste de conexão por provedor, sem copiar/regenerar/parar geração, acessibilidade de teclado limitada na cena canvas, sem indicadores visuais de modo econômico/custo na sessão, sem i18n.

## Restrições

- **Estático/BYOK:** sem backend para segredos; preservar CSP restrita e BYOK.
- **Privacidade:** chaves em `sessionStorage` por padrão; localStorage/keystore só opt-in; sem telemetria por padrão.
- **Compatibilidade:** GitHub Pages, navegador moderno, sem build obrigatório.
- **Segurança:** não expor/logar chaves; tratar conteúdo externo/IA como dado não confiável.

## Status rápido (já entregue)

| Status | Item | Evidência |
|---|---|---|
| ✅ | Exportar/importar configuração do bar (JSON, sem chaves) | `index.html` (Avançado), `ui/configScreen.js` |
| ✅ | Modo econômico (preset local) | `config/defaults.js`, `ui/configScreen.js` |
| ✅ | Anti-rate-limit/backoff 429 + controle de custo básico | `chat/direct.js`, `config/constants.js` |
| ✅ | Guia/indicadores locais de limite/custo (parcial) | `README.md`/UI de configuração (texto), contadores locais |
| ✅ | Keystore criptografado + bloquear sessão | `keystore.js`, `storage.js`, `ui/configScreen.js` |
| ✅ | Limpar conversa com confirmação inline | `main.js` / UI chat |
| ✅ | Hardening de segurança (DOM/CSP/referrer/npm audit) | PR #26 / v1.3.1 |
| ✅ | UX do modal (scrollbar estável + respiro do elenco) | PR #29 / v1.3.2 |

## Backlog priorizado (produto + UX + técnico)

Legenda: **Ganho** = impacto para usuário/negócio percebido (Alto/Médio/Baixo). **Esforço** = P/M/G.

| Prio | ID | Oportunidade | Ganho | Esforço | Evidência / dor | Direção recomendada |
|---|---|---|---|---|---|---|
| **P0** | UX-01 | **Controles de conversa** (copiar, regenerar, parar/abort, editar última msg) | Alto | M | Só “Limpar conversa” e retry em erro (`chatView.js`, `chat/controller.js`) | `AbortController` por request; ações por mensagem; manter sem duplicar histórico |
| **P0** | UX-02 | **Estado “pronto para conversar” mais claro (BYOK/onboarding)** | Alto | P | Usuário pode abrir bar sem entender chave/provedor; OVHcloud sem chave é pouco destacado (`index.html`, `lobby.js`) | Checklist curto no lobby: “1) escolha mesa 2) chave opcional (OVHcloud) 3) abrir”; CTA contextual |
| **P0** | A11Y-01 | **Acessibilidade da cena/ficha (teclado/leitor)** | Alto | M | Cena é canvas; interações por clique (`scene/renderer.js`, `scene/overlays.js`) | Tornar botões/ficha navegáveis por teclado, foco visível, `aria-live` para status/ficha, Esc fecha |
| **P0** | CONF-01 | **Feedback de modo econômico e limites ativos** | Médio-Alto | P | Modo econômico existe mas efeito é invisível durante o chat | Badge discreto “Modo econômico” + tooltip com o que muda (clientes/histórico/respostas) |
| **P1** | REL-01 | **Teste de conexão/chave por provedor** | Alto | M | Falha de CORS/401/429 só aparece ao tentar conversar (`chat/direct.js`) | Botão “Testar” com chamada mínima, timeout, mensagem acionável; sem logar chave |
| **P1** | UX-03 | **Biblioteca de presets de elenco (“Mesas prontas”)** | Médio-Alto | M | Setup manual do elenco ainda é a principal fricção | 3–5 presets locais (boteco, debate leve, estudo, zoeira) + “restaurar exemplo” já existente |
| **P1** | UX-04 | **Melhorias de legibilidade do chat** | Médio | P-M | Mensagens sem agrupamento/ações; balões longos | Avatar/cores por personagem, agrupamento por turno, “copiar”, timestamps discretos, estado digitando melhor |
| **P1** | REL-02 | **Streaming de respostas (com fallback)** | Médio-Alto | G | `stream:false`; percepção de lentidão em respostas longas | Streaming por provedor compatível; fallback automático; “Parar” integrado |
| **P1** | UX-05 | **Memória de sessão por personagem (opt-in, local)** | Médio | M | Conversa longa perde contexto quando histórico é limitado | Resumo local por personagem com limite de tamanho + botão “esquecer” |
| **P1** | PROD-01 | **PWA shell (manifest + SW)** | Médio | M | Sem manifest/SW (`index.html`) | Cache só de assets estáticos; update explícito; sem offline de IA |
| **P2** | UX-06 | **Compartilhar mesa por link/arquivo (sem segredos)** | Médio | M | Export JSON existe, mas compartilhamento rápido não | Link com estado compactado no hash (sem chaves) ou arquivo; validação/sanitização no import |
| **P2** | UX-07 | **Cenários/modos de mesa** | Médio | M | Rejogabilidade depende do usuário inventar contexto | Templates: happy hour, debate, aconselhamento, RPG leve (só prompt/regras) |
| **P2** | A11Y-02 | **Passes de acessibilidade e UX mobile** | Médio-Alto | M | Modal denso, canvas/foco, alvos pequenos em alguns pontos | Auditoria WCAG AA: foco, contraste, landmarks, zoom 200%, toque 44px, reduced-motion |
| **P2** | OBS-01 | **Observabilidade local de uso BYOK** | Médio | M | Usuário não vê consumo estimado por sessão | Contador local de req/erros/429/latência por provedor/modelo; estimativa aproximada (sem telemetria) |
| **P2** | VIS-01 | **Personalização visual avançada** | Médio | G | Avatares simples, poucas opções | Acessórios/poses/expressões opcionais; manter performance e identidade visual |
| **P3** | TECH-01 | **Provider local (Ollama/LM Studio) configurável** | Médio | M | Dependência de CORS/provedores externos | Endpoint OpenAI-compatible custom + teste de CORS; disclaimer local |
| **P3** | I18N-01 | **Internacionalização (pt-BR/en)** | Baixo-Médio | M | Strings hardcoded em PT-BR | Externalizar UI strings; manter pt-BR padrão |
| **P3** | SAFE-01 | **Guardrails/moderação configuráveis (local)** | Baixo-Médio | G | BYOK limita controle central | Políticas locais de prompt/filtro opcional; sem promessa de cobertura total |

## Sequência sugerida (próximas 3 entregas)

1. **UX-01 + CONF-01** — controle e confiança na conversa (alto ganho, baixo risco).
2. **UX-02 + A11Y-01** — onboarding e acessibilidade básica (qualidade percebida).
3. **REL-01 + UX-03** — setup BYOK mais confiável e mesa pronta para começar rápido.

## Critérios de priorização

- **Valor:** reduz fricção (setup/conversa) e aumenta confiança/retorno.
- **Viabilidade:** compatível com estático/BYOK/CSP.
- **Risco:** segurança, privacidade, custo de manutenção.
- **Evidência:** promover P2/P3 só com feedback/uso real.
