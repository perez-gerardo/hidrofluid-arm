export default function ContenidoLoading() {
  return (
    <div className="space-y-6">
      <div className="h-9 w-64 animate-pulse rounded-xl bg-white/5" />
      <div className="grid grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-white/5" />)}
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="h-56 animate-pulse rounded-2xl bg-white/5" />)}
      </div>
    </div>
  );
}
