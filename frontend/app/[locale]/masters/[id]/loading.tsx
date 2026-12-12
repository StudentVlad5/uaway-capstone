export default function LoadingSingleMaster() {
  return (
    <div className="min-h-screen bg-white pb-20 text-slate-900 mt-15 animate-pulse">
      <div className="max-w-6xl mx-auto p-4 lg:p-8">
        {/* Back Button Skeleton */}
        <div className="h-6 w-48 bg-gray-200 rounded-lg mb-8" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* ЛІВА КОЛОНКА (Фото та Картка локації) */}
          <div className="lg:col-span-4 space-y-6">
            {/* Main Image Skeleton */}
            <div className="h-[500px] w-full rounded-[40px] bg-gray-200 shadow-sm" />

            {/* Info Card Skeleton */}
            <div className="bg-gray-50 rounded-3xl p-6 border border-gray-100 space-y-4">
              {[1, 2].map((i) => (
                <div key={i} className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-gray-200 rounded-2xl shrink-0" />
                  <div className="space-y-2 w-full">
                    <div className="h-3 w-20 bg-gray-200 rounded" />
                    <div className="h-5 w-full bg-gray-300 rounded" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ПРАВА КОЛОНКА (Текст та контакти) */}
          <div className="lg:col-span-8 space-y-8">
            <div className="space-y-4">
              {/* Badge */}
              <div className="h-8 w-32 bg-gray-200 rounded-full" />
              {/* Name */}
              <div className="h-16 w-3/4 bg-gray-300 rounded-2xl" />
            </div>

            {/* Description Block */}
            <div className="bg-gray-50 p-8 rounded-[40px] border-l-8 border-gray-200 space-y-3">
              <div className="h-4 w-full bg-gray-200 rounded" />
              <div className="h-4 w-full bg-gray-200 rounded" />
              <div className="h-4 w-2/3 bg-gray-200 rounded" />
            </div>

            {/* Contact Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="h-24 w-full bg-white border-2 border-gray-100 rounded-3xl"
                />
              ))}
            </div>

            {/* Messengers Buttons */}
            <div className="flex flex-wrap gap-4 pt-4">
              <div className="h-14 flex-1 min-w-[200px] bg-gray-200 rounded-2xl" />
              <div className="h-14 flex-1 min-w-[200px] bg-gray-200 rounded-2xl" />
            </div>

            {/* Portfolio Section Skeleton */}
            <div className="mt-12 space-y-6">
              <div className="flex justify-between items-center">
                <div className="h-8 w-40 bg-gray-200 rounded" />
                <div className="h-4 w-20 bg-gray-100 rounded" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-72 bg-gray-100 rounded-[40px] border-4 border-white shadow-sm"
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
