import { MasterCardSkeleton } from "@/components/Masters/MasterCardSkeleton";

export default function LoadingMasters() {
  return (
    <section className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-10">
        {/* Title Skeleton */}
        <div className="mb-10 animate-pulse">
          <div className="h-10 w-64 bg-gray-200 rounded-md mb-4" />
          <div className="h-4 w-96 bg-gray-200 rounded-md" />
        </div>

        {/* Filter Skeleton */}
        <div className="mb-8 h-20 w-full bg-white rounded-2xl border border-gray-100 shadow-sm animate-pulse" />

        {/* Grid Skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <MasterCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
