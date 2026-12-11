// Takes a correction from the guide's form and opens a GitHub issue.
// The submitter's email is NOT put in the issue. It is kept privately in the
// CONTACTS KV namespace under a reference number, and deleted after 90 days.
// Does not log IP addresses or request bodies.

const REPO = "christopher-talke/coffs-harbour-council-by-election";
const ORIGIN = "https://coffs-by-election-2026.pages.dev";

const KEEP_SECONDS = 90 * 24 * 60 * 60;
const EMAIL_RE = /^[^\s@<>()\[\],;:"]+@[^\s@<>()\[\],;:"]+\.[^\s@<>()\[\],;:"]{2,}$/;

const TYPES = ["Correction", "Missing information", "Out of date", "Other"];
const SECTIONS = [
  "General", "Sarah Rose", "Sam Johnston", "Rodney Fox", "Kyal Towells", "John O'Brien",
  "Council governance", "Jetty Foreshores", "City centre after the bypass", "Housing",
  "Water, roads and infrastructure", "Rates, finances and parking", "Quiz", "Methodology",
];

function cors(env, origin) {
  const allowed = env.ALLOWED_ORIGIN || ORIGIN;
  const ok = origin === allowed;
  return {
    "Access-Control-Allow-Origin": ok ? origin : allowed,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
  };
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });
}

const clean = (s, max) => String(s ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);

export function validate(input) {
  const type = clean(input.type, 40);
  const section = clean(input.section, 60);
  const message = clean(input.message, 2000);
  const source = clean(input.source, 500);
  const email = clean(input.email, 254).toLowerCase();
  if (clean(input.website, 200)) return { spam: true };            // honeypot
  if (!TYPES.includes(type)) return { error: "Choose a type." };
  if (!SECTIONS.includes(section)) return { error: "Choose a section." };
  if (message.length < 10) return { error: "Please describe the problem in a sentence or two." };
  if (source && !/^https?:\/\/[^\s]+$/i.test(source)) return { error: "The source must be a web link starting with http." };
  if (!EMAIL_RE.test(email)) return { error: "Please enter a valid email address." };
  return { type, section, message, source, email };
}

export function issueFor(v) {
  const fence = "~~~~";
  const title = `[${v.type}] ${v.section}: ${v.message.replace(/\s+/g, " ").slice(0, 60)}${v.message.length > 60 ? "…" : ""}`;
  const body = [
    `**Type:** ${v.type}`,
    `**Section:** ${v.section}`,
    `**Source:** ${v.source ? `<${v.source}>` : "none given"}`,
    `**Reference:** ${v.ref} (submitter's email kept privately, not published)`,
    "",
    "**Message:**",
    fence,
    v.message.replaceAll(fence, "~~~"),
    fence,
    "",
    "_Submitted through the corrections form on the guide. Not verified yet._",
  ].join("\n");
  return { title, body, labels: ["correction"] };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const headers = cors(env, origin);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method !== "POST") return json({ ok: false, error: "Not found." }, 404, headers);
    if (origin !== (env.ALLOWED_ORIGIN || ORIGIN)) return json({ ok: false, error: "Not allowed." }, 403, headers);
    if ((request.headers.get("Content-Type") || "").split(";")[0] !== "application/json") return json({ ok: false, error: "Bad request." }, 415, headers);

    if (!env.GITHUB_TOKEN || !env.CONTACTS) return json({ ok: false, error: "Corrections are not set up yet." }, 503, headers);
    let input;
    try { input = await request.json(); } catch { return json({ ok: false, error: "Bad request." }, 400, headers); }
    const v = validate(input || {});
    if (v.spam) return json({ ok: true }, 200, headers);                 // quietly drop bots
    if (v.error) return json({ ok: false, error: v.error }, 400, headers);
    v.ref = crypto.randomUUID().slice(0, 8);

    const res = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO || REPO}/issues`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${env.GITHUB_TOKEN}`,
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "coffs-corrections-worker",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(issueFor(v)),
    });
    if (!res.ok) return json({ ok: false, error: "Could not send right now. Please try again later." }, 502, headers);
    const issue = await res.json();
    await env.CONTACTS.put(`ref:${v.ref}`, JSON.stringify({
      email: v.email, issue: issue.number, url: issue.html_url, received: new Date().toISOString(),
    }), { expirationTtl: KEEP_SECONDS });
    return json({ ok: true, url: issue.html_url }, 200, headers);
  },
};
