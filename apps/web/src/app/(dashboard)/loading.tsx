export default function DashboardLoading() {
  return (
    <div className="space-y-8 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-8 w-48 bg-white/5 rounded-xl" />
          <div className="h-4 w-72 bg-white/5 rounded-lg" />
        </div>
        <div className="h-10 w-36 bg-white/5 rounded-xl" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="glass-card p-6 space-y-4">
            <div className="flex justify-between">
              <div className="w-9 h-9 bg-white/5 rounded-lg" />
            </div>
            <div className="h-4 w-28 bg-white/5 rounded" />
            <div className="h-8 w-16 bg-white/5 rounded" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-card p-6">
          <div className="h-6 w-48 bg-white/5 rounded mb-8" />
          <div className="h-[300px] bg-white/5 rounded-xl" />
        </div>
        <div className="glass-card p-6">
          <div className="h-6 w-36 bg-white/5 rounded mb-8" />
          <div className="h-[300px] bg-white/5 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
