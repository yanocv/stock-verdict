# Decisões

| Item | Valor |
| --- | --- |
| Atualizado | 2026-12-10 |
| Responsável | Hayato Yano (PM) |
| Registro completo | `docs/ENGINE_SPEC.md` no repositório |
| Original | Tradução da [versão em inglês](../../project/decisions.md) |

As principais decisões do produto, por que foram tomadas e o que mudaram. Cada registro é curto; o raciocínio completo e os números estão na especificação do motor.

| Data | Decisão |
| --- | --- |
| 2026-10-25 | A qualidade do negócio é verificada antes do preço |
| 2026-10-25 | Japão primeiro, resultados em ienes, considerando o NISA |
| 2026-10-25 | O sucesso é medido contra o TOPIX, com regras fixadas antes |
| 2026-10-25 | COMPRAR exige risco/retorno de 2:1 e um plano de saída |
| 2026-11-19 | Documentação primeiro: código pausado até o conjunto de design ser aprovado |
| 2026-11-19 | Cada veredito é registrado como diário de decisões |
| 2026-11-23 | Vereditos são decididos por critérios, não por média |
| 2026-12-03 | Índices calculados a partir dos números brutos e conferidos com relatórios oficiais |
| 2026-12-03 | Dados suspeitos impedem COMPRAR |
| 2026-11-19 | Alertas descrevem as regras do próprio usuário, nunca ordens de negociação |
| 2026-12-10 | A demo pública roda sem IA e foi publicada desde o primeiro dia |

## A qualidade do negócio é verificada antes do preço

- **Contexto:** uma ação que parece barata muitas vezes é barata por um motivo. O primeiro motor fazia a média de seis notas, então um negócio fraco ainda podia chegar a COMPRAR só pelo preço.
- **Decisão:** um critério de qualidade. Quem não passa fica no máximo em AGUARDAR; EVITAR fica para negócios realmente fracos.
- **Consequência:** menos COMPRAR, mas cada um passa antes por uma verificação do negócio. Empresas caras mas sólidas aparecem como AGUARDAR, não EVITAR.

## Japão primeiro, resultados em ienes, considerando o NISA

- **Contexto:** os primeiros usuários investem a partir do Japão, principalmente em ações japonesas, e muitos usam contas NISA isentas de impostos.
- **Decisão:** as ações japonesas recebem a maior parte do trabalho primeiro (relatórios oficiais, verificações da Bolsa de Tóquio); resultados dos EUA aparecem em ienes; cada posição registra se está no NISA ou em conta tributável.
- **Consequência:** recursos específicos dos EUA esperaram o Japão funcionar. Os impostos se aplicam só à parte tributável.

## O sucesso é medido contra o TOPIX, com regras fixadas antes

- **Contexto:** é fácil fazer um modelo parecer bom depois do fato mudando o teste.
- **Decisão:** a meta é uma cesta de COMPRAR que supere o retorno total do TOPIX em pelo menos 2 pontos ao ano após custos, em janelas móveis de 3 anos, com queda máxima não pior que a do TOPIX. Entrada, stop, custos e prazos foram fixados antes de ver qualquer resultado.
- **Consequência:** o histórico mensal só dá um veredito após 12 grupos concluídos e 30 COMPRAR. Até lá, os resultados são marcados como preliminares.

## COMPRAR exige risco/retorno de 2:1 e um plano de saída

- **Contexto:** uma compra sem saída planejada tende a virar uma longa espera com prejuízo.
- **Decisão:** COMPRAR exige que o ganho esperado até o valor justo seja pelo menos o dobro da perda possível (até o valor pessimista ou um stop-loss de 20% verificado nos fechamentos semanais). Todo veredito mostra um plano de saída: realizar lucro em duas etapas e deixar o restante com trailing stop.
- **Consequência:** o usuário vê onde venderia antes de comprar.

## Documentação primeiro

- **Contexto:** os recursos eram adicionados mais rápido do que eram documentados, e as regras só existiam no código.
- **Decisão:** o desenvolvimento parou em 2026-11-19 até o conjunto completo de documentos de design ser escrito e aprovado. Desde então, toda mudança de regra atualiza a documentação na mesma mudança.
- **Consequência:** os requisitos, o fluxo de negócio e este site existem; correções urgentes de vereditos continuaram como exceções documentadas.

## Cada veredito é registrado como diário de decisões

- **Contexto:** sem registro, ninguém sabe depois se um veredito estava certo ou por que mudou.
- **Decisão:** cada veredito é salvo com data, preço, notas e as configurações do motor que o produziram. SQLite agora; um banco hospedado quando as contas chegarem.
- **Consequência:** os vereditos podem ser revisados e o histórico contra o TOPIX é possível.

## Vereditos são decididos por critérios, não por média

- **Contexto:** com média ponderada, COMPRAR era praticamente impossível, e uma nota alta numa área escondia uma falha em outra.
- **Decisão:** critérios claros: EVITAR para negócio fraco; COMPRAR só com qualidade suficiente, desconto real sobre o valor justo, um valor justo calculável e risco/retorno de 2:1. A tendência só adiciona um aviso.
- **Consequência:** cada veredito é explicado por quais critérios passaram ou falharam. Os limites são estimativas iniciais para o backtest testar.

## Índices calculados a partir dos números brutos e conferidos com relatórios oficiais

- **Contexto:** uma fonte de dados não oficial trocou um número de investimentos (JAL, JR West) e, em outro dia, parou de enviar a receita de todas as ações da noite para o dia.
- **Decisão:** usar só os números brutos divulgados, calcular todos os índices nós mesmos e comparar com relatórios oficiais: EDINET no Japão, 10-K da SEC EDGAR nos EUA. Os números oficiais valem quando a diferença passa de 1%.
- **Consequência:** menos erros silenciosos; as divergências são mostradas em vez de escondidas.

## Dados suspeitos impedem COMPRAR

- **Contexto:** as maiores "pechinchas" das primeiras varreduras eram erros de dados (por exemplo, 400% de potencial).
- **Decisão:** um número que parece errado, ou um valor justo acima do dobro do preço, gera um aviso, reduz a confiança e impede COMPRAR. Um snapshot diário de todo o Nikkei 225 compara cada veredito com o dia anterior.
- **Consequência:** o app prefere dizer "confira antes" a dar uma resposta errada com confiança.

## Alertas descrevem as regras do próprio usuário

- **Contexto:** no Japão, dizer a pessoas físicas quando comprar ou vender pode contar como recomendação de investimento pela Lei de Instrumentos Financeiros e Câmbio.
- **Decisão:** os alertas informam fatos e as regras do próprio usuário ("seu trailing stop de 10% foi atingido"), nunca "venda agora". Toda tela informa que o KabuCheck fornece informações, não recomendações.
- **Consequência:** o texto de cada alerta e mensagem é conferido com essa regra.

## A demo pública roda sem IA e foi publicada desde o primeiro dia

- **Contexto:** um link público permite que qualquer um acione chamadas pagas de IA, e o limite de orçamento da IA precisa de um banco que a hospedagem não mantém.
- **Decisão:** publicar cedo na Vercel, a partir da branch `dev`, sem chaves de API. Em seguida vêm dados salvos, para a demo funcionar mesmo com a fonte de dados lenta.
- **Consequência:** o app ao vivo não tem custo e problemas da hospedagem real aparecem cedo.
