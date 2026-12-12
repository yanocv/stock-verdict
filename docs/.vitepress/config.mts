import { defineConfig, type DefaultTheme } from 'vitepress'
import { withMermaid } from 'vitepress-plugin-mermaid'

// Docs site: https://yanocv.github.io/stock-verdict/
// Build: npm run docs:build → docs/.vitepress/dist (deployed by .github/workflows/docs.yml)
// Languages: English (root, source of truth), Japanese (/ja/), Portuguese (/pt/).
// Translations are made from the English page when it is approved; each says which English version it follows.

const GITHUB = 'https://github.com/yanocv/stock-verdict'

const sidebarEn: DefaultTheme.SidebarItem[] = [
  {
    text: 'Product',
    items: [
      { text: 'Requirements', link: '/01-requirements' },
      { text: 'Business Flow', link: '/03-business-flow' },
      { text: 'How the verdict works', link: '/verdict-engine' },
    ],
  },
  {
    text: 'Design',
    items: [
      { text: 'Screen Transitions', link: '/04-screen-transitions' },
      { text: 'Design (Figma)', link: '/05-design' },
    ],
  },
  { text: 'Engineering', items: [{ text: 'Tech Stack', link: '/02-tech-stack' }] },
  {
    text: 'Project',
    items: [
      { text: 'Roadmap', link: '/project/roadmap' },
      { text: 'Decisions', link: '/project/decisions' },
      { text: 'How we work', link: '/project/how-we-work' },
    ],
  },
  { text: 'Try it', items: [{ text: 'Live demo', link: '/demo' }] },
  // Add sections as documents are approved:
  // Verdict engine: 06 Specification Rules, 07 Calculation Rules
  // Engineering: 02 Tech Stack, 08 ER Diagram, 09 Table Definitions,
  //              10 Field List, 11 API Specification, 12 Error Handling
]

const sidebarJa: DefaultTheme.SidebarItem[] = [
  {
    text: 'プロダクト',
    items: [
      { text: '要件定義書', link: '/ja/01-requirements' },
      { text: '業務フロー図', link: '/ja/03-business-flow' },
      { text: '判定のしくみ', link: '/ja/verdict-engine' },
    ],
  },
  {
    text: 'デザイン',
    items: [
      { text: '画面遷移図', link: '/ja/04-screen-transitions' },
      { text: 'デザイン（Figma）', link: '/ja/05-design' },
    ],
  },
  { text: '技術', items: [{ text: '技術選定書', link: '/ja/02-tech-stack' }] },
  {
    text: 'プロジェクト',
    items: [
      { text: 'ロードマップ', link: '/ja/project/roadmap' },
      { text: '意思決定の記録', link: '/ja/project/decisions' },
      { text: '開発の進め方', link: '/ja/project/how-we-work' },
    ],
  },
  { text: '試す', items: [{ text: 'ライブデモ', link: '/ja/demo' }] },
]

const sidebarPt: DefaultTheme.SidebarItem[] = [
  {
    text: 'Produto',
    items: [
      { text: 'Definição de Requisitos', link: '/pt/01-requirements' },
      { text: 'Fluxo de Negócio', link: '/pt/03-business-flow' },
      { text: 'Como funciona o veredito', link: '/pt/verdict-engine' },
    ],
  },
  {
    text: 'Design',
    items: [
      { text: 'Transição de Telas', link: '/pt/04-screen-transitions' },
      { text: 'Design (Figma)', link: '/pt/05-design' },
    ],
  },
  { text: 'Engenharia', items: [{ text: 'Stack Tecnológica', link: '/pt/02-tech-stack' }] },
  {
    text: 'Projeto',
    items: [
      { text: 'Roadmap', link: '/pt/project/roadmap' },
      { text: 'Decisões', link: '/pt/project/decisions' },
      { text: 'Como trabalhamos', link: '/pt/project/how-we-work' },
    ],
  },
  { text: 'Experimente', items: [{ text: 'Demo ao vivo', link: '/pt/demo' }] },
]

