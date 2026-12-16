// Pit Duel's rules: a 1v1 in a round pit split down the middle by a line of lanterns.
// Nobody may cross the line or leave the pit, and the only way to deal damage is a thrown hatchet.
// Pure data and maths, no React or three.js: the scene only draws what this says, and the tests
// can play whole matches.
//
// Coordinates are [x, z] on the pit floor, centred on the pit. You hold the near half (+z, towards
// the camera); the bot holds the far half (-z). Times are in seconds of match time.

export type FighterId = 'you' | 'bot';

export interface Point {
    x: number;
    z: number;
}

export const ARENA_RADIUS = 13;
/** Half the width of the lantern line: the strip neither fighter may stand on. */
export const LINE_HALF_WIDTH = 0.7;
export const BODY_RADIUS = 1.1;
export const MOVE_SPEED = 7;
export const MAX_HP = 100;

export const HATCHET = {
    speed: 38,
    range: 21,
    radius: 0.9,
    /** The throw leaves the hand this long after it is called, so a sharp eye can see it coming. */
    windUp: 0.25,
    cooldown: 4,
    damage: 20,
} as const;

/** A hit slows the target, which is what makes the follow-up throw land. */
export const SLOW = { factor: 0.6, seconds: 2 } as const;
export const BLINK = { distance: 7, cooldown: 20 } as const;
export const HASTE = { factor: 1.5, seconds: 5, cooldown: 25 } as const;

export const ROUNDS_TO_WIN = 2;
export const COUNTDOWN_SECONDS = 3;
export const ROUND_BREAK_SECONDS = 2.5;

/** Centre-to-centre distance at which a hatchet touches a fighter. */
export const HIT_DISTANCE = BODY_RADIUS + HATCHET.radius;

const START_DEPTH = 7;

export interface Fighter {
    id: FighterId;
    x: number;
    z: number;
    /** Velocity over the last step, for aiming ahead of a moving target. */
    vx: number;
    vz: number;
    /** Yaw, so that the model's +z points this way. */
    facing: number;
    goal: Point | null;
    hp: number;
    /** A throw that has been called and not yet released. Movement waits for it. */
    windUp: { endsAt: number; target: Point } | null;
    throwReadyAt: number;
    blinkReadyAt: number;
    hasteReadyAt: number;
    hasteUntil: number;
    slowUntil: number;
    /** Over the whole match. */
    throws: number;
    hits: number;
}

export interface Hatchet {
    id: number;
    owner: FighterId;
    x: number;
    z: number;
    /** Unit direction of travel. */
    dx: number;
    dz: number;
    travelled: number;
}

export type Phase = 'countdown' | 'fight' | 'roundOver' | 'matchOver';

export type Action = 'throw' | 'blink' | 'haste';

export type DuelEvent =
    | { type: 'roundStart'; round: number }
    | { type: 'fight' }
    | { type: 'throw'; who: FighterId; hatchet: number }
    | { type: 'hit'; who: FighterId; by: FighterId; x: number; z: number; hp: number }
    | { type: 'miss'; hatchet: number }
    | { type: 'blink'; who: FighterId; from: Point; to: Point }
    | { type: 'haste'; who: FighterId }
    | { type: 'denied'; who: FighterId; action: Action }
    | { type: 'roundOver'; winner: FighterId }
    | { type: 'matchOver'; winner: FighterId };

export interface Duel {
    time: number;
    phase: Phase;
    /** When the countdown or the break between rounds ends. */
    phaseEndsAt: number;
    round: number;
    wins: Record<FighterId, number>;
    fighters: Record<FighterId, Fighter>;
    hatchets: Hatchet[];
    nextHatchetId: number;
    /** Everything that happened since the last drain, for the UI. */
    events: DuelEvent[];
    winner: FighterId | null;
}

export type Command =
    | { type: 'move'; to: Point }
    | { type: 'throw'; at: Point }
    | { type: 'blink'; toward: Point }
    | { type: 'haste' };

export const opponentOf = (id: FighterId): FighterId => (id === 'you' ? 'bot' : 'you');

/** +1 for the near half, -1 for the far half. */
export const sideOf = (id: FighterId): 1 | -1 => (id === 'you' ? 1 : -1);

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Yaw that points a model's +z along (dx, dz). */
export const yawOf = (dx: number, dz: number) => Math.atan2(dx, dz);

