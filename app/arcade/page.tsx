import type { Metadata } from 'next';
import ArcadeMap from '../components/map/ArcadeMap';

export const metadata: Metadata = {
    title: 'Arcade · Harry Nguyen',
    description: 'MOBA enjoyer: a mini MOBA of my own you can play, with three lanes, skillshots, towers and minion waves.',
};

export default function Arcade() {
    return <ArcadeMap />;
}
