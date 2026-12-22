import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  cleanRows,
  dashboard,
  summarize,
  type RecordRow,
} from '../lib/metrics.ts';

const raw = JSON.parse(
  readFileSync(new URL('../data/service.json', import.meta.url), 'utf8'),
) as RecordRow[];

test('original dataset: duplicates and conflict are accounted for', () => {
  const d = cleanRows(raw);
  assert.equal(d.quality.duplicates, 1);
  assert.equal(d.quality.conflicts.length, 1);
  assert.equal(d.quality.acceptedRows, 238);
  assert.equal(d.quality.missingLatency, 2);
  assert.equal(d.quality.negativeCosts, 1);
  assert.ok(
    d.quality.missing.some(
      (m) => m.date === '2026-10-19' && m.service === 'web-gateway',
    ),
  );
});

test('weighted aggregate and exact cost', () => {
  const d = dashboard(raw);
  assert.equal(d.totals.requests, 44133921);
  assert.equal(d.totals.errors, 167073);
  assert.equal(d.totals.cost, 16485.99);
  assert.equal(d.totals.errorRate, (167073 / 44133921) * 100);
});

test('filtering, null rate, and date ranges', () => {
  const d = dashboard(raw, { service: 'search' });
  assert.equal(d.rows.length, 30);
  assert.equal(d.totals.requests, 6930654);
  assert.equal(d.totals.errors, 79002);
  assert.ok(d.rows.every((r) => r.service === 'search'));
  assert.equal(
    dashboard(raw, {
      service: 'web-gateway',
      from: '2026-10-19',
      to: '2026-10-19',
    }).totals.errorRate,
    null,
  );
  assert.equal(summarize([]).cost, 0);
});
