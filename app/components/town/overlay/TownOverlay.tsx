'use client';

// Everything drawn over the town in HTML: the top bar with contact links, the welcome card,
// the section nav, the "go in" prompt and the panel for the open building.
// It renders on the server too, so the greeting and links are there before the 3D loads.

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { contactLinks } from '@/app/constants/map';
import ThemeToggle from '../../map/ThemeToggle';
import { SECTION_BUILDINGS, sectionById, type SectionId } from '../townPlan';
import { closeBuilding, dismissWelcome, openBuilding, stepBuilding, useTown } from '../store';
import { PanelBody } from './panels';

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500';
const pill = `pointer-events-auto inline-flex items-center gap-2 rounded-full bg-white/90 px-3.5 py-2 text-sm font-semibold text-slate-800 shadow-md ring-1 ring-black/5 backdrop-blur transition hover:bg-white hover:text-blue-600 ${focusRing}`;

const github = contactLinks.find((l) => l.id === 'github');
const linkedin = contactLinks.find((l) => l.id === 'linkedin');

function TopBar() {
    return (
        <header className="pointer-events-none absolute inset-x-3 top-3 z-30 flex items-start justify-between gap-3 sm:inset-x-5 sm:top-5">
            <div className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-white/90 py-1.5 pl-1.5 pr-4 shadow-md ring-1 ring-black/5 backdrop-blur">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500 text-sm font-extrabold text-white">HN</span>
                <span className="leading-tight">
                    <span className="block whitespace-nowrap text-sm font-bold text-slate-900">Harry Nguyen</span>
                    <span className="hidden text-xs font-medium text-slate-500 sm:block">Software engineer · Sydney</span>
                </span>
            </div>
            <nav aria-label="Elsewhere" className="flex flex-wrap items-center justify-end gap-2">
                {github && (
                    <a href={github.href} target="_blank" rel="noopener noreferrer" className={pill} aria-label="GitHub (opens in a new tab)">
                        <Image src="/assets/icons/github.svg" alt="" width={18} height={18} className="h-[18px] w-[18px]" />
                        <span className="hidden md:inline">GitHub</span>
                    </a>
                )}
                {linkedin && (
                    <a href={linkedin.href} target="_blank" rel="noopener noreferrer" className={pill} aria-label="LinkedIn (opens in a new tab)">
                        <Image src="/assets/icons/linkedin.svg" alt="" width={18} height={18} className="h-[18px] w-[18px]" />
                        <span className="hidden md:inline">LinkedIn</span>
                    </a>
                )}
                <button type="button" onClick={() => openBuilding('post')} className={`${pill} !bg-blue-500 !text-white hover:!bg-blue-600`}>
                    Contact
                </button>
                <span className="pointer-events-auto hidden sm:block">
                    <ThemeToggle />
                </span>
            </nav>
        </header>
    );
}

function Welcome() {
    const show = useTown((s) => s.welcome && s.open === null);
    if (!show) return null;
    return (
        <div className="pointer-events-none absolute inset-x-3 bottom-[5.5rem] z-30 flex justify-center sm:bottom-24">
            <div className="pointer-events-auto w-full max-w-[34rem] rounded-3xl bg-white/95 p-5 shadow-2xl ring-1 ring-black/5 backdrop-blur sm:p-7">
                <p className="text-xs font-bold uppercase tracking-widest text-blue-500">Welcome to my town</p>
                <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">Hi, I&apos;m Harry 👋</h1>
                <p className="mt-2 text-[15px] leading-relaxed text-slate-700 sm:text-base">
                    A software engineer in Sydney, building AI systems that B2B teams in compliance-heavy industries can rely on.
                </p>
                <p className="mt-3 text-sm leading-relaxed text-slate-500">
                    Each building holds part of my portfolio. Click one to look inside, or pick a section below.
                    <span className="hidden md:inline"> You can also walk around with WASD.</span>
                </p>
                <div className="mt-5 flex flex-wrap gap-2.5">
                    <button
                        type="button"
                        onClick={dismissWelcome}
                        className={`rounded-full bg-blue-500 px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-blue-600 ${focusRing}`}
                    >
                        Start exploring
                    </button>
                    <Link href="/overview" className={`rounded-full px-4 py-2.5 text-sm font-semibold text-blue-600 ring-1 ring-blue-500/25 transition hover:bg-blue-50 ${focusRing}`}>
                        Read it as a page →
                    </Link>
                </div>
            </div>
        </div>
    );
}

