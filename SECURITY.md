# Política de segurança

Projeto: Bar do Matias. Site 100% estático, sem backend, com chave BYOK no navegador.

## Versões suportadas

| Versão / branch | Suporte |
|---|---|
| `main` (mais recente) | Suportado; produção |
| `develop` | Melhor esforço; integração, não produção |
| `feature/*`, `fix/*`, `release/*`, `hotfix/*` | Melhor esforço; não produção |
| Releases `v*` publicadas | Suportadas |
| Tags e releases antigas | Não suportadas |

## Reportar uma vulnerabilidade

**Não abra issue pública com detalhes de vulnerabilidade ou exploit.** Use o **GitHub Private vulnerability reporting** na aba Security deste repositório. Se não estiver disponível, use o canal privado do mantenedor.

Inclua, quando aplicável:

- descrição e impacto potencial;
- versão ou commit afetado;
- passos para reproduzir;
- comportamento esperado e observado;
- mitigação ou patch sugerido;
- ambiente;
- se o problema já foi divulgado publicamente.

**Nunca inclua chave viva, token, senha, cookie, `.env`, certificado ou qualquer segredo.**

## Processo

1. Confirmar e triar o relato em privado.
2. Classificar a severidade pelo impacto prático.
3. Preparar e testar a correção.
4. Coordenar a divulgação, sem publicar exploit antes.
5. Publicar um advisory quando apropriado, com crédito se houver consentimento.

## Escopo

Estão no escopo: o site estático (`index.html`, `assets/`, `matias.html`), a CSP, os workflows em `.github/workflows`, a página publicada no GitHub Pages e o armazenamento de chaves no navegador (`sessionStorage`/`localStorage`).

A chave BYOK pertence ao visitante, não ao projeto. Ela fica no navegador dele e é enviada direto ao provedor de IA. O provedor tem política própria.

## Fora de escopo

- Testes com credenciais reais ou segredos de terceiros.
- Infraestrutura da conta GitHub, plano, token do visitante e conta de administrador.
- Rotação de credenciais, tratada diretamente pelo owner.
