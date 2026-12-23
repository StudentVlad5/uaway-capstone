const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const MAX_IMAGES_TO_CHECK = 5;

/**
 * Завантажує зображення за URL і повертає об'єкт inlineData для Gemini API
 */
const fetchImageAsInlineData = async (url) => {
  if (!url || typeof url !== "string" || !url.startsWith("http")) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;

    const mimeType =
      res.headers.get("content-type")?.split(";")[0] || "image/jpeg";
    if (!mimeType.startsWith("image/")) return null;

    const arrayBuffer = await res.arrayBuffer();
    // Пропускаємо занадто великі файли (> 4 MB)
    if (arrayBuffer.byteLength > 4 * 1024 * 1024) return null;

    return {
      inlineData: {
        mimeType,
        data: Buffer.from(arrayBuffer).toString("base64"),
      },
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
};

export const moderateTextWithAI = async (specialist) => {
  if (!GEMINI_API_KEY) {
    return {
      approved: true,
      flags: [],
      reason: "AI moderation skipped (GEMINI_API_KEY not configured)",
      skipped: true,
    };
  }

  const payload = {
    category: specialist.category || "",
    name: specialist.name || {},
    specialty: specialist.specialty || {},
    description: specialist.description || {},
  };

  // Збираємо унікальні URL зображень (аватар + портфоліо)
  const rawUrls = [
    specialist.imageUrl,
    ...(Array.isArray(specialist.portfolio) ? specialist.portfolio : []),
  ].filter(Boolean);

  const uniqueUrls = [...new Set(rawUrls)].slice(0, MAX_IMAGES_TO_CHECK);
  const imageParts = (
    await Promise.all(uniqueUrls.map(fetchImageAsInlineData))
  ).filter(Boolean);

  const prompt = `
You are a content moderator for a multilingual service marketplace (UAWay.EU) covering languages: uk, en, nl, de, pl.
Analyze the following specialist profile JSON ${imageParts.length > 0 ? "and the attached profile/portfolio images " : ""}and decide if it is safe and relevant for publication.

Check text for:
1. Profanity, hate speech, harassment, or explicit/adult content.
2. Spam, scams, crypto signals, gambling, illegal services, or fake documents.
3. Severe off-topic mismatch (e.g., description has nothing to do with a service or the stated category).

Check images (if attached) for:
4. Explicit/NSFW content, violence, weapons, drugs, or offensive gestures.
5. Spam banners, QR codes leading to scams, memes, or completely irrelevant images.

Return ONLY valid JSON with this exact structure (no markdown, no extra text):
{
  "approved": true or false,
  "flags": ["profanity" | "spam_scam" | "illegal_adult" | "off_topic" | "nsfw_image" | "spam_image"],
  "reason": "short explanation in Ukrainian (empty string if approved)"
}

Profile data:
${JSON.stringify(payload)}
`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          parts: [{ text: prompt }, ...imageParts],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText}`);
  }

  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";

  try {
    const parsed = JSON.parse(rawText);
    return {
      approved: Boolean(parsed.approved),
      flags: Array.isArray(parsed.flags) ? parsed.flags : [],
      reason: typeof parsed.reason === "string" ? parsed.reason : "",
      skipped: false,
    };
  } catch {
    return {
      approved: false,
      flags: ["ai_parse_error"],
      reason:
        "Не вдалося розібрати відповідь AI — передано на ручну перевірку.",
      skipped: false,
    };
  }
};
