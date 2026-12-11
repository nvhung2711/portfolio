// The sums for compete mode: a column of numbers to add (and, at the top level, subtract), like a
// UCMAS paper. Pure functions with an injectable random source, so they can be tested.

export type LevelId = 'beginner' | 'intermediate' | 'competition';
export type SprintMode = 'abacus' | 'mental';

export type Level = {
    id: LevelId;
    label: string;
    detail: string;
    digits: number;
    rows: number;
    subtract: boolean;
};

export const LEVELS: readonly Level[] = [
    { id: 'beginner', label: 'Beginner', detail: '1-digit numbers, 3 rows', digits: 1, rows: 3, subtract: false },
    { id: 'intermediate', label: 'Intermediate', detail: '2-digit numbers, 5 rows', digits: 2, rows: 5, subtract: false },
    { id: 'competition', label: 'Competition', detail: '3-digit numbers, 5 rows, with subtraction', digits: 3, rows: 5, subtract: true },
];

export const SPRINT_SECONDS = 60;

export type Problem = {
    rows: readonly number[]; // signed: a negative row is subtracted
    answer: number;
};

type Random = () => number;

function randomInt(min: number, max: number, random: Random): number {
    return min + Math.floor(random() * (max - min + 1));
}

/** Numbers with exactly `digits` digits, so a 1-digit row is never 0 and a 3-digit row never 42. */
function randomNumber(digits: number, random: Random): number {
    return randomInt(digits === 1 ? 1 : 10 ** (digits - 1), 10 ** digits - 1, random);
}

export function makeProblem(level: Level, random: Random = Math.random): Problem {
    const rows: number[] = [randomNumber(level.digits, random)];
    let total = rows[0];
    while (rows.length < level.rows) {
        const value = randomNumber(level.digits, random);
        // About a third of the rows subtract, but never below zero, as on a real paper.
        if (level.subtract && value <= total && random() < 0.4) {
            rows.push(-value);
            total -= value;
        } else {
            rows.push(value);
            total += value;
        }
    }
    return { rows, answer: total };
}

export function bestKey(level: LevelId, mode: SprintMode): string {
    return `${level}-${mode}`;
}
