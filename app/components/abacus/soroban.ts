// The rules of a UCMAS-style abacus (a soroban): every rod has one heaven bead above the bar,
// worth 5, and four earth beads below it, worth 1 each. A bead counts when it touches the bar.
// Plain data and pure functions, so the rules can be tested without React.

export type Rod = {
    heaven: boolean;
    earth: number; // 0-4 earth beads pushed up to the bar
};

export type Abacus = readonly Rod[];

export const ROD_COUNT = 7;
export const EARTH_BEADS = 4;

const EMPTY_ROD: Rod = { heaven: false, earth: 0 };

export function emptyAbacus(rods = ROD_COUNT): Abacus {
    return Array.from({ length: rods }, () => EMPTY_ROD);
}

export function rodDigit(rod: Rod): number {
    return (rod.heaven ? 5 : 0) + rod.earth;
}

export function rodFromDigit(digit: number): Rod {
    if (!Number.isInteger(digit) || digit < 0 || digit > 9) {
        throw new RangeError(`A rod holds a digit from 0 to 9, not ${digit}`);
    }
    return { heaven: digit >= 5, earth: digit % 5 };
}

/** The number the abacus shows. The rightmost rod is the ones rod. */
export function abacusValue(abacus: Abacus): number {
    return abacus.reduce((total, rod) => total * 10 + rodDigit(rod), 0);
}

export function abacusFromNumber(value: number, rods = ROD_COUNT): Abacus {
    if (!Number.isInteger(value) || value < 0 || value >= 10 ** rods) {
        throw new RangeError(`${value} does not fit on ${rods} rods`);
    }
    const digits = String(value).padStart(rods, '0');
    return Array.from(digits, (digit) => rodFromDigit(Number(digit)));
}

function withRod(abacus: Abacus, index: number, rod: Rod): Abacus {
    return abacus.map((current, i) => (i === index ? rod : current));
}

/** Flicking the heaven bead moves it to the bar or away from it. */
export function flickHeaven(abacus: Abacus, index: number): Abacus {
    const rod = abacus[index];
    return withRod(abacus, index, { ...rod, heaven: !rod.heaven });
}

/**
 * Pushing an earth bead moves the beads on its far side with it, as on a real abacus. Bead 0 sits
 * nearest the bar. Pushing a bead that touches the bar drops it and every bead below it; pushing
 * one that is down raises it and every bead between it and the bar.
 */
export function pushEarth(abacus: Abacus, index: number, bead: number): Abacus {
    const rod = abacus[index];
    const earth = bead < rod.earth ? bead : bead + 1;
    return withRod(abacus, index, { ...rod, earth });
}

export function setRodDigit(abacus: Abacus, index: number, digit: number): Abacus {
    return withRod(abacus, index, rodFromDigit(digit));
}

/** Names a rod by its place value, for screen readers: "ones", "tens", ... */
export function placeName(index: number, rods = ROD_COUNT): string {
    const names = ['ones', 'tens', 'hundreds', 'thousands', 'ten thousands', 'hundred thousands', 'millions'];
    return names[rods - 1 - index] ?? `10^${rods - 1 - index}`;
}
