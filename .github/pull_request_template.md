## GitFlow

- [ ] Branch criada a partir da branch correta (`develop` para feature/fix/refactor/test, `main` para hotfix).
- [ ] Pull request aberto para a branch correta.
- [ ] Sem `force`, sem `pull_request_target`, sem `write-all`, sem segredos.
- [ ] `npm test` verde.
- [ ] Tag ou release somente com aprovação explícita.

## Qualidade

- [ ] Nome "Bar do Matias" mantido (sem "Boteco do Matias").
- [ ] Acessibilidade preservada (`a11y`, `prefers-reduced-motion`).
- [ ] CSP intacta: sem `unsafe-inline`, sem `style=` inline, sem `!important`.
- [ ] BYOK intacto: nenhuma chave no repositório, no CI, em URL ou em log.

## Verificação

- [ ] `npm test`
- [ ] `node --check` nos arquivos alterados
- [ ] `git diff --check`
- [ ] `git status` limpo
