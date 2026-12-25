/**
 * Companies whose consolidated debt includes a bank or card subsidiary
 * (CALCULATIONS §6.8): the arm's deposits and loans count as group debt, so
 * debt ÷ equity overstates the operating company's own borrowing. Under the
 * split model a debt hard fail for these is "not proof of a weak business"
 * (gate 1b, at most WAIT), not AVOID. One reason each; add a company only
 * after checking its annual report.
 */
export const FINANCIAL_ARMS: Readonly<Record<string, string>> = {
  '8267.T': 'Aeon Financial Service (bank and credit cards) is consolidated',
  '4755.T': 'Rakuten Bank and Rakuten Card are consolidated',
};

/** The reason the ticker's debt includes a financial arm, or null */
export const financialArmOf = (ticker: string): string | null => FINANCIAL_ARMS[ticker.trim().toUpperCase()] ?? null;
