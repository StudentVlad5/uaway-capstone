export default function LoadingNews() {
  return (
    <div className="animate-pulse bg-white min-h-screen">
      {/* Header Skeleton */}
      <div className="h-[60vh] w-full bg-gray-200" />

      {/* Content Skeleton */}
      <div className="max-w-3xl mx-auto px-6 py-12 space-y-8">
        <div className="h-4 bg-gray-200 rounded w-1/4" />
        <div className="h-8 bg-gray-200 rounded w-full" />
        <div className="h-32 bg-gray-100 rounded w-full border-l-4 border-gray-200" />

        {[1, 2, 3].map((i) => (
          <div key={i} className="space-y-4">
            <div className="h-6 bg-gray-200 rounded w-1/2" />
            <div className="space-y-2">
              <div className="h-4 bg-gray-100 rounded w-full" />
              <div className="h-4 bg-gray-100 rounded w-full" />
              <div className="h-4 bg-gray-100 rounded w-3/4" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
