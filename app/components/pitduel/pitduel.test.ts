import { describe, expect, it } from 'vitest';
import { seededRandom } from '../map/world';
import { LEVELS, closestApproach, createBrain, runBot } from './bot';
import {
    ARENA_RADIUS,
    BLINK,
    BODY_RADIUS,
    COUNTDOWN_SECONDS,
    HATCHET,
    LINE_HALF_WIDTH,
    MAX_HP,
    MOVE_SPEED,
    ROUND_BREAK_SECONDS,
    SLOW,
    clampToSide,
    command,
    createDuel,
    sideOf,
    step,
    type Duel,
    type FighterId,
    type Point,
} from './rules';

const DT = 1 / 60;

function run(duel: Duel, seconds: number, each?: () => void) {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
        each?.();
        step(duel, DT);
    }
}

/** A duel already past its countdown. */
function fighting(): Duel {
    const duel = createDuel();
    run(duel, COUNTDOWN_SECONDS + DT);
    expect(duel.phase).toBe('fight');
    return duel;
}

function legal(id: FighterId, p: Point) {
    return p.z * sideOf(id) >= LINE_HALF_WIDTH + BODY_RADIUS - 1e-9 && Math.hypot(p.x, p.z) <= ARENA_RADIUS - BODY_RADIUS + 1e-9;
}

describe('the pit', () => {
    it('keeps every point inside the wall and on its own side of the lantern line', () => {
        const random = seededRandom(7);
        for (let i = 0; i < 2000; i++) {
            const p = { x: (random() - 0.5) * 60, z: (random() - 0.5) * 60 };
            for (const id of ['you', 'bot'] as const) expect(legal(id, clampToSide(id, p))).toBe(true);
        }
    });

    it('leaves a point that is already allowed alone', () => {
        expect(clampToSide('you', { x: 3, z: 5 })).toEqual({ x: 3, z: 5 });
        expect(clampToSide('bot', { x: -4, z: -2 })).toEqual({ x: -4, z: -2 });
    });

    it('stops a move order at the line instead of crossing it', () => {
        const duel = fighting();
        command(duel, 'you', { type: 'move', to: { x: 0, z: -10 } });
        run(duel, 3);
        expect(duel.fighters.you.z).toBeCloseTo(LINE_HALF_WIDTH + BODY_RADIUS);
    });
});

describe('commands', () => {
    it('ignores everything during the countdown', () => {
        const duel = createDuel();
        expect(command(duel, 'you', { type: 'move', to: { x: 3, z: 5 } })).toBe(false);
        expect(command(duel, 'you', { type: 'throw', at: { x: 0, z: -7 } })).toBe(false);
        expect(duel.events.at(-1)).toEqual({ type: 'denied', who: 'you', action: 'throw' });
    });

    it('cannot throw again until the cooldown is over', () => {
        const duel = fighting();
        expect(command(duel, 'you', { type: 'throw', at: { x: 5, z: -7 } })).toBe(true);
        run(duel, HATCHET.cooldown - 0.1);
        expect(command(duel, 'you', { type: 'throw', at: { x: 5, z: -7 } })).toBe(false);
        run(duel, 0.2);
        expect(command(duel, 'you', { type: 'throw', at: { x: 5, z: -7 } })).toBe(true);
    });

    it('blinks at most the blink distance, and never over the line or the wall', () => {
        const duel = fighting();
        const you = duel.fighters.you;
        command(duel, 'you', { type: 'blink', toward: { x: 30, z: 7 } });
        expect(you.x).toBeCloseTo(BLINK.distance);
        expect(you.z).toBeCloseTo(7);

        const other = fighting();
        command(other, 'you', { type: 'blink', toward: { x: 0, z: -20 } });
        expect(legal('you', other.fighters.you)).toBe(true);
        expect(command(other, 'you', { type: 'blink', toward: { x: 0, z: 20 } })).toBe(false);
    });
});

