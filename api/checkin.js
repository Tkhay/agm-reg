/**
 * POST /api/checkin
 * Body: { recordId: number, name: string, yearGroup: number }
 *
 * Secure proxy for the AGM attendance check-in flow. The browser never
 * sees or calls the Power Automate webhook URL directly.
 *
 * The Power Automate flow is responsible for:
 *   1. Fetching the SharePoint list item by recordId
 *   2. Validating that yearGroup matches the item's YearGroup column
 *   3. Setting Attended = true if validation passes
 *   4. Returning { status: "Success" } or an error response
 *
 * Required env var:
 *   CONFIG_CHECKIN_WEBHOOK_URL  — trigger URL for the PA "check-in" flow
 */
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { recordId, name, yearGroup } = req.body || {};

  // Basic input validation
  if (!recordId || !name || !yearGroup) {
    return res.status(400).json({ error: "Missing required fields: recordId, name, yearGroup" });
  }

  const parsedId = parseInt(recordId, 10);
  const parsedYear = parseInt(yearGroup, 10);

  if (isNaN(parsedId) || isNaN(parsedYear)) {
    return res.status(400).json({ error: "recordId and yearGroup must be numbers" });
  }

  // Sanity-check: year group should be a plausible graduation year
  const currentYear = new Date().getFullYear();
  if (parsedYear < 1900 || parsedYear > currentYear) {
    return res.status(400).json({ error: "Invalid year group value" });
  }

  const checkinUrl = process.env.CONFIG_CHECKIN_WEBHOOK_URL;
  if (!checkinUrl) {
    console.error("[checkin] CONFIG_CHECKIN_WEBHOOK_URL is not configured");
    return res.status(503).json({ error: "Check-in service not configured" });
  }

  const payload = {
    recordId: parsedId,
    name: String(name).slice(0, 200), // cap length defensively
    yearGroup: parsedYear,
  };

  try {
    const paResponse = await fetch(checkinUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const contentType = paResponse.headers.get("Content-Type") || "";
    let data = null;

    if (contentType.includes("application/json")) {
      try {
        data = await paResponse.json();
      } catch {
        data = { message: "Invalid JSON from PA flow" };
      }
    } else {
      const text = await paResponse.text();
      data = { message: text || `HTTP ${paResponse.status}` };
    }

    // Determine success using the same shapes the PA flow may return
    let isSuccess = false;
    if (paResponse.ok) {
      if (data?.status === "Success" || data?.success === true) {
        isSuccess = true;
      } else if (
        typeof data?.message === "string" &&
        (data.message === "HTTP 200" || data.message.toLowerCase().includes("success"))
      ) {
        isSuccess = true;
      }
    }

    if (isSuccess) {
      return res.status(200).json({ status: "Success" });
    }

    // PA flow returned a failure — forward it as 422 (Unprocessable) rather than 502,
    // so the client can show a meaningful message (e.g. wrong PIN, already attended)
    console.error("[checkin] PA flow rejected request:", paResponse.status, data);
    return res.status(422).json({
      error: data?.message || data?.error || "Verification failed",
    });
  } catch (err) {
    console.error("[checkin] Network error:", err.message);
    return res.status(502).json({ error: "Could not reach check-in service" });
  }
}
