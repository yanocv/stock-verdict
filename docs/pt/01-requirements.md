# Definição de Requisitos

| Item | Valor |
| --- | --- |
| Documento | 01 Definição de Requisitos |
| Versão | 1.0 |
| Atualizado | 2026-12-10 |
| Responsável | Hayato Yano (PM) |
| Original | Tradução da [versão em inglês v1.0](../01-requirements.md) |

## 1. Visão geral

O KabuCheck é um serviço web que dá ao investidor individual um veredito claro e explicado sobre ações dos EUA e do Japão: COMPRAR, AGUARDAR ou EVITAR, com nota, valor justo estimado, preço de compra e níveis de saída.

### 1-1. Objetivo

- Oferecer ao investidor individual um método consistente, de nível profissional, para decidir compras e vendas.
- Explicar cada veredito em linguagem simples, para que o usuário entenda os motivos e não só o resultado.
- Ajudar o usuário a acompanhar suas ações ao longo do tempo: lista de acompanhamento, posições, alertas e suas próprias regras de investimento.

### 1-2. Contexto

| Problema atual | O que o KabuCheck oferece |
| --- | --- |
| Decisões baseadas em intuição, dicas de redes sociais ou artigos desatualizados | Um único método aplicado a todas as ações |
| Ferramentas profissionais (equipes de analistas, terminais de dados) estão fora do alcance de pessoas físicas | Análise de nível profissional em segundos |
| As notas de outros apps são caixas-pretas | Cada nota mostra seus motivos |
| Ações que parecem baratas muitas vezes são baratas por um motivo | A qualidade do negócio é verificada antes do preço; estar barata não basta para COMPRAR |
| A maioria das ferramentas só tem inglês | Inglês, japonês e português |

### 1-3. Público-alvo

- Investidores individuais em ações japonesas (Bolsa de Tóquio) e americanas.
- Estilo de investimento: crescimento a preço razoável (GARP). Compram negócios de qualidade abaixo do valor real e mantêm por 6 a 24 meses.
- Não se destina a day trade.

## 2. Perfis de usuário

O KabuCheck tem dois tipos de usuário: quem não fez login e os membros. A análise de ações é aberta a todos. Membros têm um espaço pessoal: seus próprios dados, configurações e fórmulas, que nenhum outro usuário pode ver ou alterar.

| Perfil | Descrição | Pode usar |
| --- | --- | --- |
| Sem login | Quem usa o KabuCheck sem conta, ou antes de fazer login | Análise de ações, panorama do mercado e screener, com as configurações padrão |
| Membro | Usuário cadastrado e logado | Tudo o que é aberto a todos, mais Minha página, lista de acompanhamento, carteira, alertas, regras de investimento, histórico de vereditos, configurações de análise e da conta |

## 3. Requisitos funcionais

Os requisitos estão agrupados por área. Cada um tem um ID, usado nos documentos de design e nos tickets, e a fase de lançamento a que pertence (seção 7).

### 3-1. Conta

| ID | Requisito | Perfil | Fase |
| --- | --- | --- | --- |
| F-ACC-01 | O usuário pode se cadastrar com e-mail e senha ou com uma conta Google | Sem login | 2 |
| F-ACC-02 | O usuário confirma o e-mail antes do primeiro login | Sem login | 2 |
| F-ACC-03 | O usuário pode fazer login e logout | Todos | 2 |
| F-ACC-04 | O usuário pode redefinir a senha esquecida por e-mail | Sem login | 2 |
| F-ACC-05 | O membro pode alterar perfil, e-mail, senha e idioma | Membro | 2 |
| F-ACC-06 | O membro pode excluir a conta e todos os seus dados | Membro | 2 |

### 3-2. Minha página

