# Service Health Dashboard

Small take-home app built with Next.js, React and TypeScript; no database or credentials required. It serves the provided historical service.json through a typed API and renders a filterable dashboard.

## Live demo

[Open the deployed dashboard](https://service-health-dashboard-five.vercel.app)

## Run locally

Node.js 22.16+ is required. In Windows PowerShell, run from this directory:

```powershell
npm.cmd ci; if ($LASTEXITCODE -eq 0) { npm.cmd run dev }
```

On Bash or cmd: `npm ci && npm run dev`. Open http://localhost:3000. After dependencies are installed, use `npm run dev` alone. Production: `npm run build && npm start`.

## Project structure

```text
service-health-dashboard/
|-- app/
|   |-- api/services/route.ts  # GET endpoint and filter validation
|   |-- dashboard.tsx          # Interactive dashboard, charts and records
|   |-- globals.css            # Dashboard styling and responsive layout
|   |-- layout.tsx             # Root HTML layout and page metadata
|   |-- page.tsx               # Initial server-rendered dashboard
|-- data/service.json          # Historical source records
|-- lib/metrics.ts             # Data cleaning, filtering and aggregation
|-- tests/metrics.test.ts      # Metric and data quality tests
|-- next.config.ts             # Next.js configuration
|-- tsconfig.json              # TypeScript configuration
|-- package.json               # Dependencies and scripts
```

## How the dashboard works

1. `app/page.tsx` reads the historical data and calls `dashboard()` to prepare the initial results.
2. `lib/metrics.ts` validates record groups, filters accepted records, and calculates totals and chart data.
3. `app/dashboard.tsx` displays those results and manages the filters, pagination and loading state.
4. When a filter changes, the dashboard requests `/api/services`. The API validates the date range and calls the same calculation functions.

## API and decisions

- GET /api/services?service=search&from=2026-10-01&to=2026-10-30&q=ap-southeast-1
- Three decision metrics: request count (load), weighted error rate (reliability), net recorded cost (spend).
- Service/date/search filters are applied before aggregation. The error-contribution insight compares each service's share of errors to its share of requests; it is not a root-cause diagnosis.
- The original file is unchanged. Exact duplicate rows are removed, service casing normalized, and both records in a conflicting service/date/region group excluded pending clarification. No missing rows or latencies are invented. Negative recorded cost retained as-is; amounts summed as cents. Daily p95 values are displayed individually, not combined into a misleading global p95.
- Data quality notes disclose source-wide issues even when filters are applied. A service/date without an accepted row may be missing or excluded due to a conflict.

## Verify

`npm test` uses Node's built-in test runner; `npm run typecheck` checks TypeScript. The tests cover actual fixture totals, duplicate/conflict handling and filter behavior.

## Scope

Implemented core API/page, three metrics and service filter; also date range, search, data-derived insight, calculation tests and pagination. The dashboard uses a historical dataset and includes the core requirements and all optional stretches.

## Future improvement

I would add a day-over-day reliability comparison for each service, highlighting increases in weighted error rate alongside request volume. This would help the operations lead spot emerging incidents during their morning review and prioritize investigation based on recent changes.
