// The match being played, shared by the 3D scene (which advances it every frame) and the DOM HUD.
// Per-frame values are read straight from the duel; one-off moments go out as events, so React
// only re-renders when something the HUD shows in text changes.

import { seededRandom } from '../map/world';
import { LEVELS, createBrain, runBot, type Brain, type Level } from './bot';
import { command, createDuel, step, type Action, type Command, type Duel, type DuelEvent, type Point } from './rules';

interface Session {
    duel: Duel;
    brain: Brain;
    level: Level;
    random: () => number;
    /** Advancing: false on the menu, where the pit stands still behind it. */
    running: boolean;
    /** The pit-floor point under the cursor or the last tap. */
    aim: Point;
    /** A skill picked from its button, cast at the next tap or click on the floor. */
    targeting: Exclude<Action, 'haste'> | null;
}

export const session: Session = {
    duel: createDuel(),
    brain: createBrain(),
    level: 'medium',
    random: Math.random,
    running: false,
    aim: { x: 0, z: -7 },
    targeting: null,
};

const listeners = new Set<(event: DuelEvent) => void>();

export function onDuel(listener: (event: DuelEvent) => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

function flush() {
    const events = session.duel.events.splice(0);
    for (const event of events) listeners.forEach((listener) => listener(event));
}

export function startMatch(level: Level) {
    session.duel = createDuel();
    session.brain = createBrain();
    session.level = level;
    session.random = seededRandom(Math.floor(Math.random() * 2 ** 31));
    session.targeting = null;
    session.running = true;
    flush();
}

/** Back to the menu: the pit resets and stands still. */
export function leaveMatch() {
    session.duel = createDuel();
    session.duel.events.length = 0;
    session.running = false;
    session.targeting = null;
}

/** One frame of the match: the bot thinks, then the world moves. */
export function advance(dt: number) {
    if (!session.running) return;
    runBot(session.duel, session.brain, LEVELS[session.level], session.random);
    step(session.duel, dt);
    flush();
}

/** An order from the player: keyboard, mouse, touch or HUD button. */
export function act(cmd: Command) {
    if (!session.running) return;
    command(session.duel, 'you', cmd);
    flush();
}

/** Cast a skill at the cursor (keyboard), or arm it for the next tap (buttons on touch screens). */
export function castSkill(action: Action, arm: boolean) {
    if (action === 'haste') return act({ type: 'haste' });
    if (arm) {
        session.targeting = session.targeting === action ? null : action;
        return;
    }
    act(action === 'throw' ? { type: 'throw', at: session.aim } : { type: 'blink', toward: session.aim });
}
