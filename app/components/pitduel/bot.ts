// The Pit Duel bot: it strafes its half, aims ahead of where you are heading, and sidesteps the
// hatchets it sees coming. Levels differ in reaction time, aim and how often it bothers to dodge.
// Pure logic: it only reads the duel and issues the same commands a player can.

import {
    BLINK,
    HATCHET,
    HIT_DISTANCE,
    MAX_HP,
    clampToSide,
    command,
    moveSpeed,
    type Duel,
    type Hatchet,
    type Point,
} from './rules';

export type Level = 'easy' | 'medium' | 'hard';

export interface BotSkill {
    label: string;
    blurb: string;
    /** Seconds before it reacts to a hatchet thrown its way. */
    reaction: number;
    /** Chance that it tries to dodge a hatchet at all. */
    dodge: number;
    /** Radius of its aim error, in pit units. */
    aimError: number;
    /** How far ahead of a moving target it aims, from 0 (where you are) to 1 (where you will be). */
    lead: number;
    /** Pause between a throw coming off cooldown and throwing it, [min, max] seconds. */
    hesitation: readonly [number, number];
    /** It blinks out of a hit it cannot walk away from only at or below this much health. */
    blinkAtHp: number;
    /** Uses haste to escape a throw or to step up to the line while you are slowed. */
    usesHaste: boolean;
}

export const LEVELS: Record<Level, BotSkill> = {
    easy: {
        label: 'Easy',
        blurb: 'Slow to react and throws wide. Learn the dodge.',
        reaction: 0.5,
        dodge: 0.3,
        aimError: 2.6,
        lead: 0,
        hesitation: [0.6, 1.6],
        blinkAtHp: 0,
        usesHaste: false,
    },
    medium: {
        label: 'Medium',
        blurb: 'Leads its throws and saves Blink for when it is low.',
        reaction: 0.34,
        dodge: 0.5,
        aimError: 1.9,
        lead: 0.6,
        hesitation: [0.2, 0.9],
        blinkAtHp: 40,
        usesHaste: true,
    },
    hard: {
        label: 'Hard',
        blurb: 'Reads your path, dodges most throws and punishes every slow.',
        reaction: 0.22,
        dodge: 0.75,
        aimError: 1.1,
        lead: 1,
        hesitation: [0, 0.35],
        blinkAtHp: MAX_HP,
        usesHaste: true,
    },
};

export const LEVEL_IDS = Object.keys(LEVELS) as Level[];

export interface Brain {
    /** Hatchets thrown at the bot: when it first saw each, whether it will dodge, and if it has. */
    seen: Map<number, { at: number; dodge: boolean; handled: boolean }>;
    nextWanderAt: number;
    /** Hold the dodge's move order this long before wandering again. */
    busyUntil: number;
    throwAt: number | null;
}

export function createBrain(): Brain {
    return { seen: new Map(), nextWanderAt: 0, busyUntil: 0, throwAt: null };
}

const add = (a: Point, b: Point, k = 1): Point => ({ x: a.x + b.x * k, z: a.z + b.z * k });

/** How close a hatchet's remaining path passes a point, and how far along the path that is. */
export function closestApproach(h: Hatchet, p: Point): { distance: number; along: number; point: Point } {
    const remaining = HATCHET.range - h.travelled;
    const along = Math.max(0, Math.min(remaining, (p.x - h.x) * h.dx + (p.z - h.z) * h.dz));
    const point = { x: h.x + h.dx * along, z: h.z + h.dz * along };
    return { distance: Math.hypot(p.x - point.x, p.z - point.z), along, point };
}

function randomIn(random: () => number, [lo, hi]: readonly [number, number]) {
    return lo + (hi - lo) * random();
}

