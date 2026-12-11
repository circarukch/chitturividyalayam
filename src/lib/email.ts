import "server-only";

/**
 * Sends an email through Resend (the same service that sends the login codes).
 * Needs RESEND_API_KEY in Vercel. The sender address is on the chitturividyalayam.com domain already set up in Resend.
 */
const apiKey = process.env.RESEND_API_KEY ?? "";
const from = process.env.EMAIL_FROM || "Chitturi Vidyalayam <no-reply@chitturividyalayam.com>";
export const isEmailConfigured = Boolean(apiKey);

export async function sendEmail(msg: { to: string; subject: string; html: string; text: string }): Promise<boolean> {
  if (!apiKey) {
    console.error("RESEND_API_KEY is not set, so the email was not sent");
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) console.error("Resend refused the email", res.status, await res.text().catch(() => ""));
    return res.ok;
  } catch (e) {
    console.error("sending email failed", e);
    return false;
  }
}

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
