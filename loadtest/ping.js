import http from 'k6/http';
import { check } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';

export const options = { vus: 5, duration: '10s' };

export default function () {
  const res = http.get(`${BASE_URL}/api/ping`);
  check(res, { 'status 200': (r) => r.status === 200 });
}