function dodge(duel: Duel, brain: Brain, skill: BotSkill, random: () => number, h: Hatchet) {
    const bot = duel.fighters.bot;
    const { distance, along, point } = closestApproach(h, bot);
    // Step sideways, away from the hatchet's line; straight at us, pick a side.
    let sx = bot.x - point.x;
    let sz = bot.z - point.z;
    if (distance < 0.2) {
        const k = random() < 0.5 ? 1 : -1;
        sx = -h.dz * k;
        sz = h.dx * k;
    }
    const len = Math.hypot(sx, sz) || 1;
    const side = { x: sx / len, z: sz / len };
    const needed = HIT_DISTANCE + 0.5 - distance;
    let goal = clampToSide('bot', add(bot, side, needed + 1.5));
    // Pinned against the wall or the line: go the other way.
    if (Math.hypot(goal.x - bot.x, goal.z - bot.z) < needed) goal = clampToSide('bot', add(bot, side, -(needed + 1.5 + 2 * distance)));

    const timeLeft = along / HATCHET.speed;
    const canWalk = moveSpeed(duel, bot) * timeLeft >= Math.hypot(goal.x - bot.x, goal.z - bot.z);
    if (!canWalk && bot.hp <= skill.blinkAtHp && duel.time >= bot.blinkReadyAt) {
        command(duel, 'bot', { type: 'blink', toward: add(bot, { x: goal.x - bot.x, z: goal.z - bot.z }, BLINK.distance) });
    } else if (!canWalk && skill.usesHaste && duel.time >= bot.hasteReadyAt) {
        command(duel, 'bot', { type: 'haste' });
    }
    command(duel, 'bot', { type: 'move', to: goal });
    brain.busyUntil = duel.time + Math.max(0.4, timeLeft + 0.2);
}

function aimAt(duel: Duel, skill: BotSkill, random: () => number): Point {
    const you = duel.fighters.you;
    const bot = duel.fighters.bot;
    const flight = Math.hypot(you.x - bot.x, you.z - bot.z) / HATCHET.speed + HATCHET.windUp;
    const lead = flight * skill.lead;
    const angle = random() * Math.PI * 2;
    const error = Math.sqrt(random()) * skill.aimError;
    return { x: you.x + you.vx * lead + Math.cos(angle) * error, z: you.z + you.vz * lead + Math.sin(angle) * error };
}

/** Let the bot look at the pit and give its orders for this frame. */
export function runBot(duel: Duel, brain: Brain, skill: BotSkill, random: () => number) {
    const bot = duel.fighters.bot;
    const you = duel.fighters.you;
    if (duel.phase !== 'fight' || bot.hp <= 0) {
        brain.seen.clear();
        brain.throwAt = null;
        brain.nextWanderAt = 0;
        brain.busyUntil = 0;
        return;
    }

    // 1. Hatchets coming our way.
    const live = new Set<number>();
    for (const h of duel.hatchets) {
        if (h.owner !== 'you') continue;
        live.add(h.id);
        const { distance } = closestApproach(h, bot);
        if (distance > HIT_DISTANCE + 0.4) continue;
        let memory = brain.seen.get(h.id);
        if (!memory) {
            memory = { at: duel.time, dodge: random() < skill.dodge, handled: false };
            brain.seen.set(h.id, memory);
        }
        if (!memory.handled && memory.dodge && duel.time - memory.at >= skill.reaction) {
            memory.handled = true;
            dodge(duel, brain, skill, random, h);
        }
    }
    for (const id of brain.seen.keys()) if (!live.has(id)) brain.seen.delete(id);

    // 2. Throw once the hatchet is back, after a short, human-looking pause.
    if (duel.time >= bot.throwReadyAt && !bot.windUp) {
        brain.throwAt ??= duel.time + randomIn(random, skill.hesitation);
        if (duel.time >= brain.throwAt) {
            command(duel, 'bot', { type: 'throw', at: aimAt(duel, skill, random) });
            brain.throwAt = null;
        }
    }

    // 3. Keep moving: strafe the half, stepping up to the line when you are slowed.
    if (duel.time >= brain.busyUntil && (duel.time >= brain.nextWanderAt || !bot.goal)) {
        const pressing = skill.usesHaste && duel.time < you.slowUntil;
        const depth = pressing ? 2 + random() * 2 : 3 + random() * 7;
        const x = pressing ? you.x + (random() - 0.5) * 4 : (random() - 0.5) * 18;
        command(duel, 'bot', { type: 'move', to: clampToSide('bot', { x, z: -depth }) });
        brain.nextWanderAt = duel.time + 0.8 + random() * 1.4;
    }
}
