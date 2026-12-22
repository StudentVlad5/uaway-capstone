export const normalizeLanguages = (languages) => {
  if (!Array.isArray(languages)) return ["en"];
  const cleaned = [
    ...new Set(
      languages.map((l) => String(l).trim().toLowerCase()).filter(Boolean),
    ),
  ];
  return cleaned.length > 0 ? cleaned : ["en"];
};
