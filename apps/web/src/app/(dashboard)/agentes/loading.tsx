export default function AgentesLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-10 w-64 rounded-lg bg-white/5" />
      <div className="h-24 rounded-xl bg-white/5" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-80 rounded-xl bg-white/5" />
        ))}
      </div>
    </div>
  );
}