/** Nearest spot a fighter may stand on: inside the pit wall and on their own side of the lantern line. */
export function clampToSide(id: FighterId, p: Point): Point {
    const side = sideOf(id);
    const minDepth = LINE_HALF_WIDTH + BODY_RADIUS;
    const maxR = ARENA_RADIUS - BODY_RADIUS;
    const r = Math.hypot(p.x, p.z);
    if (p.z * side >= minDepth && r <= maxR) return { x: p.x, z: p.z };
    if (r > maxR) {
        const onWall = { x: (p.x * maxR) / r, z: (p.z * maxR) / r };
        if (onWall.z * side >= minDepth) return onWall;
    }
    // Otherwise the nearest allowed spot is on the line's edge, between the two corners with the wall.
    const chord = Math.sqrt(maxR * maxR - minDepth * minDepth);
    return { x: clamp(p.x, -chord, chord), z: minDepth * side };
}

function freshFighter(id: FighterId, keep?: Fighter): Fighter {
    const side = sideOf(id);
    return {
        id,
        x: 0,
        z: START_DEPTH * side,
        vx: 0,
        vz: 0,
        facing: yawOf(0, -side),
        goal: null,
        hp: MAX_HP,
        windUp: null,
        throwReadyAt: 0,
        blinkReadyAt: 0,
        hasteReadyAt: 0,
        hasteUntil: -1,
        slowUntil: -1,
        throws: keep?.throws ?? 0,
        hits: keep?.hits ?? 0,
    };
}

function startRound(duel: Duel, round: number) {
    duel.round = round;
    duel.phase = 'countdown';
    duel.phaseEndsAt = duel.time + COUNTDOWN_SECONDS;
    duel.hatchets = [];
    for (const id of ['you', 'bot'] as const) {
        const fighter = freshFighter(id, duel.fighters[id]);
        // Cooldowns count from the start of the fight, so both sides open with everything ready.
        fighter.throwReadyAt = fighter.blinkReadyAt = fighter.hasteReadyAt = duel.phaseEndsAt;
        duel.fighters[id] = fighter;
    }
    duel.events.push({ type: 'roundStart', round });
}

export function createDuel(): Duel {
    const duel: Duel = {
        time: 0,
        phase: 'countdown',
        phaseEndsAt: 0,
        round: 1,
        wins: { you: 0, bot: 0 },
        fighters: { you: freshFighter('you'), bot: freshFighter('bot') },
        hatchets: [],
        nextHatchetId: 1,
        events: [],
        winner: null,
    };
    startRound(duel, 1);
    return duel;
}

/** Give an order. Returns false, with a 'denied' event for skills, if it cannot happen now. */
export function command(duel: Duel, who: FighterId, cmd: Command): boolean {
    const f = duel.fighters[who];
    const denied = (action: Action) => {
        duel.events.push({ type: 'denied', who, action });
        return false;
    };
    if (duel.phase !== 'fight' || f.hp <= 0) return cmd.type === 'move' ? false : denied(cmd.type);

    switch (cmd.type) {
        case 'move':
            f.goal = clampToSide(who, cmd.to);
            return true;
        case 'throw': {
            if (duel.time < f.throwReadyAt || f.windUp) return denied('throw');
            f.windUp = { endsAt: duel.time + HATCHET.windUp, target: { ...cmd.at } };
            f.throwReadyAt = duel.time + HATCHET.cooldown;
            if (cmd.at.x !== f.x || cmd.at.z !== f.z) f.facing = yawOf(cmd.at.x - f.x, cmd.at.z - f.z);
            return true;
        }
        case 'blink': {
            if (duel.time < f.blinkReadyAt) return denied('blink');
            let dx = cmd.toward.x - f.x;
            let dz = cmd.toward.z - f.z;
            let len = Math.hypot(dx, dz);
            if (len < 1e-3) {
                // No direction given: blink the way the fighter faces.
                dx = Math.sin(f.facing);
                dz = Math.cos(f.facing);
                len = 1;
            }
            const reach = Math.min(len, BLINK.distance);
            const from = { x: f.x, z: f.z };
            const to = clampToSide(who, { x: f.x + (dx / len) * reach, z: f.z + (dz / len) * reach });
            f.x = to.x;
            f.z = to.z;
            f.blinkReadyAt = duel.time + BLINK.cooldown;
            duel.events.push({ type: 'blink', who, from, to });
            return true;
        }
        case 'haste':
            if (duel.time < f.hasteReadyAt) return denied('haste');
            f.hasteUntil = duel.time + HASTE.seconds;
            f.hasteReadyAt = duel.time + HASTE.cooldown;
            duel.events.push({ type: 'haste', who });
            return true;
    }
}

export function moveSpeed(duel: Duel, f: Fighter): number {
    let speed = MOVE_SPEED;
    if (duel.time < f.slowUntil) speed *= SLOW.factor;
    if (duel.time < f.hasteUntil) speed *= HASTE.factor;
    return speed;
}

