---
aside: false
---

# Transição de Telas

| Item | Valor |
| --- | --- |
| Documento | 04 Transição de Telas |
| Versão | 1.4 |
| Atualizado | 2026-12-25 |
| Responsável | Hayato Yano (PM) |
| Original | Tradução da [versão em inglês v1.2](../04-screen-transitions.md) |
| Base | [01 Definição de Requisitos](./01-requirements.md), [03 Fluxo de Negócio](./03-business-flow.md) |

Este documento lista todas as telas do KabuCheck, como o usuário se move entre elas e o que cada tela mostra, em ordem. É a base dos wireframes e do Figma do 05 Design. O que cada tela deve fazer está na [01 Definição de Requisitos](./01-requirements.md).

## 1. Lista de telas

"Hoje" descreve o app como estava em 2026-12-11. "Só local" significa que a tela funciona no computador do desenvolvedor, mas fica desligada no site público até existirem contas (fase 2).

| Tela | URL | Perfil | Fase | Hoje |
|---|---|---|---|---|
| Início: busca e panorama do mercado | `/` | Todos | 1 | Pronta |
| Análise da ação | `/stock/{ticker}` | Todos | 1 | Pronta, em `/?ticker=` por enquanto (layout em duas colunas, #24) |
| Screener | `/screener` | Todos (membros: lista própria) | 1, 2 | Varredura do Nikkei 225 pronta |
| Cadastro | `/signup` | Sem login | 2 | Não feita |
| Login | `/login` | Sem login | 2 | Não feita |
| Redefinir senha | `/reset-password` | Sem login | 2 | Não feita |
| Minha página | `/me` | Membro | 2 | Não feita |
| Lista de acompanhamento | `/watchlist` | Membro | 2 | Só o botão na Análise da ação, salva no navegador |
| Carteira | `/portfolio` | Membro | 2 | Pronta, só local |
| Alertas | `/alerts` | Membro | 2 | Hoje faz parte da Carteira |
| Regras de investimento | `/rules` | Membro | 2 | Hoje faz parte da Carteira |
| Histórico de vereditos | `/history` | Membro | 2 | Salvo, sem tela |
| Configurações de análise | `/settings/analysis` | Membro | 2 | Não feita |
| Configurações da conta | `/settings/account` | Membro | 2 | Não feita |
| Histórico contra o TOPIX | `/track-record` | Todos | 3 | Pronta, só local |
| Simulador de resultado | `/simulator` | Todos | 1 | Pronta |
| Como funciona | `/how-it-works` | Todos | 1 | Feita (#26) |
| Termos de uso e política de privacidade | `/legal` | Todos | 2 | Feita (#29); `/legal#terms`, `/legal#privacy` |

### Diálogos

Pop-ups que abrem sobre uma tela. No celular, abrem como painéis inferiores.

| Diálogo | Aberto em |
|---|---|
| Criar ou editar alerta | Análise da ação, Lista de acompanhamento, Carteira, Alertas |
| Adicionar posição | Análise da ação (card COMPRAR), Carteira |
| Editar posição, registrar venda | Carteira |
| Excluir (posição, alerta, ação da lista), com desfazer | Lista de acompanhamento, Carteira, Alertas |
| Descartar alterações não salvas? | Regras de investimento, Configurações de análise, Configurações da conta |
| Excluir a conta e todos os dados | Configurações da conta |

As mensagens curtas após uma ação (salvo, excluído, falhou) estão na 12 Lista de Tratamento de Erros.

## 2. Transições

<a href="/stock-verdict/pt/diagrams/screen-transitions.drawio.svg" target="_blank"><img src="/pt/diagrams/screen-transitions.drawio.svg" alt="Transição de telas"></a>

O diagrama mostra os caminhos principais. Os links do cabeçalho e do rodapé, presentes em toda tela, estão listados abaixo em vez de desenhados.

- **Cabeçalho em toda tela:** logo (para Início, ou Minha página para membros), caixa de busca (para Análise da ação), Screener, Como funciona, Histórico, Simulador; para membros também Minha página, Lista, Carteira, Alertas e o menu da conta (Histórico de vereditos, Configurações de análise, Configurações da conta, sair); sem login, Login e Cadastro. Troca de idioma EN / JA / PT.
- **Rodapé em toda tela:** "O KabuCheck fornece informações, não recomendações de investimento." (01 §6) e um link para a Termos de uso e política de privacidade.
- **Alguém sem login tenta usar um recurso de membro** (lista, posição, alerta): Login, depois volta para a mesma ação com a operação concluída (03 Fluxo de Negócio, "Cadastro e login").
- **Links de ações** em qualquer lugar (linhas do screener, lista, posições, alertas, histórico) abrem a Análise da ação daquela ação. A Análise da ação ganha URL própria, para que um veredito possa ser salvo e compartilhado.

## 3. Conteúdo das telas

Os blocos estão listados de cima para baixo, como no computador. No celular, os mesmos blocos se empilham na mesma ordem; cards lado a lado viram uma coluna, e tabelas viram cards (uma ação por card).

### Início

1. Título e uma linha de propósito.
2. Caixa de busca com sugestões durante a digitação (código ou nome da empresa, EUA e Tóquio).
3. Panorama do mercado: Nikkei 225, TOPIX, S&P 500, Nasdaq, Dow, VIX, USD/JPY, cada um com valor e variação; condição do mercado (favorável / neutra / desfavorável) e o que significa para os vereditos ("COMPRAR exige 5% a mais de desconto").
4. Links para o Screener e o Histórico.
5. Membros: atalho para Minha página (normalmente o membro chega lá após o login).

### Análise da ação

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
| 7 | Avisos | Dados faltantes, números que parecem errados, números corrigidos pelo relatório anual (EDINET / SEC), violações das regras do membro |
| 8 | Dividendo | Dividendo anual e rendimento, ou "sem dividendo"; nota quando as fontes divergem |

**Abaixo, em abas:**

| Aba | Blocos |
| --- | --- |
| Visão geral | Resumo de IA (carrega após o veredito) · Motivos a favor e contra · Histórico de cinco anos dos relatórios anuais · Eventos conhecidos (pesquisa de IA) · O que move esta empresa · As três lentes (Buffett, Graham, Lynch) lado a lado · Indicadores principais (com o número do Yahoo quando o nosso difere) · Os 6 critérios do Japão (ações de Tóquio) · Consenso de analistas · Sinais técnicos · Sensibilidade do DCF |
| Por que este veredito | Explicação passo a passo das notas e critérios · com o modelo dividido ativo: Qualidade, Valor e Expectativas, a pontuação geral combinada e cada critério que limitou o veredito |
| Gráfico | Gráfico de preços com médias móveis |
| Financeiro | Indicadores principais · Medidas de valor (rendimento do FCF, EV / lucro operacional, P/L habitual, nota de P/VP abaixo de 1; só exibição) · Demonstração de resultados, balanço e fluxo de caixa, por ano e trimestre |
| Mercado e notícias | Condição do mercado, próximas datas econômicas e de resultados, notícias |
| Como funciona | Como cada nota é calculada |

**Dados de exemplo para os wireframes** (varredura do Nikkei 225 de 2026-12-10, arredondados):

| | CyberAgent (4751.T) | Toyota (7203.T) |
| --- | --- | --- |
| Veredito | COMPRAR | AGUARDAR |
| Nota / confiança | 6,7 / 55% | 6,2 / 61% |
| Preço | ¥1.291 | ¥3.373 |
| Valor justo (pessimista – otimista) | ¥2.179 (¥1.706 – ¥2.585) | ¥5.425 (¥4.119 – ¥6.161) |
| Potencial / potencial vs risco | +69% / 3,4 : 1 | +61% / 3,0 : 1 |
| Níveis de saída | ¥2.179 · ¥2.397 · stop ¥1.032 | — (exibidos, mas sem COMPRAR) |

### Screener

1. Escolha da lista: Nikkei 225 (todos), minha lista de acompanhamento e minha própria lista (membros).
2. Botão de varredura e progresso (cerca de 2–3 minutos para 225 ações).
3. Cesta: as ações COMPRAR como uma lista de pesos iguais.
4. Tabela de resultados, COMPRAR primeiro: veredito, nota, código, empresa, preço, valor justo, potencial. Linha → Análise da ação.

### Cadastro, Login, Redefinir senha

Formulários padrão: e-mail e senha, ou Google; aceitar os termos de uso e a política de privacidade; mensagem de confirmação de e-mail, depois o usuário faz login; "esqueci a senha". Após o login: volta para onde o usuário estava, senão Minha página.

### Minha página

1. Resumo da carteira: valor total, resultado, o veredito de cada posição.
2. Ações da lista cujo veredito mudou desde a última visita.
3. Alertas disparados e próximas datas de resultados das ações acompanhadas.
4. Ações analisadas recentemente.

### Lista de acompanhamento

Tabela das ações acompanhadas: veredito, nota, preço, valor justo, potencial, mudança de veredito desde que foi adicionada; remover; criar alerta; linha → Análise da ação. "Analisar minha lista" → Screener.

### Carteira

1. Alertas disparados das posições, descritos como as regras e níveis de risco do próprio membro ("seu trailing stop de 10% foi atingido"), nunca "venda agora".
2. Tabela de posições: ação, quantidade, preço e data de compra, preço, resultado, veredito atual, níveis de stop e de realização; registrar venda; editar; excluir.
3. Risco: valor em ienes incluindo caixa, perda se todos os stops forem atingidos, maiores pesos por ação e por setor contra os limites do membro.
4. Adicionar posição (pop-up).
5. Fase 3: orientação por posição (manter, aumentar, reduzir, sair) pela camada de posições; deixar uma coluna reservada.

### Alertas

Todos os alertas numa lista: ação, condição (preço acima / abaixo, mudança de veredito, data de resultados), status, data do disparo; criar, editar, excluir.

### Regras de investimento

Os limites do próprio membro: tamanho máximo de posição, peso máximo por setor, margem de segurança mínima, stop-loss e trailing stop, etapas de realização. Hoje ficam na tela da carteira.

### Histórico de vereditos

Vereditos passados: data, ação, veredito, nota, preço, configurações usadas; filtro por ação; linha → os detalhes do veredito daquele dia. Mostra se uma mudança veio do mercado ou das configurações do membro.

### Configurações de análise

1. Pesos e limites, cada um ao lado do valor padrão.
2. Fórmulas próprias com as métricas disponíveis.
3. Prévia numa ação escolhida antes de salvar: veredito e notas com o padrão e com a mudança.
4. Restaurar uma ou todas.

### Configurações da conta

Perfil, e-mail, senha, idioma; excluir a conta e todos os dados.

### Histórico contra o TOPIX

1. Resumo: todos os grupos mensais contados contra o TOPIX em 6 e 12 meses, e por versão do motor; o resultado só é julgado após 12 grupos e 30 COMPRAR.
2. Um card por grupo: data, ações, retorno vs TOPIX, stops atingidos.

### Simulador de resultado

Entradas: ação japonesa ou americana, NISA ou conta tributável, quantidade, preço de compra e de venda, dividendo, taxas e, para ações dos EUA, o câmbio USD/JPY na compra e na venda. Resultado em ienes: custo, valor da venda, taxas, ganho, dividendos, retenção nos EUA (10%), imposto japonês (20,315%, isento no NISA), resultado líquido e o preço de venda de equilíbrio. Aberto pela Análise da ação com a ação preenchida.

### Como funciona

O veredito explicado passo a passo: dados usados, as seis notas, as condições para COMPRAR, valor justo, plano de saída, confiança, as visões de investidores e as configurações do próprio membro. Cada passo tem ao lado um exemplo com uma ação real, e uma chave mostra as fórmulas. Um aviso no topo diz que as fórmulas estão em revisão, com link para o histórico de mudanças. Aberta pelo cabeçalho, pela aba "Como funciona" da Análise da ação e pelas Configurações de análise.

### Termos de uso e política de privacidade

Os termos de uso e a política de privacidade (como os dados pessoais são guardados e apagados, segundo a lei japonesa APPI), numa só página com uma data de vigência e o menu "Nesta página" fixo a partir de 1.024 px. Link no rodapé (Termos de uso → `#terms`, Política de privacidade → `#privacy`) e, quando houver contas, no Cadastro. Feita em 2026-12-25 (#29); o texto é revisado pelo dono, e a data muda a cada mudança de texto.

## 4. Estados de que toda tela precisa

| Estado | O que o usuário vê |
| --- | --- |
| Carregando | Análise da ação: "Analisando {ticker}…" com o que está sendo buscado; o veredito aparece em até 4 segundos e o resumo de IA vem depois |
| Dados parcialmente faltantes | O veredito com um aviso de "menos detalhes" e a lista do que falta (01 §5) |
| Fonte indisponível | Os últimos números salvos com a data, ou um erro claro e tentar de novo |
| Vazio | Membro novo: lista, carteira e alertas vazios, com uma ação cada ("Adicione sua primeira ação") |
| Não encontrado | Código desconhecido: sugestões da busca |

### Telas de erro de página inteira

Quando uma página inteira não pode ser exibida, uma tela de erro ocupa o lugar dela, dentro do cabeçalho e do rodapé de sempre (Figma 01, seção ④ Errors; feita no #30, claro e escuro). Cada uma diz o que aconteceu e o que fazer em seguida; o erro bruto nunca aparece. As oito usam um único componente (`ErrorScreen`), com uma variante por caso.

| Caso | Título | Botões |
| --- | --- | --- |
| 404 Não encontrada | Esta página não existe | Ir para o início |
| 401 Sem login | Entre para ver esta página | Entrar (quando houver contas), Ir para o início |
| 403 Sem acesso | Você não tem acesso a esta página | Ir para o início |
| 429 Pedidos demais | Muitos pedidos de uma vez | Tentar de novo, Ir para o início |
| 500 Erro no servidor | Algo deu errado do nosso lado (com o ID do erro) | Tentar de novo, Ir para o início |
| 503 Manutenção | Estamos atualizando o KabuCheck | Tentar de novo |
| 504 Tempo esgotado | Esta página demorou demais para carregar | Tentar de novo, Ir para o início |
| Offline | Você está offline; a página carrega de novo sozinha quando a conexão voltar | Tentar de novo |

Qual aparece: uma URL desconhecida mostra 404; qualquer outro erro que pare uma página mostra offline quando o navegador está sem conexão, senão o caso do status HTTP que o erro traz (401, 403, 404, 429, 503, 504), um tempo esgotado pelo nome, e nos demais casos 500. Erros no servidor chegam ao navegador sem detalhes, por isso mostram 500 com o ID do erro. Uma análise de ação que falha mantém os próprios estados abaixo da busca (Início, #23).

## 5. Diferenças em relação ao app atual

Mudanças que os designs devem incluir; o código acompanha depois que os designs forem aprovados.

1. A análise da ação ganha URL própria (`/stock/{ticker}`); hoje ela substitui o conteúdo da tela inicial.
2. A navegação passa para um único cabeçalho; hoje a tela inicial tem uma linha de links e as outras telas não têm nenhum.
3. As três notas e "o que impede COMPRAR" (blocos 3 e 4 da Análise da ação) já estão no motor, mas ainda não aparecem (desligados até o responsável aprovar o novo modelo de veredito).
4. Os 6 critérios do Japão são calculados, mas não aparecem em lugar nenhum hoje.
5. Alertas e regras saem da tela da carteira para a Alertas e a Regras de investimento.
6. A lista de acompanhamento ganha tela própria e passa a ser salva por membro, não no navegador.

## 6. Decisões e pendências

Decidido em 2026-12-11:

- O simulador de resultado faz parte da fase 1.
- O histórico contra o TOPIX é público: qualquer pessoa vê como os vereditos COMPRAR passados se saíram contra o TOPIX.
- O cadastro exige aceitar os termos de uso e a política de privacidade.

Ainda em aberto, acompanhado nas [GitHub Issues](https://github.com/yanocv/stock-verdict/issues?q=label%3Arequirements):

1. A orientação por posição da fase 3 (manter, aumentar, reduzir, sair) muda a Carteira; a coluna fica reservada até ser desenhada no motor.
2. Celular: as abas da Análise da ação viram uma página com rolagem e links de seção, ou continuam como abas.
3. O wireframe anterior (dezembro de 2026) é substituído pelo design no Figma (05 Design).
