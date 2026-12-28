import express from "express";

// Local contract fixture only. No external calls.
const fixture = express();
fixture.post("/", express.json({ limit: "4mb" }), (req, res) => {
  if (req.headers.authorization !== "Bearer local-test")
    return res.sendStatus(403);
  const content = req.body.messages[0].content;
  const result =
    content.length === 1 ? { text: "Fixture coach response" } : { events: [] };
  if (
    content.length !== 1 &&
    (content.length !== 21 ||
      !content[1].image_url.url.startsWith("data:image/jpeg;base64,"))
  )
    return res.sendStatus(400);
  res.json({ choices: [{ message: { content: JSON.stringify(result) } }] });
});
fixture.listen(3149, "127.0.0.1");
Object.assign(process.env, {
  PORT: "3148",
  RENDER: "true",
  AI_URL: "http://127.0.0.1:3149/",
  AI_MODEL: "test",
  AI_KEY: "local-test",
});
await import("../server.ts");
