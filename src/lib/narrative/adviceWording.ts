/**
 * Advice wording the AI summary must never contain (FIEA; CALCULATIONS §7.5):
 * the summary describes the model's verdict and figures, it never tells the
 * reader what to do. A summary with any of these phrases is not shown at all.
 * The list is deliberately broad: a false hit only hides one summary.
 */

/** Unicode-aware word edges, so accented Portuguese words match whole (`\b` only knows ASCII) */
const word = (body: string) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${body})(?![\\p{L}\\p{N}])`, 'iu');
/** Japanese has no spaces between words: match the phrase anywhere */
const phrase = (body: string) => new RegExp(body, 'u');

export const ADVICE_PATTERNS: readonly RegExp[] = [
  // English
  word("(?:buy|sell|purchase)(?:\\s+(?:it|them|the\\s+stock|shares))?\\s+(?:now|today|immediately)"),
  word('now\\s+is\\s+(?:a|the)\\s+(?:good\\s+|great\\s+|right\\s+|ideal\\s+)?(?:time|moment)'),
  word('(?:time|moment|opportunity|chance)\\s+to\\s+(?:buy|sell|invest|get\\s+in|get\\s+out|exit|enter)'),
  word('(?:buying|selling|entry)\\s+(?:opportunity|point)'),
  word('you\\s+(?:should|must|ought\\s+to|need\\s+to|may\\s+want\\s+to|might\\s+want\\s+to)'),
  word('should\\s+(?:buy|sell|purchase|accumulate|hold|avoid|wait|consider)'),
  word('(?:i|we)\\s+(?:would\\s+)?(?:suggest|advise|urge)'),
  word('recommend(?:s|ed|ing|ation|ations)?'),
  word('strong\\s+(?:buy|sell)'),
  word('must[-\\s](?:buy|sell|own|have)'),
  word("don[’']?t\\s+miss"),
  word('load\\s+up'),
  word('(?:take|lock\\s+in)\\s+profits?'),
  word('(?:price\\s+target|target\\s+price)s?'),
  word('guarantee(?:d|s)?'),
  // Japanese
  phrase('推奨'),
  phrase('買い時|売り時|仕込み時'),
  phrase('おすすめ|お勧め|お薦め|オススメ'),
  phrase('(?:買う|売る|購入す|売却す|保有す)べき'),
  phrase('(?:買い|売り|購入し|売却し|保有し)ましょう'),
  phrase('(?:購入|売却|買い|売り)を(?:ご)?検討'),
  phrase('今すぐ|今が(?:買い|売り|チャンス)'),
  phrase('狙い目|絶好の'),
  phrase('(?:買い|売り)(?:の)?(?:チャンス|好機)'),
  phrase('目標株価'),
  phrase('確実に(?:上が|儲か|利益)'),
  // Portuguese
  word('(?:compre|venda|comprar|vender)\\s+(?:já|agora|hoje)'),
  word('(?:você|voce|vocês|voces)\\s+(?:deve|deveria|devem|deveriam|precisa|precisam)'),
  word('recomend(?:o|a|amos|ação|ações|ado|ada|ados|adas|ar|a-se)'),
  word('(?:hora|momento)\\s+(?:cert[oa]\\s+|ideal\\s+|bo[ma]\\s+)?(?:de|para)\\s+(?:comprar|vender|investir|entrar|sair)'),
  word('oportunidade\\s+de\\s+(?:compra|venda|entrada)'),
  word('(?:compra|venda)\\s+forte'),
  word('não\\s+perca'),
  word('garantid[oa]s?'),
  word('preço[-\\s]alvo'),
];

/** The first advice phrase in a text (as written), or null when there is none */
export function adviceWording(text: string): string | null {
  const normalised = text.normalize('NFKC');
  for (const pattern of ADVICE_PATTERNS) {
    const match = pattern.exec(normalised);
    if (match) {
      return match[0];
    }
  }
  return null;
}
