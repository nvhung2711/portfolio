'use client';

import Hud from './Hud';

/** How to play where the HUD does not fit: below lg. Phones show it up top, clear of the corner buttons. */
function Hint() {
    return (
        <p className="pointer-events-none absolute left-1/2 top-[76px] sm:bottom-5 sm:top-auto z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-black-500/70 px-4 py-2 text-xs font-medium text-white lg:hidden">
            Tap the ground to walk
        </p>
    );
}

export default function MapOverlay() {
    return (
        <div className="pointer-events-none absolute inset-0 z-40">
            <Hint />
            <Hud />
        </div>
    );
}
