export default function LoadingSingleProduct() {
  return (
    <div className="container mx-auto px-4 py-10 animate-pulse">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        {/* ЛІВА КОЛОНКА: ГАЛЕРЕЯ */}
        <div className="lg:col-span-7 space-y-4">
          {/* Головне зображення */}
          <div className="relative h-[500px] w-full rounded-[32px] bg-gray-200 shadow-sm" />

          {/* Мініатюри зображень */}
          <div className="flex gap-3 overflow-hidden">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-20 w-20 shrink-0 rounded-2xl bg-gray-100 border-2 border-transparent"
              />
            ))}
          </div>
        </div>

        {/* ПРАВА КОЛОНКА: ІНФОРМАЦІЯ */}
        <div className="lg:col-span-5 space-y-8">
          {/* Категорія та Заголовок */}
          <div className="space-y-4">
            <div className="h-5 w-32 bg-gray-200 rounded-full" />
            <div className="h-12 w-full bg-gray-300 rounded-2xl" />
            <div className="h-12 w-2/3 bg-gray-300 rounded-2xl" />
            <div className="h-10 w-40 bg-blue-100 rounded-xl" />
          </div>

          {/* Сіра картка з параметрами (Локація/Доставка) */}
          <div className="grid grid-cols-1 gap-6 p-6 bg-gray-50 rounded-[32px] border border-gray-100">
            {[1, 2].map((i) => (
              <div key={i} className="flex items-start gap-4">
                <div className="w-6 h-6 bg-gray-200 rounded-full shrink-0" />
                <div className="space-y-2 w-full">
                  <div className="h-3 w-20 bg-gray-200 rounded" />
                  <div className="h-5 w-3/4 bg-gray-300 rounded" />
                </div>
              </div>
            ))}
          </div>

          {/* Опис товару */}
          <div className="space-y-4">
            <div className="h-5 w-24 bg-gray-200 rounded" />
            <div className="space-y-2">
              <div className="h-4 w-full bg-gray-100 rounded" />
              <div className="h-4 w-full bg-gray-100 rounded" />
              <div className="h-4 w-full bg-gray-100 rounded" />
              <div className="h-4 w-2/3 bg-gray-100 rounded" />
            </div>
          </div>

          {/* Блок продавця та Кнопки */}
          <div className="pt-6 border-t border-gray-100 space-y-6">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-gray-200 rounded-2xl shrink-0" />
              <div className="space-y-2 w-full">
                <div className="h-3 w-16 bg-gray-100 rounded" />
                <div className="h-6 w-40 bg-gray-200 rounded" />
              </div>
            </div>

            <div className="grid gap-3">
              {/* Велика кнопка дзвінка */}
              <div className="h-14 w-full bg-blue-200 rounded-2xl" />

              {/* Дві кнопки месенджерів */}
              <div className="grid grid-cols-2 gap-3">
                <div className="h-14 bg-gray-200 rounded-2xl" />
                <div className="h-14 bg-gray-200 rounded-2xl" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
