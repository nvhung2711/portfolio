// What is inside each building: the portfolio content, as plain readable HTML.

import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { experiences, projects, skills } from '@/app/constants';
import { contactLinks, contactPitch, outsideWork, outsideWorkIntro, storyBeats } from '@/app/constants/map';
import type { BuildingId } from '../townPlan';

interface SkillGroup {
    name: string;
    skills: { name: string; imageUrl: string }[];
}

const skillGroups: SkillGroup[] = skills.reduce<SkillGroup[]>((groups, skill) => {
    const group = groups.find((g) => g.name === skill.type);
    if (group) group.skills.push(skill);
    else groups.push({ name: skill.type, skills: [skill] });
    return groups;
}, []);

const linkClass = 'font-semibold text-blue-600 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500';

function MoreLink({ href, children }: { href: string; children: ReactNode }) {
    return (
        <Link href={href} className={`mt-6 inline-flex items-center gap-1 ${linkClass}`}>
            {children} →
        </Link>
    );
}

function OutsideWork() {
    // The games beat lives in the arcade next door.
    const beats = outsideWork.filter((beat) => beat.id !== 'games');
    return (
        <>
            <p className="text-[15px] leading-relaxed text-slate-700">{outsideWorkIntro}</p>
            <ul className="mt-6 grid gap-4">
                {beats.map((beat) => (
                    <li key={beat.id} className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200/70">
                        <p className="font-semibold text-slate-900">{beat.title}</p>
                        <p className="mt-1 text-sm leading-relaxed text-slate-600">{beat.body}</p>
                        {beat.id === 'mental-arithmetic' && (
                            <Link href="/arcade/abacus" className={`mt-2 inline-flex text-sm ${linkClass}`}>
                                Try the abacus sprint in the arcade →
                            </Link>
                        )}
                    </li>
                ))}
            </ul>
            <MoreLink href="/overview">Everything on one page</MoreLink>
        </>
    );
}

function Career() {
    return (
        <>
            <ol className="relative grid gap-7 border-l-2 border-blue-100 pl-6">
                {experiences.map((job) => (
                    <li key={`${job.company_name}-${job.date}`} className="relative">
                        <span
                            className="absolute -left-[41px] -top-1 flex h-9 w-9 items-center justify-center overflow-hidden rounded-full shadow-sm ring-1 ring-slate-200 outline outline-4 outline-white"
                            style={{ background: job.iconBg }}
                        >
                            <Image src={job.icon} alt="" width={28} height={28} className="h-7 w-7 object-contain" />
                        </span>
                        <p className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-500">
                            {job.date}
                            {job.date.includes('Present') && <span className="rounded-full bg-green-100 px-2 py-0.5 normal-case tracking-normal text-green-700">Current role</span>}
                        </p>
                        <p className="mt-0.5 font-semibold text-slate-900">
                            {job.title} <span className="font-normal text-slate-500">at</span> {job.company_name}
                        </p>
                        <ul className="mt-2 grid list-disc gap-1.5 pl-4 text-sm leading-relaxed text-slate-600 marker:text-blue-300">
                            {job.points.slice(0, 3).map((point) => (
                                <li key={point}>{point}</li>
                            ))}
                        </ul>
                    </li>
                ))}
            </ol>
            <MoreLink href="/overview#career">Full work history</MoreLink>
        </>
    );
}

function Projects() {
    return (
        <>
            <ul className="grid gap-3">
                {projects.map((project) => (
                    <li key={project.name} className="flex gap-4 rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200/70">
                        <Image src={project.iconUrl} alt="" width={40} height={40} className="h-10 w-10 shrink-0 object-contain" />
                        <div className="min-w-0">
                            <p className="font-semibold text-slate-900">
                                {project.link ? (
                                    <a href={project.link} target="_blank" rel="noopener noreferrer" className="hover:text-blue-600">
                                        {project.name} <span aria-hidden>↗</span>
                                        <span className="sr-only"> (opens in a new tab)</span>
                                    </a>
                                ) : (
                                    project.name
                                )}
                            </p>
                            <p className="mt-1 text-sm leading-relaxed text-slate-600">{project.description}</p>
                        </div>
                    </li>
                ))}
            </ul>
            <MoreLink href="/overview#projects">All projects, with links</MoreLink>
        </>
    );
}

