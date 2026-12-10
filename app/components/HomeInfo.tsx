import Link from 'next/link';
import Image from 'next/image';

const arrow = '/assets/icons/arrow.svg'

const HomeInfo = ({ currentStage }: { currentStage: number }) => {
    if (currentStage === 1)
        return (
            <h1 className='sm:text-xl sm:leading-snug text-center neo-brutalism-blue py-4 px-8 text-white mx-5'>
                Hi, {`I'm`}
                <span className='font-semibold mx-2 text-white'>Harry</span>
                👋
                <br />
                A Software Engineer building AI systems that B2B teams in compliance heavy industries can rely on.
            </h1>
        );

    if (currentStage === 2) {
        return (
            <div className='info-box'>
                <p className='font-medium sm:text-xl text-center'>
                    Learn more about my background, skills, <br /> and what I love about building software
                </p>

                <Link href='/about' className='neo-brutalism-white neo-btn'>
                    Learn more
                    <Image src={arrow} width={10} height={10} alt='arrow' className='w-4 h-4 object-contain' />
                </Link>
            </div>
        );
    }

    if (currentStage === 3) {
        return (
            <div className='info-box'>
                <p className='font-medium text-center sm:text-xl'>
                    Explore some personal projects that I have built
                </p>

                <Link href='/projects' className='neo-brutalism-white neo-btn'>
                    Visit my portfolio
                    <Image src={arrow} width={10} height={10} alt='arrow' className='w-4 h-4 object-contain' />
                </Link>
            </div>
        );
    }

    if (currentStage === 4) {
        return (
            <div className='info-box'>
                <p className='font-medium sm:text-xl text-center'>
                    Download my CV to see my experience in detail
                </p>

                <Link href='/contact' className='neo-brutalism-white neo-btn'>
                    Download
                    <Image src={arrow} width={10} height={10} alt='arrow' className='w-4 h-4 object-contain' />
                </Link>
            </div>
        );
    }

    return null;
};

export default HomeInfo