function SectionNav() {
    const hidden = useTown((s) => s.open !== null);
    const hovered = useTown((s) => s.hovered);
    if (hidden) return null;
    return (
        <nav aria-label="Sections" className="pointer-events-none absolute inset-x-0 bottom-3 z-30 flex justify-center px-3 sm:bottom-5">
            <ul className="pointer-events-auto flex max-w-full gap-1 overflow-x-auto rounded-2xl bg-white/90 p-1.5 shadow-lg ring-1 ring-black/5 backdrop-blur [scrollbar-width:none]">
                {SECTION_BUILDINGS.map((b) => (
                    <li key={b.id} className="shrink-0">
                        <button
                            type="button"
                            onClick={() => openBuilding(b.id)}
                            aria-keyshortcuts={b.key}
                            title={`${b.name}: ${b.blurb}`}
                            className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition ${focusRing} ${
                                hovered === b.id ? 'bg-blue-500 text-white' : 'text-slate-700 hover:bg-blue-50 hover:text-blue-600'
                            }`}
                        >
                            <kbd className={`hidden h-5 min-w-5 items-center justify-center rounded-md px-1 font-sans text-[11px] font-bold md:flex ${hovered === b.id ? 'bg-white/25' : 'bg-slate-100 text-slate-500'}`}>
                                {b.key}
                            </kbd>
                            {b.section}
                        </button>
                    </li>
                ))}
            </ul>
        </nav>
    );
}

function DoorPrompt() {
    const atDoor = useTown((s) => (s.open === null ? s.atDoor : null));
    if (!atDoor) return null;
    const b = sectionById(atDoor);
    return (
        <div className="pointer-events-none absolute inset-x-0 bottom-[4.75rem] z-30 flex justify-center sm:bottom-[5.5rem]">
            <button
                type="button"
                onClick={() => openBuilding(atDoor)}
                className={`pointer-events-auto flex items-center gap-2 rounded-full bg-slate-900/90 px-4 py-2 text-sm font-semibold text-white shadow-lg transition hover:bg-slate-900 ${focusRing}`}
            >
                <kbd className="hidden rounded-md bg-white/20 px-1.5 font-sans text-xs font-bold md:inline">E</kbd>
                Go into the {b.name.toLowerCase()}
            </button>
        </div>
    );
}

function Panel() {
    const open = useTown((s) => s.open);
    const heading = useRef<HTMLHeadingElement>(null);
    const body = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        body.current?.scrollTo({ top: 0 });
        heading.current?.focus({ preventScroll: true });
    }, [open]);
    if (!open) return null;
    const b = sectionById(open);
    const index = SECTION_BUILDINGS.indexOf(b);
    const prev = SECTION_BUILDINGS[(index - 1 + SECTION_BUILDINGS.length) % SECTION_BUILDINGS.length];
    const next = SECTION_BUILDINGS[(index + 1) % SECTION_BUILDINGS.length];
    return (
        <aside
            key={open}
            data-town-panel
            aria-labelledby="town-panel-title"
            className="pointer-events-auto absolute inset-x-0 bottom-0 z-40 flex h-[58svh] flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl ring-1 ring-black/5 motion-safe:animate-[town-sheet_0.3s_ease-out] md:inset-x-auto md:bottom-6 md:right-6 md:top-24 md:h-auto md:w-[480px] md:rounded-3xl md:motion-safe:animate-[town-panel_0.3s_ease-out]"
        >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 pb-4 pt-5">
                <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-blue-500">{b.name}</p>
                    <h2 id="town-panel-title" ref={heading} tabIndex={-1} className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-900 outline-none">
                        {b.section}
                    </h2>
                </div>
                <button
                    type="button"
                    onClick={closeBuilding}
                    aria-label="Close and step back outside (Esc)"
                    className={`-mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 ${focusRing}`}
                >
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                        <path d="M6 6l12 12M18 6 6 18" />
                    </svg>
                </button>
            </div>
            <div ref={body} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5">
                <PanelBody id={open} />
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-4 py-3">
                <button type="button" onClick={() => stepBuilding(-1)} className={`rounded-full px-3 py-1.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-blue-600 ${focusRing}`}>
                    ← {prev.section}
                </button>
                <button type="button" onClick={() => stepBuilding(1)} className={`rounded-full px-3 py-1.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-blue-600 ${focusRing}`}>
                    {next.section} →
                </button>
            </div>
        </aside>
    );
}

function useTownKeys() {
    const atDoor = useTown((s) => s.atDoor);
    const open = useTown((s) => s.open);
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.metaKey || e.ctrlKey || e.altKey) return;
            const el = e.target as HTMLElement | null;
            if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return;
            if (window.scrollY > window.innerHeight / 2) return;
            if (e.key === 'Escape' && open) {
                closeBuilding();
                return;
            }
            const building = SECTION_BUILDINGS.find((b) => b.key === e.key);
            if (building) {
                openBuilding(building.id);
                return;
            }
            // E (or Enter on the map itself) goes in through the door the hero is at.
            const onMap = !el || el === document.body;
            if (!open && atDoor && (e.key.toLowerCase() === 'e' || (e.key === 'Enter' && onMap))) {
                e.preventDefault();
                openBuilding(atDoor as SectionId);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [atDoor, open]);
}

export default function TownOverlay() {
    useTownKeys();
    return (
        <div className="pointer-events-none absolute inset-0 z-30">
            <TopBar />
            <Welcome />
            <DoorPrompt />
            <SectionNav />
            <Panel />
        </div>
    );
}
