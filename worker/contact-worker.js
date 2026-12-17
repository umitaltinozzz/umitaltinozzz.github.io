// Cloudflare Worker — contact form endpoint
// Deploy with wrangler. Messages always go to the INBOX KV namespace; optional extra delivery:
// secret WEBHOOK_URL (Discord/Slack webhook) and/or RESEND_API_KEY + TO_EMAIL.
// Route: POST /contact with JSON {name, email, message}
//
// Abuse controls:
// - Only the portfolio's own origin may call it (ALLOWED_ORIGIN, checked on the server too).
// - Per-IP rate limit through the CONTACT_LIMITER binding (see wrangler.toml).
// - User text can't ping anyone in Discord/Slack (mentions disabled, Slack control chars escaped).

const DEFAULT_ORIGIN = "https://umitaltinozzz.github.io";

const corsHeaders = (origin) => ({
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  Vary: "Origin",
});

const json = (body, status, origin) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders(origin) },
  });

// Trim, cap length, drop control characters except newlines in the message.
const clean = (v, max, keepNewlines = false) => {
  const s = String(v ?? "").trim().slice(0, max);
  return keepNewlines ? s.replace(/[^\S\n]+/g, " ").replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, "") : s.replace(/[\u0000-\u001F\u007F]+/g, " ");
};

// Slack treats <, > and & as control characters (<!channel>, <@U123>).
const slackEscape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export default {
  async fetch(request, env) {
    const allowed = env.ALLOWED_ORIGIN || DEFAULT_ORIGIN;
    const origin = request.headers.get("Origin");

    if (origin !== allowed) {
      return json({ ok: false, error: "Origin not allowed" }, 403, allowed);
    }
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(allowed) });
    }
    if (request.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405, allowed);

    if (env.CONTACT_LIMITER) {
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      const { success } = await env.CONTACT_LIMITER.limit({ key: ip });
      if (!success) return json({ ok: false, error: "Too many messages, try again in a minute" }, 429, allowed);
    }

    let data;
    try {
      data = await request.json();
    } catch {
      return json({ ok: false, error: "Invalid JSON" }, 400, allowed);
    }

    if (data.website) return json({ ok: true }, 200, allowed); // honeypot: silently accept

    const name = clean(data.name, 120);
    const email = clean(data.email, 200);
    const message = clean(data.message, 4000, true);
    if (!name || !email || !message) {
      return json({ ok: false, error: "Missing name, email, or message" }, 400, allowed);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ ok: false, error: "Invalid email" }, 400, allowed);
    }

    const text = `New portfolio contact form submission\n\nName: ${name}\nEmail: ${email}\n\nMessage:\n${message}`;

    try {
      let sent = false;

      // Inbox: store every message in KV (read it in the Cloudflare dashboard). Kept 90 days.
      if (env.INBOX) {
        const at = new Date().toISOString();
        await env.INBOX.put(`msg:${at}:${crypto.randomUUID()}`, JSON.stringify({ at, name, email, message }), {
          expirationTtl: 60 * 60 * 24 * 90,
        });
        sent = true;
      }

      if (env.WEBHOOK_URL) {
        const chatText = slackEscape(text).slice(0, 1900);
        const r = await fetch(env.WEBHOOK_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          // Discord reads `content` + `allowed_mentions`; Slack reads `text`.
          body: JSON.stringify({ content: text.slice(0, 1900), allowed_mentions: { parse: [] }, text: chatText }),
        });
        if (r.ok) sent = true;
      }

      if (env.RESEND_API_KEY && env.TO_EMAIL) {
        const r = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: env.FROM_EMAIL || "Portfolio <onboarding@resend.dev>",
            to: [env.TO_EMAIL],
            reply_to: email,
            subject: `Portfolio message from ${name}`,
            text,
          }),
        });
        if (r.ok) sent = true;
      }

      if (!sent) return json({ ok: false, error: "No delivery method configured" }, 503, allowed);
      return json({ ok: true }, 200, allowed);
    } catch {
      return json({ ok: false, error: "Delivery failed" }, 502, allowed);
    }
  },
};
