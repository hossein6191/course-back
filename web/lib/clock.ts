// The chain's clock, as the contract's views report it (every course row carries `now`). Countdowns run on the
// browser's clock shifted by the last offset seen, so a window closes on the page when it closes on chain, even
// when the visitor's computer clock is wrong. Pure apart from one module variable.

let offset = 0;
let seen = false;

/** Records the chain's `now` from a view answer (unix seconds); a zero is ignored. */
export function noteChainNow(chainNow: number, wallMs: number = Date.now()): void {
  if (!chainNow || chainNow <= 0) return;
  offset = chainNow - Math.floor(wallMs / 1000);
  seen = true;
}

export const chainNow = (wallMs: number = Date.now()): number => Math.floor(wallMs / 1000) + offset;
export const chainClockSeen = () => seen;
