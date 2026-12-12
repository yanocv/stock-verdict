# Design

| Item | Valor |
| --- | --- |
| Documento | 05 Design |
| Versão | 1.0 |
| Atualizado | 2026-12-12 |
| Responsável | Hayato Yano (PM) |
| Original | Tradução da [versão em inglês v1.0](../05-design.md) |
| Baseado em | [01 Definição de Requisitos](./01-requirements.md), [04 Transição de Telas](./04-screen-transitions.md) |

O design detalhado de todas as telas do KabuCheck, feito no Figma. Os desenvolvedores constroem a partir dele, tela por tela, na ordem da seção 4.

<a class="demo-open" href="https://www.figma.com/design/IXTsSLYcYgY8vC7BAqTlh6" target="_blank" rel="noopener">Abrir o design no Figma ↗</a>

::: tip Como ler o arquivo
Cada tela é uma linha. Os estados vão da esquerda para a direita na ordem em que o usuário os encontra (vazio → digitando → erro → sucesso). A próxima tela do fluxo fica na linha de baixo. Cada quadro tem uma legenda: o que o abre e para onde vai depois.
:::

## 1. Páginas do arquivo

| Página | Conteúdo |
| --- | --- |
| 00 Common | Fundamentos (cores, tipografia, espaçamento), Peças (componentes), Regras de comportamento, Índice de telas |
| 01 Open to everyone | Início, Análise da ação, Screener, Como funciona, Simulador, Histórico, Termos e privacidade, páginas de erro, celular |
| 02 Members | Cadastro e login (e-mail e Google), e-mails, Minha página, Lista, Carteira, Alertas, Regras de investimento, Histórico de vereditos, Configurações de análise, Conta, celular |

## 2. Fundamentos

Cores, estilos de texto, espaçamento e cantos são variáveis e estilos do Figma. No código, cada uma corresponde a uma variável do tema em `src/app/globals.css`, por exemplo `color/bg/primary` → `--primary` e `color/verdict/buy` → `--buy`.

| Token | Valor | Uso |
| --- | --- | --- |
| Primária | `#1D4ED8` | Botões principais, links, itens selecionados |
| Texto | `#111827` / `#4B5563` | Texto / texto secundário |
| Fundo e bordas | `#F6F7F9` / `#E4E7EC` | Fundo da página / bordas dos cartões |
| Alta e queda | `#047857` / `#B91C1C` | Alta, critério atendido / queda, erros |
| COMPRAR | `#D1FAE5` com `#065F46` | Selo do veredito |
| AGUARDAR | `#FEF3C7` com `#92400E` | Selo do veredito |
| EVITAR | `#FEE2E2` com `#991B1B` | Selo do veredito |

- **Tipografia:** Inter para texto latino, Noto Sans JP para japonês. Título 24, subtítulo 18, texto 14, legenda 12. Números com algarismos tabulares.
- **Layout:** no computador os quadros têm 1440 de largura e usam toda a largura com 32 px nas laterais; no celular, 390 de largura e 16 px; a troca acontece em 768 px.

## 3. Componentes

Todas as telas são feitas só com estas peças. Cada peça corresponde a um componente shadcn (`src/components/ui`) ou a um componente compartilhado (`src/components/common`).

| Grupo | Peças |
| --- | --- |
| Botões | Button (Primary, Secondary, Ghost, Danger; tamanhos L, M, S; normal, hover, desativado, carregando), botão de ícone, link de texto, botão do Google |
| Entradas | Input, Field (rótulo + campo + ajuda ou erro), Select, Menu, Menu item |
| Escolhas | Checkbox, rádio, interruptor, controle segmentado, slider |
| Status | Selo do veredito, tag, variação, avatar, dica, esqueleto, barra de progresso, selo de dados (salvos, exemplo, suas configurações) |
| Mensagens | Alerta (informação, sucesso, aviso, erro), toast, diálogo, sobreposição, estado vazio, estado de erro |
| Navegação | Cabeçalho (sem login, membro), cabeçalho do celular, rodapé, abas, paginação, item do menu lateral, logo |
| Dados | Cartão, bloco numérico, linha de item e valor, linha de critério, célula de tabela, barra de preço e valor, linha de nota, passo |

