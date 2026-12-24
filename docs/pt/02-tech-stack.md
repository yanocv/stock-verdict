# Stack Tecnológica

| Item | Valor |
| --- | --- |
| Documento | 02 Stack Tecnológica |
| Versão | 1.1 |
| Atualizado | 2026-12-25 |
| Responsável | Hayato Yano (PM) |
| Original | Tradução da [versão em inglês v1.1](../02-tech-stack.md) |
| Base | [01 Definição de Requisitos](./01-requirements.md) |

O KabuCheck é uma única aplicação Next.js escrita em TypeScript. As telas e a API ficam no mesmo app, todos os cálculos financeiros rodam no servidor e a documentação é escrita como código, ao lado dele. Este documento lista cada tecnologia, por que foi escolhida e sua situação.

## Arquitetura

```mermaid
flowchart LR
    U([Navegador]) --> W[App Next.js<br/>telas + API]
    subgraph S[Servidor]
        W --> E[Motor de vereditos<br/>notas, critérios, valor justo]
        E --> DB[(SQLite<br/>histórico, carteira,<br/>relatórios salvos)]
    end
    subgraph X[Serviços externos]
        direction TB
        Y[(Yahoo Finance)]
        ED[(EDINET<br/>relatórios do Japão)]
        SEC[(SEC EDGAR<br/>relatórios dos EUA)]
        MOF[(Ministério das Finanças<br/>juros do JGB)]
        AI[Claude API<br/>resumo, pesquisa]
    end
    E --> X
```

