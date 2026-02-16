// Vercel Serverless Function — /api/notify
// Sends email notifications via Resend API
//
// Required env vars (set in Vercel Dashboard → Settings → Environment Variables):
//   RESEND_API_KEY   — klucz API z https://resend.com/api-keys
//   EMAIL_FROM       — adres nadawcy, np. "Task Manager <noreply@twojadomena.pl>"
//                      (domena musi być zweryfikowana w Resend)
//
// Opcjonalnie: EMAIL_FROM_FALLBACK = "onboarding@resend.dev" (do testów bez domeny)

export default async function handler(req, res) {
  // CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { to, toName, type, subject, details, taskTitle, taskId, timestamp } = req.body;

  if (!to || !subject) {
    return res.status(400).json({ error: "Brak wymaganych pól: to, subject" });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "RESEND_API_KEY nie skonfigurowany. Dodaj w Vercel → Settings → Environment Variables." });
  }

  const from = process.env.EMAIL_FROM || "Task Manager <onboarding@resend.dev>";

  // ── Build HTML email ──
  const typeLabels = {
    task_created: { emoji: "➕", label: "Nowe zadanie", color: "#22C55E" },
    task_updated: { emoji: "✏️", label: "Zmiana w zadaniu", color: "#3B82F6" },
    task_status:  { emoji: "🔄", label: "Zmiana statusu", color: "#3B82F6" },
    task_assigned:{ emoji: "👤", label: "Przypisanie zadania", color: "#A855F7" },
    task_deleted: { emoji: "🗑️", label: "Usunięcie zadania", color: "#EF4444" },
    task_done:    { emoji: "✅", label: "Zadanie zakończone", color: "#22C55E" },
    deadline_change:{ emoji: "📅", label: "Zmiana terminu", color: "#EAB308" },
    member_added: { emoji: "👋", label: "Witamy w zespole", color: "#22C55E" },
    member_updated:{ emoji: "✏️", label: "Aktualizacja danych", color: "#3B82F6" },
    member_removed:{ emoji: "👋", label: "Usunięcie z zespołu", color: "#EF4444" },
  };

  const meta = typeLabels[type] || { emoji: "📧", label: "Powiadomienie", color: "#3B82F6" };
  const detailsHtml = (details || "").replace(/\n/g, "<br>");
  const timeFormatted = timestamp
    ? new Date(timestamp).toLocaleString("pl-PL", { dateStyle: "medium", timeStyle: "short" })
    : "";

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#0B1120;font-family:'Segoe UI',Tahoma,sans-serif;">
  <div style="max-width:560px;margin:0 auto;padding:24px;">
    <!-- Header -->
    <div style="background:#141D30;border:1px solid #2A3A56;border-radius:12px;overflow:hidden;">
      <div style="background:${meta.color};padding:16px 24px;display:flex;align-items:center;">
        <span style="font-size:24px;margin-right:12px;">${meta.emoji}</span>
        <span style="color:#fff;font-size:16px;font-weight:700;">${meta.label}</span>
      </div>
      
      <div style="padding:24px;">
        <p style="color:#E2E8F0;font-size:14px;margin:0 0 4px;">
          Cześć <strong>${toName || "—"}</strong>,
        </p>
        
        <h2 style="color:#F8FAFC;font-size:18px;margin:16px 0 12px;font-weight:700;">
          ${subject}
        </h2>
        
        ${taskId ? `
        <div style="background:#1C2A42;border:1px solid #2A3A56;border-radius:8px;padding:14px 18px;margin:16px 0;">
          <div style="color:#94A3B8;font-size:11px;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:6px;">Szczegóły</div>
          <div style="color:#E2E8F0;font-size:13px;line-height:1.7;">${detailsHtml}</div>
        </div>
        ` : `
        <div style="color:#E2E8F0;font-size:13px;line-height:1.7;margin:16px 0;">${detailsHtml}</div>
        `}

        ${taskId ? `
        <div style="margin-top:16px;padding-top:16px;border-top:1px solid #2A3A56;">
          <span style="display:inline-block;background:${meta.color}20;color:${meta.color};padding:4px 12px;border-radius:20px;font-size:11px;font-weight:600;">
            ${taskId}${taskTitle ? ` · ${taskTitle}` : ""}
          </span>
        </div>
        ` : ""}
      </div>
    </div>

    <!-- Footer -->
    <div style="text-align:center;padding:16px;color:#64748B;font-size:11px;">
      <p style="margin:0;">Task Manager · Powiadomienie automatyczne</p>
      ${timeFormatted ? `<p style="margin:4px 0 0;color:#475569;">${timeFormatted}</p>` : ""}
    </div>
  </div>
</body>
</html>`;

  // ── Send via Resend ──
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: `[Task Manager] ${subject}`,
        html,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("Resend error:", data);
      return res.status(response.status).json({
        error: data.message || "Błąd wysyłki e-mail",
        resend_error: data,
      });
    }

    return res.status(200).json({
      success: true,
      messageId: data.id,
      to,
      subject,
    });
  } catch (err) {
    console.error("Notify error:", err);
    return res.status(500).json({ error: err.message });
  }
}
