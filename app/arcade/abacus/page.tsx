import type { Metadata } from 'next';
import AbacusGame from '../../components/abacus/AbacusGame';

export const metadata: Metadata = {
    title: 'Abacus sprint · Harry Nguyen',
    description: 'Learn the UCMAS abacus, then race the clock: a 60-second mental arithmetic sprint, with or without the beads.',
};

export default function AbacusPage() {
    return <AbacusGame />;
}
