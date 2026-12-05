# OpsPulse — Service Operations Intelligence Dashboard

OpsPulse is a SAFE AI take-home project for an operations lead reviewing 30 days of activity across eight services. It brings traffic, failures, cost, and recent deterioration into one view so the lead can decide what to investigate first.

## Dashboard

- Total requests, weighted error rate, and valid operating cost, with coverage and cost exclusions.
- Searchable service selection, inclusive date filters, and reset.
- A morning briefing with ranked alerts, numerical evidence, investigation suggestions, and service drill-down.
- Error-rate and latency trends with the visible part of the recent seven-day analysis window shaded.
- Service comparison and an expandable, dataset-wide data quality report.

## Stack and startup

The UI uses React, TypeScript, Vite, Tailwind CSS, Recharts, and Lucide React. The API uses Node.js and Express. Tests use Vitest.

Use Node.js 22.12 or newer and npm. From the repository root:

```sh
npm ci
npm run dev
```

Open [the dashboard](http://localhost:5173). The dev command starts Vite and the API together. Vite proxies API requests to port 3001. The API exits with a nonzero status if it cannot bind that port. Restart the process after editing backend code or replacing the input.

To run the production build locally, run `npm run build` followed by `npm start` and open [the built dashboard](http://127.0.0.1:3001).

## Architecture and API

The server validates and cleans the [original JSON](data/service-usage.json) once at startup, keeps it in memory, and computes the dashboard response for the selected scope. The client validates responses before rendering.

| Endpoint | Response |
| --- | --- |
| `GET /api/metadata` | Canonical service names and available date bounds |
| `GET /api/dashboard` | KPIs, coverage, daily trends, service summaries, briefing, and the dataset-wide audit |

The dashboard endpoint accepts one optional value each for `service`, `from`, and `to`. Dates use inclusive `YYYY-MM-DD` bounds. Omitted filters use all services and the dataset date bounds. Invalid filters, unknown keys, and repeated parameters return HTTP 400. A valid filter with no observations returns HTTP 200 and zero observed service-days.

## Data cleaning and KPI formulas

The input is unchanged. Removing one exact duplicate and quarantining one ambiguous observation leaves **239 of 240 expected service-days** from 241 raw records.

- Service names are trimmed and lowercased. Equivalent normalized rows are deduplicated. Conflicting rows for the same service, date, and region are quarantined.
- The October 19 `Payments-API` observation is an explicit dataset exception. It conflicts with the lowercase row and its identity is unverified. The lowercase observation stays eligible, and October 19 remains missing for `web-gateway`.
- Missing latency stays null, and observed performance spikes remain in the data. The October 9 `search` observation contributes traffic, errors, and latency. Its **−$130.28** is excluded from valid cost because the source does not identify it as a credit or error.

| Metric | Formula for accepted rows in the selected scope |
| --- | --- |
| Total requests | Sum of requests |
| Weighted error rate | Sum of errors ÷ sum of requests. Undefined with zero requests. |
| Valid operating cost | Sum of nonnegative cost entries in integer cents, converted to USD. Unavailable if no eligible costs exist. |

Coverage counts observed service-days against expected service-days within the available dataset dates.

## Degradation detection

Compare the seven calendar days ending on the selected end date with the preceding seven. These windows can extend before the selected start date. Each signal needs at least five valid days in each window. An error-rate day needs positive traffic, and a latency day needs a reported p95.

| Signal | Minimum relative increase | Minimum absolute increase |
| --- | ---: | ---: |
| Weighted error rate | 50% | 0.50 percentage points |
| Average daily p95 latency | 30% | 100 ms |

Both thresholds must be met. With a zero baseline, only the absolute threshold applies. Services flagged on both signals rank first, then by the largest absolute increase relative to its threshold. A service with neither signal flagged shows **No alert** only when both signals could be evaluated. Otherwise, it shows **Insufficient history**.

## Verification

- `npm test` covers cleaning, weighted KPIs and alerts, threshold boundaries, invalid HTTP queries and responses, empty results, and isolated chart observations.
- `npm run build` type-checks and builds the client and server. `npm audit` checks the locked dependencies.
- Submission checks passed with **25 tests**, a successful production build, and **zero npm audit findings**. Chrome smoke checks covered drill-down focus, sparse and single-day charts, and invalid-response retry. Startup was checked with both a free and an occupied API port.

The full range returns **44,229,319 requests**, **0.38% weighted error rate** from 167,518 errors, and **$16,713.25 valid cost**. For October 24–30 versus October 17–23, the rules flag `search` on both signals.

## Limitations and future improvement

The source covers one month of daily observations. Weekly comparisons can miss brief spikes or sustained incidents that affect both windows. Latency views average reported daily p95 values. Computing a combined p95 would require request-level latency distributions.

A next step is to backtest the thresholds against a longer history with labeled incidents and measure false positives and missed detections.
