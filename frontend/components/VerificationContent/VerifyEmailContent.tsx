"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import axios, { AxiosError } from "axios";
import { BASE_URL } from "@/helper/CONST";

interface ApiError {
  message: string;
}

export default function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [status, setStatus] = useState<"loading" | "success" | "error">(
    "loading",
  );
  const [message, setMessage] = useState(
    "Зачекайте, ми підтверджуємо вашу пошту...",
  );

  useEffect(() => {
    const verify = async () => {
      if (!token) {
        setStatus("error");
        setMessage(
          "Токен відсутній. Перевірте посилання у листі або зверніться в підтримку.",
        );
        return;
      }
      try {
        // Замініть на ваш шлях до бекенду
        const response = await axios.post(`${BASE_URL}/verification/email`, {
          token,
        });

        setStatus("success");
        setMessage(response.data.message || "Пошту успішно підтверджено!");

        // Редирект на головну через 3 секунди
        setTimeout(() => {
          router.push("/");
        }, 3000);
      } catch (err) {
        const axiosError = err as AxiosError<ApiError>;
        setStatus("error");
        const errorMessage =
          axiosError.response?.data?.message ||
          "Сталася помилка при верифікації.";
        setMessage(errorMessage);
      }
    };

    verify();
  }, [token, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="max-w-md w-full bg-white p-8 rounded-2xl shadow-lg text-center">
        {/* Іконки статусів */}
        <div className="mb-6 flex justify-center">
          {status === "loading" && (
            <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          )}
          {status === "success" && (
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
              <span className="text-3xl">✅</span>
            </div>
          )}
          {status === "error" && (
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center">
              <span className="text-3xl">❌</span>
            </div>
          )}
        </div>

        {/* Текстовий блок */}
        <h1
          className={`text-2xl font-bold mb-2 ${
            status === "error" ? "text-red-600" : "text-gray-800"
          }`}
        >
          {status === "success"
            ? "Готово!"
            : status === "error"
              ? "Упс..."
              : "Верифікація"}
        </h1>

        <p className="text-gray-600 mb-6 leading-relaxed">{message}</p>

        {status === "success" && (
          <div className="mt-4">
            <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden">
              <div className="bg-green-500 h-full animate-progress-shrink"></div>
            </div>
            <p className="text-xs text-gray-400 mt-2">
              Повертаємо вас на головну...
            </p>
          </div>
        )}

        {status === "error" && (
          <button
            onClick={() => router.push("/")}
            className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition"
          >
            На головну
          </button>
        )}
      </div>
    </div>
  );
}
