# Planejamento: reformulação visual do Bar do Matias

> **Status:** planejamento aprovado para execução (documento consolidado).  
> **Branch alvo:** `develop` (entrega para teste local).  
> **Escopo deste documento:** planejamento; não implementa código.

## 1. Resumo / objetivo

Reformular por completo o **layout, o design e a arte** do bar e dos personagens do Bar do Matias, usando como referência visual local o arquivo `exemplo-bar-matias.html` (fora do versionamento como asset; referência de estudo, não cópia). A reformulação é **estritamente visual/UX**: melhora a apresentação e a edição do elenco sem alterar a engine, o conceito do produto nem a mecânica de conversação.

Objetivos práticos:
- Dar identidade visual mais forte e coesa ao salão (cenário) e aos personagens.
- Adaptar a experiência de edição do elenco inspirada na referência, mantendo os campos mecânicos existentes.
- Preservar comportamento, dados e contratos já usados pelo jogo.

## 2. Restrições inegociáveis

- **Não mudar engine nem conceito.** O produto continua sendo o mesmo simulador estático de bar/conversa.
- **Manter estrutura de telas:** lobby + editor modal; jogo = canvas + painel de conversa (IDs/âncoras principais existentes em `index.html`, ex.: `#config-screen`, `#bar-editor`, `#game-screen`, `#game-canvas`, `#chat-interface`).
- **Reformular por completo** layout/design/arte do bar e personagens (não é ajuste pontual).
- **Adaptar edição do elenco inspirada na referência sem quebrar mecânica de conversação.**
- **Entregar na `develop` para teste local.**
- **Não adicionar campo `personality` no schema** (não é usado pelo chat).
- **Swatches no editor**, mantendo compatibilidade com valores atuais: `skinColor`, `hairColor`, `shirtColor`, `pantsColor`; `mustache` como string `"sim"/"nao"` com aceitação de bool legado no sanitize.
- **Preservar campos mecânicos do editor:** modelo Ollama, skills, presets, duplicar, aplicar a todos etc.
- **`assets/js/scene/scenery.js` e `assets/js/scene/characters.js` serão reescritos mantendo API/contrato com o renderer**; `chat/`, `storage` e `controller` permanecem intactos.
- **Sem inline style/script** (CSP do projeto deve ser respeitada).
- **Preservar mecânica de conversa e compatibilidade de config** (salvar/carregar, migração/sanitize legado, export/import/share quando aplicável).

## 3. Referência e achados-chave (levantamento consolidado)

### 3.1 Referência visual
- **Fonte local (não versionar/copiar como asset):** `C:\Users\User\Documents\Projects\bar-matias\exemplo-bar-matias.html`.
- Uso esperado: inspiração de direção visual (composição, atmosfera, linguagem de edição por swatches/controles visuais), não como substituto da estrutura do produto.

### 3.2 Achados-chave — direção visual (Fabiana, UX)
Conforme insumo consolidado do planejamento:
- Direção: bar com personalidade mais marcante, leitura clara de palco (balcão, salão, assentos) e personagens com silhueta/cores mais legíveis.
- Editor deve privilegiar escolhas visuais diretas (swatches/controles) sem esconder controles mecânicos já usados.
- A mudança visual não pode prejudicar legibilidade, foco, navegação por teclado nem a leitura da conversa.
- Responsividade e respeito a `prefers-reduced-motion` devem orientar a implementação.

> Nota de evidência: resumo baseado no contexto de planejamento fornecido nesta tarefa; não há documento de análise Fabiana versionado no repositório no momento desta consolidação.

### 3.3 Achados-chave — delta técnico (Leticia, implementação)
Conforme insumo consolidado do planejamento:
- Reescrita focada em `assets/js/scene/scenery.js` e `assets/js/scene/characters.js`, preservando o contrato consumido por `assets/js/scene/renderer.js`.
- Ajustes de apresentação em `index.html` e CSS (`assets/css/base.css`, `assets/css/game.css`) sem introduzir inline style/script.
- Adaptação do editor (`assets/js/ui/configScreen.js` e markup relacionado) para swatches/UX visual mantendo compatibilidade do schema e dos campos mecânicos.
- Sem tocar na mecânica de chat (`assets/js/chat/*`), no contrato de persistência (`assets/js/storage.js`) nem na orquestração principal (`assets/js/main.js` / controller) além do estritamente necessário para plugar a UI visual (se necessário, com evidência e mínimo impacto).

