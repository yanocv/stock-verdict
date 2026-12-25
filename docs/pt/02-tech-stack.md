# Stack Tecnológica

| Item | Valor |
| --- | --- |
| Documento | 02 Stack Tecnológica |
| Versão | 1.4 |
| Atualizado | 2026-12-26 |
| Responsável | Hayato Yano (PM) |
| Original | Tradução da [versão em inglês v1.4](../02-tech-stack.md) |
| Base | [01 Definição de Requisitos](./01-requirements.md) |

O KabuCheck é uma única aplicação Next.js escrita em TypeScript. As telas e a API ficam no mesmo app, todos os cálculos financeiros rodam no servidor e a documentação é escrita como código, ao lado dele. Este documento lista cada tecnologia, por que foi escolhida e sua situação.

## Arquitetura

```mermaid
flowchart LR
    U([Navegador]) --> W[App Next.js<br/>telas + API]
    subgraph S[Servidor]
        W --> E[Motor de vereditos<br/>notas, critérios, valor justo]
        W --> AU[Better Auth<br/>contas, sessões]
        AU --> DB
        E --> DB[(PostgreSQL<br/>Docker local, Neon ao vivo<br/>histórico, carteira,<br/>relatórios salvos)]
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
| Runtime | Node.js | 26 | Versão de suporte longo atual; a Vercel a usa nos builds e nas funções, escolhida pelo `engines` do `package.json` | Adotada |
| Framework | Next.js (App Router) | 16.5 | Telas e API num só app; o código no servidor mantém chaves e cálculos fora do navegador; publica direto na Vercel | Adotada |
| UI | React | 19.3 | Modelo de componentes, o maior ecossistema | Adotada |
| Linguagem | TypeScript (strict) | 6.0 | Pega erros de tipo nos cálculos financeiros antes de chegarem ao usuário | Adotada |
| Estilo | Tailwind CSS | 4.3 | Espaçamentos e cores consistentes a partir de um só conjunto de tokens | Adotada |
| Componentes | Padrão shadcn/ui (Radix UI) | — | Diálogos, abas e seletores acessíveis, que são nossos e podemos ajustar | Adotada |
| Ícones | lucide-react | 1.96 | Um conjunto de ícones consistente | Adotada |
| Gráficos | Recharts | 3.11 | Gráficos em React para o histórico de preços | Adotada |
| Dados do servidor no navegador | TanStack Query | 5.108 | Cache e estados de carregamento dos resultados (5 minutos para ações e mercado) | Adotada |
| Estado do cliente | Zustand | 5.1 | Store pequeno e simples para idioma e lista de acompanhamento | Adotada |
| Idiomas | next-intl | 4.17 | Inglês, japonês e português a partir das mesmas chaves (989 textos cada) | Adotada |
| Validação | Zod | 4.6 | Confere cada requisição antes da lógica | Adotada |
| Datas | date-fns | 4.4 | Formatação de datas por idioma | Adotada |
| Fontes | Inter, Noto Sans JP, Geist Mono | — | Texto latino legível, caracteres japoneses corretos, códigos em fonte monoespaçada | Adotada (escolha final no 05 Design) |

## Dados e IA

| Fonte | Usada para | Acesso | Por que foi escolhida |
| --- | --- | --- | --- |
| Yahoo Finance (`yahoo-finance2`) | Preços, histórico, demonstrativos, estimativas de analistas, notícias, eventos, índices, busca | Sem chave | Gratuita e cobre os dois mercados. Não oficial, por isso é conferida com fontes oficiais |
| EDINET API v2 (Agência de Serviços Financeiros) | Relatórios anuais japoneses: correções e histórico de cinco anos | Chave gratuita | A fonte oficial das empresas japonesas |
| SEC EDGAR | Números do 10-K dos EUA: correções e histórico de cinco anos | Sem chave | A fonte oficial das empresas americanas |
| Ministério das Finanças do Japão | Juros do título de 10 anos para as avaliações | Sem chave | O juro oficial, usado como taxa livre de risco do Japão |
| Claude API (Anthropic) | Resumo em linguagem simples; pesquisa de empresas com busca na web | Chave de API | Escreve nos três idiomas. Opcional: o veredito funciona sem ela. O resumo e a pesquisa têm cada um seu orçamento: o resumo no máximo 300 chamadas e US$ 0,50 por dia, a pesquisa limites diários e mensais |
| PostgreSQL 17 (`pg` 8.23) | Histórico de vereditos, cache de pesquisa, carteira, regras, alertas, histórico contra o TOPIX, relatórios salvos | `DATABASE_URL` | Desde 2026-12-25 (antes: um arquivo SQLite, copiado com `npm run db:copy`). Local no Docker (`npm run db:up`), no site ao vivo o Neon (ver Contas e banco de dados), nos testes o PGlite (Postgres dentro do processo de teste, 0.6). Configuração: [DATABASE.md §5](https://github.com/yanocv/stock-verdict/blob/dev/docs/DATABASE.md) |

## Contas e banco de dados

Decidido pelo responsável em 2026-12-25 ([#32](https://github.com/yanocv/stock-verdict/issues/32)). Construído junto com as contas na fase 2.

| Área | Tecnologia | Por que foi escolhida | Status |
| --- | --- | --- | --- |
| Login | Better Auth (biblioteca de código aberto) | E-mail e senha, e Google ([requisitos 3-1](./01-requirements.md#_3-1-conta)). Usuários e sessões ficam no nosso próprio banco, junto dos dados de cada membro, então excluir uma conta é um só passo e nenhuma outra empresa guarda as contas. As regras de sessão decididas na #10 funcionam sem plano pago: 30 dias após a última visita (`expiresIn` 30 dias, `updateAge` 1 dia), sair de todos os dispositivos (sessões podem ser revogadas), outras sessões encerradas quando a senha muda. As telas e os e-mails seguem o nosso design. Sem custo por usuário | Construído localmente em 2026-12-25 (Better Auth 1.7, só o lado do servidor; desligado no site ao vivo) |
| Banco de dados | PostgreSQL no Neon | Postgres gerenciado com plano gratuito (1 GB por projeto, 100 horas de computação por mês, pausa sozinho quando ocioso) e integração com a Vercel que preenche a conexão. Região: a mais próxima do Japão que o Neon oferece, com as funções da Vercel na mesma região (conferido na configuração) | Planejada |

Não escolhidos:
- **Auth.js:** agora mantido pela equipe do Better Auth, que recomenda o Better Auth para projetos novos.
- **Supabase Auth:** encerrar sessões após um período sem uso (#10) exige o plano pago (US$ 25 por mês).
- **Clerk:** as contas ficariam no Clerk (EUA) e o resto dos dados no nosso banco, e as telas de login prontas não combinam com o nosso design.

Ordem do trabalho:
1. Migrar o banco de SQLite para Postgres como uma mudança própria: as 18 tabelas de `src/lib/db/schema.ts` e o código que as grava (as consultas passam a ser assíncronas), com os testes rodando no próprio processo. Os vereditos não mudam. **Concluído em 2026-12-25** (Docker local; os dados do responsável copiados e conferidos).
2. Ligar o site ao vivo a esse banco, para que carteira e histórico contra o TOPIX deixem de ser só locais.
3. Contas (#32) com Better Auth, com `user_id` nas tabelas dos membros ([DATABASE.md](https://github.com/yanocv/stock-verdict/blob/dev/docs/DATABASE.md)). **Iniciado em 2026-12-25:** cadastro, confirmação do e-mail, login, sessões de 30 dias e redefinição de senha, só localmente (CALCULATIONS §14); no mesmo dia, `user_id` nas tabelas da carteira (posições, regras, alertas, verificações diárias), cada membro vendo só os seus dados. Em 2026-12-26, o bloqueio de login (5 senhas erradas → 15 minutos), o código de convite, a senha de novo antes de trocar o e-mail ou excluir a conta, e sair de todos os dispositivos. As telas, a lista de acompanhamento no banco e o CAPTCHA vêm depois.

## Qualidade e entrega

| Área | Ferramenta | Detalhes |
| --- | --- | --- |
| Testes | Vitest 5.1 + Testing Library | 1.060 testes ao lado do código, incluindo números conferidos à mão com os relatórios de resultados das empresas e as rotas da API. A cobertura é medida sobre todo o `src/`, com um piso que a CI exige (`vitest.config.mts`) |
| Testes de ponta a ponta | Playwright 1.66 (Chromium) | Os fluxos principais num navegador real contra um build de produção (`npm run test:e2e`, testes em `e2e/`): Início, análise da ação, screener, Como funciona, simulador, 404, idiomas, modo escuro, sem rolagem lateral em 390 / 1440 px. Toda chamada à API é respondida com os dados de demonstração salvos, sem Yahoo nem IA ao vivo; um erro no console ou aviso de hidratação reprova o teste |
| Lint e formatação | ESLint 9.39, Prettier 3.10 | 0 erros, 0 avisos. Regras exigem chaves, imports só de tipo, igualdade estrita e nada de `any` |
| Integração contínua | GitHub Actions | A cada push e pull request: instalação, uma verificação de que nenhum alerta alto ou crítico afeta os pacotes que o site usa (`npm audit`), lint, verificação de tipos, testes, cobertura com seu piso e depois os testes de ponta a ponta (relatório e traces guardados quando um falha). Token só de leitura; actions fixadas por commit. O Dependabot propõe atualizações de pacotes e actions toda segunda-feira |
| Hospedagem do app | Vercel | [Demo ao vivo](./demo.md), publicada automaticamente a partir da branch `dev` |
| Site de documentação | VitePress 1.6 + Mermaid, GitHub Pages | Este site, em três idiomas, publicado automaticamente a cada push |
| Diagramas | draw.io (`.drawio.svg`), Mermaid | Arquivo editável e imagem num só |
| Desenvolvimento com IA | Claude Code | Escreve código, testes e docs seguindo as regras do `CLAUDE.md`; não pode fazer commit nem push ([Como trabalhamos](./project/how-we-work.md)) |

## Ambientes

| Ambiente | Onde | O que funciona |
| --- | --- | --- |
| Local | O computador do desenvolvedor | Tudo, inclusive o banco (Postgres no Docker): carteira, histórico contra o TOPIX, histórico de vereditos e IA com chave |
| Demo ao vivo | Vercel | Análise da ação, panorama do mercado, screener, simulador. Sem banco e sem IA: a hospedagem não guarda arquivos, e um link público não deve gastar orçamento de IA |
| Documentação | GitHub Pages | Este site |

As configurações vêm de variáveis de ambiente (ver `.env.example`): chave e modelos de IA, orçamento da pesquisa, endereço do banco (`DATABASE_URL`) e opções do EDINET e da SEC. Chaves nunca vão para o repositório. A fase 2 acrescenta o segredo do Better Auth e as chaves do login com Google, e o `DATABASE_URL` do site ao vivo aponta para o Neon.

## Ainda não decidido

| Necessidade | Quando | Candidatos |
| --- | --- | --- |
| Envio de e-mails | Fase 2 (confirmação do cadastro e redefinição de senha), fase 3 (alertas) | Um serviço de e-mail transacional, por exemplo Resend (plano gratuito: 3.000 e-mails por mês, 100 por dia) |
