import { processInfo, scientific } from './transitions-physics.js';

const joules = value => value === null ? '—' : `${scientific(value)} Дж`;
const inPa = state => `${scientific(state.p * 1000)} Па`;
const inCubicMetres = state => `${scientific(state.v / 1000)} м³`;
const inKelvins = state => `${scientific(state.t)} К`;
const amount = n => `${scientific(n)} моль`;
const gasConstant = '8,314462618 Дж/(моль·К)';

function workFormula({ from, to, type, work }, n) {
  switch (type) {
    case 'isobaric':
      return `A = p × (V₂ − V₁) = (${inPa(from)}) × (${inCubicMetres(to)} − ${inCubicMetres(from)}) = ${joules(work)}`;
    case 'isochoric':
      return `A = 0 Дж, поскольку V₁ = V₂ = ${inCubicMetres(from)}.`;
    case 'isothermal':
      return `A = nRT × ln(V₂ / V₁) = (${amount(n)}) × (${gasConstant}) × (${inKelvins(from)}) × ln((${inCubicMetres(to)}) / (${inCubicMetres(from)})) = ${joules(work)}`;
    case 'same':
      return 'A = 0 Дж. Начальное и конечное состояния совпадают.';
    default:
      return 'A зависит от зависимости p(V) вдоль пути. По двум заданным точкам она не определяется.';
  }
}

function internalFormula({ from, to, deltaU, type }, n, cv) {
  if (type === 'same' || type === 'isothermal') {
    return `ΔU = nCᵥ × (T₂ − T₁) = 0 Дж, поскольку T₁ = T₂ = ${inKelvins(from)}.`;
  }
  if (deltaU === null) return 'Для вычисления ΔU задайте молярную теплоёмкость Cᵥ.';
  const capacity = `${scientific(cv)} Дж/(моль·К)`;
  return `ΔU = nCᵥ × (T₂ − T₁) = (${amount(n)}) × (${capacity}) × (${inKelvins(to)} − ${inKelvins(from)}) = ${joules(deltaU)}`;
}

function heatFormula({ work, deltaU, heat }) {
  return heat === null
    ? 'Для вычисления Q = ΔU + A нужны оба слагаемых.'
    : `Q = ΔU + A = (${joules(deltaU)}) + (${joules(work)}) = ${joules(heat)}`;
}

export function transitionFormulas(route, n, cv) {
  const formulas = route.steps.map(step => `<article class="formula-card">
    <h3>${step.from.number} → ${step.to.number} · ${processInfo[step.type].label}</h3>
    <p>${workFormula(step, n)}</p>
    <p>${internalFormula(step, n, cv)}</p>
    <p>${heatFormula(step)}</p>
  </article>`);
  if (route.steps.length > 1) {
    const formulasForTotal = [
      ['A', 'work', 'Работа всего маршрута зависит от всех участков.'],
      ['ΔU', 'deltaU', 'Для расчёта ΔU укажите Cᵥ.'],
      ['Q', 'heat', 'Теплота всего маршрута зависит от всех участков.'],
    ].map(([symbol, key, missing]) => {
      const total = route.totals[key];
      const expression = total === null ? missing
        : `${symbol} = ${route.steps.map(step => `(${joules(step[key])})`).join(' + ')} = ${joules(total)}`;
      return `<p>${expression}</p>`;
    });
    formulas.push(`<article class="formula-card"><h3>Итого по маршруту</h3>${formulasForTotal.join('')}</article>`);
  }
  return formulas.join('');
}

export function stateFormula(state, n) {
  const nR = `(${amount(n)}) × (${gasConstant})`;
  switch (state.derived) {
    case 'p':
      return `p = nRT / V = (${nR} × ${inKelvins(state)}) / (${inCubicMetres(state)}) = ${inPa(state)}`;
    case 'v':
      return `V = nRT / p = (${nR} × ${inKelvins(state)}) / (${inPa(state)}) = ${inCubicMetres(state)}`;
    default:
      return `T = pV / (nR) = ((${inPa(state)}) × (${inCubicMetres(state)})) / (${nR}) = ${inKelvins(state)}`;
  }
}
