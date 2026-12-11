---
aside: false
---

# Transição de Telas

| Item | Valor |
| --- | --- |
| Documento | 04 Transição de Telas |
| Versão | 1.0 |
| Atualizado | 2026-12-11 |
| Responsável | Hayato Yano (PM) |
| Original | Tradução da [versão em inglês v1.0](../04-screen-transitions.md) |
| Base | [01 Definição de Requisitos](./01-requirements.md), [03 Fluxo de Negócio](./03-business-flow.md) |

Este documento lista todas as telas do KabuCheck, como o usuário se move entre elas e o que cada tela mostra, em ordem. É a base dos wireframes e do Figma do 05 Design. Os IDs de requisito (F-…) referem-se à [01 Definição de Requisitos](./01-requirements.md).

## 1. Lista de telas

"Hoje" descreve o app como estava em 2026-12-11. "Só local" significa que a tela funciona no computador do desenvolvedor, mas fica desligada no site público até existirem contas (fase 2).

| ID | Tela | URL | Perfil | Fase | Requisitos | Hoje |
| --- | --- | --- | --- | --- | --- | --- |
| S-01 | Início: busca e panorama do mercado | `/` | Todos | 1 | F-CHK-01, F-MKT-01, F-MKT-02 | Pronta |
| S-02 | Análise da ação | `/stock/{ticker}` | Todos | 1 | F-CHK-02 – F-CHK-10 | Pronta, exibida em `/` (ainda sem URL própria) |
| S-03 | Screener | `/screener` | Todos (membros: lista própria) | 1, 2 | F-SCR-01 – F-SCR-03 | Varredura do Nikkei 225 pronta |
| S-04 | Cadastro | `/signup` | Sem login | 2 | F-ACC-01, F-ACC-02 | Não feita |
| S-05 | Login | `/login` | Sem login | 2 | F-ACC-03 | Não feita |
| S-06 | Redefinir senha | `/reset-password` | Sem login | 2 | F-ACC-04 | Não feita |
| S-07 | Minha página | `/me` | Membro | 2 | F-MYP-01 – F-MYP-05 | Não feita |
| S-08 | Lista de acompanhamento | `/watchlist` | Membro | 2 | F-WAT-01 | Só o botão na S-02, salva no navegador |
| S-09 | Carteira | `/portfolio` | Membro | 2 | F-POR-01, F-POR-02 | Pronta, só local |
| S-10 | Alertas | `/alerts` | Membro | 2 | F-ALT-01 – F-ALT-03 | Hoje faz parte da S-09 |
| S-11 | Regras de investimento | `/rules` | Membro | 2 | F-RUL-01 | Hoje faz parte da S-09 |
| S-12 | Histórico de vereditos | `/history` | Membro | 2 | F-HIS-01 | Salvo, sem tela |
| S-13 | Configurações de análise | `/settings/analysis` | Membro | 2 | F-SET-01 – F-SET-06 | Não feita |
| S-14 | Configurações da conta | `/settings/account` | Membro | 2 | F-ACC-05, F-ACC-06 | Não feita |
| S-15 | Histórico contra o TOPIX | `/track-record` | Todos | 3 | F-TRK-01 | Pronta, só local |
| S-16 | Simulador de resultado | `/simulator` | Todos | 1 | F-SIM-01 | Pronta |
| S-17 | Termos de uso e política de privacidade | `/legal` | Todos | 2 | F-LEG-01 | Não feita |

### Diálogos

Pop-ups que abrem sobre uma tela. No celular, abrem como painéis inferiores.

| ID | Diálogo | Aberto em |
| --- | --- | --- |
| M-01 | Criar ou editar alerta | S-02, S-08, S-09, S-10 |
| M-02 | Adicionar posição | S-02 (card COMPRAR), S-09 |
| M-03 | Editar posição, registrar venda | S-09 |
| M-04 | Excluir (posição, alerta, ação da lista), com desfazer | S-08, S-09, S-10 |
| M-05 | Descartar alterações não salvas? | S-11, S-13, S-14 |
| M-06 | Excluir a conta e todos os dados | S-14 |

As mensagens curtas após uma ação (salvo, excluído, falhou) estão na 12 Lista de Tratamento de Erros.

