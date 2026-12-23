import { BANNED_PATTERNS } from "../config/moderationBlacklist.js";

export const extractSpecialistText = (specialist = {}) => {
  const fields = [
    specialist.name,
    specialist.specialty,
    specialist.description,
    specialist.education,
  ];

  return fields
    .flatMap((obj) =>
      obj && typeof obj === "object" ? Object.values(obj) : [],
    )
    .filter((v) => typeof v === "string" && v.trim().length > 0)
    .join(" ");
};

export const checkBlacklist = (specialist) => {
  const combinedText = extractSpecialistText(specialist);

  if (!combinedText) {
    return { approved: true, flags: [], matchedWords: [], reason: "" };
  }

  const hits = BANNED_PATTERNS.filter((entry) =>
    entry.regex.test(combinedText),
  );

  if (hits.length === 0) {
    return { approved: true, flags: [], matchedWords: [], reason: "" };
  }

  const flags = [...new Set(hits.map((h) => h.category))];
  const matchedWords = [...new Set(hits.map((h) => h.word))];

  return {
    approved: false,
    flags,
    matchedWords,
    reason: `Виявлено заборонені слова (${matchedWords.join(", ")})`,
  };
};
