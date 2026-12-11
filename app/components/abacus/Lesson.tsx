'use client';

import { useState } from 'react';
import Abacus from './Abacus';
import { abacusFromNumber, abacusValue } from './soroban';

type Step = {
    title: string;
    body: string;
    task: string;
    start: number;
    target: number;
};

const STEPS: readonly Step[] = [
    {
        title: 'Earth beads are worth 1',
        body: 'Below the bar sit four earth beads. A bead counts when it touches the bar, and each one is worth 1. The rightmost rod is the ones rod.',
        task: 'Set 3 on the ones rod: tap the third earth bead and the two above it come along.',
        start: 0,
        target: 3,
    },
    {
        title: 'The heaven bead is worth 5',
        body: 'Above the bar sits one heaven bead, worth 5. Together with the earth beads it makes every digit from 5 to 9.',
        task: 'Set 7: the heaven bead plus two earth beads.',
        start: 0,
        target: 7,
    },
    {
        title: 'Every rod is a place',
        body: 'Rods work like digits on paper: ones on the right, then tens, hundreds and so on. The dots on the bar mark every third rod, so your eye finds the ones rod quickly.',
        task: 'Set 37 across the tens and ones rods.',
        start: 0,
        target: 37,
    },
    {
        title: 'Small friends make 5',
        body: 'Add 3 to 4 and the ones rod has no three earth beads left. 3 and 2 are small friends: they make 5. So bring the heaven bead down (+5) and take two earth beads away (−2).',
        task: 'The abacus shows 4. Add 3.',
        start: 4,
        target: 7,
    },
    {
        title: 'Big friends make 10',
        body: 'Add 5 to 8 and the ones rod cannot hold it. 5 and 5 are big friends: they make 10. So push up one bead on the tens rod (+10) and lift the heaven bead away on the ones rod (−5).',
        task: 'The abacus shows 8. Add 5.',
        start: 8,
        target: 13,
    },
];

export default function Lesson({ onCompete }: { onCompete: () => void }) {
    const [stepIndex, setStepIndex] = useState(0);
    const [abacus, setAbacus] = useState(() => abacusFromNumber(STEPS[0].start));
    const step = STEPS[stepIndex];
    const solved = abacusValue(abacus) === step.target;
    const last = stepIndex === STEPS.length - 1;

    function goTo(index: number) {
        setStepIndex(index);
        setAbacus(abacusFromNumber(STEPS[index].start));
    }

    return (
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            <div>
                <ol className="flex gap-2" aria-label="Lesson steps">
                    {STEPS.map((candidate, index) => (
                        <li key={candidate.title}>
                            <button
                                type="button"
                                onClick={() => goTo(index)}
                                aria-label={`Step ${index + 1}: ${candidate.title}`}
                                aria-current={index === stepIndex ? 'step' : undefined}
                                className={`h-2.5 w-8 rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-300 ${
                                    index === stepIndex ? 'bg-pink-400' : index < stepIndex ? 'bg-pink-400/45' : 'bg-white/20 hover:bg-white/35'
                                }`}
                            />
                        </li>
                    ))}
                </ol>
                <p className="mt-6 text-xs font-bold uppercase tracking-widest text-pink-300">
                    Step {stepIndex + 1} of {STEPS.length}
                </p>
                <h2 className="mt-1 font-poppins text-2xl font-bold sm:text-3xl">{step.title}</h2>
                <p className="mt-3 text-[15px] leading-relaxed text-white/80">{step.body}</p>

                <div
                    className={`mt-6 rounded-2xl p-4 ring-1 transition-colors ${solved ? 'bg-emerald-400/15 ring-emerald-300/50' : 'bg-white/5 ring-white/15'}`}
                    aria-live="polite"
                >
                    <p className="text-xs font-bold uppercase tracking-widest text-white/60">{solved ? 'Nailed it' : 'Your turn'}</p>
                    <p className="mt-1 font-semibold">{solved ? (last ? 'That is the whole method. You are ready to race the clock.' : 'Spot on. On to the next one.') : step.task}</p>
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                    {last && solved ? (
                        <button type="button" onClick={onCompete} className={primaryButton}>
                            Try compete mode →
                        </button>
                    ) : (
                        <button type="button" onClick={() => goTo(stepIndex + 1)} disabled={!solved} className={primaryButton}>
                            Next step →
                        </button>
                    )}
                    <button type="button" onClick={() => setAbacus(abacusFromNumber(step.start))} className={secondaryButton}>
                        Start again
                    </button>
                </div>
            </div>

            <Abacus value={abacus} onChange={setAbacus} label="Practice abacus" showValue />
        </div>
    );
}

export const primaryButton =
    'inline-flex items-center gap-2 rounded-full bg-pink-400 px-5 py-2.5 font-bold text-[#1b1535] shadow-[0_0_24px_rgb(255_95_162/0.45)] transition hover:bg-pink-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-300 disabled:cursor-not-allowed disabled:bg-white/15 disabled:text-white/50 disabled:shadow-none';

export const secondaryButton =
    'inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-semibold text-white/85 ring-1 ring-white/25 transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-300';