| ID | Requisito | Perfil | Fase |
| --- | --- | --- | --- |
| F-MYP-01 | Após o login, o membro vai para Minha página | Membro | 2 |
| F-MYP-02 | Minha página mostra um resumo da carteira: valor total, resultado e o veredito de cada posição | Membro | 2 |
| F-MYP-03 | Minha página lista as ações da lista cujo veredito mudou desde a última visita | Membro | 2 |
| F-MYP-04 | Minha página mostra os alertas disparados e as próximas datas de resultados das ações acompanhadas | Membro | 2 |
| F-MYP-05 | Minha página mostra as ações analisadas recentemente | Membro | 2 |

### 3-3. Análise da ação

| ID | Requisito | Perfil | Fase |
| --- | --- | --- | --- |
| F-CHK-01 | O usuário pode buscar por código ou nome da empresa, com sugestões durante a digitação | Todos | 1 |
| F-CHK-02 | O sistema mostra um veredito (COMPRAR, AGUARDAR ou EVITAR), uma nota de 0 a 10 e um nível de confiança | Todos | 1 |
| F-CHK-03 | O sistema mostra os motivos do veredito em linguagem simples, positivos e negativos | Todos | 1 |
| F-CHK-04 | O sistema mostra o valor justo estimado, um preço de compra sugerido e níveis de saída | Todos | 1 |
| F-CHK-05 | O sistema mostra como três estilos de investimento (Buffett, Graham, Lynch) avaliam a ação | Todos | 1 |
| F-CHK-06 | O sistema mostra o gráfico de preços, os demonstrativos financeiros, notícias e próximos eventos | Todos | 1 |
| F-CHK-07 | O sistema explica como cada nota é calculada | Todos | 1 |
| F-CHK-08 | O sistema mostra um resumo escrito por IA no idioma do usuário | Todos | 1 |
| F-CHK-09 | O sistema avisa quando faltam dados, a confiança é baixa ou o preço está caindo forte | Todos | 1 |
| F-CHK-10 | O membro vê avisos quando uma ação viola uma de suas regras de investimento | Membro | 2 |

### 3-4. Panorama do mercado

| ID | Requisito | Perfil | Fase |
| --- | --- | --- | --- |
| F-MKT-01 | O sistema mostra os principais índices (Nikkei 225, TOPIX, S&P 500, Nasdaq), a volatilidade e o USD/JPY | Todos | 1 |
| F-MKT-02 | O sistema mostra a condição do mercado (favorável, neutra, desfavorável) e como ela afeta os vereditos | Todos | 1 |

### 3-5. Screener

| ID | Requisito | Perfil | Fase |
| --- | --- | --- | --- |
| F-SCR-01 | O usuário pode analisar de uma vez uma lista de ações líquidas do Nikkei 225, com COMPRAR no topo | Todos | 1 |
| F-SCR-02 | O membro pode analisar a própria lista de acompanhamento | Membro | 2 |
| F-SCR-03 | O membro pode editar a lista de ações do seu screener | Membro | 2 |

### 3-6. Lista de acompanhamento e carteira

| ID | Requisito | Perfil | Fase |
| --- | --- | --- | --- |
| F-WAT-01 | O membro pode adicionar e remover ações da lista e ver o veredito atual de cada uma | Membro | 2 |
| F-POR-01 | O membro pode registrar posições (preço de compra, quantidade, data) e editá-las ou excluí-las | Membro | 2 |
| F-POR-02 | O sistema mostra o resultado e o veredito atual de cada posição | Membro | 2 |

### 3-7. Alertas

| ID | Requisito | Perfil | Fase |
| --- | --- | --- | --- |
| F-ALT-01 | O membro pode criar alertas de preço (acima ou abaixo de um nível), mudança de veredito e data de resultados | Membro | 2 |
| F-ALT-02 | O membro pode ver, editar e excluir todos os seus alertas em um só lugar | Membro | 2 |
| F-ALT-03 | Os alertas disparados aparecem no app | Membro | 2 |
| F-ALT-04 | Os alertas disparados também são enviados por e-mail | Membro | 3 |

### 3-8. Configurações de análise

Cada membro pode ajustar como o KabuCheck avalia as ações. Quem não fez login e os novos membros usam as configurações padrão definidas na Lista de Regras de Especificação.

