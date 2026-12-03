# Contribuindo — GitFlow

## `main` / `develop`

`main` released/protected; `develop` integration/protected. `npm test`. `CODEOWNERS`. no `pull_request_target`, no `force`, no `write-all`, no secrets.

## Feature

```bash
git switch develop
git pull --ff-only origin develop
git switch -c feature/nome
npm test
git diff --check
git push -u origin feature/nome
```

`PR -> develop`. `npm test`, `Dependency Review`, `CODEOWNERS`. no `PASS`.

## `fix` / `refactor` / `test`

`fix/*`, `refactor/*`, `test/*`; `feature`.

## Release

`release/*`; `PR develop -> main`; checks; **annotated tag + GitHub Release only with approval**; `main -> develop`; tag `v*`. `Pages` current `main`.

## Hotfix

`hotfix/*`; `PR main`; release; `main -> develop`.

## `git flow`

Not required; `git flow` not installed. Use `git` + `PR`. no `force`, no `pull_request_target`, no `write-all`, no secrets. no `PASS`.

## `Pages`

`GitHub Actions`, `github-pages`, `_site`, `.nojekyll`, `CSP`, `no shared key`. `npm test`.

`docs/gitflow.md`.
