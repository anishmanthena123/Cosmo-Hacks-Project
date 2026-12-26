import {
  createHash,
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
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
  if (!SMTP_HOST || !SMTP_FROM || !!SMTP_USER !== !!SMTP_PASS) return;
  const port = Number(SMTP_PORT || 465);
  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: true,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
  });
  return async (to: string, purpose: string, code: string) => {
    const action =
      purpose === "reset" ? "reset your password" : "verify your email";
    await transport.sendMail({
      from: SMTP_FROM,
      to,
      subject: "Cosmo IQ security code",
      text: `Use this code to ${action} in Cosmo IQ within 15 minutes:\n\n${code}\n\nIgnore this message if you did not request it. Never share this code.`,
    });
  };
}
export function authRoutes(
  db: DatabaseSync,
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
  function issue(email: string, purpose: string) {
    const now = Date.now();
    sql("DELETE FROM email_challenges WHERE expires<=?").run(now);
    const previous = sql(
      "SELECT expires FROM email_challenges WHERE email=? AND purpose=?",
    ).get(email, purpose);
    if (previous && Number(previous.expires) > now + 840000) return;
    const code = randomBytes(8).toString("hex").toUpperCase();
    sql("INSERT OR REPLACE INTO email_challenges VALUES(?,?,?,?,5)").run(
      email,
      purpose,
      hash(code),
      now + 900000,
    );
    // Don't expose registered addresses through response content or SMTP timing.
    void deliver!(email, purpose, code).catch(() => {
      sql(
        "DELETE FROM email_challenges WHERE email=? AND purpose=? AND digest=?",
      ).run(email, purpose, hash(code));
      console.warn("Security email delivery failed. Check SMTP settings.");
    });
  }
  function consume(email: string, purpose: string, code: string) {
    const row = sql(
      "UPDATE email_challenges SET remaining=remaining-1 WHERE email=? AND purpose=? AND expires>? AND remaining>0 RETURNING digest",
    ).get(email, purpose, Date.now());
    if (
      !row ||
      !timingSafeEqual(Buffer.from(String(row.digest)), Buffer.from(hash(code)))
    )
      return false;
    sql("DELETE FROM email_challenges WHERE email=? AND purpose=?").run(
      email,
      purpose,
    );
    return true;
  }
  const unavailable =
    "Email delivery is not configured. Contact the site administrator.";
  const invalid = "Invalid or expired code. Request a new code and try again.";
  router.post("/forgot", (req, res) => {
    const email = emailSchema.parse(req.body.email);
    if (!deliver) return res.status(503).send(unavailable);
    if (sql("SELECT id FROM users WHERE email=?").get(email))
      issue(email, "reset");
    res.json(true);
  });
  router.post("/reset", (req, res) => {
    const { email, password, code } = z
      .object({
        email: emailSchema,
        password: passwordSchema,
        code: codeSchema,
      })
      .parse(req.body);
    if (!consume(email, "reset", code)) return res.status(400).send(invalid);
    const id = String(sql("SELECT id FROM users WHERE email=?").get(email)?.id);
    const digest = scryptSync(password, id, 64).toString("hex");
    db.exec("BEGIN IMMEDIATE");
    try {
      sql("UPDATE users SET password=? WHERE id=?").run(digest, id);
      sql("DELETE FROM sessions WHERE owner=?").run(id);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    res.clearCookie("cosmo").json(true);
  });
  router.post("/auth", (req, res) => {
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
    const row = sql("SELECT id,password FROM users WHERE email=?").get(email);
    if (register && verify) {
      if (!deliver) return res.status(503).send(unavailable);
      if (!code) {
        if (!row) issue(email, "register");
        return res.json({ verify: true });
      }
      if (!consume(email, "register", code))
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
      sql("INSERT INTO users VALUES(?,?,?,?)").run(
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
    sql("DELETE FROM sessions WHERE expires<=?").run(now);
    sql("INSERT INTO sessions VALUES(?,?,?)").run(token, id, now + 604800000);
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
