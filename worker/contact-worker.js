// Cloudflare Worker — contact form endpoint
// Deploy with wrangler. Set secret WEBHOOK_URL (Discord/Slack webhook) OR RESEND_API_KEY + TO_EMAIL.
// Route: POST /contact with JSON {name, email, message}

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
    },
  });

const clean = (v, max = 2000) => String(v ?? "").trim().slice(0, max);

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
        },
      });
    }
    if (request.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405);

    let data;
    try {
      data = await request.json();
    } catch {
      return json({ ok: false, error: "Invalid JSON" }, 400);
    }

    if (data.website) return json({ ok: true }); // honeypot: silently accept

    const name = clean(data.name, 120);
    const email = clean(data.email, 200);
    const message = clean(data.message, 4000);
    if (!name || !email || !message) {
      return json({ ok: false, error: "Missing name, email, or message" }, 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ ok: false, error: "Invalid email" }, 400);
    }

    const text = `New portfolio contact form submission\n\nName: ${name}\nEmail: ${email}\n\nMessage:\n${message}`;

    try {
      let sent = false;

      if (env.WEBHOOK_URL) {
        const r = await fetch(env.WEBHOOK_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: text.slice(0, 1900), text: text.slice(0, 1900) }),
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

      if (!sent) return json({ ok: false, error: "No delivery method configured" }, 503);
      return json({ ok: true });
    } catch (err) {
      return json({ ok: false, error: "Delivery failed" }, 502);
    }
  },
};