> Nota de evidência: resumo baseado no contexto de planejamento fornecido; validar durante implementação contra os contratos reais dos módulos listados.

### 3.4 Estratégia
- Execução incremental por fases, com coordenação e validação a cada etapa.
- Primeiro consolidar contrato/limites, depois cenário, depois personagens, depois editor, por fim QA e ajuste fino.
- Cada fase deve preservar a aplicação rodável localmente (`index.html` / servidor estático) e os testes existentes.

## 4. Escopo incluído / não incluído

### Incluído
- Redesenho visual do cenário do bar (fundo, balcão, ambiente, composição) no canvas/camada de cena.
- Redesenho visual dos personagens (Matias e clientes) e seus estados visuais necessários.
- Reformulação de layout/estilo do lobby, editor modal e painel de jogo para nova identidade visual.
- Adaptação da edição do elenco com swatches de cor e controles visuais compatíveis com o schema atual.
- Ajustes de responsividade, acessibilidade e reduced-motion relacionados à nova UI/arte.
- Atualização de documentação do planejamento (este arquivo).

### Não incluído
- Mudanças de engine, conceito, regras de conversa, prompts, seleção de resposta ou fluxo de chat.
- Adição de backend, build, dependências de runtime ou novas integrações.
- Novo campo `personality` ou qualquer mudança de schema não exigida pela compatibilidade.
- Mudanças em `assets/js/chat/*`, `assets/js/storage.js` ou lógica de persistência além de compatibilidade estritamente necessária e comprovada.
- Versionar/copiar `exemplo-bar-matias.html` como asset do produto.
- Alterações de deploy/CI além do já existente (não necessárias para esta reformulação).

## 5. Mapa de arquivos/áreas impactadas

Baseado na estrutura atual do repositório (evidência: `index.html`, `assets/css/`, `assets/js/scene/`, `assets/js/ui/`, `assets/js/chat/`, `assets/js/storage.js`, `test/`).

| Área | Arquivos (atuais) | Impacto esperado |
|---|---|---|
| Estrutura de telas / markup | `index.html` | Ajustar estrutura/semântica/classes para novo layout; preservar telas e IDs/contratos usados por JS; sem inline style/script. |
| Estilos | `assets/css/base.css`, `assets/css/game.css` | Reescrita/reorganização visual completa; responsividade, foco visível, reduced-motion. |
| Cena (bar) | `assets/js/scene/scenery.js`, `assets/js/scene/sceneryLayout.js` (se necessário) | Reescrever arte/composição do bar mantendo API/contrato com renderer. |
| Personagens | `assets/js/scene/characters.js` | Reescrever desenho/expressão visual mantendo API/contrato com renderer e campos de aparência existentes. |
| Renderização / contrato de cena | `assets/js/scene/renderer.js`, `assets/js/scene/overlays.js` | **Preservar contrato**; tocar apenas se necessário para acomodar nova arte sem quebrar API. |
| Editor/lobby (UI) | `assets/js/ui/configScreen.js`, `assets/js/ui/lobby.js`, `assets/js/ui/chatView.js` (somente se impacto visual) | Adaptar editor com swatches e layout novo; preservar campos mecânicos e fluxos. |
| Estado/config | `assets/js/storage.js`, `assets/js/state.js`, `assets/js/config/*` | **Intactos em princípio**; qualquer ajuste deve ser mínimo e só para compatibilidade de sanitize/valores visuais. |
| Conversa | `assets/js/chat/*` | **Intacto** (mecânica preservada). |
| Entrada/orquestração | `assets/js/main.js` | **Intacto em princípio**; apenas wiring mínimo se a nova UI exigir. |
| Assets de cena existentes | `assets/scene/bar-back.svg`, `assets/scene/body.svg` | Avaliar substituição/remoção/uso conforme nova direção; evitar lixo não referenciado. |
| Testes | `test/*.test.mjs` | Atualizar/adicionar testes apenas se necessário para cobrir compatibilidade de sanitize/UI lógica; manter `npm test` passando. |
| Documentação | `docs/reformulacao-visual-bar-matias.md` (este) | Planejamento consolidado. |