## 2. Transições

<a href="/stock-verdict/pt/diagrams/screen-transitions.drawio.svg" target="_blank"><img src="/pt/diagrams/screen-transitions.drawio.svg" alt="Transição de telas"></a>

O diagrama mostra os caminhos principais. Os links do cabeçalho e do rodapé, presentes em toda tela, estão listados abaixo em vez de desenhados.

- **Cabeçalho em toda tela:** logo (para S-01, ou S-07 para membros), caixa de busca (para S-02), Screener, Histórico, Simulador; para membros também Minha página, Lista, Carteira, Alertas e o menu da conta (S-12 – S-14, sair); sem login, Login e Cadastro. Troca de idioma EN / JA / PT.
- **Rodapé em toda tela:** "O KabuCheck fornece informações, não recomendações de investimento." (01 §6) e um link para a S-17.
- **Alguém sem login tenta usar um recurso de membro** (lista, posição, alerta): S-05 Login, depois volta para a mesma ação com a operação concluída (03 Fluxo de Negócio, "Cadastro e login").
- **Links de ações** em qualquer lugar (linhas do screener, lista, posições, alertas, histórico) abrem a S-02 daquela ação. A S-02 ganha URL própria, para que um veredito possa ser salvo e compartilhado.

## 3. Conteúdo das telas

Os blocos estão listados de cima para baixo, como no computador. No celular, os mesmos blocos se empilham na mesma ordem; cards lado a lado viram uma coluna, e tabelas viram cards (uma ação por card).

### S-01 Início

1. Título e uma linha de propósito.
2. Caixa de busca com sugestões durante a digitação (código ou nome da empresa, EUA e Tóquio).
3. Panorama do mercado: Nikkei 225, TOPIX, S&P 500, Nasdaq, Dow, VIX, USD/JPY, cada um com valor e variação; condição do mercado (favorável / neutra / desfavorável) e o que significa para os vereditos ("COMPRAR exige 5% a mais de desconto").
4. Links para o Screener e o Histórico.
5. Membros: atalho para Minha página (normalmente o membro chega lá após o login).

### S-02 Análise da ação

A tela mais importante. A parte de cima responde "qual é o veredito e por quê"; tudo abaixo dá suporte a isso.

**Parte de cima (primeira tela sem rolar, no computador):**

| # | Bloco | Conteúdo |
| --- | --- | --- |
| 1 | Cabeçalho da ação | Nome da empresa, código, mercado, setor; preço e a data do fechamento usado no veredito; adicionar à lista; criar alerta (membros) |
| 2 | Veredito | COMPRAR / AGUARDAR / EVITAR em texto e cor; nota 0–10; confiança %; categoria de Lynch |
| 3 | Três notas | Qualidade, Valor e Expectativas, cada uma de 0 a 10 com um rótulo curto ("Expectativas altas: o preço já supõe boas notícias") |
| 4 | O que impede COMPRAR | Para AGUARDAR e EVITAR: os critérios que seguraram o veredito, um por linha ("O preço está acima do preço de compra", "Potencial vs risco de 1,8 : 1 está abaixo de 2 : 1"). Vazio para COMPRAR |
| 5 | Preço e valor | Uma barra: valor pessimista – valor justo – valor otimista, com o preço de hoje e o preço de compra marcados; potencial %; razão potencial vs risco. Sem valor justo: o motivo (por exemplo "lucro não vem das operações") |
| 6 | Níveis de saída | Realização 1 (valor justo), realização 2 (valor justo + 10%), stop (20% abaixo do preço, nos fechamentos semanais). Membros com COMPRAR: "seu tamanho" pelas próprias regras. Preço em queda: aviso "compre em etapas ou espere a tendência virar" |
| 7 | Avisos | Dados faltantes, números que parecem errados, números corrigidos pelo relatório anual (EDINET / SEC), violações das regras do membro (F-CHK-10) |
| 8 | Dividendo | Dividendo anual e rendimento, ou "sem dividendo"; nota quando as fontes divergem |

**Abaixo, em abas:**

