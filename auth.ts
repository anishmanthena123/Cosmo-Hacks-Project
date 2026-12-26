import {
  createHash,
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { type Database, updatePassword } from "./database.ts";
import { Router } from "express";
import nodemailer from "nodemailer";
import { z } from "zod";
import { profile } from "./shared.ts";

const emailSchema = z.string().trim().max(254).toLowerCase().pipe(z.email());
const passwordSchema = z.string().min(8, "Use at least 8 characters.").max(200);
const codeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[0-9A-F]{16}$/, "Enter the 16-character code from your email.");
const hash = (code: string) => createHash("sha256").update(code).digest("hex");

export function smtpDelivery() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
  const resend = process.env.RESEND_API_KEY;
  if (!SMTP_FROM || (!resend && (!SMTP_HOST || !!SMTP_USER !== !!SMTP_PASS)))
    return;
  const port = Number(SMTP_PORT || 465);
  const transport = resend
    ? null
    : nodemailer.createTransport({
        host: SMTP_HOST,
        port,
        secure: port === 465,
        requireTLS: true,
        auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
      });
  return async (to: string, purpose: string, code: string) => {
    const action =
      purpose === "reset" ? "reset your password" : "verify your email";
    const message = {
      from: SMTP_FROM,
      to,
      subject: "Cosmo IQ security code",
      text: `Use this code to ${action} in Cosmo IQ within 15 minutes:\n\n${code}\n\nIgnore this message if you did not request it. Never share this code.`,
    };
    if (transport) await transport.sendMail(message);
    else {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + resend,
        },
        body: JSON.stringify(message),
      });
      await response.body?.cancel();
      if (!response.ok) throw Error("Email delivery failed");
    }
  };
}
export function authRoutes(
  db: Database,
  deliver = smtpDelivery(),
  verify = process.env.REQUIRE_EMAIL_VERIFICATION === "1",
) {
  const router = Router(),
    sql = (s: string) => db.prepare(s);
  const limits = new Map<string, number[]>();
  router.post(["/auth", "/forgot", "/reset"], (req, res, next) => {
    const now = Date.now();
    for (const [key, list] of limits)
      if (now - list.at(-1)! >= 60000) limits.delete(key);
    const key = req.ip || "",
      recent = (limits.get(key) || []).filter((t) => now - t < 60000);
    if (recent.length >= 20)
      return res.status(429).send("Too many attempts. Try again in a minute.");
    limits.set(key, [...recent, now]);
    next();
  });
  async function issue(email: string, purpose: string) {
    const now = Date.now();
    await sql("DELETE FROM email_challenges WHERE expires<=?").run(now);
    const previous = await sql(
      "SELECT expires FROM email_challenges WHERE email=? AND purpose=?",
    ).get(email, purpose);
    if (previous && Number(previous.expires) > now + 840000) return;
    const code = randomBytes(8).toString("hex").toUpperCase();
    await sql(
      "INSERT INTO email_challenges VALUES(?,?,?,?,5) ON CONFLICT(email,purpose) DO UPDATE SET digest=excluded.digest,expires=excluded.expires,remaining=5",
    ).run(email, purpose, hash(code), now + 900000);
    // Don't expose registered addresses through response content or SMTP timing.
    void deliver!(email, purpose, code)
      .catch(async () => {
        await sql(
          "DELETE FROM email_challenges WHERE email=? AND purpose=? AND digest=?",
        ).run(email, purpose, hash(code));
        console.warn("Security email delivery failed. Check SMTP settings.");
      })
      .catch(() => console.warn("Unable to expire undelivered code"));
  }
  async function consume(email: string, purpose: string, code: string) {
    // Only one concurrent request may redeem a challenge.
    const result = await sql(
      "DELETE FROM email_challenges WHERE email=? AND purpose=? AND expires>? AND remaining>0 AND digest=?",
    ).run(email, purpose, Date.now(), hash(code));
    if (!result.changes) {
      await sql(
        "UPDATE email_challenges SET remaining=remaining-1 WHERE email=? AND purpose=? AND remaining>0",
      ).run(email, purpose);
      return false;
    }
    return true;
  }
  const unavailable =
    "Email delivery is not configured. Contact the site administrator.";
  const invalid = "Invalid or expired code. Request a new code and try again.";
  router.post("/forgot", async (req, res) => {
    const email = emailSchema.parse(req.body.email);
    if (!deliver) return res.status(503).send(unavailable);
    if (await sql("SELECT id FROM users WHERE email=?").get(email))
      await issue(email, "reset");
    res.json(true);
  });
  router.post("/reset", async (req, res) => {
    const { email, password, code } = z
      .object({
        email: emailSchema,
        password: passwordSchema,
        code: codeSchema,
      })
      .parse(req.body);
    if (!(await consume(email, "reset", code)))
      return res.status(400).send(invalid);
    const id = String(
      (await sql("SELECT id FROM users WHERE email=?").get(email))?.id,
    );
    const digest = scryptSync(password, id, 64).toString("hex");
    await updatePassword(db, id, digest);
    res.clearCookie("cosmo").json(true);
  });
  router.post("/auth", async (req, res) => {
    const { email, password, action, code, setup } = z
      .object({
        email: emailSchema,
        password: passwordSchema,
        action: z.enum(["register", "login"]).optional(),
        code: codeSchema.optional(),
        setup: profile.optional(),
      })
      .parse(req.body);
    const register = action === "register" || (!action && !!setup);
    const row = await sql("SELECT id,password FROM users WHERE email=?").get(
      email,
    );
    if (register && verify) {
      if (!deliver) return res.status(503).send(unavailable);
      if (!code) {
        if (!row) await issue(email, "register");
        return res.json({ verify: true });
      }
      if (!(await consume(email, "register", code)))
        return res.status(400).send(invalid);
    }
    const id = String(row?.id || randomUUID()),
      digest = scryptSync(password, id, 64);
    if (register) {
      if (row)
        return res
          .status(409)
          .send(
            "Unable to create account. Try signing in or resetting your password.",
          );
      await sql("INSERT INTO users VALUES(?,?,?,?)").run(
        id,
        email,
        digest.toString("hex"),
        JSON.stringify(setup ?? profile.parse({})),
      );
    } else if (
      !row ||
      !timingSafeEqual(Buffer.from(String(row.password), "hex"), digest)
    )
      return res.status(401).send("Incorrect email or password.");
    const now = Date.now(),
      token = randomBytes(32).toString("hex");
    await sql("DELETE FROM sessions WHERE expires<=?").run(now);
    await sql("INSERT INTO sessions VALUES(?,?,?)").run(
      token,
      id,
      now + 604800000,
    );
    res
      .cookie("cosmo", token, {
        httpOnly: true,
        sameSite: "strict",
        secure: !!process.env.SECURE_COOKIE,
        maxAge: 604800000,
      })
      .json(true);
  });
  return router;
}
