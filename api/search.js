/**
 * GET /api/search?q=<query>
 *
 * Proxies the search query to a Power Automate flow that reads from the
 * AGM_Attendance SharePoint list. Returns only { id, name } — the YearGroup
 * (PIN) is intentionally excluded from the response so it never reaches the
 * browser.
 *
 * Required env var:
 *   CONFIG_SEARCH_WEBHOOK_URL  — trigger URL for the PA "search members" flow
 */
export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const query = (req.query.q || "").trim();

  if (query.length < 3) {
    return res.status(400).json({ error: "Query must be at least 3 characters" });
  }

  const searchUrl = process.env.CONFIG_SEARCH_WEBHOOK_URL;
  if (!searchUrl) {
    console.error("[search] CONFIG_SEARCH_WEBHOOK_URL is not configured");
    return res.status(503).json({ error: "Search service not configured" });
  }

  try {
    const paResponse = await fetch(searchUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });

    if (!paResponse.ok) {
      console.error("[search] PA flow returned", paResponse.status);
      return res.status(502).json({ error: "Search service error" });
    }

    const contentType = paResponse.headers.get("Content-Type") || "";
    let data;

    if (contentType.includes("application/json")) {
      data = await paResponse.json();
    } else {
      const text = await paResponse.text();
      try {
        data = JSON.parse(text);
      } catch {
        console.error("[search] Non-JSON response from PA flow:", text.slice(0, 200));
        return res.status(502).json({ error: "Unexpected response from search service" });
      }
    }

    // Normalise: accept { members: [...] } or a bare array
    const members = Array.isArray(data) ? data : (data.members || data.value || []);

    // Strip YearGroup — return only what the browser needs
    const safe = members.map((m) => ({
      id: m.id ?? m.ID ?? m.Id,
      name: m.name ?? m.Title,
    }));

    return res.status(200).json(safe);
  } catch (err) {
    console.error("[search] Network error:", err.message);
    return res.status(502).json({ error: "Could not reach search service" });
  }
}
