# OpsPulse — Service Operations Intelligence Dashboard

## Overview

OpsPulse is a SAFE AI full-stack take-home project for an operations lead with ten minutes to review 30 days of activity across eight services. The dashboard shows overall traffic, errors, and cost first, then ranks recent degradation so the lead can choose a service to investigate and see the evidence behind the alert.

## Dashboard preview

![OpsPulse overview with filters, KPIs, and the morning briefing](docs/screenshots/overview.png)

<details>
<summary>Degradation alert, performance chart, and data quality report</summary>

**Degradation alert.** The morning briefing compares recent and baseline values and suggests where to investigate.

![High-priority search degradation with error-rate and latency evidence](docs/screenshots/degradation-alert.png)

**Performance chart.** The shaded area marks the visible part of the recent seven-day analysis window.

![Search latency trend with the October 24–30 analysis window shaded](docs/screenshots/performance-chart.png)

**Data quality.** The expanded report shows how incomplete and ambiguous records were handled.

![Expanded data quality report with record counts and six findings](docs/screenshots/data-quality.png)

</details>

## Features

| Scope | Implementation |
| --- | --- |
| Mandatory | REST API, responsive dashboard, total requests, weighted error rate, valid operating cost, and service filter |
| Optional | Inclusive date-range filter, service search, automatic degradation detection, and automated data-handling tests |
| Additional | Prioritized morning briefing, investigation suggestions, error-rate and latency trends, service comparison, and expandable data quality report |

## Technology stack

React, TypeScript, Vite, Tailwind CSS, Recharts, and Lucide React on the frontend. Node.js and Express on the backend. Vitest for automated tests.

## System architecture

```mermaid
flowchart LR
    A["Original service-usage JSON"] --> B["Validate and clean at startup"]
    B --> C["In-memory observations and quality findings"]
    C --> D["Filter and calculate KPIs, trends, and alerts"]
    D --> E["Express REST API"]
    E --> F["React dashboard validates and renders responses"]
    F -->|"Service and date filters"| E
```

## Project structure

```text
data/              Original service-usage JSON
docs/screenshots/  Running dashboard screenshots
server/            Dataset validation, analytics, alerts, and REST routes
shared/            TypeScript API contracts
src/               React dashboard, response validation, and styles
tests/             Analytics, HTTP, and chart regression tests
```

## Getting started

Use Node.js 22.12 or newer and npm. From the repository root:

```sh
npm ci
npm run dev
```

Open [the dashboard](http://localhost:5173). The dev command starts Vite and Express together. Vite proxies API requests to port 3001. Startup reports an error if either port is unavailable. Restart after changing the server code or the source data.

For a local production build:

```sh
npm run build
npm start
```

Open [the built dashboard](http://127.0.0.1:3001).

## API documentation

| Endpoint | Response |
| --- | --- |
| `GET /api/metadata` | Canonical service names and available date bounds |
| `GET /api/dashboard` | KPIs, coverage, daily trends, service summaries, briefing, and dataset-wide quality findings |

The dashboard accepts one optional value each for `service`, `from`, and `to`. Use a canonical service name from the metadata response and inclusive `YYYY-MM-DD` dates. Omitted filters default to all services and the available date bounds. Invalid values, unknown keys, and repeated parameters return HTTP 400. A valid scope with no observations returns HTTP 200 and zero observed service-days.

```sh
curl 'http://localhost:5173/api/metadata'
curl 'http://localhost:5173/api/dashboard?service=search&from=2026-10-17&to=2026-10-30'
```

## Data quality

The [original JSON](data/service-usage.json) is unchanged. Of 241 raw records, one exact duplicate was removed and one ambiguous observation was quarantined, leaving **239 of 240 expected service-days**.

- **Duplicates and names.** Service names are trimmed and lowercased. Equivalent normalized rows are deduplicated, and conflicting rows for the same service, date, and region are quarantined.
- **Ambiguous identity.** The October 19 `Payments-API` row conflicts with the lowercase row, and its intended service is unverified. The lowercase row remains eligible. October 19 stays missing for `web-gateway`.
- **Missing observations.** Coverage compares observed and expected service-days within the available dates. Missing latency stays null and appears as a gap. Observed performance spikes remain in the data.
- **Negative cost.** The October 9 `search` observation still contributes traffic, errors, and latency. Its **−$130.28** is excluded from valid cost because the source does not identify it as a credit or an error.

## Analytics

All KPIs use accepted rows in the selected scope.

| KPI | Formula |
| --- | --- |
| Total requests | Sum of requests |
| Weighted error rate | Sum of errors ÷ sum of requests. Undefined with zero requests. |
| Valid operating cost | Sum of nonnegative entries in integer cents, converted to USD. Unavailable with no eligible entries. |

Each service is evaluated over the seven calendar days ending on the selected end date against the preceding seven. The comparison can extend before the reporting start date. Each signal requires at least five valid days in each window. Error-rate days need positive traffic, and latency days need a reported p95.

| Signal | Minimum relative increase | Minimum absolute increase |
| --- | ---: | ---: |
| Weighted error rate | 50% | 0.50 percentage points |
| Average daily p95 latency | 30% | 100 ms |

Both thresholds must be met. For a zero baseline, only the absolute threshold applies. Services flagged on both signals rank first. Within each group, services are ranked by their largest absolute increase relative to its threshold. **No alert** means both signals were evaluated and neither met its alert rule. **Insufficient history** means at least one signal could not be evaluated and neither raised an alert.

## Key findings

Across the full month, OpsPulse reports **44,229,319 requests**, **167,518 errors** for a **0.38% weighted error rate**, and **$16,713.25 in valid operating cost**.

Comparing October 24–30 with October 17–23, `search` was the only flagged service. Its weighted error rate rose from **0.84% to 2.70%**, and its average daily p95 latency rose from **330.9 ms to 1,058.7 ms**.

## Testing and verification

- `npm test` passed **25 tests** covering source cleaning, weighted calculations, alert thresholds, invalid queries and responses, empty scopes, and isolated chart points.
- `npm run build` passed, and `npm audit` reported zero vulnerabilities in the submission checks.
- Chrome smoke checks covered desktop and mobile layouts, filtering and reset, keyboard drill-down, sparse and single-day charts, and recovery from an invalid API response. Startup checks covered the documented URL and occupied frontend and API ports.

## Engineering decisions and trade-offs

- The fixed input is small enough to clean once at startup and keep in memory. Changing the source requires a restart.
- The server owns filtering and calculations, so every dashboard section uses the same metrics and coverage rules. The client validates the response before rendering.
- Explicit thresholds make the briefing repeatable and the evidence easy to inspect. The recommendations are rule-based starting points for investigation.

## Known limitations

The source covers one month of daily observations. Seven-day comparisons can miss brief spikes and sustained incidents that affect both windows. The latency views average reported daily p95 values. A combined p95 requires request-level latency distributions.

## Future improvement

Backtest the degradation thresholds on a longer history with labeled incidents to measure false positives and missed detections before adjusting the rules.

## AI-assisted development

Codex assisted with planning, implementation, code review, debugging, and writing and running tests. The project author reviewed the plan, screenshots, and findings and approved the targeted fixes. The screenshots and reported checks come from the running application and its supplied dataset.
