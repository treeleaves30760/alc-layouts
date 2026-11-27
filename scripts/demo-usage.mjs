// Made-up usage for screenshots. /api/usage and /api/usage/history report the
// real usage of whoever runs the hub (its agents' logs and logins), which no
// published picture may show, so the shot scripts answer both with this.
//
//   import { demoUsage } from './demo-usage.mjs';
//   await demoUsage(context);   // a Playwright BrowserContext

// The same numbers on every run: a small linear congruential generator.
function numbers(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

export function report(now = Date.now()) {
  const at = Math.floor(now / 1000);
  const window = (name, used, hours, scope = null) => ({ name, scope, used_percent: used, resets_at: at + hours * 3600, remaining: null, limit: null });
  const account = (profile, kind, label, windows) => ({
    profile, kind, label, account_id: null, source: 'demo', credential_path: '', plan: null, state: 'ok', windows, balance: null, credits: null, fetched_at: at, error: '',
  });
  return {
    schema_version: 1,
    generated_at: at,
    resolved_by: 'demo',
    accounts: [
      account('anthropic', 'anthropic', 'Anthropic', [window('5h', 38, 2.2), window('week', 61, 76), window('week', 82, 76, 'opus')]),
      account('codex', 'codex', 'Codex', [window('5h', 12, 4), window('week', 47, 119)]),
    ],
    ledger: { path: '', rows: [], first_at: at - 30 * 86400, skipped_lines: 0, error: null },
  };
}

export function history(days = 30, timezone = 'UTC', now = Date.now()) {
  const random = numbers(days * 7919 + 17);
  const daily = [];
  const totals = { tokens: 0, uncached: 0, cacheRead: 0, cacheWrite: 0, output: 0, usd: 0, usdExact: false, records: 0, sessions: 0, activeDays: 0 };
  for (let back = days - 1; back >= 0; back -= 1) {
    const date = new Date(now - back * 86400000).toISOString().slice(0, 10);
    const weekend = [0, 6].includes(new Date(now - back * 86400000).getUTCDay());
    const scale = random() < (weekend ? 0.6 : 0.1) ? 0 : 0.4 + random();
    const cacheRead = Math.round(scale * 9e6);
    const day = {
      date,
      uncached: Math.round(scale * 9e5),
      cacheRead,
      cacheWrite: Math.round(scale * 8e5),
      output: Math.round(scale * 4e5),
      requests: Math.round(scale * 260),
      usd: Math.round(scale * 900) / 100,
      usdExact: false,
    };
    daily.push(day);
    const tokens = day.uncached + day.cacheRead + day.cacheWrite + day.output;
    totals.tokens += tokens;
    totals.uncached += day.uncached;
    totals.cacheRead += day.cacheRead;
    totals.cacheWrite += day.cacheWrite;
    totals.output += day.output;
    totals.usd += day.usd;
    totals.records += day.requests;
    if (tokens) totals.activeDays += 1;
  }
  totals.usd = Math.round(totals.usd * 100) / 100;
  totals.sessions = Math.round(totals.activeDays * 3.2);
  const hours = Array.from({ length: 24 }, (_, hour) => (hour >= 9 && hour <= 23 ? Math.round((0.5 + random()) * Math.sin(((hour - 8) / 16) * Math.PI) * 1.5e7) : Math.round(random() * 4e5)));
  const share = (part) => Math.round(totals.tokens * part);
  return {
    days,
    timezone,
    generatedAt: Math.floor(now / 1000),
    daily,
    hours,
    providers: [{ name: 'anthropic', tokens: share(0.62) }, { name: 'openai', tokens: share(0.29) }, { name: 'openrouter', tokens: share(0.09) }],
    agents: [{ name: 'claude', tokens: share(0.6) }, { name: 'codex', tokens: share(0.29) }, { name: 'opencode', tokens: share(0.07) }, { name: 'pi', tokens: share(0.04) }],
    models: [
      { model: 'claude-sonnet', agents: ['claude', 'pi'], tokens: share(0.42), output: share(0.02), usd: Math.round(totals.usd * 45) / 100 },
      { model: 'gpt-codex', agents: ['codex'], tokens: share(0.29), output: share(0.012), usd: Math.round(totals.usd * 27) / 100 },
      { model: 'claude-opus', agents: ['claude'], tokens: share(0.2), output: share(0.01), usd: Math.round(totals.usd * 24) / 100 },
      { model: 'qwen-coder', agents: ['opencode'], tokens: share(0.09), output: share(0.004), usd: Math.round(totals.usd * 4) / 100 },
    ],
    totals,
    pricingSnapshot: 'demo',
    warnings: [],
  };
}

export async function demoUsage(context) {
  await context.route(/\/api\/usage(\/history)?(\?.*)?$/, (route) => {
    const url = new URL(route.request().url());
    const body = url.pathname.endsWith('/history')
      ? history(Number(url.searchParams.get('days')) || 30, url.searchParams.get('tz') || 'UTC')
      : report();
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
}
