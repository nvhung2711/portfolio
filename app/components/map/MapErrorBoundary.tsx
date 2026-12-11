'use client';

import { Component, type ReactNode } from 'react';
import HomeInfo from '../HomeInfo';

interface Props {
    children: ReactNode;
    /** Shown instead of the default message when the scene fails. */
    fallback?: ReactNode;
}

interface State {
    failed: boolean;
}

/** If WebGL is unavailable or the scene crashes, fall back to the text version. */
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
                <HomeInfo />
                <p className="max-w-md text-slate-600">
                    The 3D map {`couldn't`} start in this browser.{' '}
                    <a href="/overview" className="font-semibold text-blue-500 underline">
                        Read everything on one page.
                    </a>
                </p>
            </div>
        );
    }
}
