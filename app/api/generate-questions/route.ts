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

    const { jobText } = await req.json();

    if (!jobText || typeof jobText !== "string") {
      return NextResponse.json(
        { error: "Missing or invalid 'jobText'." },
        { status: 400 }
      );
    }

    const systemPrompt =
      "Du är en expert på rekrytering och intervju. Du får en arbetsannons " +
      "och ska 1) sammanfatta rollen kort på 3–5 meningar och 2) generera 5–10 " +
      "mycket relevanta intervjufrågor anpassade specifikt för denna roll. " +
      "Svara i strikt JSON-format: { \"summary\": string, \"questions\": string[] } utan extra text.";

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: systemPrompt
        },
        {
          role: "user",
          content: jobText
        }
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "job_interview_questions",
          schema: {
            type: "object",
            properties: {
              summary: { type: "string" },
              questions: {
                type: "array",
                items: { type: "string" },
                minItems: 5,
                maxItems: 10
              }
            },
            required: ["summary", "questions"],
            additionalProperties: false
          },
          strict: true
        }
      }
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(raw);

    return NextResponse.json(parsed);
  } catch (error: any) {
    console.error("generate-questions error", error);
    return NextResponse.json(
      {
        error: "Kunde inte generera frågor.",
        details: error?.message ?? "Unknown error"
      },
      { status: 500 }
    );
  }
}


