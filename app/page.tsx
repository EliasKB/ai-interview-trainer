"use client";

import { useEffect, useRef, useState } from "react";

type Question = {
  id: number;
  text: string;
};

type Feedback = {
  transcription: string;
  rating: string;
  feedback: string[];
  improved_answer: string;
};

export default function HomePage() {
  const [url, setUrl] = useState("");
  const [jobText, setJobText] = useState("");
  const [summary, setSummary] = useState("");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loadingJob, setLoadingJob] = useState(false);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [recording, setRecording] = useState(false);
  const [processingAnswer, setProcessingAnswer] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    setFeedback(null);
  }, [currentIndex]);

  const canGenerateQuestions = jobText.trim().length > 30;

  async function handleFetchFromUrl() {
    if (!url.trim()) return;
    try {
      setLoadingJob(true);
      const res = await fetch("/api/fetch-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() })
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Kunde inte hämta sidan.");
      }
      const data = await res.json();
      const text =
        (data.title ? data.title + "\n\n" : "") +
        (data.description ? data.description + "\n\n" : "") +
        (data.content || "");
      setJobText(text);
    } catch (e: any) {
      alert(e.message || "Något gick fel vid hämtning av URL.");
    } finally {
      setLoadingJob(false);
    }
  }

  async function handleGenerateQuestions() {
    if (!canGenerateQuestions) return;
    try {
      setLoadingQuestions(true);
      setQuestions([]);
      setSummary("");
      setCurrentIndex(0);
      setFeedback(null);

      const res = await fetch("/api/generate-questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobText })
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Kunde inte generera frågor.");
      }

      const data = await res.json();
      setSummary(data.summary);
      setQuestions(
        (data.questions || []).map((q: string, idx: number) => ({
          id: idx,
          text: q
        }))
      );
    } catch (e: any) {
      alert(e.message || "Något gick fel vid generering av frågor.");
    } finally {
      setLoadingQuestions(false);
    }
  }

  async function handlePlayQuestion(text: string) {
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text })
      });
      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || "Kunde inte generera TTS.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.play();
    } catch (e: any) {
      alert(e.message || "Kunde inte spela upp frågan.");
    }
  }

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        void sendAnswer();
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (e: any) {
      alert(
        e.message ||
          "Kunde inte starta mikrofonen. Kontrollera behörigheter i webbläsaren."
      );
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  }

  async function sendAnswer() {
    try {
      setProcessingAnswer(true);
      const blob = new Blob(chunksRef.current, { type: "audio/webm" });

      const form = new FormData();
      form.append("audio", blob, "answer.webm");
      form.append("question", questions[currentIndex].text);
      form.append("jobText", jobText);

      const res = await fetch("/api/feedback", {
        method: "POST",
        body: form
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Kunde inte analysera svaret.");
      }

      const data: Feedback = await res.json();
      setFeedback(data);
    } catch (e: any) {
      alert(e.message || "Något gick fel vid analys av svaret.");
    } finally {
      setProcessingAnswer(false);
    }
  }

  const currentQuestion = questions[currentIndex];

  return (
    <main className="min-h-screen bg-background">
      <div className="container py-10 space-y-8">
        <header className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">
            Intervju-tränare baserad på arbetsannons
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Klistra in en arbetsannons eller ange en URL, generera
            skräddarsydda intervjufrågor och träna muntligt med automatiserad
            feedback.
          </p>
        </header>

        <section className="grid gap-6 md:grid-cols-[2fr,3fr]">
          <div className="card p-6 space-y-4">
            <h2 className="text-lg font-medium">1. Lägg in arbetsannons</h2>

            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="job-url">
                URL till annons (valfritt)
              </label>
              <div className="flex gap-2">
                <input
                  id="job-url"
                  className="input"
                  placeholder="https://www.linkedin.com/jobs/view/..."
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
                <button
                  type="button"
                  className="btn-outline whitespace-nowrap"
                  onClick={handleFetchFromUrl}
                  disabled={loadingJob || !url.trim()}
                >
                  {loadingJob ? "Hämtar..." : "Hämta"}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="job-text">
                Eller klistra in annonsens text
              </label>
              <textarea
                id="job-text"
                className="textarea"
                placeholder="Klistra in hela arbetsannonsen här..."
                value={jobText}
                onChange={(e) => setJobText(e.target.value)}
              />
            </div>

            <button
              type="button"
              className="btn-primary w-full"
              onClick={handleGenerateQuestions}
              disabled={loadingQuestions || !canGenerateQuestions}
            >
              {loadingQuestions ? "Genererar frågor..." : "Generera intervjufrågor"}
            </button>
          </div>

          <div className="card p-6 space-y-4">
            <h2 className="text-lg font-medium">2. Frågor & träning</h2>

            {summary && (
              <div className="rounded-md bg-secondary p-3 text-sm text-secondary-foreground whitespace-pre-line">
                {summary}
              </div>
            )}

            {questions.length === 0 && !loadingQuestions && (
              <p className="text-sm text-muted-foreground">
                Generera först frågor baserat på arbetsannonsen. De visas här med
                möjlighet att lyssna, svara och få feedback.
              </p>
            )}

            {currentQuestion && (
              <div className="space-y-3">
                <div className="text-xs text-muted-foreground">
                  Fråga {currentIndex + 1} av {questions.length}
                </div>
                <div className="rounded-md border border-borderMuted bg-white p-4">
                  <p className="font-medium">{currentQuestion.text}</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={() => handlePlayQuestion(currentQuestion.text)}
                  >
                    Spela upp fråga
                  </button>

                  {!recording ? (
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={startRecording}
                      disabled={processingAnswer}
                    >
                      {processingAnswer ? "Bearbetar..." : "Svara (starta inspelning)"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={stopRecording}
                    >
                      Stoppa inspelning & analysera
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn-outline ml-auto"
                    onClick={() =>
                      setCurrentIndex((prev) =>
                        prev + 1 < questions.length ? prev + 1 : prev
                      )
                    }
                    disabled={currentIndex + 1 >= questions.length}
                  >
                    Nästa fråga
                  </button>
                </div>

                {feedback && (
                  <div className="mt-4 space-y-3 rounded-md border border-borderMuted bg-secondary/40 p-4">
                    <h3 className="text-sm font-semibold">Feedback</h3>
                    <p className="text-xs text-muted-foreground">
                      Bedömning: <span className="font-medium">{feedback.rating}</span>
                    </p>
                    <div className="space-y-1">
                      <p className="text-xs font-medium">Kommentarer:</p>
                      <ul className="list-disc pl-5 text-xs space-y-1">
                        {feedback.feedback.map((f, idx) => (
                          <li key={idx}>{f}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-medium">Förbättrat förslag:</p>
                      <p className="text-xs whitespace-pre-line">
                        {feedback.improved_answer}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-medium">Din transkriberade svarstext:</p>
                      <p className="text-xs text-muted-foreground whitespace-pre-line">
                        {feedback.transcription}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}



