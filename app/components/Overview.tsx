import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { experiences, projects, skills } from '@/app/constants';
import { contactLinks, contactPitch, outsideWork, outsideWorkIntro } from '@/app/constants/map';

const skillGroups = skills.reduce<{ name: string; skills: { name: string; imageUrl: string }[] }[]>((groups, skill) => {
    const group = groups.find((g) => g.name === skill.type);
    if (group) group.skills.push(skill);
    else groups.push({ name: skill.type, skills: [skill] });
    return groups;
}, []);

const SECTIONS = [
    { id: 'career', label: 'Career' },
    { id: 'projects', label: 'Projects' },
    { id: 'skills', label: 'Skills' },
    { id: 'outside-work', label: 'Outside work' },
    { id: 'contact', label: 'Contact' },
];

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500';
const card = 'rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/80';

function projectLinkLabel(href: string): string {
    return href.includes('github.com') ? 'View on GitHub' : 'Visit the live site';
}

/** Everything about Harry on one plain page: quick to read, share and print, no 3D needed. */
export default function Overview() {
    return (
        <>
            <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/90 backdrop-blur print:hidden">
                <div className="mx-auto flex max-w-5xl items-center gap-4 px-5 py-3 sm:px-8">
                    <Link href="/" className={`flex shrink-0 items-center gap-2 rounded-full text-sm font-semibold text-blue-600 hover:text-blue-700 ${focusRing}`}>
                        <span aria-hidden>←</span> <span className="sm:hidden">Town</span>
                        <span className="hidden sm:inline">Back to the town</span>
                    </Link>
                    <nav aria-label="Sections" className="-mr-5 min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] sm:mr-0">
                        <ul className="ml-auto flex w-max gap-1 pr-5 sm:pr-0">
                            {SECTIONS.map((s) => (
                                <li key={s.id}>
                                    <a
                                        href={`#${s.id}`}
                                        className={`block whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 ${focusRing}`}
                                    >
                                        {s.label}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </nav>
                </div>
            </header>

            <div className="mx-auto max-w-5xl px-5 pb-24 pt-12 sm:px-8 sm:pt-16">
                <section aria-labelledby="overview-title">
                    <h1 id="overview-title" className="head-text">
                        Hi, I&apos;m <span className="blue-gradient_text drop-shadow">Harry Nguyen</span>
                    </h1>
                    <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-600">
                        AI-native, full-stack TypeScript engineer based in Sydney. Most recently I was lead engineer on Atlas at Clear.ai, an AI platform for customs and logistics that I took
                        from a first-week MVP to a production SaaS used by global logistics clients. I love fast-moving teams, messy domains and owning products end to end, and I use AI
                        coding agents every day as a multiplier on how fast I can ship.
                    </p>
                    <ContactButtons className="mt-6" />
                </section>

                <Section id="career" title="Career">
                    <ol className="relative grid gap-6 border-l-2 border-blue-100 pl-8 sm:pl-10">
                        {experiences.map((job) => (
                            <li key={`${job.company_name}-${job.date}`} className="relative">
                                <span
                                    className="absolute -left-[55px] top-4 flex h-11 w-11 items-center justify-center overflow-hidden rounded-full shadow-sm ring-1 ring-slate-200 outline outline-4 outline-slate-50 sm:-left-[63px]"
                                    style={{ background: job.iconBg }}
                                >
                                    <Image src={job.icon} alt="" width={32} height={32} className="h-8 w-8 object-contain" />
                                </span>
                                <article className={card}>
                                    <p className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-500">
                                        {job.date}
                                        {job.date.includes('Present') && <span className="rounded-full bg-green-100 px-2 py-0.5 tracking-normal text-green-700 normal-case">Current role</span>}
                                    </p>
                                    <h3 className="mt-1 text-lg font-semibold text-slate-900">
                                        {job.title} <span className="font-normal text-slate-500">at</span> {job.company_name}
                                    </h3>
                                    <ul className="mt-3 grid list-disc gap-2 pl-5 leading-relaxed text-slate-600 marker:text-blue-300">
                                        {job.points.map((point) => (
                                            <li key={point}>{point}</li>
                                        ))}
                                    </ul>
                                </article>
                            </li>
                        ))}
                    </ol>
                </Section>

                <Section id="projects" title="Projects" intro="Alongside my professional work I keep building personal projects: they're how I explore new technologies and keep improving.">
                    <ul className="grid gap-4 sm:grid-cols-2">
                        {projects.map((project) => (
                            <li key={project.name} className={`${card} flex flex-col`}>
                                <div className="flex items-center gap-3">
                                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-50 ring-1 ring-slate-200/80">
                                        <Image src={project.iconUrl} alt="" width={28} height={28} className="h-7 w-7 object-contain" />
                                    </span>
                                    <h3 className="text-lg font-semibold text-slate-900">{project.name}</h3>
                                </div>
                                <p className="mt-3 flex-1 leading-relaxed text-slate-600">{project.description}</p>
                                {project.link && (
                                    <a
                                        href={project.link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={`mt-4 inline-flex w-fit items-center gap-1 text-sm font-semibold text-blue-600 underline-offset-4 hover:underline ${focusRing}`}
                                    >
                                        {projectLinkLabel(project.link)} <span aria-hidden>↗</span>
                                        <span className="sr-only"> (opens in a new tab)</span>
                                    </a>
                                )}
                            </li>
                        ))}
                    </ul>
                </Section>

                <Section id="skills" title="Skills">
                    <div className="grid gap-6 sm:grid-cols-2">
                        {skillGroups.map((group) => (
                            <div key={group.name}>
                                <h3 className="text-xs font-semibold uppercase tracking-wider text-blue-500">{group.name}</h3>
                                <ul className="mt-2 flex flex-wrap gap-2">
                                    {group.skills.map((skill) => (
                                        <li key={skill.name} className="flex items-center gap-2 rounded-full bg-white py-1.5 pl-2 pr-3 text-sm font-medium text-slate-700 shadow-sm ring-1 ring-slate-200/80">
                                            <Image src={skill.imageUrl} alt="" width={18} height={18} className="h-[18px] w-[18px] object-contain" />
                                            {skill.name}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                </Section>

                <Section id="outside-work" title="Outside of work" intro={outsideWorkIntro}>
                    <ul className="grid gap-4 sm:grid-cols-2">
                        {outsideWork.map((beat) => (
                            <li key={beat.id} className={card}>
                                <h3 className="font-semibold text-slate-900">{beat.title}</h3>
                                <p className="mt-1 leading-relaxed text-slate-600">{beat.body}</p>
                                {beat.id === 'games' && (
                                    <Link href="/arcade" className={`mt-3 inline-flex text-sm font-semibold text-blue-600 underline-offset-4 hover:underline ${focusRing}`}>
                                        Play MOBA enjoyer in the arcade →
                                    </Link>
                                )}
                                {beat.id === 'mental-arithmetic' && (
                                    <Link href="/arcade/abacus" className={`mt-3 inline-flex text-sm font-semibold text-blue-600 underline-offset-4 hover:underline ${focusRing}`}>
                                        Try the abacus sprint in the arcade →
                                    </Link>
                                )}
                            </li>
                        ))}
                    </ul>
                </Section>

                <Section id="contact" title="Contact" intro={contactPitch}>
                    <ContactButtons />
                </Section>
            </div>
        </>
    );
}

function ContactButtons({ className = '' }: { className?: string }) {
    return (
        <ul className={`flex flex-wrap gap-2.5 ${className}`}>
            {contactLinks.map((link) => (
                <li key={link.id}>
                    <a
                        href={link.href}
                        {...(link.id === 'email' ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
                        className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold shadow-sm transition ${focusRing} ${link.id === 'linkedin' ? 'bg-blue-500 text-white hover:bg-blue-600' : 'bg-white text-slate-800 ring-1 ring-slate-200 hover:text-blue-600'}`}
                    >
                        {link.label}
                        <span className={link.id === 'linkedin' ? 'text-blue-100' : 'text-slate-400'}>{link.handle}</span>
                    </a>
                </li>
            ))}
        </ul>
    );
}

function Section({ id, title, intro, children }: { id: string; title: string; intro?: string; children: ReactNode }) {
    return (
        <section id={id} aria-labelledby={`${id}-title`} className="mt-16 scroll-mt-20 sm:mt-20">
            <h2 id={`${id}-title`} className="subhead-text">
                {title}
            </h2>
            {intro && <p className="mt-2 max-w-2xl leading-relaxed text-slate-600">{intro}</p>}
            <div className="mt-6">{children}</div>
        </section>
    );
}
