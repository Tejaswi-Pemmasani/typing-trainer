"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const LANGUAGE_OPTIONS = [
  { code: "en", label: "English" },
  { code: "es", label: "Spanish" },
  { code: "de", label: "German" },
  { code: "fr", label: "French" },
  { code: "it", label: "Italian" },
];

const INITIAL_TEXT = "Loading your first fact...";
const RECENT_FACT_LIMIT = 5;

function playTone(frequency: number, volume: number) {
  if (typeof window === "undefined") {
    return;
  }

  const audioContext = new window.AudioContext();
  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();

  oscillator.type = "triangle";
  oscillator.frequency.value = frequency;
  gainNode.gain.value = volume;

  oscillator.connect(gainNode);
  gainNode.connect(audioContext.destination);

  oscillator.start();
  oscillator.stop(audioContext.currentTime + 0.05);

  oscillator.onended = () => {
    void audioContext.close();
  };
}

export default function Home() {
  const trainerRef = useRef<HTMLDivElement | null>(null);
  const recentFactKeysRef = useRef<Record<string, string[]>>({});

  const [selectedLanguage, setSelectedLanguage] = useState("en");
  const [targetText, setTargetText] = useState(INITIAL_TEXT);
  const [typedText, setTypedText] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [customWikipediaUrl, setCustomWikipediaUrl] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [startTimestamp, setStartTimestamp] = useState<number | null>(null);
  const [endTimestamp, setEndTimestamp] = useState<number | null>(null);

  const fetchFact = useCallback(async (languageCode: string, wikipediaUrl?: string) => {
    const trimmedWikipediaUrl = (wikipediaUrl || "").trim();
    const isCustomArticleRequest = trimmedWikipediaUrl.length > 0;

    setIsLoading(true);
    setErrorMessage("");
    setTypedText("");
    setStartTimestamp(null);
    setEndTimestamp(null);

    try {
      let selectedPayload: { text: string; sourceUrl?: string } | null = null;
      const recentKeys = recentFactKeysRef.current[languageCode] || [];
      const attemptCount = isCustomArticleRequest ? 1 : 8;

      for (let attempt = 0; attempt < attemptCount; attempt += 1) {
        const query = new URLSearchParams({ lang: languageCode });

        if (isCustomArticleRequest) {
          query.set("url", trimmedWikipediaUrl);
        }

        const response = await fetch(`/api/fact?${query.toString()}`, {
          method: "GET",
          cache: "no-store",
        });

        if (!response.ok) {
          let errorMessageFromServer = "Fact request failed";

          try {
            const errorPayload = (await response.json()) as { error?: string };
            if (errorPayload.error) {
              errorMessageFromServer = errorPayload.error;
            }
          } catch {
            // Keep fallback message when response body is not valid JSON.
          }

          throw new Error(errorMessageFromServer);
        }

        const payload = (await response.json()) as {
          text: string;
          sourceUrl?: string;
        };

        selectedPayload = payload;

        const candidateText = payload.text || "";
        const candidateSourceUrl = payload.sourceUrl || "";
        const candidateKey = candidateSourceUrl || candidateText;

        if (isCustomArticleRequest || !candidateKey || !recentKeys.includes(candidateKey)) {
          break;
        }
      }

      const nextText = selectedPayload?.text || "No text received.";
      const nextSourceUrl = selectedPayload?.sourceUrl || "";
      const nextKey = nextSourceUrl || nextText;

      if (!isCustomArticleRequest && nextKey) {
        const existing = recentFactKeysRef.current[languageCode] || [];
        const updated = [...existing.filter((key) => key !== nextKey), nextKey].slice(
          -RECENT_FACT_LIMIT
        );
        recentFactKeysRef.current[languageCode] = updated;
      }

      setTargetText(nextText);
      setSourceUrl(nextSourceUrl);
    } catch (error) {
      setTargetText("Wikipedia is taking a short break. Try again in a moment.");
      setSourceUrl("");
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to load a fresh fact right now."
      );
    } finally {
      setIsLoading(false);
      trainerRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    void fetchFact(selectedLanguage);
  }, [fetchFact, selectedLanguage]);

  const typedLength = typedText.length;
  const totalLength = targetText.length;
  const currentIndex = Math.min(typedLength, Math.max(totalLength - 1, 0));

  const correctCharacters = useMemo(() => {
    let matches = 0;

    for (let index = 0; index < typedText.length; index += 1) {
      if (typedText[index] === targetText[index]) {
        matches += 1;
      }
    }

    return matches;
  }, [typedText, targetText]);

  const accuracy = typedLength > 0 ? (correctCharacters / typedLength) * 100 : 100;

  const elapsedMs = useMemo(() => {
    if (!startTimestamp) {
      return 0;
    }

    if (endTimestamp) {
      return Math.max(endTimestamp - startTimestamp, 1);
    }

    return Math.max(Date.now() - startTimestamp, 1);
  }, [startTimestamp, endTimestamp]);

  const wpm = startTimestamp
    ? ((correctCharacters / 5) * 60000) / elapsedMs
    : 0;

  const progress = totalLength > 0 ? (typedLength / totalLength) * 100 : 0;
  const completed = typedLength >= totalLength && totalLength > 0;

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (isLoading || completed) {
      return;
    }

    if (event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }

    if (event.key === "Tab") {
      return;
    }

    if (event.key === "Backspace") {
      event.preventDefault();
      setTypedText((currentValue) => currentValue.slice(0, -1));

      if (soundEnabled) {
        playTone(220, 0.015);
      }

      return;
    }

    if (event.key.length !== 1) {
      return;
    }

    event.preventDefault();

    setTypedText((currentValue) => {
      const nextValue = `${currentValue}${event.key}`;

      if (!startTimestamp) {
        setStartTimestamp(Date.now());
      }

      const typedIndex = nextValue.length - 1;
      const isCorrect = nextValue[typedIndex] === targetText[typedIndex];

      if (soundEnabled) {
        playTone(isCorrect ? 620 : 180, isCorrect ? 0.02 : 0.03);
      }

      if (nextValue.length >= targetText.length) {
        setEndTimestamp(Date.now());
      }

      return nextValue;
    });
  };

  return (
    <div className="page-shell">
      <div className="orb orb-one" />
      <div className="orb orb-two" />

      <main className="trainer-wrap">
        <section className="hero">
          <p className="eyebrow">Typing Trainer v1.0.0</p>
          <h1>Learn touch typing with real Wikipedia stories</h1>
          <p>
            Stay in flow while improving speed and accuracy. Every round uses a
            fresh fact so each session teaches something new.
          </p>
        </section>

        <section className="panel controls">
          <label htmlFor="language-select">Language</label>
          <select
            id="language-select"
            value={selectedLanguage}
            onChange={(event) => setSelectedLanguage(event.target.value)}
          >
            {LANGUAGE_OPTIONS.map((language) => (
              <option key={language.code} value={language.code}>
                {language.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void fetchFact(selectedLanguage)}
            disabled={isLoading}
          >
            {isLoading ? "Loading..." : "New Fact"}
          </button>

          <label htmlFor="wikipedia-url-input">Wikipedia URL</label>
          <input
            id="wikipedia-url-input"
            type="url"
            placeholder="https://en.wikipedia.org/wiki/Ada_Lovelace"
            value={customWikipediaUrl}
            onChange={(event) => setCustomWikipediaUrl(event.target.value)}
          />

          <button
            type="button"
            onClick={() => void fetchFact(selectedLanguage, customWikipediaUrl)}
            disabled={isLoading || customWikipediaUrl.trim().length === 0}
          >
            Use URL
          </button>

          <button
            type="button"
            className="ghost"
            onClick={() => {
              setTypedText("");
              setStartTimestamp(null);
              setEndTimestamp(null);
              trainerRef.current?.focus();
            }}
          >
            Reset Round
          </button>

          <button
            type="button"
            className="ghost"
            onClick={() => setSoundEnabled((enabled) => !enabled)}
          >
            Sound: {soundEnabled ? "On" : "Off"}
          </button>
        </section>

        <section className="panel stats-grid" aria-live="polite">
          <article>
            <h2>WPM</h2>
            <p>{Number.isFinite(wpm) ? wpm.toFixed(1) : "0.0"}</p>
          </article>
          <article>
            <h2>Accuracy</h2>
            <p>{accuracy.toFixed(1)}%</p>
          </article>
          <article>
            <h2>Progress</h2>
            <p>{Math.min(progress, 100).toFixed(0)}%</p>
          </article>
          <article>
            <h2>Characters</h2>
            <p>
              {typedLength}/{totalLength}
            </p>
          </article>
        </section>

        <section
          className="panel typing-area"
          role="textbox"
          aria-label="Typing area"
          tabIndex={0}
          ref={trainerRef}
          onKeyDown={onKeyDown}
          onClick={() => trainerRef.current?.focus()}
        >
          <div className="fact-text">
            {targetText.split("").map((character, index) => {
              const typedCharacter = typedText[index];
              const isTyped = index < typedLength;
              const isCurrent = index === currentIndex && !completed;
              const isCorrect = typedCharacter === character;

              let className = "char";

              if (isTyped && isCorrect) {
                className += " ok";
              }

              if (isTyped && !isCorrect) {
                className += " bad";
              }

              if (isCurrent) {
                className += " current";
              }

              if (character === " ") {
                className += " space";
              }

              return (
                <span className={className} key={`${character}-${index}`}>
                  {character}
                </span>
              );
            })}
          </div>

          <div className="progress-track" aria-hidden="true">
            <div className="progress-fill" style={{ width: `${Math.min(progress, 100)}%` }} />
          </div>
        </section>

        <section className="panel footer-note">
          <p>
            {completed
              ? "Round complete. Press Reset Round or load a new fact."
              : "Click inside the text area and start typing to begin. You can also paste a Wikipedia URL to practice from a specific page."}
          </p>
          {errorMessage ? <p className="error">{errorMessage}</p> : null}
          {sourceUrl ? (
            <a href={sourceUrl} target="_blank" rel="noreferrer">
              Source: Wikipedia
            </a>
          ) : null}
        </section>
      </main>
    </div>
  );
}
