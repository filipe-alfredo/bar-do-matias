# GitFlow no Bar do Matias

O projeto usa um GitFlow simplificado, sem depender do CLI `git flow`: o fluxo é feito com `git` e pull requests.

## Branches

| Branch | Papel | Origem | Destino |
|---|---|---|---|
| `main` | Produção | — | — |
| `develop` | Integração | `main` | — |
| `feature/*`, `fix/*`, `refactor/*`, `test/*` | Trabalho de curta duração | `develop` | `develop` |
| `release/*` | Preparação de release | `develop` | `main` |
| `hotfix/*` | Correção urgente | `main` | `main` e `develop` |

## Regras de proteção

- `main` e `develop` exigem pull request e `npm test` verde.
- Não é permitido excluir as branches nem fazer push não fast-forward.
- A tag `v*` é protegida por ruleset.
- O owner mantém bypass administrativo para recuperação; o uso deve ser excepcional e revisado depois.

## Fluxo

1. **Feature:** `git switch develop`, `git pull --ff-only origin develop`, `git switch -c feature/nome`, commit, push e PR para `develop`.
2. **Release:** crie `release/x.y.z` a partir de `develop`, abra PR para `main`, faça o merge após os checks, crie a tag anotada `vX.Y.Z` e a GitHub Release (somente com aprovação) e faça o back-merge `main → develop`.
3. **Hotfix:** crie `hotfix/nome` a partir de `main`, abra PR para `main`, faça a release e o back-merge para `develop`.

## Deploy

O workflow `.github/workflows/pages.yml` publica no GitHub Pages a cada push em `main`. Não há deploy a partir de pull requests.
