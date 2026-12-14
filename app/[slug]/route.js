import { available, getLink, resolve, session } from "../../lib/service.mjs";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET(req, { params }) {
  const { slug } = await params;
  try {
    const l = await getLink(slug);
    if (!available(l))
      return new Response("Liên kết không tồn tại hoặc đã hết hạn", {
        status: 404,
        headers: { "Cache-Control": "no-store" },
      });
    const token = req.headers.get("cookie")?.match(/(?:^|;\s*)elink_session=([^;]+)/)?.[1];
    if (l.access === "protected" || (l.access === "internal" && !(await session(token))))
      return Response.redirect(
        new URL(`/?open=${encodeURIComponent(slug)}`, process.env.APP_ORIGIN),
        302,
      );
    const url = await resolve(slug, l.access === "internal" ? await session(token) : null);
    return new Response(null, {
      status: 302,
      headers: { Location: url, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
    });
  } catch {
    return new Response("Không thể mở liên kết", {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
