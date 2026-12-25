---
layout: home

hero:
  name: KabuCheck
  text: Um veredito claro para ações dos EUA e do Japão
  tagline: COMPRAR, AGUARDAR ou EVITAR, com nota, valor justo, preço de compra e níveis de saída. Cada número explicado em linguagem simples.
  actions:
    - theme: brand
      text: Experimentar ao vivo
      link: https://kabucheck-three.vercel.app
    - theme: alt
      text: Ler a documentação
      link: /pt/01-requirements
    - theme: alt
      text: Fluxo de negócio
      link: /pt/03-business-flow
    - theme: alt
      text: GitHub
      link: https://github.com/yanocv/stock-verdict

features:
  - title: Qualidade antes do preço
    details: Uma ação só recebe COMPRAR quando o negócio passa por uma verificação de qualidade. Estar barata não basta.
  - title: Explicado, não uma caixa-preta
    details: Cada nota mostra os dados, os limites e os motivos, e o resumo de IA explica tudo em palavras simples.
  - title: Japão e EUA
    details: Os relatórios oficiais japoneses (EDINET) corrigem dados não oficiais. Inglês, japonês e português.
  - title: Testado contra o mercado
    details: As ações com COMPRAR de cada mês são comparadas com o TOPIX por regras fixas, e o histórico do motor é público.
---

## Como funciona

```mermaid
flowchart LR
    U([Usuário]) -->|código da ação| W[App Next.js]
    W --> E[Motor de veredito<br/>notas, critérios, valor justo]
    E <--> Y[(Yahoo Finance)]
    E <--> ED[(EDINET<br/>relatórios oficiais)]
    E --> DB[(Banco de dados<br/>histórico, carteira,<br/>alertas)]
    E --> AI[Claude API<br/>resumo em linguagem simples]
    E -->|COMPRAR / AGUARDAR / EVITAR| W
```

## Tecnologias

Next.js · TypeScript · Tailwind CSS · TanStack Query · Zod · Vitest · PostgreSQL · Claude API · VitePress

::: info Aviso
O KabuCheck fornece informações, não recomendações de investimento.
:::

