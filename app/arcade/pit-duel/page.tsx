import type { Metadata } from 'next';
import PitDuelGame from '../../components/pitduel/PitDuelGame';

export const metadata: Metadata = {
    title: 'Pit Duel · Harry Nguyen',
    description: 'A 1v1 hatchet duel in a pit split by a line of lanterns. No crossing, no attacks: land five throws to take the round.',
};

export default function PitDuelPage() {
    return <PitDuelGame />;
}