describe('hatchets', () => {
    it('leave the hand after the wind-up and hit a fighter standing in the way', () => {
        const duel = fighting();
        command(duel, 'you', { type: 'throw', at: { x: 0, z: -7 } });
        run(duel, HATCHET.windUp - DT);
        expect(duel.hatchets).toHaveLength(0);
        run(duel, 1);
        expect(duel.fighters.bot.hp).toBe(MAX_HP - HATCHET.damage);
        expect(duel.fighters.you.hits).toBe(1);
        expect(duel.events.some((e) => e.type === 'hit' && e.who === 'bot')).toBe(true);
    });

    it('fly past a fighter who steps out of the way', () => {
        const duel = fighting();
        command(duel, 'you', { type: 'throw', at: { x: 0, z: -7 } });
        command(duel, 'bot', { type: 'move', to: { x: 6, z: -7 } });
        run(duel, 1.5);
        expect(duel.fighters.bot.hp).toBe(MAX_HP);
        expect(duel.events.some((e) => e.type === 'miss')).toBe(true);
    });

    it('slow the fighter they hit', () => {
        const duel = fighting();
        command(duel, 'you', { type: 'throw', at: { x: 0, z: -7 } });
        run(duel, 0.7);
        const bot = duel.fighters.bot;
        expect(duel.time).toBeLessThan(bot.slowUntil);
        const startX = bot.x;
        command(duel, 'bot', { type: 'move', to: { x: 10, z: -7 } });
        run(duel, 1);
        expect(bot.x - startX).toBeCloseTo(MOVE_SPEED * SLOW.factor, 0);
    });
});

describe('a match', () => {
    /** Throw at the bot, standing still, whenever the hatchet is ready. */
    function throwEveryChance(duel: Duel, seconds: number) {
        run(duel, seconds, () => {
            if (duel.phase === 'fight') command(duel, 'you', { type: 'throw', at: duel.fighters.bot });
        });
    }

    it('gives the round to whoever lands five hatchets, and the match to the first to two rounds', () => {
        const duel = fighting();
        throwEveryChance(duel, 60);
        expect(duel.wins).toEqual({ you: 2, bot: 0 });
        expect(duel.phase).toBe('matchOver');
        expect(duel.winner).toBe('you');
        expect(duel.fighters.you.hits).toBe(10);
        expect(duel.events.filter((e) => e.type === 'roundStart').map((e) => e.type === 'roundStart' && e.round)).toEqual([1, 2]);
    });

    it('resets health, places and cooldowns for the next round', () => {
        const duel = fighting();
        for (let i = 0; i < 5; i++) {
            duel.fighters.you.throwReadyAt = 0;
            command(duel, 'you', { type: 'throw', at: duel.fighters.bot });
            run(duel, 1);
        }
        expect(duel.phase).toBe('roundOver');
        run(duel, ROUND_BREAK_SECONDS + DT);
        expect(duel.round).toBe(2);
        expect(duel.phase).toBe('countdown');
        expect(duel.fighters.bot.hp).toBe(MAX_HP);
        expect(duel.fighters.you.throws).toBe(5);
    });
});

describe('the bot', () => {
    it('stays in its half and lands hatchets on a player who stands still', () => {
        const duel = fighting();
        const brain = createBrain();
        const random = seededRandom(3);
        run(duel, 20, () => {
            runBot(duel, brain, LEVELS.hard, random);
            expect(legal('bot', duel.fighters.bot)).toBe(true);
        });
        expect(duel.fighters.bot.hits).toBeGreaterThan(0);
    });

    it('on hard, dodges most hatchets thrown straight at it', () => {
        let dodged = 0;
        const throws = 20;
        for (let seed = 0; seed < throws; seed++) {
            const duel = fighting();
            const brain = createBrain();
            const random = seededRandom(100 + seed);
            // Let it settle somewhere, then throw at where it stands.
            run(duel, 1.2, () => runBot(duel, brain, LEVELS.hard, random));
            duel.fighters.bot.throwReadyAt = Infinity;
            command(duel, 'you', { type: 'throw', at: { ...duel.fighters.bot } });
            const hp = duel.fighters.bot.hp;
            run(duel, 1.5, () => runBot(duel, brain, LEVELS.hard, random));
            if (duel.fighters.bot.hp === hp) dodged++;
        }
        expect(dodged).toBeGreaterThanOrEqual(throws * 0.6);
    });

    it('measures how close a hatchet will pass', () => {
        const h = { id: 1, owner: 'you' as const, x: 0, z: 5, dx: 0, dz: -1, travelled: 0 };
        const { distance, along } = closestApproach(h, { x: 2, z: -3 });
        expect(distance).toBeCloseTo(2);
        expect(along).toBeCloseTo(8);
    });
});
