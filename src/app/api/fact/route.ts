import { NextResponse } from "next/server";

const SUPPORTED_LANGUAGES = new Set(["en", "es", "de", "fr", "it"]);

const FALLBACK_FACTS = [
  "Honey never spoils. Archaeologists found edible honey in ancient Egyptian tombs that remained preserved for thousands of years.",
  "The shortest war in history was between Britain and Zanzibar in 1896 and lasted around 38 minutes.",
  "Octopuses have three hearts, and two of them stop beating when the octopus swims.",
  "Bananas are berries, but strawberries are not. Botany has its own surprising definitions for fruit.",
  "The Great Barrier Reef is the largest living structure on Earth and can be seen from space under the right conditions.",
];

function pickRandomFallback() {
  return FALLBACK_FACTS[Math.floor(Math.random() * FALLBACK_FACTS.length)];
}

function sanitizeText(input: string) {
  return input
    .replace(/\s+/g, " ")
    .replace(/\[[^\]]*\]/g, "")
    .trim();
}

function parseWikipediaArticleUrl(input: string) {
  try {
    const parsedUrl = new URL(input);

    if (!parsedUrl.hostname.endsWith("wikipedia.org")) {
      return null;
    }

    const hostParts = parsedUrl.hostname.split(".");
    const languagePart = hostParts[0] === "m" ? hostParts[1] : hostParts[0];

    if (!languagePart || !/^[a-z-]+$/i.test(languagePart)) {
      return null;
    }

    if (!parsedUrl.pathname.startsWith("/wiki/")) {
      return null;
    }

    const rawTitle = decodeURIComponent(parsedUrl.pathname.replace("/wiki/", ""))
      .split("#")[0]
      .trim();

    if (!rawTitle) {
      return null;
    }

    return {
      language: languagePart.toLowerCase(),
      title: rawTitle,
    };
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const requestedLang = searchParams.get("lang") || "en";
  const requestedUrl = (searchParams.get("url") || "").trim();
  const language = SUPPORTED_LANGUAGES.has(requestedLang) ? requestedLang : "en";

  const createResponse = (
    payload: Record<string, string>,
    status = 200
  ) =>
    NextResponse.json(payload, {
      status,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });

  if (requestedUrl) {
    const parsedArticle = parseWikipediaArticleUrl(requestedUrl);

    if (!parsedArticle) {
      return createResponse(
        { error: "Please enter a valid Wikipedia article URL." },
        400
      );
    }

    try {
      const wikiResponse = await fetch(
        `https://${parsedArticle.language}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(parsedArticle.title)}`,
        {
          cache: "no-store",
          headers: {
            "User-Agent": "typing-trainer/1.0",
          },
        }
      );

      if (!wikiResponse.ok) {
        return createResponse(
          { error: "Could not load this Wikipedia article. Check the URL and try again." },
          404
        );
      }

      const payload = (await wikiResponse.json()) as {
        title?: string;
        extract?: string;
        content_urls?: {
          desktop?: {
            page?: string;
          };
        };
      };

      const title = sanitizeText(payload.title || "Wikipedia Article");
      const extract = sanitizeText(payload.extract || "");
      const combined = `${title}. ${extract}`.trim();

      if (combined.length < 40) {
        return createResponse(
          { error: "This article does not have enough summary text to practice typing." },
          422
        );
      }

      return createResponse({
        text: combined.slice(0, 450),
        sourceUrl: payload.content_urls?.desktop?.page || requestedUrl,
        language: parsedArticle.language,
      });
    } catch {
      return createResponse(
        { error: "Wikipedia is not reachable right now. Please try again shortly." },
        503
      );
    }
  }

  try {
    const wikiResponse = await fetch(
      `https://${language}.wikipedia.org/api/rest_v1/page/random/summary`,
      {
        cache: "no-store",
        headers: {
          "User-Agent": "typing-trainer/1.0",
        },
      }
    );

    if (!wikiResponse.ok) {
      throw new Error("Wikipedia request failed");
    }

    const payload = (await wikiResponse.json()) as {
      title?: string;
      extract?: string;
      content_urls?: {
        desktop?: {
          page?: string;
        };
      };
    };

    const title = sanitizeText(payload.title || "Interesting Fact");
    const extract = sanitizeText(payload.extract || "");
    const combined = `${title}. ${extract}`.trim();
    const text = combined.length > 80 ? combined.slice(0, 450) : pickRandomFallback();

    return createResponse({
      text,
      sourceUrl: payload.content_urls?.desktop?.page || "",
      language,
    });
  } catch {
    return createResponse({
      text: pickRandomFallback(),
      sourceUrl: "",
      language,
    });
  }
}