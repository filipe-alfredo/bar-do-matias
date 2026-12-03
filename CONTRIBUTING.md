# Contribuindo — Bar do Matias

O projeto usa um fluxo inspirado em GitFlow, com `main` (produção) e `develop` (integração). As duas branches são protegidas: toda mudança entra por pull request e precisa passar em `npm test`.

Regras gerais:

- Nunca use `git push --force` nem reescreva histórico.
- Nunca use `pull_request_target` nos workflows.
- Nunca conceda `write-all` a um workflow.
- Nunca faça commit de chaves, tokens ou arquivos `.env`.

## Feature, correção ou refatoração

```bash
git switch develop
git pull --ff-only origin develop
git switch -c feature/nome-curto

# edite e teste
npm test
git diff --check

git add -A
git commit -m "descrição curta"
git push -u origin feature/nome-curto
```

Abra o pull request com base em `develop`. O CI roda `npm test` e o Dependency Review, e o merge só é liberado com os checks verdes.

Use os prefixos `feature/`, `fix/`, `refactor/` e `test/` conforme o tipo de mudança.

## Release

1. Crie `release/x.y.z` a partir de `develop`.
2. Abra um pull request de `release/x.y.z` para `main`.
3. Com os checks verdes e aprovação explícita, faça o merge.
4. Crie uma tag anotada `vX.Y.Z` e uma GitHub Release — somente com aprovação.
5. Faça o back-merge de `main` para `develop`.

O deploy no GitHub Pages acontece automaticamente a partir de `main`.

## Hotfix

1. Crie `hotfix/nome` a partir de `main`.
2. Abra um pull request para `main`.
3. Após o merge, faça a release e o back-merge para `develop`.

## Ferramentas

O CLI `git flow` não é necessário; use `git` e pull requests normalmente.

## Checklist do pull request

O template em `.github/pull_request_template.md` lista o que conferir antes de abrir o PR.
