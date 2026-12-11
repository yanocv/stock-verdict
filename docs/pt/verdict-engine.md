# Como funciona o veredito

| Item | Valor |
| --- | --- |
| Atualizado | 2026-12-10 |
| Responsável | Hayato Yano (PM) |
| Detalhes | `docs/CALCULATIONS.md` (como está hoje) e `docs/ENGINE_SPEC.md` (planos) no repositório |
| Original | Tradução da [versão em inglês](../verdict-engine.md) |

::: warning Em construção
Esta página explica o motor de vereditos de forma básica. As fórmulas, pesos e limites são **estimativas iniciais** que estão sendo testadas contra o TOPIX ([decisões](./project/decisions.md)). Ainda estão em avaliação e **podem mudar**. As regras exatas atuais estão no `CALCULATIONS.md`.
:::

## Do código ao veredito

1. **Coletar os dados:** preço, demonstrativos financeiros, estimativas de analistas, notícias e índices de mercado.
2. **Conferir os dados:** os índices são calculados a partir dos números brutos e conferidos com relatórios oficiais (EDINET no Japão, SEC EDGAR nos EUA). Números suspeitos geram um aviso.
3. **Dar notas a seis áreas**, de 0 a 10.
4. **Estimar um valor justo** por ação, com cenário pessimista, base e otimista.
5. **Aplicar os critérios** que decidem COMPRAR, AGUARDAR ou EVITAR.
6. **Adicionar o plano:** preço de compra, plano de saída, nível de confiança e os motivos.

## As seis notas

Cada área recebe uma nota de 0 a 10. Juntas, formam a nota geral mostrada no card.

| Área | Peso | Pergunta que responde |
| --- | --- | --- |
| Valuation | 35% | O preço está abaixo do que o negócio vale e abaixo do setor? |
| Finanças | 20% | É um negócio lucrativo que transforma lucro em caixa? |
| Saúde | 20% | Aguenta anos ruins? (dívida, liquidez) |
| Técnica | 12% | A tendência do preço ajuda? |
| Macro | 7% | O ambiente de mercado é favorável? |
| Notícias | 6% | As notícias recentes são positivas ou negativas? |

**Qualidade** = a média de Finanças e Saúde. É o que mais pesa nos critérios abaixo.

## Os critérios: como COMPRAR, AGUARDAR e EVITAR são decididos

O veredito não é decidido só pela média. É decidido por condições claras, para que todo veredito possa ser explicado.

| Veredito | Condições |
| --- | --- |
| **EVITAR** | O negócio é fraco: qualidade abaixo de 3 |
| **COMPRAR** | Todas estas: qualidade de pelo menos 5,5, valuation de pelo menos 8, um valor justo calculável, e o ganho possível de pelo menos o dobro da perda possível (2:1) |
| **AGUARDAR** | Todo o resto, por exemplo um negócio sólido a um preço cheio |

**Verificações extras que podem impedir COMPRAR:**

- **Dados suspeitos:** um número que parece errado, ou um valor justo acima do dobro do preço.
- **Prejuízos:** prejuízo em 2 ou mais dos últimos 5 anos (pelos relatórios anuais oficiais).
- **Condição do mercado:** um mercado mais fraco exige um desconto maior (5% a mais num mercado neutro, 10% a mais num mercado em queda).
- **Valor justo incerto:** 5% a mais de desconto quando o valor justo se apoia em dados mais fracos.

## Valor justo

O valor justo é uma estimativa de quanto vale uma ação. O método depende do tipo de empresa.

| Tipo de empresa | Método |
| --- | --- |
| A maioria das empresas | Fluxo de caixa descontado: o fluxo de caixa livre futuro, com crescimento conservador, trazido a valor de hoje |
| Bancos e seguradoras | Preço sobre valor patrimonial comparado ao retorno sobre o patrimônio |
| Setores cíclicos (chips, navegação, aço, petróleo e outros) | Baseado no menor entre o lucro atual e a média de 3–5 anos, para um ano de pico não parecer normal |

O card mostra uma **faixa** (pessimista, base e otimista) e um **preço de compra** a 75% do valor justo. Nenhum valor justo é mostrado quando ele enganaria: por exemplo, quando o lucro não vem das operações da empresa, ou quando os demonstrativos estão numa moeda diferente da do preço da ação.

## Plano de saída e confiança

- **Plano de saída:** realizar lucro em um quarto da posição no valor justo, depois na metade do restante 10% acima dele. O restante segue um trailing stop. O stop-loss padrão fica 20% abaixo do preço de compra, verificado nos fechamentos semanais.
- **Confiança (20–100):** maior quando a nota está longe de um limite, menor a cada dado faltante ou aviso de dados.

## As lentes dos investidores

A mesma ação também é avaliada como três investidores famosos fariam. As lentes **explicam** o veredito; não o mudam.

| Lente | Procura |
| --- | --- |
| **Warren Buffett** | Um negócio de alta qualidade: alto retorno sobre o patrimônio (15% nos EUA, 10% no Japão), pouca dívida, boas margens, geração de caixa |
| **Benjamin Graham** | Barato e seguro: preço baixo em relação ao setor e ao patrimônio, caixa líquido ou balanço forte, lucro todos os anos, dividendos |
| **Peter Lynch** | Crescimento a preço justo: preço/lucro não maior que a taxa de crescimento, pouca dívida. Ele também classifica as empresas em crescimento lento, sólidas, crescimento rápido, cíclicas e recuperação |

Cada lente mostra quantas de suas verificações passam e seu próprio preço de compra.

## Também exibido, ainda fora do veredito

- **Verificação dos seis critérios do Japão** para ações de Tóquio: valuation, valuation ajustado ao crescimento, dívida, retorno sobre o patrimônio, retorno ao acionista e crescimento da receita, cada um comparado ao setor. Quando falta pouco, aparece "Investigar" em vez de uma rejeição.
- **O que move esta empresa:** fatores externos que ajudam ou prejudicam o negócio (iene, juros, petróleo, China e outros), para o leitor saber que notícias acompanhar.
- **Resumo de IA:** um resumo dos números em linguagem simples. Nunca muda uma nota.

## O que vem por aí

| Recurso | Situação |
| --- | --- |
| **Divisão Qualidade / Valor / Expectativas:** três notas separadas em vez de seis misturadas, com critérios mais rígidos | Construído, desligado até ser comparado com o modelo atual |
| **Verificação de "já está no preço":** se a boa notícia já está no preço (as lições de TDK e Mitsubishi Heavy) | Parcialmente construído (verificação por DCF reverso) |
| **Modos de investidor:** *Value Hunter* (padrão atual: comprar abaixo do valor, vender perto do valor justo) e *Quality Compounder* (negócios excepcionais a preços razoáveis, mantidos enquanto a tese se sustenta) | Planejado |
| **Modo de curto prazo:** para prazos menores, com mais peso para tendência e momentum | Em avaliação. Day trade intradiário está fora do escopo ([requisitos](./01-requirements.md#_8-fora-do-escopo)) |
| **Suas configurações:** membros mudam pesos e limites ou criam fórmulas, com prévia | Fase 2 ([requisitos](./01-requirements.md#_3-8-configuracoes-de-analise)) |
| **Orientação sobre posições:** manter, aumentar, reduzir ou sair, com base na posição que você tem | Fase 3 |

::: info Aviso
O KabuCheck fornece informações, não recomendações de investimento.
:::