## 6. Plano por fases

Donos sugeridos (papéis): **Leonel** (coordenação), **Fabiana** (UX), **Leticia** (implementação), **Giovanna** (QA), **Marcelo** (documentação).

| Fase | Objetivo | Dono(s) principal(is) | Saídas esperadas | Dependências |
|---|---|---|---|---|
| 0. Alinhamento e baseline | Confirmar restrições, contratos e critério de pronto; registrar baseline local | Leonel (coord.), Fabiana, Leticia, Giovanna | Checklist de baseline, lista de contratos a preservar, riscos confirmados | Este documento |
| 1. Direção visual e layout | Definir composição do bar, paleta, tipografia/layout e mapeamento de swatches/controles do editor | Fabiana (lidera), Leonel | Especificação visual (seções/tokens/comportamentos), sem mudança de engine | Fase 0 |
| 2. Reescrita do cenário | Reimplementar `scenery.js` (e layout auxiliar se necessário) mantendo contrato com renderer | Leticia (lidera), Fabiana | Bar redesenhado no canvas, legível e responsivo | Fase 1 |
| 3. Reescrita dos personagens | Reimplementar `characters.js` mantendo contrato e aparência configurável compatível | Leticia (lidera), Fabiana | Matias/clientes redesenhados com cores/swatches compatíveis | Fase 1; pode paralelizar parcialmente com Fase 2 |
| 4. Adaptação do editor/lobby | Ajustar markup/CSS/JS de UI para novo visual e swatches, preservando campos mecânicos | Leticia, Fabiana, Leonel | Editor adaptado (swatches + campos mecânicos intactos), lobby coerente | Fases 2–3 |
| 5. QA e hardening | Validar ACs, acessibilidade, responsividade, reduced-motion, compatibilidade de config e regressão da conversa | Giovanna (lidera), Leticia | Relatório de QA, bugs corrigidos, evidências de teste | Fase 4 |
| 6. Documentação e fechamento | Atualizar doc com status/evidências finais (o que foi verificado/não verificado) e checklist de teste local | Marcelo (lidera), Leonel | Documento atualizado, pronto para teste local na `develop` | Fase 5 |

## 7. Critérios de aceite

- [ ] **Estrutura preservada:** lobby + editor modal; jogo = canvas + painel de conversa; navegação/fluxo principal mantidos.
- [ ] **Arte do bar:** cenário reformulado visualmente (não apenas ajuste pontual) e renderizando corretamente no canvas.
- [ ] **Arte dos personagens:** Matias e clientes reformulados visualmente, com aparência configurável funcionando.
- [ ] **Editor adaptado:** UI inspirada na referência com swatches; campos mecânicos preservados (modelo Ollama, skills, presets, duplicar, aplicar a todos etc.).
- [ ] **Conversa preservada:** mecânica de conversação intacta (envio, histórico, turnos/respostas, painel de conversa) — sem regressão funcional.
- [ ] **Responsividade/a11y/reduced-motion:** layout utilizável em desktop/mobile; foco visível; sem inline style/script; respeita `prefers-reduced-motion` quando aplicável.
- [ ] **Config salva compatível:** configurações existentes carregam sem quebra; `mustache` `"sim"/"nao"` e bool legado aceitos no sanitize; cores atuais compatíveis.
- [ ] **`npm test` passa.**

## 8. Riscos e mitigação

