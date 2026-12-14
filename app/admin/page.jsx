"use client";
import { useEffect, useState } from "react";

const blank = {
  slug: "",
  title: "",
  url: "",
  category: "",
  access: "internal",
  active: true,
  expiresAt: "",
  password: "",
};
const modes = {
  public: "Công khai",
  unlisted: "Không niêm yết",
  protected: "Mật khẩu",
  internal: "Nội bộ",
};
async function api(p, method = "GET", body) {
  const r = await fetch(`/api/${p}`, {
    method,
    cache: "no-store",
    ...(body
      ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
      : {}),
  });
  const d = await r.json();
  if (!r.ok) throw Error(d.error);
  return d;
}
export default function Admin() {
  const [me, M] = useState(null),
    [ready, R] = useState(false),
    [tab, T] = useState("links"),
    [data, D] = useState([]),
    [err, E] = useState(""),
    [msg, N] = useState(""),
    [q, Q] = useState(""),
    [filter, F] = useState(""),
    [form, B] = useState(null),
    [edit, I] = useState(false),
    [busy, U] = useState(false),
    [qr, K] = useState(null);
  async function load(t = tab) {
    E("");
    try {
      D(await api(t));
    } catch (e) {
      E(e.message);
    }
  }
  useEffect(() => {
    api("me")
      .then(M)
      .catch(() => {})
      .finally(() => R(true));
  }, []);
  useEffect(() => {
    if (me) load(tab);
  }, [me, tab, load]);
  async function run(fn) {
    U(true);
    E("");
    N("");
    try {
      await fn();
    } catch (e) {
      E(e.message);
    } finally {
      U(false);
    }
  }
  async function login(e) {
    e.preventDefault();
    const b = Object.fromEntries(new FormData(e.currentTarget));
    await run(async () => {
      await api("login", "POST", b);
      M(await api("me"));
      const s = new URLSearchParams(location.search).get("open");
      if (s && /^[a-z0-9_-]+$/.test(s)) location.assign(`/${s}`);
    });
  }
  function switchTab(t) {
    D([]);
    T(t);
    B(null);
    Q("");
    F("");
    N("");
  }
  const short = (s) => `${location.origin}/${s}`;
  async function copy(s) {
    try {
      await navigator.clipboard.writeText(s);
      N("Đã sao chép");
    } catch {
      E("Không thể sao chép");
    }
  }
  async function makeQr(s) {
    await run(async () => {
      const QR = await import("qrcode");
      K({ slug: s, img: await QR.toDataURL(short(s), { width: 320, margin: 2 }) });
    });
  }
  if (!ready) return <main className="landing">Đang tải…</main>;
  if (!me)
    return (
      <main className="landing">
        <div className="auth">
          <div className="logo">↗</div>
          <h1>Đăng nhập eLink</h1>
          <p>Quản trị liên kết nội bộ</p>
          <form onSubmit={login}>
            <label>
              Tài khoản
              <input name="name" autoComplete="username" required />
            </label>
            <label>
              Mật khẩu
              <input name="password" type="password" autoComplete="current-password" required />
            </label>
            <label>
              Mã xác thực 2 lớp (quản trị viên)
              <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} />
            </label>
            <button className="primary" disabled={busy}>
              Đăng nhập
            </button>
          </form>
          {err && <p className="error">{err}</p>}
        </div>
      </main>
    );
  const items = data.filter(
    (x) =>
      JSON.stringify(x).toLowerCase().includes(q.toLowerCase()) && (!filter || x.access === filter),
  );
  const set = (k, v) => B((f) => ({ ...f, [k]: v }));
  return (
    <div className="shell">
      <aside>
        <div className="brand">
          <span className="logo">↗</span>
          <div>
            <b>eLink</b>
            <small>Internal workspace</small>
          </div>
        </div>
        <div className="navlabel">QUẢN LÝ</div>
        {[
          ["links", "Liên kết"],
          ...(me.role === "admin"
            ? [
                ["users", "Tài khoản"],
                ["audit", "Nhật ký"],
                ["backups", "Sao lưu"],
              ]
            : []),
        ].map(([t, n]) => (
          <button
            key={t}
            className={`nav ${tab === t ? "selected" : ""}`}
            onClick={() => switchTab(t)}
          >
            {n}
          </button>
        ))}
        <div className="sidebottom">
          <b>{me.name}</b>
          <small>{me.role}</small>
          <button
            onClick={() =>
              run(async () => {
                await api("logout", "POST", {});
                M(null);
              })
            }
          >
            Đăng xuất
          </button>
        </div>
      </aside>
      <main className="workspace">
        <header>
          <div>
            <small>KHÔNG GIAN LÀM VIỆC / {tab.toUpperCase()}</small>
            <h1>
              {
                {
                  links: "Quản lý liên kết",
                  users: "Quản lý tài khoản",
                  audit: "Nhật ký hoạt động",
                  backups: "Sao lưu dữ liệu",
                }[tab]
              }
            </h1>
          </div>
          {tab === "links" && me.role !== "viewer" && (
            <button
              className="primary"
              onClick={() => {
                I(false);
                B({ ...blank });
              }}
            >
              ＋ Tạo liên kết
            </button>
          )}
          {tab === "users" && (
            <button
              className="primary"
              onClick={() => B({ name: "", role: "viewer", password: "", active: true })}
            >
              ＋ Tài khoản
            </button>
          )}
          {tab === "backups" && (
            <button
              className="primary"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await api("backups", "POST", {});
                  await load();
                  N("Đã tạo bản sao lưu mã hóa");
                })
              }
            >
              Tạo sao lưu
            </button>
          )}
        </header>
        {err && <div className="error">{err}</div>}
        {msg && <div className="notice">{msg}</div>}
        {tab === "links" && (
          <div className="stats">
            {[
              ["Tổng liên kết", data.length],
              [
                "Đang hoạt động",
                data.filter(
                  (x) => x.active && (!x.expiresAt || Date.parse(x.expiresAt) > Date.now()),
                ).length,
              ],
              ["Nội bộ", data.filter((x) => x.access === "internal").length],
              ["Bảo vệ mật khẩu", data.filter((x) => x.access === "protected").length],
            ].map(([n, v]) => (
              <div key={n}>
                <small>{n}</small>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
        )}
        <section className="panel">
          <div className="toolbar">
            <input placeholder="Tìm kiếm…" value={q} onChange={(e) => Q(e.target.value)} />
            {tab === "links" && (
              <select value={filter} onChange={(e) => F(e.target.value)}>
                <option value="">Tất cả chế độ</option>
                {Object.entries(modes).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            )}
            <button onClick={() => load()}>Làm mới</button>
          </div>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {(tab === "links"
                    ? ["Tên liên kết", "Chế độ", "Trạng thái", "Thao tác"]
                    : tab === "users"
                      ? ["Tài khoản", "Vai trò", "Trạng thái", "Thao tác"]
                      : tab === "audit"
                        ? ["Thời gian", "Người dùng", "Thao tác", "Đối tượng"]
                        : ["Thời gian", "Liên kết", "Tài khoản", "Thao tác"]
                  ).map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((x, i) => (
                  <tr key={x.slug || x.name || i}>
                    {tab === "links" ? (
                      <>
                        <td>
                          <b>{x.title}</b>
                          <small className="slug">
                            /{x.slug} · {x.category || "Chưa phân nhóm"}
                          </small>
                        </td>
                        <td>{modes[x.access]}</td>
                        <td>
                          <span className={`pill ${x.active ? "on" : ""}`}>
                            {!x.active
                              ? "Tạm khóa"
                              : x.expiresAt && Date.parse(x.expiresAt) <= Date.now()
                                ? "Hết hạn"
                                : "Hoạt động"}
                          </span>
                        </td>
                        <td>
                          <div className="actions">
                            <a href={`/${x.slug}`} target="_blank" rel="noreferrer">
                              Mở
                            </a>
                            <button onClick={() => copy(short(x.slug))}>Copy</button>
                            <button onClick={() => makeQr(x.slug)}>QR</button>
                            {me.role !== "viewer" && (
                              <button
                                onClick={() => {
                                  I(true);
                                  B({
                                    ...x,
                                    password: "",
                                    expiresAt: x.expiresAt
                                      ? new Date(
                                          Date.parse(x.expiresAt) -
                                            new Date().getTimezoneOffset() * 60000,
                                        )
                                          .toISOString()
                                          .slice(0, 16)
                                      : "",
                                  });
                                }}
                              >
                                Sửa
                              </button>
                            )}
                            {me.role === "admin" && (
                              <button
                                className="danger"
                                onClick={() => {
                                  if (confirm(`Xóa liên kết ${x.slug}?`))
                                    run(async () => {
                                      await api("links", "DELETE", { slug: x.slug });
                                      await load();
                                    });
                                }}
                              >
                                Xóa
                              </button>
                            )}
                          </div>
                        </td>
                      </>
                    ) : tab === "users" ? (
                      <>
                        <td>{x.name}</td>
                        <td>{x.role}</td>
                        <td>{x.active ? "Hoạt động" : "Tạm khóa"}</td>
                        <td>
                          {x.name !== "admin" && (
                            <button onClick={() => B({ ...x, password: "" })}>Sửa</button>
                          )}
                        </td>
                      </>
                    ) : tab === "audit" ? (
                      <>
                        <td>{new Date(x.at).toLocaleString("vi-VN")}</td>
                        <td>{x.actor}</td>
                        <td>{x.action}</td>
                        <td>{x.target}</td>
                      </>
                    ) : (
                      <>
                        <td>{new Date(x.at).toLocaleString("vi-VN")}</td>
                        <td>{x.links}</td>
                        <td>{x.users}</td>
                        <td>
                          <button
                            disabled={busy || !x.id}
                            onClick={() => {
                              if (confirm("Khôi phục các liên kết còn thiếu, không ghi đè?"))
                                run(async () => {
                                  const r = await api("restore", "POST", { id: x.id });
                                  N(`Đã khôi phục ${r.restored}, bỏ qua ${r.skipped}`);
                                });
                            }}
                          >
                            Khôi phục
                          </button>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {!items.length && <div className="empty">Chưa có dữ liệu phù hợp.</div>}
          </div>
        </section>
        <footer>eLink 1.0 · Private storage · Không sử dụng database riêng</footer>
      </main>
      {form && (
        <div className="overlay">
          <section className="dialog">
            <h2>
              {tab === "links"
                ? edit
                  ? "Chỉnh sửa liên kết"
                  : "Tạo liên kết"
                : "Cấu hình tài khoản"}
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run(async () => {
                  const body = { ...form };
                  if (body.expiresAt) body.expiresAt = new Date(body.expiresAt).toISOString();
                  await api(tab, tab === "links" && edit ? "PUT" : "POST", body);
                  B(null);
                  await load();
                  N("Đã lưu dữ liệu");
                });
              }}
            >
              {tab === "links" ? (
                <>
                  <label>
                    Tên liên kết
                    <input
                      required
                      value={form.title}
                      onChange={(e) => set("title", e.target.value)}
                    />
                  </label>
                  <label>
                    URL đích
                    <input
                      type="url"
                      required
                      value={form.url}
                      onChange={(e) => set("url", e.target.value)}
                    />
                  </label>
                  <label>
                    Mã ngắn (để trống: tự sinh)
                    <input
                      disabled={edit}
                      value={form.slug}
                      onChange={(e) => set("slug", e.target.value)}
                    />
                  </label>
                  <label>
                    Nhóm
                    <input
                      value={form.category}
                      onChange={(e) => set("category", e.target.value)}
                    />
                  </label>
                  <label>
                    Chế độ
                    <select value={form.access} onChange={(e) => set("access", e.target.value)}>
                      {Object.entries(modes).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Ngày hết hạn
                    <input
                      type="datetime-local"
                      value={form.expiresAt}
                      onChange={(e) => set("expiresAt", e.target.value)}
                    />
                  </label>
                  {form.access === "protected" && (
                    <label>
                      Mật khẩu (ít nhất 12 ký tự)
                      <input
                        type="password"
                        value={form.password}
                        onChange={(e) => set("password", e.target.value)}
                      />
                    </label>
                  )}
                </>
              ) : (
                <>
                  <label>
                    Tên tài khoản
                    <input
                      required
                      value={form.name}
                      onChange={(e) => set("name", e.target.value)}
                    />
                  </label>
                  <label>
                    Vai trò
                    <select value={form.role} onChange={(e) => set("role", e.target.value)}>
                      <option value="viewer">Viewer</option>
                      <option value="editor">Editor</option>
                    </select>
                  </label>
                  <label>
                    Mật khẩu
                    <input
                      type="password"
                      value={form.password}
                      onChange={(e) => set("password", e.target.value)}
                    />
                  </label>
                </>
              )}
              <label className="check">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => set("active", e.target.checked)}
                />{" "}
                Đang hoạt động
              </label>
              {err && <p className="error">{err}</p>}
              <div className="actions">
                <button type="button" onClick={() => B(null)}>
                  Hủy
                </button>
                <button className="primary" disabled={busy}>
                  Lưu
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {qr && (
        <div className="overlay">
          <section className="dialog">
            <h2>Mã QR /{qr.slug}</h2>
            <img width="240" height="240" src={qr.img} alt="Mã QR" />
            <div className="actions">
              <a className="button" href={qr.img} download={`${qr.slug}.png`}>
                Tải PNG
              </a>
              <button onClick={() => K(null)}>Đóng</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
