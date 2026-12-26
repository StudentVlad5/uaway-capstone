export const normalizeLanguages = (languages) => {
  if (!Array.isArray(languages)) return ["en"];
  const cleaned = [
    ...new Set(
      languages.filter((l) => typeof l === "string").map((l) => l.trim().toLowerCase()).filter(Boolean),
    ),
  ];
  return cleaned.length > 0 ? cleaned : ["en"];
};
