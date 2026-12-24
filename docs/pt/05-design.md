# Design

| Item | Valor |
| --- | --- |
| Documento | 05 Design |
| Versão | 1.1 |
| Atualizado | 2026-12-25 |
| Responsável | Hayato Yano (PM) |
| Original | Tradução da [versão em inglês v1.1](../05-design.md) |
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
| 01 Open to everyone | Início, Análise da ação, Screener, Como funciona, Simulador, Histórico, Termos e privacidade, páginas de erro, celular; a seção ⑥ traz o layout largo de Início, Análise da ação, Screener, Histórico e Simulador, claro e escuro (2026-12-13) |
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
- **Layout:** no computador os quadros têm 1440 de largura com 32 px nas laterais; em telas maiores o conteúdo cresce até 1.680 px e depois fica centralizado. Análise da ação, Screener e Histórico usam uma coluna principal e um painel lateral que fica visível ao rolar (440, 400 e 420 px); abaixo de 1.024 px o painel vai para cima. No celular, 390 de largura e 16 px; a troca acontece em 768 px.
- **Modo escuro:** cada variável de cor tem um valor escuro na coleção "KabuCheck Dark", com os mesmos nomes. O plano gratuito do Figma permite um modo por coleção, por isso o escuro fica numa coleção própria em vez de um segundo modo; no código é um bloco `.dark` no `globals.css`. Um botão ao lado de EN / JA / PT no cabeçalho abre um menu **Claro / Escuro / Sistema** (#45, 2026-12-25); o botão mostra o ícone da escolha (sol, lua, tela) e é lido como "Tema: Sistema". No menu do celular há uma chave de três opções, abaixo da troca de idioma. **O padrão é Sistema** (dono, 2026-12-14) e segue a configuração clara / escura do dispositivo, também quando ela muda com a página aberta. Claro ou Escuro escolhido fica salvo no navegador e vale mais que o dispositivo; escolher Sistema apaga essa escolha. Um pequeno script no `<head>` aplica a escolha antes de a página aparecer, então o tema errado nunca pisca. Os componentes usam só os tokens (sem classes `dark:`), por isso gráficos, minigráficos, barras e os selos de veredito também mudam (#35, 2026-12-14).

Cada variável do Figma e sua variável CSS (classe Tailwind = o nome sem `--`, por exemplo `bg-primary`, `text-up`, `h-control-m`, `shadow-card`, `text-body`):

| Variável do Figma | Variável CSS |
| --- | --- |
| `color/bg/page` · `surface` · `subtle` · `hover` · `disabled` | `--background` · `--card` (`--popover`) · `--subtle` (`--muted`, `--secondary`) · `--hover` · `--disabled` |
| `color/bg/primary` · `primary-hover` · `danger` · `inverse` | `--primary` · `--primary-hover` · `--destructive` · `--inverse` |
| `color/bg/skeleton` · `changed` | `--skeleton` · `--changed` |
| `color/bg/info` · `success` · `warning` · `error` | `--info` · `--success` · `--warning-bg` · `--error` |
| `color/text/default` · `muted` · `subtle` · `placeholder` | `--foreground` · `--muted-foreground` · `--subtle-foreground` · `--placeholder` |
| `color/text/on-primary` · `link` · `up` · `down` · `warning` | `--primary-foreground` · `--link` · `--up` · `--down` · `--warning` |
| `color/text/on-info` · `on-success` · `on-warning` · `on-error` | `--info-foreground` · `--success-foreground` · `--warning-foreground` · `--error-foreground` |
| `color/border/default` · `strong` · `focus` · `focus-ring` · `error` | `--border` · `--border-strong` (`--input`) · `--ring` · `--focus-ring` · `--border-error` |
| `color/border/info` · `success` · `warning` · `error-soft` | `--info-border` · `--success-border` · `--warning-border` · `--error-border` |
| `color/verdict/buy` · `wait` · `avoid` (fundo / texto) | `--buy` / `--buy-foreground` · `--wait` / `--wait-foreground` · `--avoid` / `--avoid-foreground` |
| `color/chart/range` · `accent` | `--chart-range` · `--chart-accent` |
| linhas do gráfico de preço (sem variável no Figma ainda; 2026-12-13) | `--chart-price` (= text/link), `--chart-price-fill` (= bg/info), `--chart-sma50` âmbar, `--chart-sma200` (= text/placeholder), `--chart-fair` (= text/up) |
| barra de pontuação, faixa do meio (sem variável no Figma ainda; 2026-12-13) | `--score-fair` âmbar (pontuação do screener 4–7; 7+ usa `--up`, abaixo de 4 `--down`) |
| `radius/sm` · `md` · `lg` · `xl` · `full` | `--radius-sm` 6 · `--radius-md` 8 · `--radius-lg` 12 · `--radius-xl` 14 · `rounded-full` |
| `size/control-l` · `control-m` · `control-s` · `input` | `--spacing-control-l` 44 · `--spacing-control-m` 36 · `--spacing-control-s` 32 · `--spacing-input` 40 |
| `size/header` · `page-padding` (celular 56 / 16) | `--size-header` (`--spacing-header`, `-mobile`) · `--size-page-padding` (`--spacing-page`, `-mobile`) |
| Efeitos Card · Popover · Dialog · Focus ring | `--shadow-card` · `--shadow-popover` · `--shadow-dialog` · 3 px `--focus-ring` em `:focus-visible` |
| Texto Display · Score · Title · Heading · Subheading | `--text-display` · `--text-score` · `--text-title` · `--text-heading` · `--text-subheading` |
| Texto Body · Note · Caption · Label | `--text-body` · `--text-note` · `--text-caption` · `--text-label` (tamanho, altura da linha, espaçamento e peso juntos) |

Valores claros e escuros (#35, 2026-12-14). Toda cor de texto chega a 4,5:1 nos fundos onde é usada, exceto o placeholder (3,7:1 num cartão; o WCAG não conta placeholders). No escuro o botão principal fica mais claro no hover (#60A5FA), e o texto escuro mantém 6,9:1:

| Variável do Figma | Claro | Escuro |
| --- | --- | --- |
| `color/bg/page` · `surface` · `subtle` · `hover` | #F6F7F9 · #FFFFFF · #F1F3F6 · #F9FAFB | #0B0F17 · #131A26 · #182030 · #1A2230 |
| `color/bg/primary` · `primary-hover` · `danger` · `disabled` · `skeleton` | #1D4ED8 · #1E40AF · #B91C1C · #E5E7EB · #EEF0F3 | #3B82F6 · #60A5FA · #DC2626 · #273041 · #1E2633 |
| `color/bg/info` · `success` · `warning` · `error` | #EEF2FF · #ECFDF5 · #FFFBEB · #FEF2F2 | #1B2A4D · #0E2A22 · #2A2211 · #2A1719 |
| `color/text/default` · `muted` · `subtle` · `placeholder` | #111827 · #4B5563 · #6B7280 · #9CA3AF | #E6E8EC · #A3ABB8 · #8A93A3 · #6B7484 |
| `color/text/link` · `up` · `down` · `warning` | #1D4ED8 · #047857 · #B91C1C · #B45309 | #60A5FA · #34D399 · #F87171 · #FBBF24 |
| `color/border/default` · `strong` | #E4E7EC · #D0D5DD | #263042 · #334155 |
| `color/verdict/buy` · `wait` · `avoid` (fill / text) | #D1FAE5/#065F46 · #FEF3C7/#92400E · #FEE2E2/#991B1B | #0F3A2D/#6EE7B7 · #3A2C0C/#FCD34D · #3D1717/#FCA5A5 |
| `text/on-primary` · `bg/inverse` (toasts) · `border/focus` · `focus-ring` — derivados: branco no azul escuro dá só 3,7:1, por isso os mockups usam texto escuro | #FFFFFF · #111827 · #1D4ED8 · #DBEAFE | #131A26 · #E6E8EC · #60A5FA · #1E3A8A |
| `border/info` · `success` · `warning` · `error-soft` — derivados (warning do mockup) | #C7D2FE · #A7F3D0 · #FDE68A · #FECACA | #2B3F6E · #1F5A45 · #5A4614 · #5A2326 |
| `text/on-info` · `on-success` · `on-warning` · `on-error` — derivados | #1E3A8A · #065F46 · #78350F · #7F1D1D | #AFC4FF · #A7F3D0 · #FDE68A · #FECACA |
| gráfico de preço: preço · preenchimento · 200 dias · valor justo · 50 dias | #1D4ED8 · #EEF2FF · #9CA3AF · #047857 · #F59E0B | #3B82F6 · #142031 · #6B7484 · #34D399 · #F59E0B |

Valores derivados não têm variável na coleção do Figma; vêm dos mockups escuros ou foram escolhidos pelo contraste, e estão comentados no `globals.css`. As barras das partes da nota (Por que este veredito) usam `--chart-1` … `--chart-6`, tom 500 no claro e 400 no escuro. O fundo atrás de diálogos e do menu usa `--overlay`.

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
