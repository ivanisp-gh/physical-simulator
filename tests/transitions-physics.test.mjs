import assert from 'node:assert/strict';
import test from 'node:test';
import { R } from '../assets/physics.js';
import { describeTransition, makeRoute, resolveState, stateAlong } from '../assets/transitions-physics.js';

const n = 1;
const cv = 2.5 * R;
const state = (values, derived, roundedInputs = []) => ({
  ...resolveState(values, derived, n), derived, roundedInputs,
});

test('a rounded temperature copied from the table still defines an isotherm', () => {
  const from = state({ p: 100, v: 25 }, 't');
  const to = state({ p: 200, t: 300.68 }, 'v', ['t']);
  const step = describeTransition(from, to, n, cv);
  assert.equal(step.type, 'isothermal');
  assert.equal(step.approximate, true);
  assert.equal(step.constant, from.t);
  assert.equal(step.deltaU, 0);
  assert.ok(step.work < 0);
  assert.equal(step.heat, step.work);
  assert.equal(stateAlong(step, .5, n).t, from.t);
});

test('manual rounding of a more precise endpoint works in both directions', () => {
  const from = state({ v: 30, t: 108.24511954 }, 'p');
  const to = state({ p: 100, t: 108.25 }, 'v', ['t']);
  const forward = describeTransition(from, to, n, cv);
  const reverse = describeTransition(to, from, n, cv);
  assert.equal(forward.type, 'isothermal');
  assert.equal(reverse.type, 'isothermal');
  assert.equal(forward.constant, reverse.constant);
  assert.equal(forward.work, -reverse.work);
});

test('copying a rounded value into a second representation of the same state creates no work', () => {
  const from = state({ p: 100, v: 25 }, 't');
  // The integer pressure and rounded temperature are the other two inputs.
  const to = state({ p: 100, t: 300.68 }, 'v', ['t']);
  assert.notEqual(from.v, to.v);
  const step = describeTransition(from, to, n, cv);
  assert.equal(step.type, 'same');
  assert.equal(step.work, 0);
  assert.equal(step.deltaU, 0);
  assert.equal(step.heat, 0);
});

test('distinct precise inputs do not define an isotherm just because they round alike', () => {
  const from = state({ p: 100, t: 300.681 }, 'v');
  const to = state({ p: 200, t: 300.683 }, 'v');
  const step = describeTransition(from, to, n, cv);
  assert.equal(step.type, 'unknown');
  assert.equal(step.work, null);
  assert.equal(step.heat, null);
});

test('an undefined section keeps work and heat unknown for the whole route', () => {
  const states = [
    state({ p: 25, v: 25 }, 't'),
    state({ p: 50, v: 25 }, 't'),
    state({ p: 25, v: 2 }, 't'),
  ];
  const route = makeRoute(states, 0, 2, false, n, cv);
  assert.deepEqual(route.steps.map(step => step.type), ['isochoric', 'unknown']);
  assert.equal(route.totals.work, null);
  assert.equal(route.totals.heat, null);
  assert.ok(Number.isFinite(route.totals.deltaU));
  assert.equal(stateAlong(route.steps[1], .5, n), null);
});
