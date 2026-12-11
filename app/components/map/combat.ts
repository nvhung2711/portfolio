// Skillshot combat state, shared by the scene (which simulates it) and the HUD (which shows it).
// Plain mutable data read every frame, plus a small event channel for one-off UI moments.

export type SkillKey = 'Q' | 'W' | 'E' | 'R';

export interface Skill {
    key: SkillKey;
    name: string;
    blurb: string;
    cooldown: number;
    cost: number;
}

export const SKILLS: Skill[] = [
    { key: 'Q', name: 'Spark bolt', blurb: 'Fast skillshot towards the cursor', cooldown: 0.8, cost: 10 },
    { key: 'W', name: 'Arc burst', blurb: 'Blast an area at the cursor after a short delay', cooldown: 4, cost: 25 },
    { key: 'E', name: 'Blink dash', blurb: 'Dash towards the cursor to dodge', cooldown: 3.5, cost: 15 },
    { key: 'R', name: 'Comet', blurb: 'Huge bolt that pierces everything in its path', cooldown: 12, cost: 50 },
];

export const skillByKey = (key: SkillKey) => SKILLS.find((s) => s.key === key) as Skill;

export const MAX_HP = 100;
export const MAX_FOCUS = 100;
/** Seconds the hero stays "in combat" (and a target) after attacking. */
export const COMBAT_WINDOW = 8;
export const RESPAWN_SECONDS = 4;
export const GOLD_PER_LAST_HIT = 21;

export const combat = {
    hp: MAX_HP,
    focus: MAX_FOCUS,
    /** Map-clock time at which each skill is ready again. */
    readyAt: { Q: 0, W: 0, E: 0, R: 0 } as Record<SkillKey, number>,
    /** Map-clock time until which enemies fight back. */
    aggroUntil: -1,
    /** Map-clock time of respawn while dead, else null. */
    respawnAt: null as number | null,
    lastHits: 0,
    /** Ground point under the cursor. */
    aim: { x: 0, z: 0, valid: false },
    /** Skills asked for by the HUD or keyboard, cast by the scene on its next frame. */
    queue: [] as SkillKey[],
    /** Latest map-clock time, for the HUD. */
    now: 0,
};

export type CombatEvent =
    | { type: 'cast'; key: SkillKey; cooldown: number }
    | { type: 'hit'; damage: number }
    | { type: 'death'; respawnIn: number }
    | { type: 'respawn' }
    | { type: 'denied'; key: SkillKey; reason: 'cooldown' | 'focus' | 'dead' };

const listeners = new Set<(event: CombatEvent) => void>();

export function onCombat(listener: (event: CombatEvent) => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

export function emitCombat(event: CombatEvent) {
    listeners.forEach((listener) => listener(event));
}

export function requestCast(key: SkillKey) {
    if (combat.queue.length < 4) combat.queue.push(key);
}

export function resetCombat() {
    combat.hp = MAX_HP;
    combat.focus = MAX_FOCUS;
    combat.readyAt = { Q: 0, W: 0, E: 0, R: 0 };
    combat.aggroUntil = -1;
    combat.respawnAt = null;
    combat.lastHits = 0;
    combat.queue.length = 0;
}
