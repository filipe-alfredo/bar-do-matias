# Model Sheet — Personagens Sentados no Balcão

> **Status:** proposta de design (Fabiana, artificer-ux) — **não validado visualmente, não implementado**.
> Origem: diagnóstico de que o elenco parecia "folha de papel" ao virar (scaleX até 0.14) e de que poses autoradas sem screenshot ficaram esquisitas.
> Fluxo aprovado: **model sheet → harness de preview → aprovação visual → templates SVG → integração**.

## Decisão central

Abandonar o turnaround 360° em pé. Personagens **sentados nos bancos do balcão**:

| Pose | Papel |
|---|---|
| `seat_34` + `head_34` | **Hero** — falando com o usuário (3/4 para a câmera) |
| `seat_profile_r` / `_l` | Conversa com vizinho / balcão (perfil; `_l` = espelho gêmeo) |
| `seat_front` | Virada completa ao usuário (raro; torso frontal atual + pernas sentadas) |
| Matias `front` | **Boina frontal intocada** (silhueta aprovada; cor ajustada para cinza-chumbo e broche/forro removidos a pedido do usuário) |
| Matias `34` / `profile` | ~~Canceladas~~ — **o Matias nunca vira de lado** (pedido do usuário): sempre de frente; só as pupilas se movem. As poses 3/4/perfil permanecem no código só como fallback técnico. |

**Não existe pose de costas** para clientes (não comunica nada e degradou a fase anterior).

## Decisões do coordenador (Leonel) sobre as perguntas abertas da spec

1. **Âncora de cena sentada aprovada para o harness:** origem do cliente y≈315, scale≈0.82 (faixa 0.78–0.85). Banco redesenhado (assento maior, ~165px) fica para a fase de integração.
2. **`seat_profile_l` como espelho gêmeo: aprovado** nesta fase (validar luz no harness).
3. **Copo sobre o balcão (base ancorada na faixa do topo do balcão) como padrão**, sem variante "segurando" nesta fase.
4. **Simplificação da boina em `matias_34` aprovada como direção** (copo menor, queda acompanhando o giro, broche comprimido), sabendo que a frontal está intocada.

## Especificação resumida

- **Espaço local herdado:** origem atual de `drawCharacter`; cabeça frontal centro (0,20) rx46 ry56; caixa do corpo x∈[−100,100], y∈[62,542]. Pivôs nomeados: `SEAT_PT (0,258)` (contato quadril–assento), `FOOT_RING_Y 438` (aro do banco), `CHÃO_LOCAL 478`.
- **O que o balcão cobre:** clientes são camada à frente do balcão — quadril/coxas/canelas/pés aparecem sobre a frente dele; sombra projetada do corpo sobre a frente do balcão é obrigatória (senão flutua).
- **Cabeças:** âncoras por ângulo (olho próximo/distante, nariz, boca, orelha, queixo) com parallax — especificação completa de âncoras e cabelo/barba/óculos por ângulo está no brief da Fabiana (sessão do PR do harness).
- **Modular:** template SVG por pose de corpo com tokens (`__SKIN__`, `__HAIR__`, `__SHIRT__`, `__SHIRT_DARK__`, `__PANTS__`, `__PANTS_DARK__`, `__SHOE__`, `__SHOE_DARK__`); procedural por cima para cabeça/piscar/olhar/boca/copo/sombra. Combos corpo×cabeça fechados (qualquer outro é bug de integração).
- **Luz:** luminárias âmbar acima (x330/x950) — rim âmbar no topo do cabelo/boina e ombro próximo; planos escurecidos por overlay alpha (nunca `darken()` forte na pele).

## Critérios de aceite visual (resumo)

1. À leitura (cena a 25%), cada pose lê como "pessoa sentada em banco de bar" em <2s.
2. Zero pernas em pé, zero scaleX de sprite frontal, zero costas.
3. Contato assento–quadril sem vão >4px; sola no aro ±5px; pescoço–gola invisível.
4. Boina frontal do Matias idêntica à atual (comparação lado a lado no harness).
5. Variantes legíveis nos extremos (pele escura/camisa clara e vice-versa; identificação nunca só por cor).

## Grade do harness (`tools/preview-personagens.html`)

- Clientes: combos permitidos × 5 variantes (pele/cabelo/barba/óculos/camisa extremos).
- Matias: poses × 2 peles + comparação da boina frontal.
- Estados: fala aberta, piscar, olhar lateral.
- Cenas 1280×720: 1 cliente falando; 2 em perfil frente a frente; 4 mistos.

## Fase 2 (fora desta sheet)

Remapeamento `turn/headTurn → poses discretas`; banco v2; camada de copo e sombra projetada; sway com pivô em `SEAT_PT`; gesto de beber; tiles `BQ` se o screenshot exigir.
