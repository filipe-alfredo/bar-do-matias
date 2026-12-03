# Política de segurança

Projeto: Bar do Matias. Site 100% estático; sem backend; BYOK no navegador.

## Versões suportadas

| Versão / branch | Suporte |
|---|---|
| `main` / `origin/main` latest | Suportado / production |
| `develop` / `origin/develop` | Melhor esforço; integração `GitFlow`; não produção |
| `hotfix/*`, `feature/*`, `fix/*`, `release/*`, branches de trabalho | Melhor esforço; não produção |
| `v*` releases atuais | Suportado quando publicado; `protect-release-tags`; no active tag inventado |
| Tags/releases antigos | Não suportado; no `force`, no `history rewrite` |

## Reportar uma vulnerabilidade

**Não abra issue pública com detalhes de vulnerabilidade ou exploit.** Use **GitHub Private vulnerability reporting** na aba Security deste repositório. Se não estiver disponível, use canal privado do mantenedor; **não peça segredo ao reporter.**

Inclua quando relevante:

- Descrição e impacto potencial
- Versão/commit afetado
- Passos para reproduzir
- Esperado vs observado
- Mitigação ou patch proposto
- Ambiente/runtime
- Se já foi público
- **Nunca inclua chave viva, token, senha, cookie, `.env`, certificado, ou segredo**

## Processo

1. Confirmar e triar privadamente.
2. Atribuir severidade por impacto prático.
3. Preparar e testar correção.
4. Coordenar divulgação; **não publicar exploit/PoC antes**.
5. Publicar advisory quando apropriado; creditar se consentido; mitigação/upgrade.

## Escopo

Web estático, `index.html`, `assets`, CSP, `matias.html`, workflows `.github/workflows`, página Pages, BYOK `sessionStorage`/`localStorage`, dependências de CI. Sem backend Node, sem `server.js`. Provedor de IA tem policy própria; **chave BYOK do visitante não é deste projeto**. BYOK não protege contra XSS/extensão; usar cota gratuita e domínio próprio.

## Fora de escopo

Não pedir segredo vivo; sem teste de credencial; `AGENTS.md` não é enforcement. CVE scanning/dependabot complementa; não garante ausência. Infra GitHub, plan, token do visitante, conta admin, credential rotation execution são tratados separadamente pelo owner.
