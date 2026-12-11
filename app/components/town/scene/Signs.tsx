'use client';

// Floating signs over each building: what it is and which section is inside. Real buttons,
// so they work with the keyboard and screen readers as well as the mouse.

import { Html } from '@react-three/drei';
import { SECTION_BUILDINGS, type SectionBuilding } from '../townPlan';
import { openBuilding, townStore, useTown } from '../store';

function Sign({ b }: { b: SectionBuilding }) {
    const hovered = useTown((s) => s.hovered === b.id);
    const open = useTown((s) => s.open === b.id);
    const somethingOpen = useTown((s) => s.open !== null);
    // While a panel is open only its own sign stays, so the close-up stays uncluttered.
    if (somethingOpen && !open) return null;
    return (
        <Html position={[b.position[0], b.signHeight, b.position[1]]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
            <button
                type="button"
                tabIndex={-1}
                aria-hidden
                onClick={() => openBuilding(b.id)}
                onPointerEnter={() => townStore.set({ hovered: b.id })}
                onPointerLeave={() => townStore.get().hovered === b.id && townStore.set({ hovered: null })}
                className={`pointer-events-auto flex select-none flex-col items-center whitespace-nowrap rounded-xl px-3 py-1.5 text-center shadow-lg ring-1 transition duration-150 motion-reduce:transition-none ${
                    hovered || open ? '-translate-y-1 bg-blue-500 text-white ring-blue-600' : 'bg-white/95 text-slate-900 ring-black/5'
                }`}
            >
                <span className="text-[13px] font-bold leading-tight sm:text-sm">{b.name}</span>
                <span className={`hidden text-[11px] font-medium leading-tight sm:block ${hovered || open ? 'text-blue-100' : 'text-blue-500'}`}>{b.section}</span>
            </button>
        </Html>
    );
}

export default function Signs() {
    return (
        <>
            {SECTION_BUILDINGS.map((b) => (
                <Sign key={b.id} b={b} />
            ))}
        </>
    );
}
