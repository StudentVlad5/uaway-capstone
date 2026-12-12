export default function LoadingProducts() {
  return (
    <div className="container mx-auto px-4 py-8 animate-pulse">
      {/* Title skeleton */}
      <div className="h-10 w-64 bg-gray-200 rounded-lg mb-8" />

      {/* Grid skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {[...Array(8)].map((_, i) => (
          <div
            key={i}
            className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm"
          >
            <div className="h-48 bg-gray-200" />
            <div className="p-4 space-y-3">
              <div className="h-4 w-3/4 bg-gray-200 rounded" />
              <div className="h-3 w-1/2 bg-gray-100 rounded" />
              <div className="h-6 w-20 bg-gray-200 rounded-lg mt-4" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
