"use client";
import { useEffect, useState } from "react";
export default function Home() {
  const [slug, S] = useState(""),
    [error, E] = useState("");
  useEffect(() => {
    S(new URLSearchParams(location.search).get("open") || "");
  }, []);
  async function open(e) {
    e.preventDefault();
    E("");
    try {
      const r = await fetch("/api/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, password: new FormData(e.currentTarget).get("password") }),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      location.assign(d.url);
    } catch (e) {
      E(e.message);
    }
  }
  return (
    <main className="landing">
      <div className="auth">
        <div className="logo">↗</div>
        <h1>eLink</h1>
        <p>Không gian liên kết nội bộ</p>
        {slug ? (
          <form onSubmit={open}>
            <label>
              Mã liên kết
              <input value={slug} onChange={(e) => S(e.target.value)} required />
            </label>
            <label>
              Mật khẩu liên kết (nếu có)
              <input name="password" type="password" />
            </label>
            <button className="primary">Mở liên kết</button>
          </form>
        ) : null}
        {error && <p className="error">{error}</p>}
        <a className="button" href={`/admin${slug ? `?open=${encodeURIComponent(slug)}` : ""}`}>
          Đăng nhập hệ thống
        </a>
        <small>Không nhập thông tin hồ sơ hoặc dữ liệu mật.</small>
      </div>
    </main>
  );
}
