export function MasterCardSkeleton() {
  return (
    <article className="h-full flex flex-col bg-white rounded-3xl border border-slate-200/90 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] overflow-hidden animate-pulse">
      {/* Top Media Section (matches h-56 in MasterCard) */}
      <div className="relative h-56 w-full shrink-0 bg-slate-200">
        {/* Availability & Watchlist pills */}
        <div className="absolute top-3.5 inset-x-3.5 flex items-center justify-between gap-2">
          <div className="h-6 w-24 bg-slate-300/90 rounded-lg" />
          <div className="h-6 w-24 bg-slate-300/90 rounded-lg" />
        </div>

        {/* City & Distance pill */}
        <div className="absolute bottom-3 left-3.5">
          <div className="h-6 w-36 bg-slate-300/90 rounded-lg" />
        </div>
      </div>

      {/* Content Section */}
      <div className="flex-1 flex flex-col p-5">
        {/* 1. Category pill */}
        <div className="min-h-[1.75rem] flex items-start">
          <div className="h-6 w-28 bg-blue-100/70 rounded-lg" />
        </div>

        {/* 2. Star rating (right-aligned) */}
        <div className="mt-2 flex items-center justify-end gap-1">
          <div className="flex items-center gap-0.5">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="w-3.5 h-3.5 bg-slate-200 rounded-sm" />
            ))}
          </div>
          <div className="h-3.5 w-8 bg-slate-200 rounded ml-0.5" />
        </div>

        {/* 3. Name / Company title slot (min-h-[3.25rem]) */}
        <div className="mt-2 min-h-[3.25rem] space-y-2 pt-0.5">
          <div className="h-5 w-4/5 bg-slate-200 rounded-md" />
          <div className="h-5 w-1/2 bg-slate-200 rounded-md" />
        </div>

        {/* 4. Languages row (emerald tint) */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <div className="w-6 h-6 bg-emerald-100 rounded-lg shrink-0" />
          <div className="h-5 w-11 bg-emerald-50 border border-emerald-100 rounded-lg" />
          <div className="h-5 w-11 bg-emerald-50 border border-emerald-100 rounded-lg" />
          <div className="h-5 w-11 bg-emerald-50 border border-emerald-100 rounded-lg" />
        </div>

        {/* 5. Description (2 lines, min-h-[2.5rem]) */}
        <div className="mt-3 space-y-2 min-h-[2.5rem]">
          <div className="h-3.5 w-full bg-slate-200/80 rounded" />
          <div className="h-3.5 w-5/6 bg-slate-200/80 rounded" />
        </div>

        {/* Footer: Price & Action button */}
        <div className="mt-auto pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
          <div className="space-y-1.5">
            <div className="h-2.5 w-16 bg-slate-200 rounded" />
            <div className="h-6 w-24 bg-slate-200 rounded-md" />
          </div>
          <div className="h-10 w-28 bg-blue-100 rounded-xl" />
        </div>
      </div>
    </article>
  );
}
