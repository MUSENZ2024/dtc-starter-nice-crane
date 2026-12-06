// Cloud serves public files separately and can drop Next's configured headers.
// Proxy only these public, licensed assets so email font requests receive CORS.
const FILES = new Set([
  "barlow-400.woff",
  "barlow-600.woff",
  "barlow-700.woff",
  "barlow-condensed-700.woff",
  "Barlow-OFL.txt",
])

const cors = { "Access-Control-Allow-Origin": "*" }

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ font: string }> }
) {
  const { font } = await params
  const file = font === "license" ? "Barlow-OFL.txt" : FILES.has(font) ? font : `${font}.woff`
  if (!FILES.has(file)) {
    return new Response("Not found", { status: 404, headers: cors })
  }

  try {
    const upstream = await fetch(`https://musenz.com/email-fonts/${file}`, {
      next: { revalidate: 86400 },
    })
    if (!upstream.ok) {
      return new Response("Font unavailable", { status: 502, headers: cors })
    }
    return new Response(await upstream.arrayBuffer(), {
      headers: {
        ...cors,
        "Content-Type": file.endsWith(".woff") ? "font/woff" : "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=86400",
        "X-Content-Type-Options": "nosniff",
      },
    })
  } catch {
    return new Response("Font unavailable", { status: 502, headers: cors })
  }
}
