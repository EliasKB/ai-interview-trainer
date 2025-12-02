import { NextResponse } from "next/server";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json(
        { error: "OPENAI_API_KEY saknas i serverns miljövariabler." },
        { status: 500 }
      );
    }

    const form = await req.formData();
    const question = String(form.get("question") ?? "");
    const jobText = String(form.get("jobText") ?? "");
    const file = form.get("audio") as File | null;

    if (!question || !jobText || !file) {
      return NextResponse.json(
        { error: "Fälten 'question', 'jobText' och 'audio' krävs." },
        { status: 400 }
      );
    }

    const audioBytes = Buffer.from(await file.arrayBuffer());

    const transcription = await openai.audio.transcriptions.create({
      model: "whisper-1",
      file: new File([audioBytes], "answer.webm", { type: file.type }),
      response_format: "text",
      language: "sv"
    });

    const userAnswer = transcription.trim();

    const systemPrompt =
      "Du är en senior rekryterare. Du får en arbetsannons, en intervjufråga och ett transkriberat kandidatsvar.\n" +
      "1. Bedöm svaret sakligt (Bra / OK / Behöver förbättras).\n" +
      "2. Ge konkret, kortfattad feedback i punktform.\n" +
      "3. Ge ett exempel på ett förbättrat svar, på svenska, i jag-form.\n" +
      "Svara i strikt JSON-format: { \"rating\": string, \"feedback\": string[], \"improved_answer\": string }.";

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: systemPrompt
        },
        {
          role: "user",
          content:
            "ARBETSANNONS:\n" +
            jobText +
            "\n\nFRÅGA:\n" +
            question +
            "\n\nKANDIDATENS SVAR (TRANSKRIBERAT):\n" +
            userAnswer
        }
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "interview_feedback",
          schema: {
            type: "object",
            properties: {
              rating: { type: "string" },
              feedback: {
                type: "array",
                items: { type: "string" }
              },
              improved_answer: { type: "string" }
            },
            required: ["rating", "feedback", "improved_answer"],
            additionalProperties: false
          },
          strict: true
        }
      }
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(raw);

    return NextResponse.json({
      transcription: userAnswer,
      ...parsed
    });
  } catch (error: any) {
    console.error("feedback error", error);
    return NextResponse.json(
      {
        error: "Kunde inte analysera svaret.",
        details: error?.message ?? "Unknown error"
      },
      { status: 500 }
    );
  }
}


