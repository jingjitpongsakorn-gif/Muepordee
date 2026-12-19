export interface Env {
  MUEPORDEE_GEMINI_API_KEY?: string;
  MUEPORDEE_GEMINI_MODEL?: string;
}

/** Minimal Worker skeleton: health check only. AI routes land in later commits. */
export default {
  async fetch(request: Request, _env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/health") return Response.json({ ok: true });
    return Response.json({ error: "not_found" }, { status: 404 });
  },
};
