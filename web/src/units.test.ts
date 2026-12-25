import assert from 'node:assert/strict';
import test from 'node:test';
import { calendar, clock, km, longDay, monthFrom, pace, readClock, readKm, shortDay, today } from './units.ts';

test('times are written and read the same way', () => {
  for (const [seconds, text] of [[59, '0:59'], [1530, '25:30'], [3600, '1:00:00'], [28702, '7:58:22']] as const) {
    assert.equal(clock(seconds), text);
    assert.equal(readClock(text), seconds);
  }
  assert.equal(readClock(' 90:00 '), 5400);
  for (const wrong of ['', '25', '25:3', '25:60', '1:60:00', '0:00', 'x:10', '25.30']) assert.equal(readClock(wrong), null, wrong);
});

test('distances keep every metre', () => {
  assert.deepEqual([5000, 7500, 21097, 50].map(km), ['5', '7.5', '21.097', '0.05']);
  assert.deepEqual(['5', '7.5', '7,5', '21.097', '0.05'].map(readKm), [5000, 7500, 7500, 21097, 50]);
  for (const wrong of ['', '0', '-5', '5.', '5.0001', '5km', '1e3']) assert.equal(readKm(wrong), null, wrong);
});

test('pace is for one kilometre', () => assert.equal(pace(5000, 1530), '5:06'));

test('a day stays the day it is, in every time zone', () => {
  assert.equal(shortDay('2026-12-23'), 'Wed 23 Dec');
  assert.equal(longDay('2026-12-25'), 'Friday 25 December');
  assert.equal(today(new Date(2026, 11, 3, 0, 30)), '2026-12-03');
});

test('a month in weeks from Monday', () => {
  const december = calendar('2026-12');
  assert.equal(december.length, 35);
  assert.deepEqual([december[0], december[1], december[31], december[32]], [null, '2026-12-01', '2026-12-31', null]);
  assert.deepEqual([monthFrom('2026-12', 1), monthFrom('2026-01', -1)], ['2027-01', '2025-12']);
});
