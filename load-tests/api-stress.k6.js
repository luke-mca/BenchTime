// load-tests/api-stress.k6.js
//
// Same target as api.k6.js, but the fixed 20 virtual users become a ramp that
// climbs well past expected traffic to find the breaking point.
//
// Run it only against STAGING (never production), and only when needed: it
// deliberately pushes the service until it fails, and its traffic counts
// against the free plan's bandwidth. There is no pass/fail threshold. Note the
// VU count where errors appear or latency becomes unacceptable, and record it
// in docs/Quality/STRESS-TEST-RESULTS.md.
//
// No warm-up request: the first 20-VU stage lets a sleeping service start, so
// the results show how it behaves when traffic arrives while it's asleep.

import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export const options = {
  stages: [
    { duration: '30s', target: 20 },  // ramp to the load-test baseline
    { duration: '30s', target: 100 }, // push well past expected traffic
    { duration: '30s', target: 300 }, // keep climbing until something breaks
    { duration: '30s', target: 0 },   // ramp back down
  ],
};

export default function () {
  const res = http.get(`${BASE_URL}/api/health/db`);
  check(res, { 'status is 200': (r) => r.status === 200 });
  sleep(1); // think time: a real user pauses between page loads
}
