## GitFlow

- [ ] `main` production or `develop` integration; `feature/*`/`fix/*`/`refactor/*`/`test/*`; `release/*`; `hotfix/*`.
- [ ] `PR`, no `force`, no `pull_request_target`, no `write-all`, no secrets.
- [ ] `npm test`, `Dependency Review`, `CODEOWNERS`.
- [ ] `release` no tag/release without approval; `hotfix` `main` + `develop`.

## `Bar do Matias`

- [ ] no `Boteco do Matias`, no `BOTECO DO MATIAS`, no `Boteco do Matias`.
- [ ] `P0/P1/P2`, `a11y`, `CSP`, `no alert`, `no inline style`, `no !important`, `no unsafe-inline`, `prefers-reduced-motion`.
- [ ] `BYOK`, no key in repo/CI/URL/chat, `sessionStorage`/`localStorage`, `CSP`.

## Verification

- `npm test`
- `node --check`
- `git diff --check`
- `git status`
- no secrets