| Aba | Blocos |
| --- | --- |
| Visão geral | Resumo de IA (carrega após o veredito, F-CHK-08) · Motivos a favor e contra · Histórico de cinco anos dos relatórios anuais · Eventos conhecidos (pesquisa de IA) · O que move esta empresa · As três lentes (Buffett, Graham, Lynch) lado a lado · Indicadores principais (com o número do Yahoo quando o nosso difere) · Os 6 critérios do Japão (ações de Tóquio) · Consenso de analistas · Sinais técnicos · Sensibilidade do DCF |
| Por que este veredito | Explicação passo a passo das notas e critérios |
| Gráfico | Gráfico de preços com médias móveis |
| Financeiro | Demonstração de resultados, balanço e fluxo de caixa, por ano e trimestre |
| Mercado e notícias | Condição do mercado, próximas datas econômicas e de resultados, notícias |
| Como funciona | Como cada nota é calculada (F-CHK-07) |

**Dados de exemplo para os wireframes** (varredura do Nikkei 225 de 2026-12-10, arredondados):

| | CyberAgent (4751.T) | Toyota (7203.T) |
| --- | --- | --- |
| Veredito | COMPRAR | AGUARDAR |
| Nota / confiança | 6,7 / 55% | 6,2 / 61% |
| Preço | ¥1.291 | ¥3.373 |
| Valor justo (pessimista – otimista) | ¥2.179 (¥1.706 – ¥2.585) | ¥5.425 (¥4.119 – ¥6.161) |
| Potencial / potencial vs risco | +69% / 3,4 : 1 | +61% / 3,0 : 1 |
| Níveis de saída | ¥2.179 · ¥2.397 · stop ¥1.032 | — (exibidos, mas sem COMPRAR) |

### S-03 Screener

1. Escolha da lista: Nikkei 225 (todos), minha lista de acompanhamento e minha própria lista (membros, F-SCR-02, F-SCR-03).
2. Botão de varredura e progresso (cerca de 2–3 minutos para 225 ações).
3. Cesta: as ações COMPRAR como uma lista de pesos iguais.
4. Tabela de resultados, COMPRAR primeiro: veredito, nota, código, empresa, preço, valor justo, potencial. Linha → S-02.

### S-04 – S-06 Cadastro, Login, Redefinir senha

Formulários padrão: e-mail e senha, ou Google (F-ACC-01); aceitar os termos de uso e a política de privacidade (F-LEG-01); mensagem de confirmação de e-mail (F-ACC-02), depois o usuário faz login; "esqueci a senha" (F-ACC-04). Após o login: volta para onde o usuário estava, senão S-07.

### S-07 Minha página

1. Resumo da carteira: valor total, resultado, o veredito de cada posição (F-MYP-02).
2. Ações da lista cujo veredito mudou desde a última visita (F-MYP-03).
3. Alertas disparados e próximas datas de resultados das ações acompanhadas (F-MYP-04).
4. Ações analisadas recentemente (F-MYP-05).

### S-08 Lista de acompanhamento

Tabela das ações acompanhadas: veredito, nota, preço, valor justo, potencial, mudança de veredito desde que foi adicionada; remover; criar alerta; linha → S-02. "Analisar minha lista" → S-03.

### S-09 Carteira

1. Alertas disparados das posições, descritos como as regras e níveis de risco do próprio membro ("seu trailing stop de 10% foi atingido"), nunca "venda agora".
2. Tabela de posições: ação, quantidade, preço e data de compra, preço, resultado, veredito atual, níveis de stop e de realização; registrar venda; editar; excluir.
3. Risco: valor em ienes incluindo caixa, perda se todos os stops forem atingidos, maiores pesos por ação e por setor contra os limites do membro.
4. Adicionar posição (pop-up).
5. Fase 3: orientação por posição (manter, aumentar, reduzir, sair) pela camada de posições; deixar uma coluna reservada.

### S-10 Alertas

Todos os alertas numa lista (F-ALT-02): ação, condição (preço acima / abaixo, mudança de veredito, data de resultados), status, data do disparo; criar, editar, excluir.

### S-11 Regras de investimento

Os limites do próprio membro (F-RUL-01): tamanho máximo de posição, peso máximo por setor, margem de segurança mínima, stop-loss e trailing stop, etapas de realização. Hoje ficam na tela da carteira.

### S-12 Histórico de vereditos

