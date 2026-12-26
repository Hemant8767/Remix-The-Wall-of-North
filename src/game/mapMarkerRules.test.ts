import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_CUSTOM_STAMPS,
  WAYPOINT_ARRIVAL_RADIUS,
  bearingToCardinal,
  computeCompassBearing,
  computeHeadingDegrees,
  hasArrivedAtWaypoint,
  normalizeRelativeAngle,
  sanitizeMapStamps,
  sanitizeMapWaypoint,
} from './mapMarkerRules';

test('hasArrivedAtWaypoint respects default arrival radius', () => {
  const wp = { x: 100, z: -50 };
  assert.equal(hasArrivedAtWaypoint(100, -50, null), false);
  assert.equal(hasArrivedAtWaypoint(100, -50, wp), true);
  assert.equal(hasArrivedAtWaypoint(100 + WAYPOINT_ARRIVAL_RADIUS - 0.1, -50, wp), true);
  assert.equal(hasArrivedAtWaypoint(100 + WAYPOINT_ARRIVAL_RADIUS + 0.5, -50, wp), false);
});

test('computeCompassBearing matches North-up world axes', () => {
  const n = computeCompassBearing(0, 0, 0, -40);
  assert.equal(Math.round(n.deg), 0);
  assert.equal(n.cardinal, 'N');
  assert.equal(Math.round(n.distance), 40);

  const e = computeCompassBearing(0, 0, 30, 0);
  assert.equal(Math.round(e.deg), 90);
  assert.equal(e.cardinal, 'E');

  const s = computeCompassBearing(0, 0, 0, 25);
  assert.equal(Math.round(s.deg), 180);
  assert.equal(s.cardinal, 'S');

  const w = computeCompassBearing(0, 0, -50, 0);
  assert.equal(Math.round(w.deg), 270);
  assert.equal(w.cardinal, 'W');

  assert.equal(bearingToCardinal(359), 'N');
  assert.equal(bearingToCardinal(46), 'NE');
  assert.equal(bearingToCardinal(225), 'SW');
});

test('computeHeadingDegrees aligns with engine yaw forward=(sin,cos)', () => {
  assert.equal(Math.round(computeHeadingDegrees(Math.PI)) % 360, 0); // North (-Z)
  assert.equal(Math.round(computeHeadingDegrees(Math.PI / 2)) % 360, 90); // East (+X)
  assert.equal(Math.round(computeHeadingDegrees(0)) % 360, 180); // South (+Z)
  assert.equal(Math.round(computeHeadingDegrees(-Math.PI / 2)) % 360, 270); // West (-X)
});

test('normalizeRelativeAngle wraps cleanly across 0/360 seam', () => {
  assert.equal(normalizeRelativeAngle(10, 350), 20);
  assert.equal(normalizeRelativeAngle(350, 10), -20);
  assert.equal(normalizeRelativeAngle(180, 0), 180);
  assert.equal(normalizeRelativeAngle(0, 180), 180);
  assert.equal(normalizeRelativeAngle(90, 90), 0);
});

test('sanitizeMapWaypoint validates coordinates and trims labels', () => {
  assert.equal(sanitizeMapWaypoint(null), null);
  assert.equal(sanitizeMapWaypoint({ x: NaN, z: 10 }), null);
  assert.equal(sanitizeMapWaypoint({ x: '5', z: 10 }), null);

  const wp = sanitizeMapWaypoint({ x: 12.34, z: -98.76, label: '  Fortress Gate  ' });
  assert.deepEqual(wp, { x: 12.3, z: -98.8, label: 'Fortress Gate' });
});

test('sanitizeMapStamps filters malformed entries and enforces MAX_CUSTOM_STAMPS', () => {
  const input = [
    null,
    { id: '', kind: 'danger', x: 0, z: 0 },
    { id: 'bad-kind', kind: 'laser', x: 0, z: 0 },
    { id: 'bad-num', kind: 'mine', x: Infinity, z: 0 },
    { id: 'ok-1', kind: 'danger', x: 10.26, z: -5.44, label: 'Boss Camp', createdAt: 1234 },
  ];
  const cleaned = sanitizeMapStamps(input);
  assert.equal(cleaned.length, 1);
  assert.deepEqual(cleaned[0], {
    id: 'ok-1',
    kind: 'danger',
    x: 10.3,
    z: -5.4,
    label: 'Boss Camp',
    createdAt: 1234,
  });

  const many = Array.from({ length: MAX_CUSTOM_STAMPS + 12 }, (_, i) => ({
    id: `s-${i}`,
    kind: 'star',
    x: i,
    z: -i,
    createdAt: i,
  }));
  assert.equal(sanitizeMapStamps(many).length, MAX_CUSTOM_STAMPS);
});
