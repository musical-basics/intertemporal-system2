# Intertemporal System 2

A Next.js scheduling and task logging system for the 14 weekly versions of Lionel: morning Lionel from 6:00 AM to 2:00 PM and evening Lionel from 4:00 PM to midnight, with nap and sleep windows protected.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Deploy on Vercel

The app works locally with a JSON file in `.data/intertemporal.json`. On Vercel, configure the Upstash Redis integration so API logs persist across serverless invocations:

```bash
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...
```

The storage layer also accepts the older `KV_REST_API_URL` and `KV_REST_API_TOKEN` variable names.

Optional mutation auth:

```bash
INTERTEMPORAL_API_KEY=your-secret
```

When `INTERTEMPORAL_API_KEY` is set, send either `Authorization: Bearer your-secret` or `x-api-key: your-secret` for `POST` and `DELETE` requests.

## Agent API

### Current block

```bash
curl "https://your-domain.com/api/blocks/current"
```

### All blocks for a week

```bash
curl "https://your-domain.com/api/blocks?weekStart=2026-06-01"
```

### Log completed work

```bash
curl -X POST "https://your-domain.com/api/logs" \
  -H "content-type: application/json" \
  -H "authorization: Bearer $INTERTEMPORAL_API_KEY" \
  -d '{
    "title": "Cleaned the car",
    "durationMinutes": 10,
    "occurredAt": "2026-06-01T17:30:00-04:00",
    "source": "agent"
  }'
```

The API resolves the `occurredAt` timestamp into the correct Lionel block, such as `Monday Evening Lionel`.

### Weekly report

```bash
curl "https://your-domain.com/api/report?weekStart=2026-06-01"
```

### Schedule check

```bash
curl -X POST "https://your-domain.com/api/schedule/check" \
  -H "content-type: application/json" \
  -d '{
    "startAt": "2026-06-02T17:00:00-04:00",
    "endAt": "2026-06-02T18:00:00-04:00"
  }'
```

This returns `schedulable: false` if the proposed event intersects sleep, nap, or a fixed responsibility.
