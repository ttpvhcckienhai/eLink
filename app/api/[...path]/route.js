import * as svc from "../../../lib/service.mjs";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (v, status = 200, headers = {}) =>
  Response.json(v, { status, headers: { "Cache-Control": "no-store", ...headers } });
function cookie(req) {
  return req.headers.get("cookie")?.match(/(?:^|;\s*)elink_session=([^;]+)/)?.[1];
}
function sessionCookie(token, max) {
  return `elink_session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${max}${process.env.APP_ORIGIN?.startsWith("https:") ? "; Secure" : ""}`;
}
async function handler(req, { params }) {
  try {
    const { path } = await params;
    const route = path.join("/"),
      method = req.method;
    const token = cookie(req);
    if (method !== "GET") {
      if (req.headers.get("origin") !== process.env.APP_ORIGIN)
        return json({ error: "Origin không hợp lệ" }, 403);
      if (!req.headers.get("content-type")?.startsWith("application/json"))
        return json({ error: "Yêu cầu JSON" }, 415);
    }
    let b = {};
    if (method !== "GET") {
      const text = await req.text();
      if (text.length > 65536) return json({ error: "Dữ liệu quá lớn" }, 413);
      b = JSON.parse(text || "{}");
    }
    if (route === "login" && method === "POST") {
      const t = await svc.login(b);
      return json({ ok: true }, 200, { "Set-Cookie": sessionCookie(t, 28800) });
    }
    if (route === "logout" && method === "POST") {
      await svc.logout(token);
      return json({ ok: true }, 200, { "Set-Cookie": sessionCookie("", 0) });
    }
    const a = await svc.session(token);
    if (route === "resolve" && method === "POST") {
      return json({ url: await svc.resolve(b.slug, a, b.password) });
    }
    if (!a) return json({ error: "Cần đăng nhập" }, 401);
    if (route === "me" && method === "GET") return json(a);
    if (route === "links") {
      if (method === "GET") return json(await svc.listLinks(a));
      if (method === "POST") return json(await svc.saveLink(a, b));
      if (method === "PUT") return json(await svc.saveLink(a, b, true));
      if (method === "DELETE") {
        await svc.deleteLink(a, b.slug);
        return json({ ok: true });
      }
    }
    if (route === "users") {
      if (method === "GET") return json(await svc.listUsers(a));
      if (method === "POST") return json(await svc.saveUser(a, b));
    }
    if (route === "audit" && method === "GET") return json(await svc.logs(a));
    if (route === "restore" && method === "POST") return json(await svc.restore(a, b.id));
    if (route === "backups") {
      if (method === "GET") return json(await svc.backups(a));
      if (method === "POST") return json(await svc.backup(a));
    }
    return json({ error: "Không tìm thấy" }, 404);
  } catch (e) {
    return json(
      {
        error:
          e instanceof svc.HttpError
            ? e.message
            : e instanceof SyntaxError
              ? "JSON không hợp lệ"
              : "Không thể xử lý yêu cầu. Kiểm tra cấu hình hoặc dữ liệu.",
      },
      e.status || (e instanceof SyntaxError ? 400 : 500),
    );
  }
}
export { handler as GET, handler as POST, handler as PUT, handler as DELETE };