Os ícones são do Lucide, o mesmo conjunto do app, em 16 px.

## 4. Telas, na ordem de construção

| Ordem | Tela | Quem | Estados desenhados |
| --- | --- | --- | --- |
| 1 | Início | Todos | Normal, sugestões ao digitar, entrada inválida, analisando |
| 2 | Análise da ação | Todos | Carregando; COMPRAR, AGUARDAR, EVITAR; dados insuficientes, não encontrada, dados ao vivo fora do ar, resumo da IA falhou; as quatro abas; lista, adicionar posição e adicionar alerta com seus resultados; visão do membro; ação dos EUA |
| 3 | Screener | Todos | Varredura salva, varrendo, filtro, sem resultados, falha parcial, escolha de lista do membro |
| 4 | Como funciona | Todos | Simples, com fórmulas |
| 5 | Simulador | Todos | Vazio, erro, resultado |
| 6 | Histórico | Todos | Em formação, com resultados |
| 7 | Termos e privacidade | Todos | Termos de uso, política de privacidade |
| 8 | Cadastro | Sem login | Vazio, erros, e-mail já cadastrado, enviando, verifique seu e-mail, confirmado; com Google |
| 9 | Login | Sem login | Vazio, formato errado, senha errada, bloqueado, entrando, depois da redefinição; com Google |
| 10 | Redefinir senha | Sem login | Pedido, erro, enviado, nova senha, erros, link expirado; três e-mails |
| 11 | Minha página | Membro | Primeira visita, com dados, menu da conta, saiu |
| 12 | Lista | Membro | Vazia, lista, removida com desfazer, adicionar ação |
| 13 | Carteira | Membro | Vazia, posições, registrar venda, excluir, excluída com desfazer, editar posição |
| 14 | Alertas | Membro | Vazio, ativos, editar, atingidos |
| 15 | Regras de investimento | Membro | Normal, alterado, erro, sair sem salvar, salvo |
| 16 | Histórico de vereditos | Membro | Vazio, lista |
| 17 | Configurações de análise | Membro | Normal, alterado com prévia, erro, salvo, suas fórmulas, erro na fórmula |
| 18 | Conta | Membro | Normal, erros de senha, excluir conta, excluída |

Além disso, oito erros de página inteira (404, 401, 403, 429, 500, 503, 504, offline) e oito telas de celular.

## 5. Regras de comportamento

Um quadro mostra um só momento; estas regras cobrem o resto. A lista completa está na página 00 Common.

- **Erros de entrada:** em vermelho abaixo do campo. O formato é verificado ao sair do campo, campos vazios ao enviar, e o foco vai para o primeiro erro.
- **Erros do servidor:** no topo do cartão antes do login, como toast vermelho depois do login. Um cartão com falha nunca quebra o resto da página.
- **Carregamento:** uma barra fina abaixo do cabeçalho e esqueletos no conteúdo. O cabeçalho nunca recarrega.
- **Toasts:** canto inferior esquerdo, fecham após 4 segundos. Erros ficam até serem fechados. Exclusões oferecem Desfazer por 6 segundos.
- **Números:** ¥1,291 e $231.40, porcentagem com uma casa decimal, + em verde e − em vermelho, datas como AAAA-MM-DD.
- **Vereditos** sempre mostram a palavra, nunca só a cor. Dados salvos sempre aparecem como salvos.
- **Alertas** descrevem a regra do próprio membro ("Seu trailing stop de 10% foi atingido"), nunca "venda agora".

## 6. Não desenhado de propósito

- **Cópias em japonês e português de cada quadro:** os textos vêm dos arquivos de tradução. O português é o mais longo e foi usado para conferir que as telas principais cabem.
- **Versões de celular de todas as telas:** seguem os quadros de celular e as regras de layout.
- **Estados de hover e foco em todas as telas:** vêm dos componentes.
- **A janela de login do próprio Google:** é uma página do Google.
