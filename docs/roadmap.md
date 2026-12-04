# Roadmap de Produto — Bar do Matias

> Documento de alto nível. Itens são hipóteses de produto baseadas no estado atual do repositório e devem ser validados com uso real/feedback antes da implementação.

## Base observada (evidências do repositório)

- **Produto:** bar virtual estático em HTML/Canvas com personagens/IA BYOK (`README.md`, `index.html`, `assets/js/*`).
- **Proposta de valor:** cada frequentador conversa com modelo de IA real, escolhido por personagem; sem backend; chave vai direto do navegador ao provedor.
- **Capacidades atuais:** lobby + editor de elenco/chaves/avançado, 9 provedores no catálogo (`config/catalog.js`), chat direto/grupo/papo espontâneo, retry de erro, embriaguez/drinks, histórico local, cena canvas com personagens/balões/ficha por botão, testes `node:test` (17), CI/Pages/CodeQL.
- **Lacunas observadas:** sem PWA/manifest/SW, sem streaming (`chat/direct.js` usa `stream: false`), sem export/import de configuração, acessibilidade de teclado limitada na cena canvas, limites fixos em `config/constants.js` (ex.: 4 clientes, 80 msgs histórico, 20 skills).

## Restrições de produto

- **Estático/BYOK:** sem backend para segredos; preservar `script-src 'self'`, CSP restrita e BYOK.
- **Privacidade:** chaves em `sessionStorage`/`localStorage`, sem telemetria por padrão.
- **Compatibilidade:** GitHub Pages, navegador moderno, sem etapa de build obrigatória (hoje).

## Backlog priorizado e ordenado

| Prioridade | # | Feature | Valor para usuário | Complexidade | Dependências / notas |
|---|---:|---|---|---|---|
| **P0 — Próximo** | 1 | **Exportar/importar configuração do bar (JSON)** | Portabilidade, backup, compartilhar elenco sem reconfigurar | Baixa | Incluir personagens/modelos/skills; **nunca** exportar chaves por padrão; validação no import. |
| **P0** | 2 | **Biblioteca de presets de elenco** (“Mesas prontas”) | Onboarding rápido, replay value | Baixa-Média | Reusar `defaults/catalog`; presets locais, sem rede. |
| **P0** | 3 | **Controles de conversa** (limpar chat, copiar msg, regenerar resposta, parar geração) | Controle e confiança na interação | Média | “Parar geração” depende de AbortController; streaming opcional depois. |
| **P0** | 4 | **Acessibilidade da cena/ficha** | Uso por teclado/leitor de tela; qualidade básica | Média | Foco no canvas/botão info, `aria-live` para ficha, navegação por Tab/Enter/Esc, contraste/target size. |
| **P1 — Curto prazo** | 5 | **Streaming de respostas** | Percepção de velocidade, UX de chat moderna | Média-Alta | Requer suporte por provedor/endpoint; fallback para não-stream; cuidado com CSP/connect. |
| **P1** | 6 | **Teste de conexão/chave por provedor** (“Testar chave”) | Reduz fricção de setup BYOK | Média | Chamada mínima segura, sem expor chave; feedback claro de CORS/401/429. |
| **P1** | 7 | **Memória de sessão por personagem (local, opt-in)** | Conversas mais coerentes e personalizadas | Média | Resumo local em storage; limites de tamanho; botão “esquecer memória”. |
| **P1** | 8 | **Melhorias de grupo/conversa** (turnos, direcionamento, “pedir a palavra”) | Grupo mais natural, menos caótico | Média | Evoluir `chat/group.js` e heurísticas; manter custo de tokens controlado. |
| **P1** | 9 | **PWA shell (manifest + service worker)** | Instalar, abrir mais rápido, sensação de app | Média | Só cache de assets estáticos; offline AI impossível; cuidado com atualização de cache. |
| **P2 — Médio prazo** | 10 | **Personalização visual avançada** (avatares/roupas/acessórios/poses) | Identidade e diversão | Média-Alta | Pode evoluir sprites SVG/componentes; manter performance no canvas. |
| **P2** | 11 | **Ambiência imersiva** (som ambiente, trilha, mute, dia/noite) | Imersão e “wow” | Média | Opt-in, volume baixo, `prefers-reduced-motion`/quiet mode; assets locais. |
| **P2** | 12 | **Modos de mesa/cenários** (happy hour, debate, RPG leve, entrevista) | Rejogabilidade | Média | Templates de prompt/regras de turno; sem mudar arquitetura central. |
| **P2** | 13 | **Observabilidade local de uso BYOK** (contagem de req, estimativa de tokens/custo) | Controle de cota e transparência | Média | Estimativa local, não exata; sem telemetria externa. |
| **P2** | 14 | **Internacionalização (i18n)** pt-BR/en | Alcance maior | Média | Externalizar strings UI; prompts/personas com locale; manter pt-BR como padrão. |
| **P3 — Exploratório / longo prazo** | 15 | **Compartilhamento de “mesa” por link** (estado no URL/hash, sem segredos) | Viralidade | Média-Alta | Comprimir JSON; limites de URL; nunca incluir chaves. |
| **P3** | 16 | **Camada opcional de proxy/serverless BYO** | Resolver CORS/provedores sem CORS, chave server-side opcional | Alta | **Opcional e separado**: não muda o modo estático default; exigir disclosure claro de confiança. |
| **P3** | 17 | **Moderação/guardrails configuráveis** | Segurança de conteúdo em mesas públicas/compartilhadas | Alta | Difícil em BYOK puro; pode ser heurística local + políticas de prompt; sem prometer cobertura total. |
| **P3** | 18 | **Marketplace/import de personagens da comunidade** | Ecossistema | Alta | Exige formato seguro, sanitização, revisão, e provavelmente hospedagem/catálogos externos. |

