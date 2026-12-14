import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import * as s from "../lib/security.mjs";
import * as svc from "../lib/service.mjs";

process.env.DATA_KEY = randomBytes(32).toString("hex");
process.env.INDEX_KEY = randomBytes(32).toString("hex");
process.env.STORAGE_DRIVER = "local";
process.env.ALLOWED_DOMAINS = "gov.vn,example.com";
process.env.ADMIN_PASSWORD_HASH = s.hashPassword("test-password-123");
process.env.ADMIN_TOTP_SECRET = randomBytes(20).toString("hex");
test("crypto, password, domain and slug", () => {
  const x = s.seal({ a: 1 }, "a");
  assert.deepEqual(s.unseal(x, "a"), { a: 1 });
  assert.throws(() => s.unseal(x, "b"));
  assert(s.verifyPassword("test-password-123", process.env.ADMIN_PASSWORD_HASH));
  assert.throws(() => s.validateUrl("https://gov.vn.evil.com"));
  assert.throws(() => s.validateUrl("javascript:alert(1)"));
  assert(!s.validateSlug("admin"));
});
test("login, CRUD, roles, password, expiry, backup, logout", async () => {
  const dir = await mkdtemp(join(tmpdir(), "elink-"));
  process.env.LOCAL_DATA_DIR = dir;
  try {
    await assert.rejects(svc.login({ name: "admin", password: "bad", code: "123456" }));
    const token = await svc.login({
      name: "admin",
      password: "test-password-123",
      code: s.totp(process.env.ADMIN_TOTP_SECRET),
    });
    const a = await svc.session(token);
    assert.equal(a.role, "admin");
    const b = {
      slug: "test-link",
      title: "Test",
      url: "https://example.com",
      category: "",
      access: "internal",
      active: true,
    };
    await svc.saveLink(a, b);
    await assert.rejects(svc.saveLink(a, b));
    await assert.rejects(svc.resolve(b.slug, null));
    assert.equal(await svc.resolve(b.slug, a), "https://example.com/");
    await svc.saveLink(a, { ...b, access: "protected", password: "protected-1234" }, true);
    await assert.rejects(svc.resolve(b.slug, null, "wrong"));
    assert.equal(await svc.resolve(b.slug, null, "protected-1234"), "https://example.com/");
    await svc.saveUser(a, { name: "viewer1", role: "viewer", password: "viewer-pass-123" });
    const vt = await svc.login({ name: "viewer1", password: "viewer-pass-123" });
    const v = await svc.session(vt);
    await assert.rejects(svc.saveLink(v, b));
    await svc.saveLink(a, { ...b, expiresAt: "2020-01-01" }, true);
    await assert.rejects(svc.resolve(b.slug, a));
    const backup = await svc.backup(a);
    assert.equal(backup.links, 1);
    assert.equal((await svc.backups(a)).length, 1);
    await svc.deleteLink(a, b.slug);
    assert.equal(await svc.getLink(b.slug), null);
    assert.equal((await svc.restore(a, backup.id)).restored, 1);
    assert.equal((await svc.restore(a, backup.id)).skipped, 1);
    await svc.logout(token);
    assert.equal(await svc.session(token), null);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("wildcard HTTPS and strict allowlist regression", () => {
  const previous = process.env.ALLOWED_DOMAINS;
  try {
    process.env.ALLOWED_DOMAINS = "*";
    assert.equal(s.validateUrl("https://nhatnam.id.vn"), "https://nhatnam.id.vn/");
    for (const url of [
      "http://example.com",
      "javascript:alert(1)",
      "https://a:b@example.com",
      "https://example.com:8443",
      "bad url",
    ]) {
      assert.throws(() => s.validateUrl(url));
    }
    process.env.ALLOWED_DOMAINS = "gov.vn, example.com";
    assert.equal(s.validateUrl("https://angiang.gov.vn"), "https://angiang.gov.vn/");
    assert.throws(() => s.validateUrl("https://nhatnam.id.vn"));
    assert.throws(() => s.validateUrl("https://gov.vn.evil.com"));
  } finally {
    process.env.ALLOWED_DOMAINS = previous;
  }
});
