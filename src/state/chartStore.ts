import { create } from 'zustand';
import { ALL_LINES_ON, type ChartLine, type VisibleLines, toggleLine } from '@/features/verdict/chart';

interface ChartState {
  /** Lines shown on the price chart; kept while the user moves between stocks (#37) */
  lines: VisibleLines;
  /** Show or hide one line; the last line on stays on */
  toggle: (line: ChartLine, available: readonly ChartLine[]) => void;
}

export const useChartStore = create<ChartState>((set) => ({
  lines: ALL_LINES_ON,
  toggle: (line, available) => set((s) => ({ lines: toggleLine(s.lines, line, available) })),
}));
