# Roadmap

| Item | Valor |
| --- | --- |
| Atualizado | 2026-12-10 |
| Responsável | Hayato Yano (PM) |
| Acompanhamento | [GitHub Issues](https://github.com/yanocv/stock-verdict/issues) |
| Original | Tradução da [versão em inglês](../../project/roadmap.md) |

O KabuCheck é lançado em quatro fases (ver [Requisitos, seção 7](../01-requirements.md#_7-fases-de-lancamento)). A fase 1 está pronta e [no ar](../demo.md); o projeto está agora numa **etapa de documentação primeiro**, escrevendo o conjunto completo de documentos de design antes de construir a fase 2.

## Fases

| Fase | Escopo | Situação |
| --- | --- | --- |
| 1. Análise básica | Análise da ação, panorama do mercado, screener do Nikkei 225, resumo de IA, três idiomas | **No ar** |
| 2. Contas e recursos pessoais | Login, Minha página, lista de acompanhamento, carteira, alertas, regras, histórico, configurações | Planejada. Carteira, regras e verificações diárias já funcionam localmente |
| 3. Análise avançada | Alertas por e-mail, detecção de "já está no preço", alertas antecipados, orientação sobre posições, solidez de 10 anos, comparação com o TOPIX | Planejada. Histórico contra o TOPIX e backtest de preços já construídos |
| 4. App para celular | Apps para iOS e Android com notificações push | Futuro |

## Marcos alcançados

| Data | Marco |
| --- | --- |
| 2026-10-20 | Base concluída: motor de notas, valor justo por DCF, filtro do Japão, notas de macro e notícias, resumo de IA, 266 testes automáticos e CI |
| 2026-10-25 | Revisão do motor: modelo redesenhado a partir de princípios de investimento; plano aprovado ([decisões](./decisions.md)) |
| 2026-11-19 | Valores justos pessimista, base e otimista; regra de risco/retorno 2:1; log de vereditos como diário de decisões; **início da etapa de documentação primeiro** |
| 2026-11-23 | Vereditos decididos por critérios em vez de média; pesquisa de empresas por IA com limite de orçamento |
| 2026-12-03 | Screener cobre todo o Nikkei 225; índices calculados a partir dos números brutos; prevenção de erros (snapshot de vereditos, avisos de dados) |
| 2026-12-09 | Carteira, regras pessoais e verificações diárias após o fechamento (local) |
| 2026-12-10 | Relatórios oficiais corrigem dados não oficiais (EDINET no Japão, SEC EDGAR nos EUA); backtest só de preços; requisitos, fluxo de negócio e site de documentação publicados; **demo ao vivo na Vercel** |

## Próximos passos

Nesta ordem:

1. **Concluir os documentos de design:** transição de telas, stack tecnológica, design, regras de especificação, regras de cálculo, modelo de dados, API, tratamento de erros.
2. **Demo mais robusta:** dados salvos para que o app ao vivo não dependa de uma fonte lenta; esconder no site ao vivo as telas que só funcionam localmente.
3. **CI/CD e segurança:** verificações a cada commit, varredura de segredos, auditoria de dependências, regras de branch ([Como trabalhamos](./how-we-work.md)).
4. **Fase 2:** contas com um serviço de autenticação comprovado e um banco de dados hospedado; depois Minha página, alertas e configurações.
5. **Avaliar o motor contra o TOPIX:** o histórico só conta depois de 12 grupos mensais concluídos ([decisões](./decisions.md)).