function release(duel: Duel, f: Fighter) {
    const target = f.windUp!.target;
    f.windUp = null;
    let dx = target.x - f.x;
    let dz = target.z - f.z;
    let len = Math.hypot(dx, dz);
    if (len < 1e-3) {
        dx = Math.sin(f.facing);
        dz = Math.cos(f.facing);
        len = 1;
    }
    dx /= len;
    dz /= len;
    f.facing = yawOf(dx, dz);
    f.throws += 1;
    const hatchet: Hatchet = { id: duel.nextHatchetId++, owner: f.id, x: f.x, z: f.z, dx, dz, travelled: 0 };
    duel.hatchets.push(hatchet);
    duel.events.push({ type: 'throw', who: f.id, hatchet: hatchet.id });
}

function walk(duel: Duel, f: Fighter, dt: number) {
    f.vx = 0;
    f.vz = 0;
    if (f.windUp || !f.goal) return;
    const dx = f.goal.x - f.x;
    const dz = f.goal.z - f.z;
    const len = Math.hypot(dx, dz);
    const stride = moveSpeed(duel, f) * dt;
    if (len <= stride) {
        f.x = f.goal.x;
        f.z = f.goal.z;
        f.goal = null;
    } else {
        f.x += (dx / len) * stride;
        f.z += (dz / len) * stride;
    }
    if (len > 1e-3) {
        f.vx = (dx / len) * Math.min(stride, len) / dt;
        f.vz = (dz / len) * Math.min(stride, len) / dt;
        f.facing = yawOf(dx, dz);
    }
}

/** Distance from point p to the segment a-b. */
export function distanceToSegment(p: Point, a: Point, b: Point): number {
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const lengthSq = abx * abx + abz * abz;
    const t = lengthSq === 0 ? 0 : clamp(((p.x - a.x) * abx + (p.z - a.z) * abz) / lengthSq, 0, 1);
    return Math.hypot(p.x - (a.x + abx * t), p.z - (a.z + abz * t));
}

function endRound(duel: Duel, winner: FighterId) {
    duel.wins[winner] += 1;
    duel.hatchets = [];
    for (const f of Object.values(duel.fighters)) {
        f.goal = null;
        f.windUp = null;
        f.vx = f.vz = 0;
    }
    duel.events.push({ type: 'roundOver', winner });
    if (duel.wins[winner] >= ROUNDS_TO_WIN) {
        duel.phase = 'matchOver';
        duel.winner = winner;
        duel.events.push({ type: 'matchOver', winner });
    } else {
        duel.phase = 'roundOver';
        duel.phaseEndsAt = duel.time + ROUND_BREAK_SECONDS;
    }
}

function flyHatchets(duel: Duel, dt: number) {
    const kept: Hatchet[] = [];
    for (const h of duel.hatchets) {
        if (duel.phase !== 'fight') break;
        const step = Math.min(HATCHET.speed * dt, HATCHET.range - h.travelled);
        const from = { x: h.x, z: h.z };
        h.x += h.dx * step;
        h.z += h.dz * step;
        h.travelled += step;
        const target = duel.fighters[opponentOf(h.owner)];
        if (target.hp > 0 && distanceToSegment(target, from, h) <= HIT_DISTANCE) {
            target.hp = Math.max(0, target.hp - HATCHET.damage);
            target.slowUntil = duel.time + SLOW.seconds;
            duel.fighters[h.owner].hits += 1;
            duel.events.push({ type: 'hit', who: target.id, by: h.owner, x: target.x, z: target.z, hp: target.hp });
            if (target.hp <= 0) endRound(duel, h.owner);
            continue;
        }
        if (h.travelled >= HATCHET.range - 1e-6) {
            duel.events.push({ type: 'miss', hatchet: h.id });
            continue;
        }
        kept.push(h);
    }
    if (duel.phase === 'fight') duel.hatchets = kept;
}

/** Advance the match by dt seconds. */
export function step(duel: Duel, dt: number) {
    if (duel.phase === 'matchOver') return;
    duel.time += dt;

    if (duel.phase === 'countdown') {
        if (duel.time < duel.phaseEndsAt) return;
        duel.phase = 'fight';
        duel.events.push({ type: 'fight' });
    }
    if (duel.phase === 'roundOver') {
        if (duel.time >= duel.phaseEndsAt) startRound(duel, duel.round + 1);
        return;
    }

    for (const f of Object.values(duel.fighters)) {
        if (f.hp <= 0) continue;
        if (f.windUp && duel.time >= f.windUp.endsAt) release(duel, f);
        walk(duel, f, dt);
    }
    flyHatchets(duel, dt);
}
