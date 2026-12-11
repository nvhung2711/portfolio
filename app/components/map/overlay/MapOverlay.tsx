'use client';

import Image from 'next/image';
import { useEffect } from 'react';
import HomeInfo from '../../HomeInfo';
import Hud from './Hud';
import { closeCard, focusRegion, showPoi, useMapState } from '../mapStore';
import { type Poi, poiById, poisIn, REGIONS, structureTitle } from '../world';

function RegionNav() {
    const activeRegion = useMapState((s) => s.activeRegion);
    return (
        <nav
            aria-label="Map areas"
            className="pointer-events-auto absolute inset-x-0 top-[72px] z-20 flex justify-center px-3 sm:top-20"
        >
            <ul className="flex max-w-full gap-1.5 overflow-x-auto rounded-full bg-white/85 p-1.5 shadow-md ring-1 ring-blue-500/15 backdrop-blur [scrollbar-width:none]">
                {REGIONS.map((region) => {
                    const active = activeRegion === region.id;
                    return (
                        <li key={region.id} className="shrink-0">
                            <button
                                type="button"
                                aria-pressed={active}
                                onClick={() => (region.id === 'base' || region.id === 'overview' ? focusOnly(region.id) : focusRegion(region.id))}
                                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition sm:px-3.5 sm:text-sm ${
                                    active ? 'bg-blue-500 text-white shadow' : 'text-slate-600 hover:bg-blue-500/10 hover:text-blue-500'
                                }`}
                            >
                                {region.title}
                            </button>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}

/** Base and overview have no cards: just move the camera. */
function focusOnly(id: 'base' | 'overview') {
    focusRegion(id);
    closeCard();
}

function CardBody({ poi }: { poi: Poi }) {
    switch (poi.kind) {
        case 'tower': {
            const job = poi.experience;
            return (
                <>
                    <Header kicker={`Top lane · ${structureTitle(poi.structure)}`} title={job.company_name} icon={job.icon} iconBg={job.iconBg} />
                    <p className="mt-1 text-sm font-medium text-slate-700">{job.title}</p>
                    <p className="text-xs text-slate-500">{job.date}</p>
                    <ul className="mt-3 list-disc space-y-1.5 pl-4 text-sm text-slate-600 marker:text-blue-500">
                        {job.points.map((point) => (
                            <li key={point}>{point}</li>
                        ))}
                    </ul>
                </>
            );
        }
        case 'checkpoint': {
            const project = poi.project;
            return (
                <>
                    <Header
                        kicker={`Mid lane · ${structureTitle(poi.structure)}`}
                        title={project.name}
                        icon={project.iconUrl}
                        iconBg="#ffffff"
                    />
                    <p className="mt-3 text-sm text-slate-600">{project.description}</p>
                    {project.link && (
                        <a href={project.link} target="_blank" rel="noopener noreferrer" className="neo-brutalism-white mt-4 inline-flex px-4 py-2 text-sm font-semibold text-blue-500">
                            View project ↗
                        </a>
                    )}
                </>
            );
        }
        case 'beat':
            return (
                <>
                    <Header kicker={`Bot lane · ${structureTitle(poi.structure)}`} title={poi.beat.title} />
                    <p className="mt-3 text-sm text-slate-600">{poi.beat.body}</p>
                </>
            );
        case 'camp':
            return (
                <>
                    <Header kicker="Jungle · Skill camp" title={poi.group.name} />
                    <ul className="mt-3 flex flex-wrap gap-2">
                        {poi.group.skills.map((skill) => (
                            <li key={skill.name} className="flex items-center gap-2 rounded-lg bg-blue-500/5 px-2.5 py-1.5 text-sm font-medium text-slate-700 ring-1 ring-blue-500/10">
                                <Image src={skill.imageUrl} alt="" width={20} height={20} className="h-5 w-5 object-contain" />
                                {skill.name}
                            </li>
                        ))}
                    </ul>
                </>
            );
        case 'objective':
            return (
                <>
                    <Header kicker="River pit · Now" title={poi.objective.title} />
                    <p className="mt-3 text-sm text-slate-600">{poi.objective.body}</p>
                    {poi.objective.action && (
                        <button
                            type="button"
                            onClick={() => focusRegion(poi.objective.action!.region)}
                            className="neo-brutalism-blue mt-4 inline-flex px-4 py-2 text-sm font-semibold text-white"
                        >
                            {poi.objective.action.label} →
                        </button>
                    )}
                </>
            );
        case 'contact':
            return (
                <>
                    <Header kicker="River · Contact" title={poi.link.label} />
                    <a
                        href={poi.link.href}
                        {...(poi.link.id === 'email' ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
                        className="neo-brutalism-blue mt-4 inline-flex px-4 py-2 text-sm font-semibold text-white"
                    >
                        {poi.link.handle} ↗
                    </a>
                </>
            );
    }
}

function Header({ kicker, title, icon, iconBg }: { kicker: string; title: string; icon?: string; iconBg?: string }) {
    return (
        <div className="flex items-center gap-3 pr-8">
            {icon && (
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-sm ring-1 ring-black/5" style={{ backgroundColor: iconBg }}>
                    <Image src={icon} alt="" width={28} height={28} className="h-7 w-7 rounded object-contain" />
                </span>
            )}
            <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-blue-500">{kicker}</p>
                <h2 className="truncate text-lg font-semibold text-black-500">{title}</h2>
            </div>
        </div>
    );
}

function PoiCard() {
    const poi = poiById(useMapState((s) => s.activePoiId));

    useEffect(() => {
        if (!poi) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') closeCard();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [poi]);

    if (!poi) return null;

    const siblings = poisIn(poi.region);
    const index = siblings.findIndex((p) => p.id === poi.id);
    const prev = siblings[(index - 1 + siblings.length) % siblings.length];
    const next = siblings[(index + 1) % siblings.length];

    return (
        <aside
            aria-live="polite"
            className="pointer-events-auto absolute inset-x-3 bottom-16 z-20 max-h-[52svh] overflow-y-auto rounded-2xl bg-white/95 p-5 shadow-xl ring-1 ring-blue-500/15 backdrop-blur sm:inset-x-auto sm:bottom-6 sm:left-6 sm:w-[25rem] sm:max-h-[60svh]"
        >
            <button
                type="button"
                onClick={closeCard}
                aria-label="Close card"
                className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
                ✕
            </button>
            <CardBody poi={poi} />
            {siblings.length > 1 && (
                <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-t border-slate-100 pt-3 text-sm font-semibold">
                    {siblings.length > 2 ? (
                        <button
                            type="button"
                            onClick={() => showPoi(prev.id)}
                            aria-label={`Previous: ${prev.label}`}
                            className="max-w-full justify-self-start truncate rounded-full px-3 py-1 text-left text-blue-500 hover:bg-blue-500/10"
                        >
                            ← {prev.label}
                        </button>
                    ) : (
                        <span />
                    )}
                    <span className="whitespace-nowrap text-xs font-medium text-slate-400">
                        {index + 1} / {siblings.length}
                    </span>
                    <button
                        type="button"
                        onClick={() => showPoi(next.id)}
                        aria-label={`Next: ${next.label}`}
                        className="max-w-full justify-self-end truncate rounded-full px-3 py-1 text-right text-blue-500 hover:bg-blue-500/10"
                    >
                        {next.label} →
                    </button>
                </div>
            )}
        </aside>
    );
}

function Hint() {
    const hasCard = useMapState((s) => s.activePoiId !== null);
    if (hasCard) return null;
    return (
        <p className="pointer-events-none absolute bottom-5 left-1/2 z-10 hidden -translate-x-1/2 rounded-full bg-black-500/70 px-4 py-2 text-xs font-medium text-white sm:block lg:hidden">
            Click the ground to walk · click a building or lane label to look closer
        </p>
    );
}

/** The greeting, in the card's slot while at home base: under the board on phones, bottom left on desktop. */
function Greeting() {
    const show = useMapState((s) => s.activePoiId === null && s.activeRegion === 'base');
    if (!show) return null;
    return (
        <div className="absolute inset-x-0 bottom-20 flex justify-center sm:inset-x-auto sm:bottom-6 sm:left-6 sm:w-[25rem] sm:[&_h1]:mx-0">
            <HomeInfo />
        </div>
    );
}

export default function MapOverlay() {
    return (
        <div className="pointer-events-none absolute inset-0 z-40">
            <RegionNav />
            <Greeting />
            <PoiCard />
            <Hint />
            <Hud />
        </div>
    );
}
