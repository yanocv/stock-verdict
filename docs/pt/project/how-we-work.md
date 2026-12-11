# Como trabalhamos

| Item | Valor |
| --- | --- |
| Atualizado | 2026-12-10 |
| Responsável | Hayato Yano (PM) |
| Original | Tradução da [versão em inglês](../../project/how-we-work.md) |

Como o trabalho vai de uma ideia ao app ao vivo, o que significa "pronto" e como a qualidade é verificada.

## Papéis

| Papel | Quem | Responsabilidades |
| --- | --- | --- |
| Product owner e PM | Hayato Yano | Requisitos, prioridades, decisões, design, revisão e todos os commits |
| Implementação | Agente de código com IA (Claude Code) | Código, testes e atualização da documentação, seguindo as regras do `CLAUDE.md` |
| Revisão e documentos | Assistente de IA (Claude) | Documentos de requisitos e design, revisões, diagramas |

O agente de IA não pode fazer commit nem push: isso é bloqueado nas configurações do agente no repositório. Toda mudança é revisada e commitada pelo responsável.

## Da ideia ao app ao vivo

```mermaid
flowchart LR
    A[Ideia ou<br/>problema] --> B[Decisão<br/>registrada]
    B --> C[Documentos<br/>atualizados]
    C --> D[Issue no GitHub]
    D --> E[Mudança + testes<br/>+ docs]
    E --> F[Verificações: lint,<br/>tipos, testes]
    F --> G[Revisão e commit<br/>do responsável]
    G --> H[Push para dev]
    H --> I[App ao vivo<br/>Vercel]
    H --> J[Site de docs<br/>GitHub Pages]
```

- `dev` é a branch de trabalho e a padrão. Um push nela atualiza o [app ao vivo](../demo.md) e este site automaticamente.
- Pendências e decisões ficam nas [GitHub Issues](https://github.com/yanocv/stock-verdict/issues); as decisões são registradas no [registro de decisões](./decisions.md).

## Definição de pronto

Uma mudança só está pronta quando tudo isto é verdade:

- Lint, verificação de tipos e todos os testes passam.
- Toda regra adicionada ou alterada está documentada na mesma mudança: cálculos, limites, lógica do veredito, alertas, fontes de dados e tabelas do banco.
- Se ela pode mudar um veredito ao vivo, isso é informado e o snapshot de vereditos roda antes e depois.
- Todo texto novo aparece em inglês, japonês e português.
- Alertas e mensagens descrevem as regras do próprio usuário, não ordens de negociação.

## Como a qualidade é verificada

| Verificação | O que pega | Quando |
| --- | --- | --- |
| Testes automáticos (684) | Fórmulas e lógica quebradas | A cada mudança e no CI a cada push |
| Números conferidos à mão | Erros de cálculo: o código precisa reproduzir números copiados à mão dos relatórios de resultados das empresas | A cada execução dos testes |
| Snapshot de vereditos | Mudanças inesperadas: todo o Nikkei 225 é analisado e comparado com a execução anterior | Antes e depois de cada mudança de regra |
| Avisos de dados | Dados de origem errados: números suspeitos impedem COMPRAR | Em cada veredito |
| Relatórios oficiais | Erros de dados não oficiais: números do EDINET e da SEC substituem os divergentes | Em cada veredito |
| Histórico contra o TOPIX | Se o motor realmente funciona, julgado por regras fixadas antes | Mensalmente |

## Editando os diagramas

Os diagramas de fluxo de negócio são arquivos `.drawio.svg` em `docs/public/diagrams/` (japonês em `docs/public/ja/diagrams/`, português em `docs/public/pt/diagrams/`). Cada arquivo é ao mesmo tempo a imagem do site e um arquivo editável do draw.io: abra no draw.io, ou no VS Code com a extensão Draw.io Integration, e salve. O site se atualiza no próximo push.

## Planejado

- Verificações antes de cada commit (formatação, lint, varredura de segredos).
- Auditoria de dependências, análise de código e regras de branch no GitHub.
- Branch de produção separada, com releases e changelog.
