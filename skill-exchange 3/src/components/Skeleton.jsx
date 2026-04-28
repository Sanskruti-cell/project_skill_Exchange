export function SkeletonCard() {
  return (
    <div className="card p-5 animate-pulse">
      <div className="flex items-start gap-3 mb-4">
        <div className="w-12 h-12 rounded-full bg-slate-200" />
        <div className="flex-1"><div className="h-4 bg-slate-200 rounded-full w-2/3 mb-2" /><div className="h-3 bg-slate-100 rounded-full w-1/2" /></div>
      </div>
      <div className="space-y-2 mb-4"><div className="h-3 bg-slate-100 rounded-full w-full" /><div className="h-3 bg-slate-100 rounded-full w-4/5" /></div>
      <div className="flex gap-2"><div className="h-6 w-16 bg-slate-100 rounded-full" /><div className="h-6 w-16 bg-slate-100 rounded-full" /></div>
    </div>
  );
}

export function SkeletonClassCard() {
  return (
    <div className="card p-5 animate-pulse">
      <div className="flex items-center gap-3 mb-4"><div className="w-12 h-12 rounded-xl bg-slate-200" /><div className="flex-1"><div className="h-4 bg-slate-200 rounded-full w-3/4 mb-2" /><div className="h-3 bg-slate-100 rounded-full w-1/2" /></div></div>
      <div className="h-5 bg-slate-200 rounded-full w-full mb-2" />
      <div className="h-3 bg-slate-100 rounded-full w-4/5 mb-4" />
      <div className="h-10 bg-slate-100 rounded-xl w-full" />
    </div>
  );
}

export function SkeletonProfile() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="card overflow-hidden">
        <div className="h-32 bg-slate-200" />
        <div className="px-6 pb-6">
          <div className="flex items-end gap-4 -mt-10 mb-4">
            <div className="w-20 h-20 rounded-2xl bg-slate-300 border-4 border-white" />
            <div className="flex-1 pt-10"><div className="h-6 bg-slate-200 rounded-full w-48 mb-2" /><div className="h-3 bg-slate-100 rounded-full w-36" /></div>
          </div>
          <div className="flex gap-3 mb-4">{[1,2,3].map(i => <div key={i} className="h-6 w-20 bg-slate-100 rounded-full" />)}</div>
          <div className="h-3 bg-slate-100 rounded-full w-full mb-2" /><div className="h-3 bg-slate-100 rounded-full w-2/3" />
        </div>
      </div>
    </div>
  );
}
