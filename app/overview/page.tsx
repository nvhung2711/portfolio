import type { Metadata } from 'next';
import Overview from '../components/Overview';

export const metadata: Metadata = {
    title: 'Overview · Harry Nguyen',
    description: 'Harry Nguyen on one page: career, projects, skills, what he is up to now and how to get in touch.',
};

export default function OverviewPage() {
    return <Overview />;
}
