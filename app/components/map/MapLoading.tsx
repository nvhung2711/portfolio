import HomeInfo from '../HomeInfo';

/** Shown while the 3D chunk downloads, so the greeting is there from the first paint. */
const MapLoading = () => {
    return (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-10 px-4">
            <HomeInfo />
            <div role="status" className="flex items-center gap-3 text-sm font-medium text-slate-500">
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-500/20 border-t-blue-500 motion-reduce:animate-none" />
                Loading the map…
            </div>
        </div>
    );
};

export default MapLoading;
