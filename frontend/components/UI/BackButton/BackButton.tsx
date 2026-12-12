"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

interface BackButtonProps {
  label: string;
}

export default function BackButton({ label }: BackButtonProps) {
  const router = useRouter();

  return (
    <button
      type="button"
      onClick={() => router.back()}
      className="flex items-center gap-2 text-black hover:text-nl-red mb-6 font-bold uppercase text-xl tracking-widest transition-all cursor-pointer"
    >
      <ArrowLeft size={16} /> {label}
    </button>
  );
}
