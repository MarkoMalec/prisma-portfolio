import { identity } from "@/content/en";

function failure(status: number, error: string) {
  return Response.json({ error }, { status });
}
const offline = () =>
  failure(503, "The contact form is offline. Please email me directly at");

export async function POST(request: Request) {
  if (
    !request.headers.get("content-type")?.startsWith("application/json") ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return failure(403, "Please use the form on this site.");
  if (Number(request.headers.get("content-length")) > 30000)
    return failure(413, "Please shorten your message.");
  const data = await request.json().catch(() => null);
  const field = (key: string) =>
    typeof data?.[key] === "string" ? data[key].trim() : "";
  const name = field("name"),
    email = field("email"),
    project = field("project");
  if (
    !name ||
    name.length > 100 ||
    /[\r\n]/.test(name) ||
    email.length > 254 ||
    !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) ||
    project.length < 10 ||
    project.length > 4000 ||
    field("website")
  ) {
    return failure(
      400,
      "Check your name, email and project description (10–4,000 characters).",
    );
  }
  const { RESEND_API_KEY, CONTACT_FROM, CONTACT_TO } = process.env;
  if (!RESEND_API_KEY || !CONTACT_FROM) return offline();
  try {
    const result = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + RESEND_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: CONTACT_FROM,
        to: [CONTACT_TO || identity.email],
        reply_to: email,
        subject: "Prisma inquiry from " + name,
        text: name + " <" + email + ">\n\n" + project,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (result.ok && (await result.json()).id)
      return Response.json({ accepted: true });
  } catch {
    /* No message content or service credentials in logs. */
  }
  return failure(
    502,
    "I couldn’t confirm delivery. Please email me directly at",
  );
}
