import type { Metadata } from 'next';
import ArcadeMap from '../components/map/ArcadeMap';

export const metadata: Metadata = {
    title: 'Arcade · Harry Nguyen',
    description: 'A small, original three-lane battle map you can play: skillshots, towers and minion waves.',
};

export default function Arcade() {
    return <ArcadeMap />;
}
