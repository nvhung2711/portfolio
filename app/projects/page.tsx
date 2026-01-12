import Image from "next/image";
import { projects } from "../constants";
import Link from "next/link";

const Page = () => {
    return (
        <section className="max-container">
            <h1 className="head-text">
                My {` `}
                <span className="blue-gradient_text font-semibold drop-shadow">
                    Projects
                </span>
            </h1>

            <div className="mt-5 flex flex-col gap-3 text-slate-500">
                <p>
                    {`While my professional experience includes an internship, most of my learning has come from building personal projects. These projects reflect how I explore new technologies, learn by doing, and continuously improve my skills. Many of them are open-source, so feel free to explore the code, share feedback, or contribute ideas. I'm always excited to learn from others.`}
                </p>
            </div>

            <div className="flex flex-wrap my-20 gap-16">
                {projects.map((project) => (
                    <div key={project.name} className="lg:w-100 w-full">
                        <div className="block-container w-12 h-12">
                            <div className={`btn-back rounded-xl ${project.theme}`} />
                            <div className="btn-front rounded-xl flex justify-center items-center">
                                <Image src={project.iconUrl} alt={project.name} className="w-1/2 h-1/2 object-contain" width={10} height={10} />
                            </div>
                        </div>

                        <div className="mt-5 flex flex-col">
                            <h4 className="text-2xl font-poppins font-semibold">
                                {project.name}
                            </h4>
                            <p className="mt-2 text-slate-500">
                                {project.description}
                            </p>
                            <div className="mt-5 flex items-center gap-2 font-poppins">
                                <Link href={project.link} target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-600">
                                    Live Link
                                </Link>
                                <Image src={`/assets/icons/arrow.svg`} alt="arrow" className="w-4 h-4 object-contain" width={10} height={10} />
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </section>
    )
}

export default Page;