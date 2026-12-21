"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { motion } from "framer-motion";
import { MessageSquareQuote } from "lucide-react";
import { ITestimonial } from "@/helper/types/testimonial";
import { getPubliTestimonials } from "@/helper/api/getPublicData";
import { TestimonialCard } from "./TestimonialCard";
import { TestimonialsSceleton } from "./TestimonialSceleton";
import { container } from "@/helper/CONST";

export const TestimonialsSection: React.FC = () => {
  const [testimonials, setTestimonials] = useState<ITestimonial[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [getError, setGetError] = useState(false);

  const t = useTranslations("testimonials");

  useEffect(() => {
    const fetchTestimonials = async () => {
      setIsLoading(true);
      setGetError(false);
      try {
        const data = await getPubliTestimonials();
        if (Array.isArray(data)) {
          setTestimonials(data);
        }
      } catch (e) {
        console.error("Error fetching testimonials", e);
        setGetError(true);
      } finally {
        setIsLoading(false);
      }
    };
    fetchTestimonials();
  }, []);

  return (
    <section id="testimonials" className="py-16 md:py-20 bg-white">
      <div className="container mx-auto px-4 max-w-7xl">
        {/* Header */}
        <div className="flex flex-col items-center text-center mb-10">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-100 text-[11px] font-bold uppercase tracking-wider mb-3">
            <MessageSquareQuote size={13} />
            <span>UAWay.EU</span>
          </span>
          <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900">
            {t("What People Say")}
          </h2>
        </div>

        {/* Grid */}
        <motion.div
          key={isLoading ? "loading" : "loaded"}
          variants={container}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.15 }}
          className="grid grid-cols-1 md:grid-cols-3 gap-6"
        >
          {isLoading ? (
            <TestimonialsSceleton />
          ) : getError ? (
            <div className="col-span-full text-center py-16 bg-slate-50 rounded-3xl border border-dashed border-slate-200 text-rose-600 font-semibold">
              {t("Error loading testimonials")}
            </div>
          ) : (
            testimonials.map((testimonial) => (
              <TestimonialCard
                key={testimonial._id}
                testimonial={testimonial}
              />
            ))
          )}
        </motion.div>
      </div>
    </section>
  );
};
