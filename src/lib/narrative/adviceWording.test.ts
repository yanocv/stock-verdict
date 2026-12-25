import { describe, expect, it } from 'vitest';
import { adviceWording } from './adviceWording';

describe('adviceWording', () => {
  it('finds English advice', () => {
    for (const text of [
      'Now looks like a good time to buy.',
      'Buy now before earnings.',
      'You should consider adding shares.',
      'Investors should buy on dips.',
      'We recommend a position.',
      'The model recommends caution.',
      'This is a buying opportunity.',
      'A strong buy at this level.',
      "Don't miss this rally.",
      'Consider taking profits: take profit at 3,000.',
      'Our price target is 3,000.',
      'Returns are guaranteed.',
    ]) {
      expect(adviceWording(text), text).not.toBeNull();
    }
  });

  it('leaves English descriptions of the model alone', () => {
    for (const text of [
      "Toyota Motor gets a BUY from the model with a score of 7.4/10 and 78% confidence.",
      "The price of ¥2,850 sits below the model's buy-below level of ¥3,000 and its fair value estimate of ¥4,000.",
      'The exit plan puts the take-profit levels at ¥4,200 and ¥4,800 and the stop at ¥2,280.',
      'The model rates it WAIT: quality is high, but the shares already trade near fair value.',
      'Debt is low and margins have held up for five years.',
      'Analyst ratings lean positive.',
    ]) {
      expect(adviceWording(text), text).toBeNull();
    }
  });

  it('finds Japanese advice', () => {
    for (const text of [
      '今が買い時です。',
      '売り時かもしれません。',
      'この銘柄は推奨できます。',
      'おすすめの銘柄です。',
      '長期投資家は買うべきでしょう。',
      '購入を検討してください。',
      '今すぐ購入しましょう。',
      '絶好の買い場です。',
      '目標株価は3,000円です。',
    ]) {
      expect(adviceWording(text), text).not.toBeNull();
    }
  });

  it('leaves Japanese descriptions of the model alone', () => {
    for (const text of [
      'トヨタ自動車に対するモデルの判定は「買い」で、スコアは7.4/10です。',
      '株価2,850円は、モデルの買い上限3,000円と理論株価4,000円を下回っています。',
      '利益確定の水準は4,200円と4,800円、損切りは2,280円です。',
      '品質は高いものの株価が理論株価に近いため、判定は「様子見」です。',
    ]) {
      expect(adviceWording(text), text).toBeNull();
    }
  });

  it('finds Portuguese advice', () => {
    for (const text of [
      'Compre agora, antes do balanço.',
      'Você deveria vender parte da posição.',
      'Recomendamos a ação.',
      'É a hora certa de comprar.',
      'Uma boa oportunidade de compra.',
      'Não perca esta alta.',
      'O preço-alvo é R$ 50.',
      'Lucro garantido.',
    ]) {
      expect(adviceWording(text), text).not.toBeNull();
    }
  });

  it('leaves Portuguese descriptions of the model alone', () => {
    for (const text of [
      'A Toyota recebe COMPRAR do modelo, com nota 7,4/10 e 78% de confiança.',
      'O preço está abaixo do nível de compra do modelo e do seu valor justo estimado.',
      'O modelo classifica como AGUARDAR: a qualidade é alta, mas a ação já está perto do valor justo.',
    ]) {
      expect(adviceWording(text), text).toBeNull();
    }
  });

  it('reads full-width text the way it is shown', () => {
    expect(adviceWording('ＢＵＹ ＮＯＷ')).not.toBeNull();
  });
});
