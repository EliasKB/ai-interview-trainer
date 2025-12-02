import { NextResponse } from "next/server";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return new NextResponse("OPENAI_API_KEY is not set.", { status: 500 });
    }

    const { text, voice = "alloy" } = await req.json();

    if (!text || typeof text !== "string") {
      return new NextResponse("Missing 'text' field.", { status: 400 });
    }

    const result = await openai.audio.speech.create({
      model: "tts-1",
      voice: voice as "alloy" | "echo" | "fable" | "onyx" | "nova" | "shimmer",
      input: text
    });

    const audioBuffer = Buffer.from(await result.arrayBuffer());

    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": String(audioBuffer.length),
        "Cache-Control": "no-store"
      }
    });
  } catch (error: any) {
    console.error("tts error", error);
    return new NextResponse(
      `TTS error: ${error?.message ?? "Unknown error"}`,
      { status: 500 }
    );
  }
}