| ID | Requisito | Perfil | Fase |
| --- | --- | --- | --- |
| F-SET-01 | O membro pode alterar o peso de cada dimensão da nota (valuation, finanças, saúde, técnica, macro, notícias) | Membro | 2 |
| F-SET-02 | O membro pode alterar os limites do veredito e os valores dos critérios, por exemplo a nota para COMPRAR ou a margem de segurança mínima | Membro | 2 |
| F-SET-03 | O membro pode criar fórmulas próprias com as métricas disponíveis e incluí-las na nota | Membro | 2 |
| F-SET-04 | O membro pode ver, antes de salvar, como uma mudança afeta o veredito de uma ação escolhida | Membro | 2 |
| F-SET-05 | O membro pode restaurar o padrão de uma configuração ou de todas | Membro | 2 |
| F-SET-06 | Cada veredito mostra quais configurações diferem do padrão | Membro | 2 |

### 3-9. Regras de investimento e histórico

| ID | Requisito | Perfil | Fase |
| --- | --- | --- | --- |
| F-RUL-01 | O membro pode definir regras próprias, por exemplo o tamanho máximo de uma posição ou a margem de segurança mínima | Membro | 2 |
| F-HIS-01 | O sistema guarda os vereditos passados de cada membro com data, preço e configurações usadas, para revisão posterior | Membro | 2 |

### 3-10. Ferramentas, transparência e aspectos legais

| ID | Requisito | Perfil | Fase |
| --- | --- | --- | --- |
| F-SIM-01 | O usuário pode simular uma operação em ienes: quantidade, preço de compra e venda, dividendos, taxas, NISA ou conta tributável e, para ações dos EUA, o câmbio; o resultado mostra impostos e o preço de equilíbrio | Todos | 1 |
| F-TRK-01 | Qualquer pessoa pode ver como os vereditos COMPRAR passados se saíram contra o TOPIX, julgados por regras fixadas antes | Todos | 3 |
| F-LEG-01 | O usuário pode ler os termos de uso e a política de privacidade, e precisa aceitá-los ao se cadastrar | Todos | 2 |

## 4. Dados gerenciados

Os dados dos membros ficam no servidor, ligados à conta, e estão disponíveis em qualquer dispositivo. Os dados de mercado vêm de fontes externas e ficam em cache no servidor.

| Dado | Conteúdo | Dono |
| --- | --- | --- |
| Usuário | Nome, e-mail, forma de login, idioma | Membro |
| Configurações de análise | Pesos, limites, valores dos critérios, fórmulas próprias, lista do screener | Membro |
| Lista de acompanhamento | Ações acompanhadas | Membro |
| Posição | Ação, preço de compra, quantidade, data de compra | Membro |
| Alerta | Ação, condição, status, data do disparo | Membro |
| Regra de investimento | Tipo de regra e limite | Membro |
| Histórico de vereditos | Ação, veredito, nota, preço, data, configurações usadas | Membro |
| Cadastro de ações | Código, nome da empresa, mercado, setor | Sistema |
| Configurações padrão | Pesos, limites, critérios e fórmulas padrão | Sistema |
| Dados de mercado | Preços, demonstrativos, consenso de analistas, notícias, eventos | Fontes externas (cache) |
| Resultado da análise | Notas, veredito, valor justo, motivos | Sistema (calculado com as configurações do membro) |

Fontes externas: Yahoo Finance (preços, finanças, notícias, eventos) e EDINET, o sistema de divulgação da Agência de Serviços Financeiros do Japão (relatórios anuais japoneses). Os resumos de IA são gerados com a Claude API.

## 5. Requisitos não funcionais

