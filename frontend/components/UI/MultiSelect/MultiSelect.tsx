"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, X } from "lucide-react";

interface Option {
  id: string;
  label: string;
}

interface MultiSelectProps {
  label: string;
  options: Option[];
  selectedIds: string[];
  placeholder: string;
  onChange: (ids: string[]) => void;
  showSearch?: boolean;
}

export default function MultiSelect({
  label,
  options,
  selectedIds,
  placeholder,
  onChange,
  showSearch = false,
}: MultiSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggleOption = (id: string) => {
    const newSelected = selectedIds.includes(id)
      ? selectedIds.filter((item) => item !== id)
      : [...selectedIds, id];
    onChange(newSelected);
  };

  const filteredOptions = options.filter((opt) =>
    opt.label.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  return (
    <div className="relative w-full space-y-1" ref={dropdownRef}>
      <label className="text-sm font-bold text-gray-700">{label}</label>

      <div
        onClick={() => setIsOpen(!isOpen)}
        className="min-h-[40px] p-2 border border-gray-300 rounded-lg bg-white cursor-pointer flex flex-wrap gap-1 items-center hover:border-blue-400 transition-all focus-within:ring-2 focus-within:ring-blue-500"
      >
        {selectedIds.length === 0 ? (
          <span className="text-gray-400 text-sm italic ml-1">
            {placeholder}
          </span>
        ) : (
          selectedIds.map((id) => {
            const option = options.find((o) => o.id === id);
            return (
              <span
                key={id}
                className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1"
              >
                {option?.label}
                <button
                  title="choose spot"
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleOption(id);
                  }}
                  className="hover:text-red-500 transition-colors"
                >
                  <X size={12} />
                </button>
              </span>
            );
          })
        )}
        <div className="ml-auto pr-1 text-gray-400">
          <ChevronDown
            size={16}
            className={`transition-transform ${isOpen ? "rotate-180" : ""}`}
          />
        </div>
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="absolute z-[60] w-full mt-1 bg-white border rounded-lg shadow-xl max-h-64 flex flex-col overflow-hidden"
          >
            {showSearch && (
              <input
                autoFocus
                className="p-2 text-sm border-b outline-none focus:bg-blue-50/30"
                placeholder="Пошук..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            )}
            <div className="overflow-y-auto p-1 custom-scrollbar">
              {filteredOptions.length > 0 ? (
                filteredOptions.map((opt) => (
                  <label
                    key={opt.id}
                    className="flex items-center gap-2 px-3 py-2 hover:bg-blue-50 cursor-pointer rounded transition-colors text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(opt.id)}
                      onChange={() => toggleOption(opt.id)}
                      className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                    />
                    <span className="text-gray-700">{opt.label}</span>
                  </label>
                ))
              ) : (
                <div className="p-3 text-center text-gray-400 text-xs">
                  Нічого не знайдено
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
