export const ACCENTS = ['#E87A5D','#2FA98C','#E2A33C','#8B7FD6','#D96C95','#4A90C2'] as const;
export const accentFor = (seed: number) => ACCENTS[Math.abs(Math.trunc(seed)) % ACCENTS.length];
