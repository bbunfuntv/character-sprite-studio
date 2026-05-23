import { NextRequest } from "next/server";
import Replicate from "replicate";

export const maxDuration = 120;

export async function POST(req: NextRequest) {
  try {
    const { imageDataUrl, apiKey } = await req.json() as {
      imageDataUrl: string;
      apiKey: string;
    };

    if (!apiKey) return Response.json({ error: "API key required" }, { status: 400 });
    if (!imageDataUrl) return Response.json({ error: "Image required" }, { status: 400 });

    const replicate = new Replicate({ auth: apiKey });

    // jd7h/zero123plusplus: single image → 2×3 grid of 6 novel views
    const output = await replicate.run(
      "jd7h/zero123plusplus:c69c6559a29011b576f1ff0371b3bc1add2856480c60520c7e9ce0b40a6e9052",
      { input: { image: imageDataUrl } }
    );

    // output is a single URL (string) or FileOutput
    const outputUrl = typeof output === "string"
      ? output
      : Array.isArray(output)
        ? String((output as unknown[])[0])
        : String(output);

    if (!outputUrl) return Response.json({ error: "No output URL returned" }, { status: 500 });

    // Fetch grid image server-side to avoid browser CORS restrictions
    const imgRes = await fetch(outputUrl);
    if (!imgRes.ok) return Response.json({ error: "Failed to fetch output image" }, { status: 500 });

    const buffer = await imgRes.arrayBuffer();
    const base64 = Buffer.from(buffer).toString("base64");
    const mime = imgRes.headers.get("content-type") ?? "image/png";

    return Response.json({ gridDataUrl: `data:${mime};base64,${base64}` });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return Response.json({ error: msg }, { status: 500 });
  }
}
