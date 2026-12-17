// Set this to your deployed Cloudflare Worker URL before deploying the site.
window.CONTACT_ENDPOINT = "https://portfolio-contact.umiqi.workers.dev/contact";

document.addEventListener("DOMContentLoaded", () => {
  // Mobile nav
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    nav.querySelectorAll("a").forEach((a) =>
      a.addEventListener("click", () => {
        nav.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      })
    );
  }

  // Footer year
  const year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());

  // Contact form
  const form = document.getElementById("contact-form");
  const status = document.getElementById("form-status");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    if (data.website) return; // honeypot
    if (!data.name || !data.email || !data.message) {
      if (status) {
        status.textContent = "Please fill in your name, email, and message.";
        status.className = "form-status error";
      }
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      if (status) {
        status.textContent = "That email address doesn't look right. Please check it.";
        status.className = "form-status error";
      }
      return;
    }

    const endpoint = form.dataset.endpoint || window.CONTACT_ENDPOINT;
    if (!endpoint || endpoint.includes("YOUR-WORKER")) {
      if (status) {
        status.innerHTML =
          'Form endpoint is not configured yet — please <a href="mailto:umitaltinozz@gmail.com">email me directly</a>.';
        status.className = "form-status error";
      }
      return;
    }

    const button = form.querySelector("button[type=submit]");
    if (button) button.disabled = true;
    if (status) {
      status.textContent = "Sending…";
      status.className = "form-status";
    }

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.name,
          email: data.email,
          message: data.message,
        }),
      });
      if (res.status === 400 || res.status === 429) {
        const body = await res.json().catch(() => ({}));
        if (status) {
          status.textContent = res.status === 429
            ? "Too many messages from your connection. Please wait a minute and try again."
            : `Please check the form: ${body.error || "something is missing"}.`;
          status.className = "form-status error";
        }
        return;
      }
      if (!res.ok) throw new Error("Request failed");
      form.reset();
      if (status) {
        status.textContent = "Thanks — your message was sent. I’ll get back to you by email.";
        status.className = "form-status success";
      }
    } catch (err) {
      if (status) {
        status.innerHTML =
          'Could not send the form right now. Please <a href="mailto:umitaltinozz@gmail.com">email me directly</a>.';
        status.className = "form-status error";
      }
    } finally {
      if (button) button.disabled = false;
    }
  });
});