| Risco | Impacto | Mitigação |
|---|---|---|
| Quebra de contrato entre `scenery.js`/`characters.js` e `renderer.js` | Cena não renderiza ou regressão visual/funcional | Reescrever mantendo API/contrato; validar chamadas e pontos de integração antes/depois; smoke test manual. |
| Regressão acidental na conversa ao mexer na UI | Perda de confiança/funcionalidade central | Não tocar em `assets/js/chat/*`; isolar mudanças em cena/UI; QA focado em fluxo de conversa. |
| Incompatibilidade de config salva (cores/mustache) | Usuário perde configuração ou vê estado inválido | Manter schema; aceitar bool legado para `mustache`; normalizar valores no sanitize existente; testar carga de config antiga. |
| Editor visual “engole” campos mecânicos | Perda de capacidade de configurar modelo/skills/presets | Checklist explícito de campos mecânicos na fase 4; revisão de UX + QA funcional. |
| Regressão de acessibilidade/responsividade | UI bonita porém inutilizável | Revisar teclado/foco/contraste/viewport; testar mobile/desktop; respeitar `prefers-reduced-motion`. |
| Violação de CSP por solução rápida | Bloqueio de script/estilo ou dívida de segurança | Proibir inline style/script; usar classes/CSS/JS em arquivos; revisar diff. |
| Escopo vazar para engine/chat/storage | Atraso e risco alto | Gate de escopo por fase (Leonel); qualquer desvio exige evidência e aprovação explícita. |

## 9. Definição de pronto / checklist de teste manual local

### Definição de pronto (DoD)
- Mudanças entregues na branch `develop`.
- Todos os critérios de aceite da seção 7 atendidos ou com desvio explicitamente registrado.
- `npm test` executado e passando (registrar resultado).
- Sem inline style/script; sem mudança de engine/conceito; mecânica de conversa preservada.
- Compatibilidade de config confirmada com dados existentes/legados.
- Doc atualizado com status real (verificado/não verificado).

### Checklist de teste manual local

Pré-requisitos:
- Node.js 18+ apenas para testes (conforme `AGENTS.md`).
- Rodar localmente abrindo `index.html` ou servindo a pasta com servidor estático.

Checklist:
- [ ] Abrir a aplicação localmente e confirmar carregamento sem erros bloqueantes no console.
- [ ] **Lobby:** layout novo renderiza; contagem/lista do elenco aparece; botões de abrir editor/entrar no bar funcionam.
- [ ] **Editor modal:** abre/fecha; abas (Elenco/Ollama/Avançado) funcionam; foco/teclado utilizáveis.
- [ ] **Elenco (visual):** swatches alteram aparência; valores persistem ao salvar/reabrir.
- [ ] **Elenco (mecânico):** modelo Ollama, skills, presets, duplicar, aplicar a todos continuam funcionando.
- [ ] **Compatibilidade:** carregar config existente com `mustache` `"sim"/"nao"` e caso legado booleano (se presente) sem quebra.
- [ ] **Jogo:** canvas + painel de conversa visíveis; cenário e personagens renderizam.
- [ ] **Conversa:** enviar mensagem, receber resposta, histórico/turnos continuam funcionando (mecânica preservada).
- [ ] **Responsividade:** verificar desktop e largura mobile (sem sobreposição/overflow crítico).
- [ ] **Reduced motion:** com `prefers-reduced-motion` ativo, animações reduzidas/respeitosas.
- [ ] **Acessibilidade básica:** navegação por teclado, foco visível, controles com rótulo compreensível.
- [ ] **Regressão técnica:** executar `npm test` e confirmar passagem.

## Evidências e limites desta consolidação

- **Evidências inspecionadas (estrutura):** `AGENTS.md`, `index.html`, `assets/css/`, `assets/js/scene/`, `assets/js/ui/`, `assets/js/chat/`, `assets/js/storage.js`, `assets/js/main.js`, `test/`, `docs/`.
- **Base de planejamento:** contexto consolidado fornecido na tarefa (decisões aprovadas + resumo de levantamento).
- **Não verificado neste documento:** conteúdo interno completo de `exemplo-bar-matias.html` (usado apenas como referência local declarada); análises originais completas de Fabiana/Leticia não estavam versionadas como artefatos separados no repositório.
- **Desconhecido/depende da implementação:** necessidade de ajustes mínimos fora de `scenery.js`/`characters.js` para plugar UI visual sem quebrar contratos (deve ser minimizada e justificada por evidência).
