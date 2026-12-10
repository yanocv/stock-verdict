---
aside: false
---

# Fluxo de Negócio

| Item | Valor |
| --- | --- |
| Documento | 03 Fluxo de Negócio |
| Versão | 1.1 |
| Atualizado | 2026-12-10 |
| Responsável | Hayato Yano (PM) |
| Original | Tradução da [versão em inglês v1.1](../03-business-flow.md) |
| Base | [01 Definição de Requisitos](./01-requirements.md) |

Estes diagramas mostram como os usuários e o KabuCheck trabalham juntos, da ideia de investimento à revisão de uma decisão. As colunas são as pessoas e sistemas envolvidos; as linhas são as etapas do fluxo. Clique em um diagrama para abri-lo em tamanho real.

::: tip Editando os diagramas
Cada diagrama é um arquivo `.drawio.svg` em `docs/public/pt/diagrams/`: uma imagem e um arquivo editável do draw.io ao mesmo tempo. Abra no draw.io, ou no VS Code com a extensão Draw.io Integration, e salve. A página se atualiza sozinha.
:::

## Ciclo de investimento

O ciclo que o membro repete para cada ação: encontrar uma ideia, analisar, decidir, manter e revisar. Os outros diagramas detalham cada parte.

<a href="/stock-verdict/pt/diagrams/investment-cycle.drawio.svg" target="_blank"><img src="/pt/diagrams/investment-cycle.drawio.svg" alt="Fluxo de negócio: ciclo de investimento"></a>

## Análise da ação

O que acontece entre digitar um código e ver o veredito. Visitantes e membros seguem o mesmo fluxo; quando o membro alterou suas configurações, elas são usadas.

<a href="/stock-verdict/pt/diagrams/stock-check.drawio.svg" target="_blank"><img src="/pt/diagrams/stock-check.drawio.svg" alt="Fluxo de negócio: análise da ação"></a>

- O veredito usa o preço de fechamento do último pregão encerrado, então não muda durante o dia.
- Se uma fonte de dados falhar, o veredito ainda aparece, com menos detalhes e um aviso claro.
- O resumo de IA nunca atrasa o veredito. Se o serviço de IA estiver indisponível, o veredito aparece sem ele.

## Cadastro e login

Como um visitante vira membro. Quem tenta usar um recurso de membro (lista de acompanhamento, alertas, posições) volta a ele após o login.

<a href="/stock-verdict/pt/diagrams/signup-login.drawio.svg" target="_blank"><img src="/pt/diagrams/signup-login.drawio.svg" alt="Fluxo de negócio: cadastro e login"></a>

## Posições e alertas

O que o KabuCheck verifica nas posições e na lista do membro após cada fechamento do mercado, e como o membro responde. Os alertas descrevem as regras e os níveis de risco do próprio membro, nunca ordens de compra ou venda.

<a href="/stock-verdict/pt/diagrams/holding-alerts.drawio.svg" target="_blank"><img src="/pt/diagrams/holding-alerts.drawio.svg" alt="Fluxo de negócio: posições e alertas"></a>

## Configurações de análise

Como um membro muda a forma como o KabuCheck avalia ações e confere o efeito antes de salvar. Os vereditos passados guardam as configurações com que foram feitos, então o membro sabe se um veredito mudou por causa do mercado ou das próprias configurações.

<a href="/stock-verdict/pt/diagrams/custom-settings.drawio.svg" target="_blank"><img src="/pt/diagrams/custom-settings.drawio.svg" alt="Fluxo de negócio: configurações de análise"></a>
