'use client'

import Image from 'next/image';
import dynamic from 'next/dynamic';
import 'react-vertical-timeline-component/style.min.css';
import { skills, experiences } from '../constants'

const VerticalTimeline = dynamic(
    () => import('react-vertical-timeline-component').then(mod => mod.VerticalTimeline),
    { ssr: false }
);

const VerticalTimelineElement = dynamic(
    () => import('react-vertical-timeline-component').then(mod => mod.VerticalTimelineElement),
    { ssr: false }
);

const Page = () => {
    return (
        <section className="max-container">
            <h1 className="head-text">
                Hello, {`I'm `}
                <span className="blue-gradient_text font-semibold drop-shadow">
                    Harry
                </span>
            </h1>

            <div className="mt-5 flex flex-col gap-3 text-slate-500">
                <p>
                    AI-native, full-stack TypeScript engineer based in Sydney. Most recently I was lead engineer on Atlas at Clear.ai, an AI platform for customs and logistics that I took from a first-week MVP to a production SaaS used by global logistics clients. I love fast-moving teams, messy domains and owning products end to end, and I use AI coding agents every day as a multiplier on how fast I can ship.
                </p>
            </div>

            <div className="py-10 flex flex-col">
                <h3 className="subhead-text">My Skills</h3>

                <div className="mt-16 flex flex-wrap gap-12">
                    {skills.map((skill) => (
                        <div key={skill.name} className='block-container w-20 h-20'>
                            <div className='btn-back rounded-xl' />
                            <div className='btn-front rounded-xl flex justify-center items-center'>
                                <Image src={skill.imageUrl} alt={skill.name} className='w-1/2 h-1/2 object-contain' width={10} height={10} />
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            <div className='py-16'>
                <h3 className='subhead-text'>Work Experience</h3>

                {/* <div className="mt-5 flex flex-col gap-3 text-slate-500">
                    <p>
                        {`I've work with all sorts of companies, leveling up my skills and teaming up with smart people. Here's the run down:`}
                    </p>
                </div> */}

                <div className='mt-12 flex'>
                    <VerticalTimeline>
                        {experiences.map((experience) => (
                            <VerticalTimelineElement
                                key={experience.company_name}
                                date={experience.date}
                                icon={<div className='flex justify-center items-center w-full h-full'>
                                    <Image src={experience.icon} alt={experience.company_name} className='w-[60%] h-[60%] object-contain' width={10} height={10} />
                                </div>}
                                iconStyle={{
                                    background: experience.iconBg
                                }}
                                contentStyle={{
                                    borderBottom: '8px',
                                    borderStyle: 'solid',
                                    borderBottomColor: experience.iconBg,
                                    boxShadow: 'none'
                                }}
                            >
                                <div>
                                    <h3 className='text-black text-xl font-poppins font-semibold'>
                                        {experience.title}
                                    </h3>
                                    <p className='text-black-500 font-medium font-base' style={{ margin: 0 }}>
                                        {experience.company_name}
                                    </p>
                                </div>

                                <ul className='my-5 list-disc ml-5 space-y-2'>
                                    {experience.points.map((point, index) => (
                                        <li key={`experience-point-${index}`} className='text-black-500/50 font-normal pl-1 text-sm'>
                                            {point}
                                        </li>
                                    ))}
                                </ul>
                            </VerticalTimelineElement>
                        ))}
                    </VerticalTimeline>
                </div>
            </div>
        </section>
    )
}

export default Page;