O navegador só exibe os resultados. A coleta de dados, as notas e as chaves de API ficam no servidor ([requisitos, seção 5](./01-requirements.md#_5-requisitos-nao-funcionais)).

## Aplicação

| Área | Tecnologia | Versão | Por que foi escolhida | Situação |
| --- | --- | --- | --- | --- |
| Runtime | Node.js | 24 | Versão de suporte longo atual; o SQLite embutido elimina uma dependência de banco | Adotada |
| Framework | Next.js (App Router) | 16.2 | Telas e API num só app; o código no servidor mantém chaves e cálculos fora do navegador; publica direto na Vercel | Adotada |
| UI | React | 19.2 | Modelo de componentes, o maior ecossistema | Adotada |
| Linguagem | TypeScript (strict) | 5.9 | Pega erros de tipo nos cálculos financeiros antes de chegarem ao usuário | Adotada |
| Estilo | Tailwind CSS | 4.1 | Espaçamentos e cores consistentes a partir de um só conjunto de tokens | Adotada |
| Componentes | Padrão shadcn/ui (Radix UI) | — | Diálogos, abas e seletores acessíveis, que são nossos e podemos ajustar | Adotada |
| Ícones | lucide-react | 0.511 | Um conjunto de ícones consistente | Adotada |
| Gráficos | Recharts | 3.8 | Gráficos em React para o histórico de preços | Adotada |
| Dados do servidor no navegador | TanStack Query | 5.90 | Cache e estados de carregamento dos resultados (5 minutos para ações e mercado) | Adotada |
| Estado do cliente | Zustand | 5.0 | Store pequeno e simples para idioma e lista de acompanhamento | Adotada |
| Idiomas | next-intl | 4.5 | Inglês, japonês e português a partir das mesmas chaves (343 textos cada) | Adotada |
| Validação | Zod | 4.1 | Confere cada requisição antes da lógica | Adotada |
| Datas | date-fns | 4.1 | Formatação de datas por idioma | Adotada |
| Fontes | Inter, Noto Sans JP, Geist Mono | — | Texto latino legível, caracteres japoneses corretos, códigos em fonte monoespaçada | Adotada (escolha final no 05 Design) |

## Dados e IA

| Fonte | Usada para | Acesso | Por que foi escolhida |
| --- | --- | --- | --- |
| Yahoo Finance (`yahoo-finance2`) | Preços, histórico, demonstrativos, estimativas de analistas, notícias, eventos, índices, busca | Sem chave | Gratuita e cobre os dois mercados. Não oficial, por isso é conferida com fontes oficiais |
| EDINET API v2 (Agência de Serviços Financeiros) | Relatórios anuais japoneses: correções e histórico de cinco anos | Chave gratuita | A fonte oficial das empresas japonesas |
| SEC EDGAR | Números do 10-K dos EUA: correções e histórico de cinco anos | Sem chave | A fonte oficial das empresas americanas |
| Ministério das Finanças do Japão | Juros do título de 10 anos para as avaliações | Sem chave | O juro oficial, usado como taxa livre de risco do Japão |
| Claude API (Anthropic) | Resumo em linguagem simples; pesquisa de empresas com busca na web | Chave de API | Escreve nos três idiomas. Opcional: o veredito funciona sem ela. A pesquisa tem limites diários e mensais de orçamento |
| SQLite (`node:sqlite`, embutido no Node) | Histórico de vereditos, cache de pesquisa, carteira, regras, alertas, histórico contra o TOPIX, relatórios salvos | Arquivo local | Sem servidor de banco nesta fase; um só arquivo, bem testado. Será trocado por um banco hospedado na fase 2 |

## Qualidade e entrega

| Área | Ferramenta | Detalhes |
| --- | --- | --- |
| Testes | Vitest 4.1 + Testing Library | 822 testes ao lado do código, incluindo números conferidos à mão com os relatórios de resultados das empresas |
| Testes de ponta a ponta | Playwright 1.66 (Chromium) | Os fluxos principais num navegador real contra um build de produção (`npm run test:e2e`, testes em `e2e/`): Início, análise da ação, screener, Como funciona, simulador, 404, idiomas, modo escuro, sem rolagem lateral em 390 / 1440 px. Toda chamada à API é respondida com os dados de demonstração salvos, sem Yahoo nem IA ao vivo; um erro no console ou aviso de hidratação reprova o teste |
| Lint e formatação | ESLint 9, Prettier 3.5 | 0 erros, 0 avisos. Regras exigem chaves, imports só de tipo, igualdade estrita e nada de `any` |
| Integração contínua | GitHub Actions | A cada push e pull request: instalação, lint, verificação de tipos, testes, cobertura e depois os testes de ponta a ponta (relatório e traces guardados quando um falha) |
| Hospedagem do app | Vercel | [Demo ao vivo](./demo.md), publicada automaticamente a partir da branch `dev` |
| Site de documentação | VitePress 1.6 + Mermaid, GitHub Pages | Este site, em três idiomas, publicado automaticamente a cada push |
| Diagramas | draw.io (`.drawio.svg`), Mermaid | Arquivo editável e imagem num só |
| Desenvolvimento com IA | Claude Code | Escreve código, testes e docs seguindo as regras do `CLAUDE.md`; não pode fazer commit nem push ([Como trabalhamos](./project/how-we-work.md)) |

## Ambientes

| Ambiente | Onde | O que funciona |
| --- | --- | --- |
| Local | O computador do desenvolvedor | Tudo, inclusive o banco: carteira, histórico contra o TOPIX, histórico de vereditos e IA com chave |
| Demo ao vivo | Vercel | Análise da ação, panorama do mercado, screener, simulador. Sem banco e sem IA: a hospedagem não guarda arquivos, e um link público não deve gastar orçamento de IA |
| Documentação | GitHub Pages | Este site |

As configurações vêm de variáveis de ambiente (ver `.env.example`): chave e modelos de IA, orçamento da pesquisa, caminho do banco e opções do EDINET e da SEC. Chaves nunca vão para o repositório.

## Ainda não decidido

| Necessidade | Quando | Candidatos |
| --- | --- | --- |
| Login | Fase 2 | Um serviço comprovado com login por e-mail e Google (por exemplo Auth.js, Clerk ou Supabase Auth), não algo feito do zero |
| Banco de dados hospedado | Fase 2 | PostgreSQL num serviço gerenciado |
| Envio de e-mails | Fase 3 | Um serviço de e-mail transacional para os alertas |
