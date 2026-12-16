// The story beats and contact links shared by the town and the overview page.
// Career, projects and skills come from ./index.js so every page shares one source.

export interface StoryBeat {
    id: string;
    title: string;
    body: string;
}

/** The intro to life beyond the day job, on the town and the overview page. */
export const outsideWorkIntro = 'A few things that shape how I work, away from the keyboard.';

export const storyBeats: StoryBeat[] = [
    {
        id: 'what-i-do',
        title: 'What I do',
        body: "I'm an AI-native, full-stack TypeScript engineer in Sydney. I build AI products end to end, from the LLM tooling underneath to the screens people actually use.",
    },
    {
        id: 'mental-arithmetic',
        title: '2nd place in mental arithmetic',
        body: 'As a kid I placed 2nd in an international mental arithmetic competition. It taught me early that focused, daily practice compounds.',
    },
    {
        id: 'airbnb',
        title: 'An Airbnb side business',
        body: 'Outside engineering I run an Airbnb side business, which keeps me close to real customers, pricing and day-to-day operations.',
    },
    {
        id: 'games',
        title: 'League and Dota, both',
        body: "I play both League of Legends and Dota 2, so yes, I'm a MOBA enjoyer.",
    },
];

export type ContactKind = 'github' | 'linkedin' | 'email';

export interface ContactLink {
    id: ContactKind;
    label: string;
    handle: string;
    href: string;
}

export const contactLinks: ContactLink[] = [
    {
        id: 'github',
        label: 'GitHub',
        handle: 'nvhung2711',
        href: 'https://github.com/nvhung2711',
    },
    {
        id: 'linkedin',
        label: 'LinkedIn',
        handle: 'in/nvhung2711',
        href: 'https://www.linkedin.com/in/nvhung2711',
    },
    {
        id: 'email',
        label: 'Email',
        handle: 'nvhung2711@gmail.com',
        href: 'mailto:nvhung2711@gmail.com',
    },
];

/** The invitation to get in touch, shown with the contact links on the town and the overview page. */
export const contactPitch =
    "I love fast-moving teams, messy domains and owning products end to end. If that sounds like your team, I'd love to hear from you: the quickest way to reach me is a message on LinkedIn.";

/** The story beats that are about life outside work. "What I do" repeats the bio, so it is left out. */
export const outsideWork = storyBeats.filter((beat) => beat.id !== 'what-i-do');
