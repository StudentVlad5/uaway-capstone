export default function LoadingEvent() {
  return (
    <div className="container mx-auto px-4 py-12 max-w-6xl animate-pulse">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 items-start">
        {/* Ліва частина (Main Content) */}
        <div className="lg:col-span-2">
          {/* Back button skeleton */}
          <div className="h-6 w-32 bg-gray-200 dark:bg-neutral-800 rounded mb-6" />

          {/* Title skeleton */}
          <div className="h-12 w-3/4 bg-gray-300 dark:bg-neutral-700 rounded-lg mb-6" />

          {/* Image skeleton */}
          <div className="h-[450px] w-full bg-gray-200 dark:bg-neutral-800 rounded-3xl mb-12 shadow-sm" />

          {/* Description skeleton */}
          <div className="space-y-4 mb-12">
            <div className="h-8 w-48 bg-gray-300 dark:bg-neutral-700 rounded mb-4" />
            <div className="h-4 w-full bg-gray-200 dark:bg-neutral-800 rounded" />
            <div className="h-4 w-full bg-gray-200 dark:bg-neutral-800 rounded" />
            <div className="h-4 w-2/3 bg-gray-200 dark:bg-neutral-800 rounded" />
          </div>

          {/* Specialist card skeleton */}
          <div className="bg-gray-50 dark:bg-neutral-900 rounded-3xl p-8 flex flex-col md:flex-row gap-8 items-center border border-gray-100 dark:border-neutral-800">
            <div className="w-40 h-40 shrink-0 bg-gray-200 dark:bg-neutral-800 rounded-2xl" />
            <div className="flex-1 w-full space-y-3">
              <div className="h-3 w-20 bg-red-100 dark:bg-red-900/20 rounded" />
              <div className="h-8 w-48 bg-gray-300 dark:bg-neutral-700 rounded" />
              <div className="h-4 w-32 bg-gray-200 dark:bg-neutral-800 rounded" />
              <div className="h-4 w-full bg-gray-100 dark:bg-neutral-800 rounded" />
            </div>
          </div>
        </div>

        {/* Права частина (Sidebar) */}
        <aside className="lg:col-span-1">
          <div className="bg-white dark:bg-neutral-900 rounded-3xl border border-gray-100 dark:border-neutral-800 p-8 shadow-sm">
            {/* Price skeleton */}
            <div className="mb-8 border-b dark:border-neutral-800 pb-6">
              <div className="h-3 w-24 bg-gray-100 dark:bg-neutral-800 rounded mb-2" />
              <div className="h-10 w-32 bg-gray-200 dark:bg-neutral-800 rounded" />
            </div>

            {/* Icons/Details skeleton */}
            <div className="space-y-6 mb-10">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-gray-100 dark:bg-neutral-800 rounded-full" />
                  <div className="space-y-2">
                    <div className="h-2 w-16 bg-gray-100 dark:bg-neutral-800 rounded" />
                    <div className="h-4 w-32 bg-gray-200 dark:bg-neutral-800 rounded" />
                  </div>
                </div>
              ))}
            </div>

            {/* Button skeleton */}
            <div className="h-16 w-full bg-gray-300 dark:bg-neutral-700 rounded-2xl" />

            {/* Safe booking text */}
            <div className="h-2 w-32 bg-gray-100 dark:bg-neutral-800 mx-auto mt-6 rounded" />
          </div>
        </aside>
      </div>
    </div>
  );
}
