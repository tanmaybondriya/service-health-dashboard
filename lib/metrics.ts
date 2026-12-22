export type RecordRow = {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95_ms: number | null;
  cost_usd: number;
};

export type Filters = {
  service?: string;
  from?: string;
  to?: string;
  q?: string;
};

export function cleanRows(raw: RecordRow[]) {
  const seen = new Set<string>();
  const groups = new Map<string, RecordRow[]>();
  let duplicates = 0;

  // Remove exact duplicates before normalizing service names.
  for (const row of raw) {
    const fingerprint = JSON.stringify([
      row.date,
      row.service,
      row.region,
      row.requests,
      row.errors,
      row.p95_ms,
      row.cost_usd,
    ]);
    if (seen.has(fingerprint)) {
      duplicates++;
      continue;
    }
    seen.add(fingerprint);
    const normalized = { ...row, service: row.service.trim().toLowerCase() };
    const key = [normalized.date, normalized.service, normalized.region].join(
      '|',
    );
    groups.set(key, [...(groups.get(key) ?? []), normalized]);
  }

  const rows: RecordRow[] = [];
  const conflicts: string[] = [];
  // Keep only unambiguous service/date/region groups.
  for (const [key, group] of groups) {
    if (group.length === 1) rows.push(group[0]);
    else conflicts.push(key);
  }
  rows.sort(
    (a, b) =>
      a.date.localeCompare(b.date) || a.service.localeCompare(b.service),
  );

  const services = [...new Set(rows.map((row) => row.service))].sort();
  const dates = [...new Set(raw.map((row) => row.date))].sort();
  // This dataset has one region per service. Missing means no accepted record for that service/date.
  const missing = dates.flatMap((date) =>
    services
      .filter(
        (service) =>
          !rows.some((row) => row.date === date && row.service === service),
      )
      .map((service) => ({ date, service })),
  );
  return {
    rows,
    services,
    dates,
    quality: {
      inputRows: raw.length,
      acceptedRows: rows.length,
      duplicates,
      conflicts,
      missing,
      missingLatency: rows.filter((row) => row.p95_ms === null).length,
      negativeCosts: rows.filter((row) => row.cost_usd < 0).length,
    },
  };
}

export function summarize(rows: RecordRow[]) {
  // Aggregate costs in integer cents to avoid floating-point rounding errors.
  const totals = rows.reduce(
    (sum, row) => ({
      requests: sum.requests + row.requests,
      errors: sum.errors + row.errors,
      costCents: sum.costCents + Math.round(row.cost_usd * 100),
    }),
    { requests: 0, errors: 0, costCents: 0 },
  );
  return {
    requests: totals.requests,
    errors: totals.errors,
    errorRate: totals.requests ? (totals.errors / totals.requests) * 100 : null,
    cost: totals.costCents / 100,
  };
}

export function dashboard(raw: RecordRow[], filters: Filters = {}) {
  const clean = cleanRows(raw);
  const query = filters.q?.trim().toLowerCase() ?? '';

  const rows = clean.rows.filter(
    (row) =>
      (!filters.service || row.service === filters.service) &&
      (!filters.from || row.date >= filters.from) &&
      (!filters.to || row.date <= filters.to) &&
      (!query ||
        [row.service, row.region, row.date].some((s) =>
          s.toLowerCase().includes(query),
        )),
  );
  const totals = summarize(rows);
  const byService = [...new Set(rows.map((row) => row.service))]
    .map((service) => ({
      service,
      ...summarize(rows.filter((row) => row.service === service)),
    }))
    .sort((a, b) => (b.errorRate ?? -1) - (a.errorRate ?? -1));
  const byDay = [...new Set(rows.map((row) => row.date))].map((date) => ({
    date,
    ...summarize(rows.filter((row) => row.date === date)),
  }));
  const topErrors = [...byService].sort((a, b) => b.errors - a.errors)[0];
  const insight =
    topErrors &&
    totals.errors > 0 &&
    totals.requests > 0 &&
    byService.length > 1
      ? {
          service: topErrors.service,
          errorShare: (100 * topErrors.errors) / totals.errors,
          trafficShare: (100 * topErrors.requests) / totals.requests,
        }
      : null;
  return {
    rows,
    totals,
    byService,
    byDay,
    insight,
    services: clean.services,
    dates: clean.dates,
    quality: clean.quality,
  };
}

export type Dashboard = ReturnType<typeof dashboard>;
