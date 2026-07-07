export default function Loading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-8 w-48 rounded-xl bg-white/5" />
          <div className="h-4 w-72 rounded-lg bg-white/5" />
        </div>
        <div className="h-10 w-40 rounded-xl bg-white/5" />
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="glass-card flex items-center gap-4 p-5">
            <div className="h-10 w-10 rounded-xl bg-white/5" />
            <div className="space-y-2">
              <div className="h-6 w-8 rounded bg-white/5" />
              <div className="h-3 w-20 rounded bg-white/5" />
            </div>
          </div>
        ))}
      </div>
      <div className="glass-card h-12 rounded-2xl bg-white/5" />
      <div className="space-y-3">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="glass-card h-24 rounded-2xl bg-white/5" />
        ))}
      </div>
    </div>
  );
}
