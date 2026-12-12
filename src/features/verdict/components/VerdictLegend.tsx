import { VerdictBadge } from './VerdictBadge';

/** The three verdict pills side by side, in the user's language */
export function VerdictLegend() {
  return (
    <div className="flex items-center gap-2">
      <VerdictBadge recommendation="BUY" />
      <VerdictBadge recommendation="WAIT" />
      <VerdictBadge recommendation="AVOID" />
    </div>
  );
}
