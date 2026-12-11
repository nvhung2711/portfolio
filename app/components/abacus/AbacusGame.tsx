'use client';

import Link from 'next/link';
import { useState } from 'react';
import Lesson from './Lesson';
import Sprint from './Sprint';

type Tab = 'learn' | 'compete';

const TABS: readonly { id: Tab; label: string }[] = [
    { id: 'learn', label: 'Learn' },
    { id: 'compete', label: 'Compete' },
];

export default function AbacusGame() {
    const [tab, setTab] = useState<Tab>('learn');

    return (
        <div className="min-h-dvh bg-[radial-gradient(ellipse_at_top,#4a3a82_0%,#2a2152_45%,#16112c_100%)] text-white">
            <div className="mx-auto max-w-5xl px-5 pb-16 pt-6 sm:px-8">
                <nav className="flex items-center justify-between gap-4 text-sm font-semibold">
                    <Link href="/" className="rounded-full text-white/80 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink-300">
                        ← Back to town
                    </Link>
                    <Link href="/arcade" className="rounded-full text-white/80 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink-300">
                        Play MOBA enjoyer →
                    </Link>
                </nav>

                <header className="mt-10 max-w-2xl">
                    <p className="text-xs font-bold uppercase tracking-widest text-pink-300">Arcade · Abacus sprint</p>
                    <h1 className="mt-2 font-poppins text-4xl font-black sm:text-5xl">Abacus sprint</h1>
                    <p className="mt-4 text-[15px] leading-relaxed text-white/80 sm:text-base">
                        As a kid I placed 2nd in an international mental arithmetic competition, working sums on a UCMAS abacus. Learn how it works here, then race the clock the way we did on competition day.
                    </p>
                </header>

                <div className="mt-8 inline-flex rounded-full bg-white/5 p-1 ring-1 ring-white/15" role="tablist" aria-label="Mode">
                    {TABS.map(({ id, label }) => (
                        <button
                            key={id}
                            type="button"
                            role="tab"
                            id={`tab-${id}`}
                            aria-selected={tab === id}
                            aria-controls={`panel-${id}`}
                            onClick={() => setTab(id)}
                            className={`rounded-full px-5 py-2 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-300 ${
                                tab === id ? 'bg-pink-400 text-[#1b1535]' : 'text-white/75 hover:text-white'
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                <section id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} className="mt-8 rounded-3xl bg-[#1b1535]/70 p-5 ring-1 ring-white/10 sm:p-8">
                    {tab === 'learn' ? <Lesson onCompete={() => setTab('compete')} /> : <Sprint />}
                </section>
            </div>
        </div>
    );
}
