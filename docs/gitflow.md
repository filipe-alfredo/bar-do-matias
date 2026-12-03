# GitFlow no Bar do Matias

`git flow` CLI **não é requisito**; o fluxo é por `git` + `PR`. `main`, `develop`, `feature/*`, `fix/*`, `refactor/*`, `test/*`, `release/*`, `hotfix/*`.

- `main`: produção/released; protected; `npm test`; `PR`.
- `develop`: integração; protected; `npm test`; `PR`.
- `feature`/`fix`/`refactor`/`test`: short-lived; **from `develop`**; `PR -> develop`.
- `release/*`: **from `develop`**; `PR -> main`, tag `vX.Y.Z`, back-merge `main -> develop`.
- `hotfix/*`: **from `main`**; `PR -> main`, release, back-merge `hotfix -> develop`.

**Feature:** `git switch develop`, `git pull`, `git switch -c feature/x`, `npm test`, `PR`.
**Release:** `PR develop -> main`, checks, annotated `vX.Y.Z`, GitHub Release. **Only with approval. no tag/release/deploy automatic.**
**Pages:** current `pages.yml` `push main`; `Pages` `github-pages`, `_site`, `.nojekyll`, `npm test`. No PR deploy.
**Rules:** `main-protection`, `develop-protection`, `protect-release-tags` `v*`, `CODEOWNERS`, no `pull_request_target`, no `write-all`, no `force`, no `enablement`, no secrets, OIDC.
**Single maintainer:** no second approval; `npm test`; **owner recovery bypass** + post review. No destructive `reset`.
**No `PASS` without `PR` + checks + read-back.**

See `CONTRIBUTING.md`, `.github/pull_request_template.md`.
