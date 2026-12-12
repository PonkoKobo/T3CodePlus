export async function readOpenRouterCredits(managementKey, fetchApi = fetch, apiKey) {
  const keySpend = !managementKey?.trim() && Boolean(apiKey?.trim());
  const token = managementKey?.trim() || apiKey?.trim();
  if (!token) throw new Error("Set OPENROUTER_MANAGEMENT_KEY for account credits or OPENROUTER_API_KEY for key spend.");

  let response;
  try {
    response = await fetchApi(keySpend ? "https://openrouter.ai/api/v1/key" : "https://openrouter.ai/api/v1/credits", {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new Error("Could not connect to OpenRouter to check credits.");
  }
  if (response.status === 401 || response.status === 403) {
    if (keySpend) throw new Error("OpenRouter rejected the API key.");
    throw new Error("OpenRouter rejected the management key. Check OPENROUTER_MANAGEMENT_KEY.");
  }
  if (!response.ok) throw new Error(`OpenRouter credit check returned HTTP ${response.status}.`);

  const body = await response.json().catch(() => null);
  if (keySpend) {
    const { usage_daily: daily, usage_weekly: weekly, usage_monthly: monthly } = body?.data ?? {};
    if (![daily, weekly, monthly].every(Number.isFinite)) throw new Error("OpenRouter did not return valid key spend.");
    return { kind: "spend", daily, weekly, monthly, checkedAt: new Date().toISOString() };
  }
  const total = body?.data?.total_credits;
  const used = body?.data?.total_usage;
  if (!Number.isFinite(total) || !Number.isFinite(used) || !Number.isFinite(total - used)) {
    throw new Error("OpenRouter did not return a valid credit balance.");
  }
  return { kind: "balance", balance: total - used, checkedAt: new Date().toISOString() };
}
