import assert from "node:assert/strict";

// Isolated in-memory HTTP contract for tests. Never sends a network request.
export function storageFixture(isPublic = false) {
  const objects = new Map<string, Buffer>();
  async function request(input: RequestInfo | URL, init?: RequestInit) {
    const req = new Request(input, init);
    const path = new URL(req.url).pathname.replace("/storage/v1/", "");
    assert.equal(req.headers.get("Authorization"), "Bearer fixture");
    if (path === "bucket/films") return Response.json({ public: isPublic });
    if (path === "object/list/films") {
      const { prefix } = await req.json();
      return Response.json(
        [...objects.keys()]
          .filter((k) => k.startsWith(prefix))
          .map((k) => ({ name: k.slice(prefix.length) })),
      );
    }
    if (req.method === "DELETE" && path === "object/films") {
      for (const k of (await req.json()).prefixes) objects.delete(k);
      return Response.json([]);
    }
    if (req.method === "POST" && path.startsWith("object/films/")) {
      objects.set(
        path.slice("object/films/".length),
        Buffer.from(await req.arrayBuffer()),
      );
      return Response.json({});
    }
    assert(path.startsWith("object/authenticated/films/"));
    const data = objects.get(path.slice("object/authenticated/films/".length));
    if (!data) return new Response(null, { status: 404 });
    const range = req.headers.get("range")?.match(/bytes=(\d+)-(\d+)/);
    return range
      ? new Response(Uint8Array.from(data.subarray(+range[1], +range[2] + 1)), {
          status: 206,
        })
      : new Response(Uint8Array.from(data));
  }
  return { objects, request };
}
