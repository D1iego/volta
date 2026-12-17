import Stripe from "stripe";
import { handle, settings } from "./stripe";

export const dynamic = "force-dynamic";
export function GET() {
  return Response.json(
    { enabled: !!settings() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function POST(req: Request) {
  const config = settings();
  if (!config)
    return Response.json({ error: "Stripe no configurado" }, { status: 503 });
  if (req.headers.get("origin") !== config.origin)
    return Response.json({ error: "Origen inválido" }, { status: 403 });
  if (req.headers.get("content-type") !== "application/json")
    return new Response(null, { status: 415 });
  const body = await req.json().catch(() => null);
  try {
    return await handle(
      body,
      config.origin,
      new Stripe(config.key, { maxNetworkRetries: 1, timeout: 10000 }).checkout
        .sessions,
    );
  } catch {
    return Response.json(
      { error: "No se pudo conectar con Stripe" },
      { status: 502 },
    );
  }
}
