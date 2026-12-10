export const skills = [
    {
        imageUrl: "/assets/icons/git.svg",
        name: "Git",
        type: "Version Control",
    },
    {
        imageUrl: "/assets/icons/github.svg",
        name: "GitHub",
        type: "Version Control",
    },
    {
        imageUrl: "/assets/icons/html.svg",
        name: "HTML",
        type: "Frontend",
    },
    {
        imageUrl: "/assets/icons/css.svg",
        name: "CSS",
        type: "Frontend",
    },
    {
        imageUrl: "/assets/icons/javascript.svg",
        name: "JavaScript",
        type: "Frontend",
    },
    {
        imageUrl: "/assets/icons/typescript.svg",
        name: "TypeScript",
        type: "Frontend",
    },
    {
        imageUrl: "/assets/icons/tailwindcss.svg",
        name: "Tailwind CSS",
        type: "Frontend",
    },
    {
        imageUrl: "/assets/icons/react.svg",
        name: "React",
        type: "Frontend",
    },
    {
        imageUrl: "/assets/icons/redux.svg",
        name: "Redux",
        type: "State Management",
    },
    {
        imageUrl: "/assets/icons/nextjs.svg",
        name: "Next.js",
        type: "Frontend",
    },
    {
        imageUrl: "/assets/icons/mongodb.svg",
        name: "MongoDB",
        type: "Database",
    },
    {
        imageUrl: "/assets/icons/nodejs.svg",
        name: "Node.js",
        type: "Backend",
    },
    {
        imageUrl: "/assets/icons/express.svg",
        name: "Express",
        type: "Backend",
    },
    {
        imageUrl: "/assets/images/aws.png",
        name: "AWS",
        type: "Cloud",
    },
    {
        imageUrl: "/assets/images/c.png",
        name: "C",
        type: "Coding Language",
    },
    {
        imageUrl: "/assets/images/c++.png",
        name: "C++",
        type: "Coding Language",
    },
    {
        imageUrl: "/assets/images/c_sharp.png",
        name: "C#",
        type: "Coding Language",
    },
];

export const experiences = [
    {
        title: "Software Engineer (Contract)",
        company_name: "Clear.ai",
        icon: "/assets/images/clear_ai.svg",
        iconBg: "#2b77e7",
        date: "August 2026 - December 2026",
        points: [
            "Lead engineer on Atlas, Clear.ai's AI platform for customs tariff classification and import compliance auditing, taking it from a solo first-week MVP to a multi-tenant production SaaS on AWS in four months.",
            "Built an LLM tool-calling engine that classifies goods into Australian and New Zealand tariff codes, validating every recommendation against official government data.",
            "Built an AI shipment audit that reads customs PDFs, groups them into shipments and checks declared fields against invoices, with a human review workflow and reports.",
            "Proposed and built \"Engineer\", an internal AI teammate in Slack that pulls context from GitHub, email and Linear, reviews every pull request and runs daily jobs.",
            "Migrated the platform from Vercel and Supabase to AWS with CDK, with zero-downtime releases and durable, auto-scaling background workers.",
        ],
    },
    {
        title: "AI Native Engineer",
        company_name: "Career Mentor",
        icon: "/assets/images/career_mentor.svg",
        iconBg: "#8b5cf6",
        date: "March 2026 - July 2026",
        points: [
            "Developed and maintained a full-stack education platform delivering technology and engineering programs to 300+ students.",
            "Built an LLM-powered resume tailoring tool that cut the time students spend customising an application from 30 minutes to under 2 minutes per role.",
            "Shipped course delivery, enrolment and progress tracking features that reduced manual admin for the coaching team.",
        ],
    },
    {
        title: "Freelance Full-Stack Developer",
        company_name: "Blue Marlin Fish & Chips",
        icon: "/assets/images/blue_marlin.svg",
        iconBg: "#0ea5e9",
        date: "May 2026 - July 2026",
        points: [
            "Built and deployed a local fish and chips shop's first online ordering platform with Next.js, TypeScript and PostgreSQL on Vercel.",
            "Developed a role-based admin dashboard for menu and order management, with real-time order status updates during service.",
            "Cut reliance on phone orders and reduced order-taking time at peak service by about 40%.",
        ],
    },
    {
        title: "Full-stack Developer",
        company_name: "R2P",
        icon: "/assets/images/r2p_group_logo.png",
        iconBg: "#64d983",
        date: "September 2025 - December 2025",
        points: [
            "Developed and maintained internal corporate applications using C#/ASP.NET and related technologies.",
            "Collaborated with cross-functional teams including sales, product managers and other developers to build high-quality applications.",
            "Implemented AI search that let the sales team and developers query the knowledge base of multiple products and projects.",
            "Took part in code reviews, giving and receiving feedback with other developers and the Head of Technology.",
        ],
    },
];

// export const socialLinks = [
//     {
//         name: 'Contact',
//         iconUrl: "/assets/icons/contact.svg",
//         link: '/contact',
//     },
//     {
//         name: 'GitHub',
//         iconUrl: "/assets/icons/github.svg",
//         link: 'https://github.com/nvhung2711',
//     },
//     {
//         name: 'LinkedIn',
//         iconUrl: "/assets/icons/linkedin.svg",
//         link: 'https://www.linkedin.com/in/nvhung2711',
//     }
// ];

export const projects = [
    {
        iconUrl: "/assets/images/refresha.svg",
        theme: 'btn-back-blue',
        name: 'Refresha',
        description: 'Household maintenance and reminder app: a Turborepo monorepo shipping a Next.js web app and an Expo iOS client from one type-safe tRPC API, with daily digest reminder emails.',
        link: '',
    },
    {
        iconUrl: "/assets/images/ember.svg",
        theme: 'btn-back-orange',
        name: 'Ember',
        description: 'Habit and streak tracker for building good habits and breaking bad ones, with timezone-safe streaks computed from daily check-in history.',
        link: '',
    },
    {
        iconUrl: "/assets/images/loglens.svg",
        theme: 'btn-back-black',
        name: 'LogLens',
        description: 'C++ command-line tool that analyses service logs from files or stdin and produces concise troubleshooting summaries, with keyword and log-level filters.',
        link: '',
    },
    {
        iconUrl: "/assets/images/yc.png",
        theme: 'btn-back-blue',
        name: 'YC Directory',
        description: 'Designed and built a mock YC platform where entrepreneurs can pitch their startups.',
        link: 'https://github.com/nvhung2711/YC-Directory',
    },
    {
        iconUrl: "/assets/images/crwn_clothing.png",
        theme: 'btn-back-red',
        name: 'Crwn Clothing',
        description: 'Developed an e-commerce web application where users can see the products, adding and removing items with the cart and mock card transaction.',
        link: 'https://github.com/nvhung2711/crwn-clothing',
    },
    {
        iconUrl: "/assets/images/cine_browse.png",
        theme: 'btn-back-green',
        name: 'Cine Browse',
        description: 'A responsive movie discovery app with real-time search and TMDB data',
        link: 'https://main.d3d00hijwosae2.amplifyapp.com',
    },
    {
        iconUrl: "/assets/images/nike.png",
        theme: 'btn-back-yellow',
        name: 'Nike',
        description: 'Mock landing page inspired by Nike, designed to showcase modern UI/UX principles, clean layouts, and engaging product-focused visuals',
        link: 'https://main.d1zwkqmvh4g7l6.amplifyapp.com/',
    }
];