'use client';

import { useEffect, useState } from 'react';
import type { Dashboard } from '../lib/metrics';

const formatInteger = (n: number) => n.toLocaleString('en-US');
const formatCurrency = (n: number) =>
  n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const formatErrorRate = (n: number | null) =>
  n === null ? '—' : n.toFixed(2) + '%';
const formatDate = (date: string) =>
  new Date(date + 'T00:00:00Z').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });

const PAGE_SIZE = 10;

export default function DashboardView({
  initialData,
}: {
  initialData: Dashboard;
}) {
  const [service, setService] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [query, setQuery] = useState('');

  const [data, setData] = useState<Dashboard | null>(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setPage(1);
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({
      service,
      from,
      to,
      q: query,
    })) {
      if (value) params.set(key, value);
    }

    fetch('/api/services?' + params, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          const body = await response.json();
          throw new Error(body.error || 'Could not load service metrics.');
        }
        return response.json();
      })
      .then(setData)
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') setError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [service, from, to, query, retry]);

  const maxRate = Math.max(
    0.01,
    ...(data?.byService.map((s) => s.errorRate ?? 0) ?? []),
  );
  const maxDaily = Math.max(1, ...(data?.byDay.map((d) => d.requests) ?? []));
  const totalPages = Math.max(
    1,
    Math.ceil((data?.rows.length ?? 0) / PAGE_SIZE),
  );
  const visible =
    data?.rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) ?? [];

  return (
    <>
      <header className="top">
        <div className="top-inner">
          <div className="brand">
            <span className="logo" aria-hidden="true">
              ▥
            </span>
            <span>
              Service<span className="accent">Health</span>
              <small>OPERATIONS ANALYTICS</small>
            </span>
          </div>
          <span className="snapshot">
            <i /> Historical snapshot · Oct 2026
          </span>
        </div>
      </header>
      <main>
        <div className="heading">
          <div>
            <div className="eyebrow">OBSERVABILITY / OVERVIEW</div>
            <h1>Service overview</h1>
            <p>
              Explore service reliability, traffic and infrastructure spend.
            </p>
          </div>
          <div className="dataset">
            SOURCE <strong>service.json</strong>
          </div>
        </div>

        <section className="filters" aria-label="Dashboard filters">
          <label>
            Service
            <select
              value={service}
              onChange={(e) => setService(e.target.value)}
            >
              <option value="">All services</option>
              {data?.services.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            From
            <input
              aria-label="From date"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label>
            To
            <input
              aria-label="To date"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
          <label className="search">
            Search
            <input
              placeholder="Service, region or date"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <button
            className="reset"
            onClick={() => {
              setService('');
              setFrom('');
              setTo('');
              setQuery('');
            }}
          >
            Reset
          </button>
        </section>

        <div className="status" role="status">
          {loading
            ? 'Updating metrics…'
            : error
              ? 'Unable to display results'
              : data
                ? formatInteger(data.rows.length) +
                  ' accepted records · ' +
                  (data.rows.length
                    ? formatDate(data.rows[0].date) +
                      ' – ' +
                      formatDate(data.rows.at(-1)!.date)
                    : 'No matching records')
                : ''}
        </div>

        {error ? (
          <section className="panel error">
            <h2>Could not load metrics</h2>
            <p>{error}</p>
            <button onClick={() => setRetry((n) => n + 1)}>Try again</button>
          </section>
        ) : (
          data && (
            <div aria-busy={loading} className={loading ? 'busy' : ''}>
              <section className="metrics" aria-label="Key metrics">
                <article className="metric">
                  <div className="metric-top">
                    TOTAL REQUESTS <span>↗</span>
                  </div>
                  <strong>{formatInteger(data.totals.requests)}</strong>
                  <small>Accepted records in selected scope</small>
                </article>
                <article className="metric">
                  <div className="metric-top">
                    ERROR RATE <span className="warn">!</span>
                  </div>
                  <strong>{formatErrorRate(data.totals.errorRate)}</strong>
                  <small>
                    {formatInteger(data.totals.errors)} errors / total requests
                  </small>
                </article>
                <article className="metric">
                  <div className="metric-top">
                    TOTAL COST <span>$</span>
                  </div>
                  <strong>{formatCurrency(data.totals.cost)}</strong>
                  <small>Net recorded USD spend</small>
                </article>
              </section>

              {data.insight && (
                <aside className="insight">
                  <span className="insight-icon">!</span>
                  <div>
                    <strong>Investigate {data.insight.service} first</strong>
                    <p>
                      It accounts for{' '}
                      <b>{data.insight.errorShare.toFixed(1)}%</b> of recorded
                      errors on <b>{data.insight.trafficShare.toFixed(1)}%</b>{' '}
                      of requests in this selection.
                    </p>
                  </div>
                  <span className="pill">ERROR CONTRIBUTION</span>
                </aside>
              )}

              <section className="charts">
                <article className="panel">
                  <div className="panel-header">
                    <div>
                      <h2>Error rate by service</h2>
                      <p>Weighted errors ÷ requests, highest first</p>
                    </div>
                    <span className="tag">%</span>
                  </div>
                  {data.byService.length ? (
                    <div className="bars">
                      {data.byService.map((s) => (
                        <div className="bar-row" key={s.service}>
                          <button
                            className="service-link"
                            onClick={() => setService(s.service)}
                          >
                            {s.service}
                          </button>
                          <div className="track">
                            <div
                              style={{
                                width:
                                  ((s.errorRate ?? 0) / maxRate) * 100 + '%',
                              }}
                              className="bar"
                            />
                          </div>
                          <strong>{formatErrorRate(s.errorRate)}</strong>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="empty">No matching services.</p>
                  )}
                </article>
                <article className="panel">
                  <div className="panel-header">
                    <div>
                      <h2>Daily request volume</h2>
                      <p>Requests per day in the filtered selection</p>
                    </div>
                    <span className="tag">TRAFFIC</span>
                  </div>
                  {data.byDay.length ? (
                    <>
                      <div
                        className="volume"
                        aria-label="Daily traffic visualization"
                      >
                        {data.byDay.map((d) => (
                          <div
                            className="volume-col"
                            key={d.date}
                            title={
                              d.date +
                              ': ' +
                              formatInteger(d.requests) +
                              ' requests'
                            }
                          >
                            <div
                              style={{
                                height:
                                  Math.max(2, (d.requests / maxDaily) * 100) +
                                  '%',
                              }}
                            />
                          </div>
                        ))}
                      </div>
                      <div className="axis">
                        <span>{formatDate(data.byDay[0].date)}</span>
                        <span>Peak {formatInteger(maxDaily)}</span>
                        <span>{formatDate(data.byDay.at(-1)!.date)}</span>
                      </div>
                    </>
                  ) : (
                    <p className="empty">No matching dates.</p>
                  )}
                </article>
              </section>

              <section className="panel records">
                <div className="panel-header">
                  <div>
                    <h2>Daily service records</h2>
                    <p>Detailed data for the selected scope</p>
                  </div>
                  <span className="tag">{data.rows.length} RECORDS</span>
                </div>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        {[
                          'Date',
                          'Service',
                          'Region',
                          'Requests',
                          'Errors',
                          'Error rate',
                          'p95 latency',
                          'Cost',
                        ].map((h) => (
                          <th key={h}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {visible.map((r) => (
                        <tr key={[r.date, r.service, r.region].join('|')}>
                          <td>{formatDate(r.date)}</td>
                          <td>
                            <b>{r.service}</b>
                          </td>
                          <td>{r.region}</td>
                          <td>{formatInteger(r.requests)}</td>
                          <td>{formatInteger(r.errors)}</td>
                          <td>
                            {formatErrorRate(
                              r.requests ? (r.errors / r.requests) * 100 : null,
                            )}
                          </td>
                          <td>{r.p95_ms === null ? '—' : r.p95_ms + ' ms'}</td>
                          <td>{formatCurrency(r.cost_usd)}</td>
                        </tr>
                      ))}
                      {!visible.length && (
                        <tr>
                          <td colSpan={8} className="empty">
                            No records match your filters.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <div className="pager">
                  <span>
                    Page {page} of {totalPages}
                  </span>
                  <div>
                    <button
                      disabled={page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                    >
                      Previous
                    </button>
                    <button
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </section>

              <details className="quality">
                <summary>
                  Data quality &amp; calculation notes{' '}
                  <span>
                    {data.quality.acceptedRows}/{data.quality.inputRows} rows
                    accepted
                  </span>
                </summary>
                <ul>
                  <li>
                    {data.quality.duplicates} exact duplicate removed;
                    conflicting service/date/region groups excluded rather than
                    guessing.
                  </li>
                  {data.quality.conflicts.map((c) => (
                    <li key={c}>
                      Conflicting group: {c.replaceAll('|', ' · ')}
                    </li>
                  ))}
                  {data.quality.missing.map((m) => (
                    <li key={m.date + m.service}>
                      No accepted record: {m.date} · {m.service}
                    </li>
                  ))}
                  <li>
                    {data.quality.missingLatency} missing p95 values displayed
                    as —, not zero. No aggregate p95 estimated from daily
                    percentiles.
                  </li>
                  <li>
                    {data.quality.negativeCosts} negative cost entry retained as
                    recorded; net cost includes it.
                  </li>
                  <li>
                    Weighted error formatErrorRate = total errors / total
                    requests × 100. Cost rounded in cents.
                  </li>
                </ul>
              </details>
            </div>
          )
        )}

        <footer>
          Service Health · Historical data only · No live monitoring or
          root-cause claims
        </footer>
      </main>
    </>
  );
}
