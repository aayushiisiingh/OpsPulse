# OpsPulse — Service Operations Intelligence Dashboard

OpsPulse gives an operations lead a morning view of traffic, errors, operating cost, and services that need investigation.

## Run locally

Use Node.js 22.12 or newer and npm. From the repository root:

```sh
npm ci
npm run dev
```

Open [the dashboard](http://localhost:5173). Vite serves React and proxies API requests to Express on port 3001. The server loads the dataset once at launch. Restart the process after editing backend code or replacing the input.

```sh
npm test       # Run Vitest
npm run build  # Check types and build the client and server
npm start      # Serve the built application on http://127.0.0.1:3001
```

## Architecture and data

Express reads [the original dataset](data/service-usage.json), validates and cleans it in memory, and serves two REST endpoints. `GET /api/metadata` returns canonical services and available dates. `GET /api/dashboard?service=search&from=2026-10-01&to=2026-10-30` returns KPIs, coverage, daily trends, service summaries, the end-date briefing, and a dataset-wide quality report. Service and inclusive dates are optional. Invalid filters receive HTTP 400. React uses the same response for all sections and filters the service-picker options locally as the user types.

- **241 raw records → 239 accepted service-days** across eight services and 30 days. One exact October 12 duplicate was removed and one observation was quarantined. Coverage is **239 of 240 expected service-days**.
- Accepted names are trimmed and lowercased. Equivalent normalized rows collapse, and conflicting rows on the same date, service, and region are quarantined. The October 19 `Payments-API` row in `ap-south-1` is an explicit source-specific exception. It conflicts with the lowercase row on the same day and region, and its intended service cannot be verified. The lowercase row stays eligible and the gap for `web-gateway` on October 19 remains visible.
- Both missing latency values stay null. The October 9 `search` row still contributes traffic, errors, and latency. Its **−$130.28** is excluded from valid cost because the source cannot distinguish a credit from an error. Genuine performance spikes remain in the data.
- Requests and errors are summed. Weighted error rate is total errors divided by total requests. Valid cost sums nonnegative entries in cents. Latency views show arithmetic means of available reported daily p95 values. Request-level latency distributions would be needed to compute a combined p95.

## Degradation rules

Compare the seven calendar days ending on the selected end date with the preceding seven. Both windows use the selected service scope and can include dates before the reporting start. Evaluate each signal only when both windows have at least five valid days for that metric. Error-rate days count when they have positive traffic. Latency days count when they have a reported value.

| Signal | Required increase over the preceding seven days |
|---|---|
| Weighted error rate | At least 50% relative **and** 0.50 percentage points absolute |
| Average daily p95 | At least 30% relative **and** 100 ms absolute |

With a zero baseline, use the absolute threshold and omit relative change. Services with both signals rank first, then by their largest absolute increase relative to its configured threshold. Each signal includes an investigation action. Weekly averages can hide brief spikes, and a sustained incident can eventually affect both weeks. The rules identify changes for investigation, with no incident diagnosis.

The trend chart shades the portion of the recent seven-day window visible in the selected date range. The comparison table uses the same briefing results: **Degrading** means a threshold was reached, **Insufficient history** means at least one signal could not be evaluated and no alert was raised, and **No alert** means both signals were evaluated and stayed below threshold.

## Verified dataset result

The full range returns **44,229,319 requests**, a **0.38% weighted error rate** from 167,518 errors, and **$16,713.25 valid cost**. For October 24–30 versus October 17–23, `search` is flagged on both signals. Weighted error rate rose from **0.84% to 2.70%**, and average daily p95 rose from **330.9 ms to 1,058.7 ms**. The alert logic applies the same rules to every service.

**Future improvement.** Backtest thresholds against a longer history with known incident dates to measure missed detections and false alerts.
