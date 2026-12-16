/** Shown while the 3D chunk downloads and until the pit's first frame is drawn. */
export default function DuelLoading() {
    return (
        <div role="status" className="absolute inset-0 flex items-center justify-center gap-3 text-sm font-medium text-white/80">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/20 border-t-white motion-reduce:animate-none" />
            Loading the pit…
        </div>
    );
}