## P0.A — Confiabilidade de conversa (20 min) e segurança de chaves (detalhado)

> Atualização: priorização para reduzir quedas por limite de cota e proteger chaves localmente. Respeita BYOK/estático/CSP (sem backend, sem exposição de segredo).

### P0 — Confiabilidade (fazer primeiro)

| Prioridade | ID | Item | Escopo | Critérios de aceite | Esforço |
|---|---|---|---|---|---|
| P0 | R1 | **Modo Econômico (preset)** | Toggle: papo espontâneo OFF, máx. 2 clientes ativos, resposta curta, evitar “Todos no bar” por padrão | Preset aplicável na UI; persiste na config; reduz nº de chamadas | M |
| P0 | R2 | **Orquestração anti-rate-limit** | Fila por provedor, atraso mínimo entre chamadas, backoff em 429/limite, retry manual sem duplicar | 429 mostra espera sugerida; sem rajada; sem duplicação de mensagens | M |
| P0 | R3 | **Controle de custo por chamada** | Limitar histórico enviado (N últimas), resumo/compactação simples do contexto, limitar tamanho da resposta | Prompt menor/estável; conversa mantém coerência básica; testes de montagem de prompt | M |
| P0 | R4 | **Guia de modelos free (UI/docs)** | Recomendar Gemini Flash/Lite ou Groq (modelo pequeno) para 1–2 agentes; OpenRouter `:free` como instável; local/Ollama como opção previsível (quando CORS/local ok) | Guia visível; sem promessa de SLA; limites variáveis explicitados | P |
| P0 | R5 | **Indicadores locais (sem telemetria)** | Contador local de chamadas/erros 429 por sessão e modelo | Ajuda diagnóstico; dados não saem do navegador | P |

### P1 — Segurança local de chaves

| Prioridade | ID | Item | Escopo | Critérios de aceite | Esforço |
|---|---|---|---|---|---|
| P1 | S1 | **Keystore criptografado (arquivo + senha)** | Exportar/importar `*.keystore.json` com Web Crypto: PBKDF2-SHA-256 + AES-256-GCM (salt/iv/iterations/version). Senha nunca armazenada | Senha correta descriptografa; senha errada falha; arquivo sem chave em texto puro | M |
| P1 | S2 | **Desbloqueio só em memória/sessionStorage** | Após import, chave fica em memória/sessionStorage; ação “Bloquear/Limpar” | Recarregar/fechar não expõe segredo além da política escolhida; bloquear limpa | P |
| P1 | S3 | **Migração/UX segura** | Manter modo atual (sessionStorage; “lembrar” localStorage) com aviso forte; oferecer keystore como opção recomendada | Fluxo claro, sem quebrar configs atuais; opt-in | P |
| P1 | S4 | **Hardening de UX** | Força de senha, aviso “senha perdida = irrecuperável”, confirmação de sobrescrita/export | Textos pt-BR acessíveis; sem logs de segredo | P |

### P2 — Estabilidade avançada

| Prioridade | ID | Item | Escopo | Critérios de aceite | Esforço |
|---|---|---|---|---|---|
| P2 | A1 | **Provider local (Ollama/LM Studio)** | Endpoint OpenAI-compatible configurável + teste de conexão/CORS | Funciona em endpoint local compatível; erro CORS acionável | M |
| P2 | A2 | **Perfis de orçamento** | “Econômico / equilibrado / qualidade” (clientes, histórico, tokens, intervalo) | Perfil aplicado de forma previsível | P |

**Ordem recomendada:** R1 → R2 → R3 → R4/R5 → S1 → S2/S3/S4 → A1.

## Sequência sugerida (próximas 3 entregas)

1. **P0.1 Export/import de config** — baixo risco, alto valor imediato.
2. **R1/R2/R3 Modo econômico + anti-rate-limit + controle de custo** — melhora direta da sessão de 20 min.
3. **P0.3 Controles de conversa + P0.4 Acessibilidade da ficha/cena** — qualidade percebida e inclusão.

## Critérios de priorização (resumo)

- **Valor:** impacto direto na experiência do usuário e retenção.
- **Viabilidade:** compatível com arquitetura estática/BYOK/CSP.
- **Risco:** segurança, privacidade, complexidade de manutenção.
- **Evidência:** validar com feedback antes de promover itens P2/P3.
