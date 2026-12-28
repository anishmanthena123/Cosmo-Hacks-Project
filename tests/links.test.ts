import test from "node:test";
import assert from "node:assert/strict";
import { identify, retrieve, limit } from "../web/links.ts";
test("classifies provider pages without offering a download", () => {
  for (const [url, name] of [
    ["youtu.be/abcdefghijk", "YouTube"],
    ["drive.google.com/file/d/xyz/view", "Google Drive"],
    ["www.dropbox.com/s/123/archive.mp4", "Dropbox"],
    ["www.hudl.com/video/x", "Hudl"],
  ]) {
    const found = identify("https://" + url);
    assert.equal(found.provider, name);
    assert.equal(found.url, undefined);
  }
  for (const bad of [
    "file:///tmp/movie",
    "javascript:void(0)",
    "https://user:pass@foo.com",
    "https://127.0.0.1/x",
    "https://[::1]/",
    "https://localhost",
    "https://youtube.com/",
  ])
    assert.throws(() => identify(bad));
});
test("rejects HTML and oversized links, never sends credentials or follows redirects", async (t) => {
  for (const [type, length] of [
    ["text/html", "34"],
    ["video/mp4", String(limit + 1)],
  ]) {
    const mock = t.mock.method(
      globalThis,
      "fetch",
      async (_url: string, options: RequestInit) => {
        assert.equal(options.credentials, "omit");
        assert.equal(options.redirect, "error");
        return new Response("bad", {
          headers: { "content-type": type, "content-length": length },
        });
      },
    );
    await assert.rejects(
      retrieve(
        "https://example.org/film",
        new AbortController().signal,
        () => {},
      ),
      /Expected|exceeds/,
    );
    mock.mock.restore();
  }
});
