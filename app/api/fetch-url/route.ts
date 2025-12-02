import { NextResponse } from "next/server";
import * as cheerio from "cheerio";

export const dynamic = "force-dynamic";

async function fetchHtml(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    }
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch URL: ${res.status} ${res.statusText}`);
  }

  return await res.text();
}

function extractMainText(html: string) {
  const $ = cheerio.load(html);

  const title =
    $("meta[property='og:title']").attr("content") ||
    $("h1").first().text().trim() ||
    $("title").text().trim();

  const description =
    $("meta[property='og:description']").attr("content") ||
    $("meta[name='description']").attr("content") ||
    "";

  const mainSelectors = [
    "main",
    "article",
    "[role='main']",
    ".jobs-unified-top-card",
    ".jobsearch-JobComponent",
    "#content"
  ];

  let mainText = "";
  for (const selector of mainSelectors) {
    const el = $(selector).first();
    if (el.length) {
      mainText = el.text();
      break;
    }
  }

  if (!mainText) {
    mainText = $("body").text();
  }

  const clean = mainText
    .replace(/\s+/g, " ")
    .replace(/(\n|\r)/g, " ")
    .trim();

  return {
    title: title || "",
    description,
    content: clean
  };
}

export async function POST(req: Request) {
  try {
    const { url } = await req.json();

    if (!url || typeof url !== "string") {
      return NextResponse.json(
        { error: "Missing or invalid 'url'." },
        { status: 400 }
      );
    }

    const html = await fetchHtml(url);
    const extracted = extractMainText(html);

    return NextResponse.json(extracted);
  } catch (error: any) {
    console.error("fetch-url error", error);
    return NextResponse.json(
      {
        error: "Kunde inte hämta eller tolka sidan.",
        details: error?.message ?? "Unknown error"
      },
      { status: 500 }
    );
  }
}


