import { R } from './physics.js';

export const quantities = {
  p: { symbol: 'p', label: 'Давление', unit: 'кПа' },
  v: { symbol: 'V', label: 'Объём', unit: 'л' },
  t: { symbol: 'T', label: 'Температура', unit: 'К' },
};

export const processInfo = {
  isobaric: { label: 'Изобарный', color: '#78eaff' },
  isochoric: { label: 'Изохорный', color: '#c4a4ff' },
  isothermal: { label: 'Изотермический', color: '#91ffc7' },
  same: { label: 'То же состояние', color: '#cbd8e9' },
  unknown: { label: 'Тип не определён', color: '#ffcb8f' },
};

export function resolveState(values, derived, n) {
  const state = { ...values };
  if (derived === 'p') state.p = n * R * state.t / state.v;
  if (derived === 'v') state.v = n * R * state.t / state.p;
  if (derived === 't') state.t = (state.p / n) * state.v / R;
  return Object.keys(quantities).every(key => Number.isFinite(state[key]) && state[key] > 0) ? state : null;
}

function equal(a, b) {
  return Math.abs(a - b) <= 1e-9 * Math.max(Math.abs(a), Math.abs(b));
}

const stateFormatter = new Intl.NumberFormat('ru', { useGrouping: false, maximumFractionDigits: 2 });

export function formatStateValue(value) {
  return value < 1 || value >= 1e8
    ? value.toExponential(3).replace('.', ',') : stateFormatter.format(value);
}

function commonValue(from, to, key) {
  const a = from[key];
  const b = to[key];
  if (equal(a, b)) return a;
  const shown = value => Number(formatStateValue(value).replace(',', '.'));
  // A number copied from a rounded field can represent the more precise value.
  if ((from.derived === key || to.roundedInputs?.includes(key)) && shown(a) === b) return a;
  if ((to.derived === key || from.roundedInputs?.includes(key)) && shown(b) === a) return b;
  return null;
}

const constantKeys = { isobaric: 'p', isochoric: 'v', isothermal: 't' };

function classify(from, to) {
  const common = Object.fromEntries(Object.keys(quantities).map(key => [key, commonValue(from, to, key)]));
  if (Object.values(common).every(value => value !== null)) return 'same';
  return Object.keys(constantKeys).find(type => common[constantKeys[type]] !== null) ?? 'unknown';
}

const interpolate = (a, b, fraction) => a + (b - a) * fraction;

export function describeTransition(from, to, n, cv, type = classify(from, to)) {
  const key = constantKeys[type];
  const constant = key ? commonValue(from, to, key) ?? from[key] : null;
  const approximate = type === 'same' ? Object.keys(quantities).some(name => !equal(from[name], to[name]))
    : Boolean(key && !equal(from[key], to[key]));
  const internal = type === 'same' || type === 'isothermal' ? 0
    : cv === null ? null : n * cv * (to.t - from.t);
  const deltaU = Number.isFinite(internal) ? internal : null;
  let work = null;
  switch (type) {
    case 'isobaric':
      work = constant * (to.v - from.v);
      break;
    case 'isochoric':
    case 'same':
      work = 0;
      break;
    case 'isothermal':
      work = n * R * constant * (Math.log(to.v) - Math.log(from.v));
      break;
  }
  if (!Number.isFinite(work)) work = null;
  const sum = work === null || deltaU === null ? null : deltaU + work;
  const heat = Number.isFinite(sum) ? sum : null;
  return { from, to, type, constant, approximate, work, deltaU, heat };
}

export function stateAlong({ from, to, type, constant }, fraction, n) {
  if (fraction <= 0 || type === 'same') return from;
  if (fraction >= 1) return to;
  if (type === 'isochoric') {
    return resolveState({ v: constant, t: interpolate(from.t, to.t, fraction) }, 'p', n);
  }
  const v = interpolate(from.v, to.v, fraction);
  if (type === 'isobaric') return resolveState({ p: constant, v }, 't', n);
  if (type === 'isothermal') return resolveState({ t: constant, v }, 'p', n);
  return null;
}

export function makeRoute(states, start, end, direct, n, cv) {
  const indices = start <= end
    ? states.slice(start, end + 1)
    : states.slice(end, start + 1).reverse();
  const nodes = direct && start !== end ? [states[start], states[end]] : indices;
  const steps = nodes.length === 1
    ? [describeTransition(nodes[0], nodes[0], n, cv)]
    : nodes.slice(1).map((node, index) => describeTransition(nodes[index], node, n, cv));
  const totals = Object.fromEntries(['work', 'deltaU', 'heat'].map(key => [
    key,
    steps.some(step => step[key] === null)
      ? null
      : steps.reduce((sum, step) => sum + step[key], 0),
  ]));
  return { nodes, steps, totals };
}

const decimalFormatter = new Intl.NumberFormat('ru', { maximumFractionDigits: 2 });
const exponentGlyphs = '⁰¹²³⁴⁵⁶⁷⁸⁹';

export function scientificParts(value) {
  if (value === null || !Number.isFinite(value)) return null;
  if (value === 0 || (Math.abs(value) >= 1 && Math.abs(value) < 1000)) {
    return { coefficient: decimalFormatter.format(value === 0 ? 0 : value), power: null };
  }
  const [mantissa, exponent] = value.toExponential(2).split('e');
  return { coefficient: decimalFormatter.format(Number(mantissa)), power: Number(exponent) };
}

export function scientific(value) {
  const parts = scientificParts(value);
  if (!parts) return '—';
  if (parts.power === null) return parts.coefficient;
  const power = String(parts.power).replace('-', '⁻').replace(/[0-9]/g, digit => exponentGlyphs[Number(digit)]);
  return `${parts.coefficient} × 10${power}`;
}
