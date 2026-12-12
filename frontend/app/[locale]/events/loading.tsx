export default function Loading() {
  return (
    <div className="container mx-auto px-4 py-12 max-w-7xl animate-pulse">
      <div className="flex flex-col lg:flex-row gap-12">
        {/* Ліва колонка — Calendar skeleton */}
        <aside className="w-full lg:w-[400px] flex-shrink-0">
          <div className="sticky top-24">
            {/* Title */}
            <div className="h-4 w-32 bg-gray-200 rounded mb-4 ml-2" />

            {/* Calendar */}
            <div className="w-[360px] max-w-full mx-auto bg-white p-4 rounded-2xl border shadow-sm">
              {/* Header */}
              <div className="flex items-center justify-between mb-6">
                <div className="h-5 w-32 bg-gray-200 rounded" />
                <div className="flex gap-2">
                  <div className="h-8 w-8 bg-gray-200 rounded-full" />
                  <div className="h-8 w-8 bg-gray-200 rounded-full" />
                </div>
              </div>

              {/* Weekdays */}
              <div className="grid grid-cols-7 gap-1 mb-2">
                {Array.from({ length: 7 }).map((_, i) => (
                  <div key={i} className="h-6 bg-gray-100 rounded" />
                ))}
              </div>

              {/* Days */}
              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: 42 }).map((_, i) => (
                  <div key={i} className="h-12 bg-gray-200 rounded-lg" />
                ))}
              </div>
            </div>

            {/* Info card */}
            <div className="mt-6 p-4 bg-gray-100 rounded-2xl">
              <div className="h-3 bg-gray-200 rounded w-full mb-2" />
              <div className="h-3 bg-gray-200 rounded w-3/4" />
            </div>
          </div>
        </aside>

        {/* Права колонка — Events skeleton */}
        <main className="flex-grow">
          {/* Page title */}
          <div className="mb-6">
            <div className="h-8 w-48 bg-gray-200 rounded mb-2" />
            <div className="h-4 w-64 bg-gray-200 rounded" />
          </div>

          {/* Filters */}
          <div className="flex items-center justify-between mb-8">
            <div className="inline-flex p-1 bg-gray-100 rounded-xl gap-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-9 w-20 bg-gray-200 rounded-lg" />
              ))}
            </div>
            <div className="h-4 w-20 bg-gray-200 rounded" />
          </div>

          {/* Event cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="bg-white rounded-2xl overflow-hidden border border-gray-100 shadow-sm"
              >
                <div className="h-48 bg-gray-200 relative">
                  <div className="absolute top-4 right-4 h-8 w-20 bg-gray-300 rounded-2xl" />
                </div>

                <div className="p-5">
                  <div className="h-3 w-32 bg-gray-200 rounded mb-3" />
                  <div className="h-5 w-3/4 bg-gray-200 rounded mb-2" />
                  <div className="h-4 w-full bg-gray-200 rounded mb-2" />
                  <div className="h-4 w-5/6 bg-gray-200 rounded mb-4" />
                  <div className="h-11 w-full bg-gray-300 rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}