function Skills() {
    return (
        <div className="grid gap-5">
            {skillGroups.map((group) => (
                <div key={group.name}>
                    <p className="text-xs font-semibold uppercase tracking-wider text-blue-500">{group.name}</p>
                    <ul className="mt-2 flex flex-wrap gap-2">
                        {group.skills.map((skill) => (
                            <li key={skill.name} className="flex items-center gap-2 rounded-full bg-slate-50 py-1.5 pl-2 pr-3 text-sm font-medium text-slate-700 ring-1 ring-slate-200/70">
                                <Image src={skill.imageUrl} alt="" width={18} height={18} className="h-[18px] w-[18px] object-contain" />
                                {skill.name}
                            </li>
                        ))}
                    </ul>
                </div>
            ))}
        </div>
    );
}

function Contact() {
    return (
        <>
            <p className="text-[15px] leading-relaxed text-slate-700">{contactPitch}</p>
            <ul className="mt-6 grid gap-3">
                {contactLinks.map((link) => (
                    <li key={link.id}>
                        <a
                            href={link.href}
                            {...(link.id === 'email' ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
                            className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200/70 transition hover:bg-blue-50 hover:ring-blue-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
                        >
                            <span>
                                <span className="block font-semibold text-slate-900">{link.label}</span>
                                <span className="block text-sm text-slate-500">{link.handle}</span>
                            </span>
                            <span aria-hidden className="text-blue-500">
                                ↗
                            </span>
                        </a>
                    </li>
                ))}
            </ul>
        </>
    );
}

function Games() {
    const games = storyBeats.find((beat) => beat.id === 'games');
    return (
        <>
            <p className="text-[15px] leading-relaxed text-slate-700">
                {games?.body} That&apos;s why the arcade has a mini MOBA of my own and Pit Duel, a 1v1 hatchet duel in the spirit of the custom games we play between matches. The third cabinet is the abacus I used to place 2nd in an international mental arithmetic competition as a kid.
            </p>
            <div className="mt-6 grid gap-4">
                <Cabinet
                    title="MOBA enjoyer"
                    href="/arcade"
                    play="Play MOBA enjoyer"
                    notes={['Right-click to move, Q W E R to cast', 'Last-hit minions for gold, dodge tower shots', 'Works best on a laptop or desktop']}
                />
                <Cabinet
                    title="Pit Duel"
                    href="/arcade/pit-duel"
                    play="Play Pit Duel"
                    notes={['A 1v1 in a pit split by a line of lanterns', 'No crossing, no attacks: only thrown hatchets', 'Three bot levels, with Blink and Haste to dodge']}
                />
                <Cabinet
                    title="Abacus sprint"
                    href="/arcade/abacus"
                    play="Play Abacus sprint"
                    notes={['Learn the UCMAS abacus in five short steps', 'Then race a 60-second sprint, with beads or in your head', 'Works with a mouse, touch or keyboard']}
                />
            </div>
        </>
    );
}

function Cabinet({ title, href, play, notes }: { title: string; href: string; play: string; notes: readonly string[] }) {
    return (
        <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#3d3168] to-[#1b1535] p-5 text-white">
            <p className="text-xs font-bold uppercase tracking-widest text-pink-300">Now playing</p>
            <p className="mt-1 text-lg font-bold">{title}</p>
            <ul className="mt-3 grid gap-1 text-sm text-white/80">
                {notes.map((note) => (
                    <li key={note}>{note}</li>
                ))}
            </ul>
            <Link
                href={href}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-pink-400 px-5 py-2.5 font-bold text-[#1b1535] shadow-[0_0_24px_rgb(255_95_162/0.5)] transition hover:bg-pink-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-300"
            >
                {play} →
            </Link>
        </div>
    );
}

export function PanelBody({ id }: { id: BuildingId }) {
    switch (id) {
        case 'home':
            return <OutsideWork />;
        case 'office':
            return <Career />;
        case 'workshop':
            return <Projects />;
        case 'library':
            return <Skills />;
        case 'post':
            return <Contact />;
        case 'arcade':
            return <Games />;
    }
}
