// load-tests/api.k6.js
//
// A minimal k6 load test: BenchTime under its expected traffic.
//
// It targets /api/health/db because it's the one unauthenticated endpoint that
// actually queries the database. Every other data endpoint needs a login, and
// registering test users would put junk accounts in the database that staging
// shares with production.
//
// The target comes from BASE_URL, so the same script runs against staging or a
// local Docker Compose stack without editing the file.

import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export const options = {
  vus: 20,          // 20 virtual users...
  duration: '30s',  // ...for 30 seconds: expected traffic for a small project,
                    // not a stress test looking for the breaking point.
  thresholds: {
    http_req_duration: ['p(95)<500'], // fail the run if P95 latency > 500ms
  },
};

export function setup() {
  // Wake a sleeping free Render instance before the timed run starts, so
  // cold-start latency doesn't pollute the P95. The long timeout covers
  // Render's roughly one-minute spin-up.
  http.get(`${BASE_URL}/api/health`, { timeout: '120s' });
}

export default function () {
  const res = http.get(`${BASE_URL}/api/health/db`);
  check(res, { 'status is 200': (r) => r.status === 200 });
  sleep(1); // think time: a real user pauses between page loads
}
