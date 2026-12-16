'use client';

import { Component, type ReactNode } from 'react';
import Link from 'next/link';
import GameTitle from './GameTitle';

interface Props {
    children: ReactNode;
    /** Shown instead of the default message when the scene fails. */
    fallback?: ReactNode;
}

interface State {
    failed: boolean;
}

/** If WebGL is unavailable or the scene crashes, say so instead of showing a blank screen. */
export default class MapErrorBoundary extends Component<Props, State> {
    state: State = { failed: false };

    static getDerivedStateFromError(): State {
        return { failed: true };
    }

    componentDidCatch(error: unknown) {
        console.error('Map failed to render', error);
    }

    render() {
        if (!this.state.failed) return this.props.children;
        if (this.props.fallback) return this.props.fallback;

        return (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-8 px-4 text-center">
                <GameTitle />
                <p className="max-w-md text-slate-600">
                    The game {`couldn't`} start in this browser.{' '}
                    <Link href="/overview" className="font-semibold text-blue-500 underline">
                        Read about me on one page instead.
                    </Link>
                </p>
            </div>
        );
    }
}
