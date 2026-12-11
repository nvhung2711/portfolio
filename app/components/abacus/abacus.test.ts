import { describe, expect, it } from 'vitest';
import {
    abacusFromNumber,
    abacusValue,
    emptyAbacus,
    flickHeaven,
    placeName,
    pushEarth,
    rodDigit,
    rodFromDigit,
    setRodDigit,
} from './soroban';
import { LEVELS, makeProblem } from './problems';

const ONES = 6;

describe('soroban', () => {
    it('reads every digit off a single rod', () => {
        for (let digit = 0; digit <= 9; digit++) {
            expect(rodDigit(rodFromDigit(digit))).toBe(digit);
        }
        expect(rodFromDigit(7)).toEqual({ heaven: true, earth: 2 });
    });

    it('round-trips numbers through the rods', () => {
        for (const value of [0, 7, 37, 1205, 9999999]) {
            expect(abacusValue(abacusFromNumber(value))).toBe(value);
        }
        expect(() => abacusFromNumber(10_000_000)).toThrow(RangeError);
        expect(() => abacusFromNumber(-1)).toThrow(RangeError);
    });

    it('starts empty', () => {
        expect(abacusValue(emptyAbacus())).toBe(0);
    });

    it('raises an earth bead together with the beads between it and the bar', () => {
        expect(abacusValue(pushEarth(emptyAbacus(), ONES, 2))).toBe(3);
    });

    it('drops an earth bead together with the beads below it', () => {
        const four = abacusFromNumber(4);
        expect(abacusValue(pushEarth(four, ONES, 1))).toBe(1);
        expect(abacusValue(pushEarth(four, ONES, 0))).toBe(0);
    });

    it('flicks the heaven bead to and from the bar', () => {
        const five = flickHeaven(emptyAbacus(), ONES);
        expect(abacusValue(five)).toBe(5);
        expect(abacusValue(flickHeaven(five, ONES))).toBe(0);
    });

    it('sets a whole rod to a digit without touching the others', () => {
        expect(abacusValue(setRodDigit(abacusFromNumber(30), ONES, 7))).toBe(37);
    });

    it('names rods by place value', () => {
        expect(placeName(ONES)).toBe('ones');
        expect(placeName(ONES - 2)).toBe('hundreds');
    });
});

describe('sprint problems', () => {
    function seeded(seed: number) {
        let state = seed;
        return () => {
            state = (state * 1664525 + 1013904223) % 4294967296;
            return state / 4294967296;
        };
    }

    it.each(LEVELS)('builds $label sums with the right shape', (level) => {
        const random = seeded(level.digits * 101);
        for (let i = 0; i < 500; i++) {
            const { rows, answer } = makeProblem(level, random);
            expect(rows).toHaveLength(level.rows);
            expect(rows.reduce((sum, row) => sum + row, 0)).toBe(answer);
            expect(rows[0]).toBeGreaterThan(0);
            for (const row of rows) {
                expect(String(Math.abs(row))).toHaveLength(level.digits);
            }
            if (!level.subtract) {
                expect(rows.every((row) => row > 0)).toBe(true);
            }
        }
    });

    it('never lets a running total go below zero', () => {
        const level = LEVELS.find((candidate) => candidate.subtract)!;
        const random = seeded(7);
        let subtractions = 0;
        for (let i = 0; i < 1000; i++) {
            let total = 0;
            for (const row of makeProblem(level, random).rows) {
                total += row;
                if (row < 0) subtractions++;
                expect(total).toBeGreaterThanOrEqual(0);
            }
        }
        expect(subtractions).toBeGreaterThan(500);
    });

    it('fits every answer on the abacus', () => {
        for (const level of LEVELS) {
            const largest = 10 ** level.digits * level.rows;
            expect(() => abacusFromNumber(largest - 1)).not.toThrow();
        }
    });
});
