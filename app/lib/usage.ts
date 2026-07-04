// Soft daily cap on a named counter (e.g. "scan", "linkedin"), backed by a
// fixed Apify key-value store record — one record per (kind, UTC date) pair.
// Not perfectly atomic under concurrent requests, which is fine for a small
// beta — it's a cost guardrail, not a hard limit. Any failure here (network
// blip, Apify hiccup) fails open — the guardrail is a nice-to-have, not
// something that should ever take the whole app down with it.
export async function checkAndIncrementDailyUsage(
  apifyToken: string,
  kind: string,
  limit: number,
): Promise<{ allowed: boolean; count: number }> {
  const storeId = process.env.APIFY_USAGE_STORE_ID;
  if (!storeId) {
    return { allowed: true, count: 0 };
  }

  const today = new Date().toISOString().slice(0, 10);
  const recordUrl = `https://api.apify.com/v2/key-value-stores/${storeId}/records/${kind}-${today}?token=${apifyToken}`;

  try {
    let count = 0;
    const getRes = await fetch(recordUrl);
    if (getRes.ok) {
      const data = await getRes.json();
      count = typeof data.count === "number" ? data.count : 0;
    } else if (getRes.status !== 404) {
      return { allowed: true, count: 0 };
    }

    if (count >= limit) {
      return { allowed: false, count };
    }

    await fetch(recordUrl, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ count: count + 1 }),
    });

    return { allowed: true, count: count + 1 };
  } catch {
    return { allowed: true, count: 0 };
  }
}