| Área | Requisito |
| --- | --- |
| Desempenho | O veredito aparece em até 4 segundos. O resumo de IA carrega depois e nunca atrasa o veredito |
| Confiabilidade | Se uma fonte de dados falhar, o veredito ainda aparece, com menos detalhes e um aviso claro. Dados faltantes reduzem a confiança |
| Atualidade dos dados | Os preços são os do momento de cada análise. Os relatórios são obtidos uma vez e atualizados quando há novos |
| Idiomas | Todas as telas, mensagens e resumos de IA em inglês, japonês e português |
| Dispositivos | Navegadores de computador e celular, com layout para ambos |
| Acessibilidade | Os vereditos aparecem em texto, não só em cor. Todas as funções podem ser usadas pelo teclado |
| Explicabilidade | Toda nota pode ser rastreada até seus dados e limites |
| Qualidade | Testes e verificações automáticos rodam a cada mudança de código, antes do lançamento |
| Disponibilidade | Meta de 99% de disponibilidade mensal, exceto manutenções anunciadas |

## 6. Segurança

| Área | Requisito |
| --- | --- |
| Autenticação | Senhas são guardadas com hash. O login com Google usa OAuth. A sessão expira após um período sem uso |
| Autorização | O membro só vê e altera os próprios dados e configurações |
| Segredos | Chaves de API e credenciais ficam só no servidor, nunca no navegador nem no repositório de código |
| Proteção de dados | Todo o tráfego usa HTTPS. Os dados pessoais são apagados quando o membro exclui a conta |
| Prevenção de abuso | Tentativas de login e pedidos de análise têm limite de frequência |
| Aviso legal | Todas as telas informam que o KabuCheck fornece informações, não recomendações de investimento |

## 7. Fases de lançamento

O serviço é lançado em quatro fases. Cada fase funciona sozinha e se apoia na anterior.

| Fase | Nome | Conteúdo |
| --- | --- | --- |
| 1 | Análise básica | Análise da ação, panorama do mercado, screener do Nikkei, simulador de resultado, resumo de IA, três idiomas, layouts para computador e celular |
| 2 | Contas e recursos pessoais | Cadastro e login, Minha página, lista de acompanhamento, carteira, alertas no app, regras de investimento, histórico de vereditos, configurações de análise |
| 3 | Análise avançada | Alertas por e-mail, detecção de "já está no preço", sinais de alerta antecipado, orientação sobre posições (manter, aumentar, reduzir, sair), verificação de 10 anos da solidez do negócio, desempenho comparado ao TOPIX |
| 4 | App para celular | Apps nativos para iOS e Android com notificações push |

## 8. Fora do escopo

- Compra ou venda de ações e qualquer integração com corretoras.
- Recomendação de investimento personalizada. Os vereditos descrevem dados e não mandam o usuário negociar.
- Mercados além do Japão e dos EUA.
- Preços em tempo real e sinais de negociação intradiária.
- Planos pagos e cobrança.

## 9. Documentos relacionados

Este documento define o que o serviço deve fazer. Os documentos abaixo definem como, e são a base do desenvolvimento.

| # | Documento | Conteúdo |
| --- | --- | --- |
| 02 | [Stack Tecnológica](./02-tech-stack.md) | Tecnologias usadas e o motivo de cada uma |
| 03 | [Fluxo de Negócio](./03-business-flow.md) | Como o usuário vai de encontrar uma ação a decidir, manter e revisar |
| 04 | [Transição de Telas](./04-screen-transitions.md) | Lista de telas, transições e wireframes |
| 05 | Design | Cores, tipografia, componentes e telas |
| 06 | Lista de Regras de Especificação | Todas as regras com ID: critérios do veredito, alertas, configurações |
| 07 | Regras de Cálculo | Notas, pesos, limites e fórmulas, com os mesmos IDs |
| 08 | Diagrama ER | Entidades e relacionamentos |
| 09 | Definição de Tabelas | Colunas, tipos e chaves de cada tabela |
| 10 | Lista de Campos | Cada campo de cada tela: tipo, limites, obrigatoriedade |
| 11 | Especificação da API | Endpoints internos e fontes de dados externas |
| 12 | Lista de Tratamento de Erros | Casos de erro, mensagens exibidas e comportamento do sistema |

## 10. Pendências

Pendências e decisões são acompanhadas nas [GitHub Issues](https://github.com/yanocv/stock-verdict/issues?q=label%3Arequirements) com o rótulo `requirements`.