export default withMermaid(
  defineConfig({
    title: 'KabuCheck',
    base: '/stock-verdict/',
    cleanUrls: true,
    lastUpdated: true,

    // Working notes and legacy files stay in the repo but are not published.
    srcExclude: [
      'README.md',
      'archive/**',
      'drafts/**',
      'CALCULATIONS.md',
      'DATABASE.md',
      'DATA_PLAN.md',
      'ENGINE_SPEC.md',
    ],

    head: [['link', { rel: 'icon', href: '/stock-verdict/favicon.svg' }]],

    locales: {
      root: {
        label: 'English',
        lang: 'en-US',
        description: 'A clear, explained verdict on any US or Japanese stock.',
        themeConfig: {
          nav: [
            { text: 'Live demo', link: '/demo' },
            { text: 'Docs', link: '/01-requirements' },
          ],
          sidebar: sidebarEn,
          editLink: { pattern: `${GITHUB}/edit/dev/docs/:path`, text: 'Edit this page on GitHub' },
          footer: {
            message: 'KabuCheck provides information, not financial advice.',
            copyright: '© 2026 Hayato Yano',
          },
        },
      },
      ja: {
        label: '日本語',
        lang: 'ja-JP',
        link: '/ja/',
        description: '日米の個別株に、理由つきの明確な判定を。',
        themeConfig: {
          nav: [
            { text: 'ライブデモ', link: '/ja/demo' },
            { text: 'ドキュメント', link: '/ja/01-requirements' },
          ],
          sidebar: sidebarJa,
          editLink: { pattern: `${GITHUB}/edit/dev/docs/:path`, text: 'GitHub でこのページを編集' },
          outline: { label: '目次', level: [2, 3] },
          docFooter: { prev: '前のページ', next: '次のページ' },
          lastUpdated: { text: '最終更新' },
          langMenuLabel: '言語',
          returnToTopLabel: 'ページの先頭へ',
          sidebarMenuLabel: 'メニュー',
          darkModeSwitchLabel: 'ダークモード',
          footer: {
            message: 'KabuCheck は情報の提供を目的としており、投資助言ではありません。',
            copyright: '© 2026 Hayato Yano',
          },
        },
      },
      pt: {
        label: 'Português',
        lang: 'pt-BR',
        link: '/pt/',
        description: 'Um veredito claro e explicado para ações dos EUA e do Japão.',
        themeConfig: {
          nav: [
            { text: 'Demo ao vivo', link: '/pt/demo' },
            { text: 'Documentação', link: '/pt/01-requirements' },
          ],
          sidebar: sidebarPt,
          editLink: { pattern: `${GITHUB}/edit/dev/docs/:path`, text: 'Editar esta página no GitHub' },
          outline: { label: 'Nesta página', level: [2, 3] },
          docFooter: { prev: 'Página anterior', next: 'Próxima página' },
          lastUpdated: { text: 'Atualizado em' },
          langMenuLabel: 'Idioma',
          returnToTopLabel: 'Voltar ao topo',
          sidebarMenuLabel: 'Menu',
          darkModeSwitchLabel: 'Modo escuro',
          footer: {
            message: 'O KabuCheck fornece informações, não recomendações de investimento.',
            copyright: '© 2026 Hayato Yano',
          },
        },
      },
    },

    themeConfig: {
      logo: '/favicon.svg',
      socialLinks: [{ icon: 'github', link: GITHUB }],
      outline: { level: [2, 3] },
      search: {
        provider: 'local',
        options: {
          locales: {
            ja: {
              translations: {
                button: { buttonText: '検索', buttonAriaLabel: '検索' },
                modal: {
                  noResultsText: '見つかりませんでした',
                  resetButtonTitle: 'リセット',
                  footer: { selectText: '選択', navigateText: '移動', closeText: '閉じる' },
                },
              },
            },
            pt: {
              translations: {
                button: { buttonText: 'Buscar', buttonAriaLabel: 'Buscar' },
                modal: {
                  noResultsText: 'Nenhum resultado para',
                  resetButtonTitle: 'Limpar',
                  footer: { selectText: 'selecionar', navigateText: 'navegar', closeText: 'fechar' },
                },
              },
            },
          },
        },
      },
    },

    // The app's postcss.config.mjs (Tailwind for Next.js) sits in the repo root,
    // and Vite would pick it up. The docs site needs no PostCSS plugins.
    vite: {
      css: { postcss: { plugins: [] } },
      // Pre-bundle Mermaid's CommonJS dependencies for the dev server
      // (without this the dev page is blank: "fastdom does not provide an export named 'default'").
      optimizeDeps: { include: ['mermaid', 'fastdom'] },
    },

    mermaid: {
      theme: 'neutral',
      fontFamily: 'Arial, Helvetica, sans-serif',
    },
  }),
)