Vereditos passados (F-HIS-01): data, ação, veredito, nota, preço, configurações usadas; filtro por ação; linha → os detalhes do veredito daquele dia. Mostra se uma mudança veio do mercado ou das configurações do membro.

### S-13 Configurações de análise

1. Pesos e limites, cada um ao lado do valor padrão (F-SET-01, F-SET-02).
2. Fórmulas próprias com as métricas disponíveis (F-SET-03).
3. Prévia numa ação escolhida antes de salvar: veredito e notas com o padrão e com a mudança (F-SET-04).
4. Restaurar uma ou todas (F-SET-05).

### S-14 Configurações da conta

Perfil, e-mail, senha, idioma; excluir a conta e todos os dados (F-ACC-05, F-ACC-06).

### S-15 Histórico contra o TOPIX

1. Resumo: todos os grupos mensais contados contra o TOPIX em 6 e 12 meses, e por versão do motor; o resultado só é julgado após 12 grupos e 30 COMPRAR.
2. Um card por grupo: data, ações, retorno vs TOPIX, stops atingidos.

### S-16 Simulador de resultado

Entradas: ação japonesa ou americana, NISA ou conta tributável, quantidade, preço de compra e de venda, dividendo, taxas e, para ações dos EUA, o câmbio USD/JPY na compra e na venda. Resultado em ienes: custo, valor da venda, taxas, ganho, dividendos, retenção nos EUA (10%), imposto japonês (20,315%, isento no NISA), resultado líquido e o preço de venda de equilíbrio. Aberto pela S-02 com a ação preenchida.

### S-17 Termos de uso e política de privacidade

Os termos de uso e a política de privacidade (como os dados pessoais são guardados e apagados, segundo a lei japonesa APPI), cada um com sua data de vigência. Link no rodapé e na S-04.

## 4. Estados de que toda tela precisa

| Estado | O que o usuário vê |
| --- | --- |
| Carregando | S-02: "Analisando {ticker}…" com o que está sendo buscado; o veredito aparece em até 4 segundos e o resumo de IA vem depois |
| Dados parcialmente faltantes | O veredito com um aviso de "menos detalhes" e a lista do que falta (01 §5) |
| Fonte indisponível | Os últimos números salvos com a data, ou um erro claro e tentar de novo |
| Vazio | Membro novo: lista, carteira e alertas vazios, com uma ação cada ("Adicione sua primeira ação") |
| Não encontrado | Código desconhecido: sugestões da busca |

## 5. Diferenças em relação ao app atual

Mudanças que os designs devem incluir; o código acompanha depois que os designs forem aprovados.

1. A análise da ação ganha URL própria (`/stock/{ticker}`); hoje ela substitui o conteúdo da tela inicial.
2. A navegação passa para um único cabeçalho; hoje a tela inicial tem uma linha de links e as outras telas não têm nenhum.
3. As três notas e "o que impede COMPRAR" (blocos 3 e 4 da S-02) já estão no motor, mas ainda não aparecem (desligados até o responsável aprovar o novo modelo de veredito).
4. Os 6 critérios do Japão são calculados, mas não aparecem em lugar nenhum hoje.
5. Alertas e regras saem da tela da carteira para a S-10 e a S-11.
6. A lista de acompanhamento ganha tela própria e passa a ser salva por membro, não no navegador.

## 6. Decisões e pendências

Decidido em 2026-12-11:

- O simulador de resultado (S-16) faz parte da fase 1 (F-SIM-01).
- O histórico contra o TOPIX (S-15) é público: qualquer pessoa vê como os vereditos COMPRAR passados se saíram contra o TOPIX (F-TRK-01).
- O cadastro exige aceitar os termos de uso e a política de privacidade (S-17, F-LEG-01).

Ainda em aberto, acompanhado nas [GitHub Issues](https://github.com/yanocv/stock-verdict/issues?q=label%3Arequirements):

1. A orientação por posição da fase 3 (manter, aumentar, reduzir, sair) muda a S-09; a coluna fica reservada até ser desenhada no motor.
2. Celular: as abas da S-02 viram uma página com rolagem e links de seção, ou continuam como abas.
3. O wireframe anterior (dezembro de 2026) usa uma numeração antiga; ele será redesenhado com estes IDs de tela.
