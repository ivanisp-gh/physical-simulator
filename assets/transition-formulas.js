import { R } from './physics.js';
import { processInfo, scientificParts } from './transitions-physics.js';

const variable = name => `<mi>${name}</mi>`;
const operator = sign => `<mo>${sign}</mo>`;
const subscript = (name, index) => `<msub>${variable(name)}<mn>${index}</mn></msub>`;
const row = content => `<mrow>${content}</mrow>`;
const fraction = (top, bottom) => `<mfrac>${row(top)}${row(bottom)}</mfrac>`;
const parentheses = content =>
  '<mo fence="true" stretchy="true" lspace="0" rspace="0">(</mo>' + content +
  '<mo fence="true" stretchy="true" lspace="0" rspace="0">)</mo>';
const math = content => `<math>${content}</math>`;
const product = (...terms) => terms.join(operator('×'));
const difference = (first, second) => parentheses(first + operator('−') + second);
const variableProducts = (...names) => names.map(variable).join(operator('⁢'));
const unit = value => `<mspace width=".23em"></mspace><mtext>${value}</mtext>`;

function number(value) {
  const parts = scientificParts(value);
  if (!parts) return operator('—');
  const coefficient = `<mn>${parts.coefficient.replace('-', '−')}</mn>`;
  if (parts.power === null) return coefficient;
  return coefficient + operator('×') + `<msup><mn>10</mn><mn>${String(parts.power).replace('-', '−')}</mn></msup>`;
}

const measure = (value, units) => number(value) + unit(units);
const pressure = ({ p }) => measure(p * 1000, 'Па');
const volume = ({ v }) => number(v / 1000) + '<mspace width=".23em"></mspace><msup><mtext>м</mtext><mn>3</mn></msup>';
const temperature = ({ t }) => measure(t, 'К');
const amount = n => measure(n, 'моль');
const joules = value => measure(value, 'Дж');
const gasConstant = `<mn>${R.toFixed(5).replace('.', ',')}</mn>` + unit('Дж/(моль·К)');
const a = variable('A');
const u = '<mi>Δ</mi><mi>U</mi>';
const q = variable('Q');
const equation = (left, right) => left + operator('=') + right;
const sum = (first, second) => first + operator('+') + second;
const cvSymbol = '<msub><mi>C</mi><mi>V</mi></msub>';
const thermalDifference = difference(subscript('T', 2), subscript('T', 1));
const log = (top, bottom) => '<mi mathvariant="normal">ln</mi>' + parentheses(fraction(top, bottom));
const workIntegral = a + operator('=') +
  `<msubsup><mo>∫</mo>${subscript('V', 1)}${subscript('V', 2)}</msubsup>` +
  variable('p') + '<mi mathvariant="normal">d</mi>' + variable('V');

// Keep each factor together while allowing long products and sums to wrap between factors.
const terms = (sign, factors) => factors.map((factor, index) =>
  `<span class="formula-term">${math((index ? operator(sign) : '') + factor)}</span>`).join('');

function calculation({ label, symbolic, result, detail, note }) {
  return `<section class="calculation">
    <div class="calculation-formula">
      <h4>${label}</h4>
      <div class="formula-math">${math(symbolic)}</div>
    </div>
    <div class="calculation-detail">
      ${detail ? `<div class="substitution-label">Подстановка в СИ</div><div class="formula-terms">${detail}</div>` : ''}
      ${note ? `<p class="formula-explanation">${note}</p>` : ''}
    </div>
    <div class="calculation-result${result === null ? ' unavailable' : ''}">
      <span class="result-label">Результат</span>
      ${result === null ? '<span>Не определён</span>' : math(result)}
    </div>
  </section>`;
}

function workCalculation({ from, to, type, constant, work }, n) {
  const item = { label: 'Работа газа', result: work === null ? null : joules(work) };
  switch (type) {
    case 'isobaric':
      return calculation({
        ...item,
        symbolic: equation(a, product(variable('p'), difference(subscript('V', 2), subscript('V', 1)))),
        detail: terms('×', [parentheses(pressure({ p: constant })), difference(volume(to), volume(from))]),
        note: 'При постоянном давлении работу определяет изменение объёма.',
      });
    case 'isochoric':
      return calculation({
        ...item,
        symbolic: equation(a, number(0)),
        detail: terms('', [equation(equation(subscript('V', 1), subscript('V', 2)), volume({ v: constant }))]),
        note: 'Объём постоянен, поэтому работа равна нулю.',
      });
    case 'isothermal':
      return calculation({
        ...item,
        symbolic: equation(a, product(variableProducts('n', 'R', 'T'), log(subscript('V', 2), subscript('V', 1)))),
        detail: terms('×', [parentheses(amount(n)), parentheses(gasConstant), parentheses(temperature({ t: constant })), log(volume(to), volume(from))]),
        note: 'При постоянной температуре работа зависит от отношения конечного объёма к начальному.',
      });
    case 'same':
      return calculation({
        ...item,
        symbolic: equation(a, number(0)),
        note: 'В этой модели участок между одинаковыми состояниями имеет нулевую длину.',
      });
    default:
      return calculation({
        ...item,
        symbolic: workIntegral,
        note: 'Для расчёта работы нужна зависимость давления от объёма вдоль всего пути.',
      });
  }
}

function internalCalculation({ from, to, deltaU, type, constant }, n, cv) {
  const item = {
    label: 'Изменение внутренней энергии',
    symbolic: equation(u, variable('n') + operator('⁢') + cvSymbol + operator('⁢') + thermalDifference),
    result: deltaU === null ? null : joules(deltaU),
  };
  if (type === 'same' || type === 'isothermal') {
    return calculation({
      ...item,
      detail: terms('', [equation(equation(subscript('T', 1), subscript('T', 2)), temperature({ t: constant ?? from.t }))]),
      note: 'Температура одинакова в начале и конце, поэтому ΔU = 0.',
    });
  }
  return calculation({
    ...item,
    detail: cv === null ? '' : terms('×', [
      parentheses(amount(n)), parentheses(measure(cv, 'Дж/(моль·К)')), difference(temperature(to), temperature(from)),
    ]),
    note: cv === null ? 'Задайте молярную теплоёмкость Cᵥ, чтобы вычислить ΔU.'
      : 'Для идеального газа с постоянной теплоёмкостью ΔU определяется изменением температуры.',
  });
}

function heatCalculation({ work, deltaU, heat }) {
  const positive = heat > 0;
  return calculation({
    label: 'Количество теплоты',
    symbolic: equation(q, sum(u, a)),
    result: heat === null ? null : joules(heat),
    detail: heat === null ? '' : terms('+', [parentheses(joules(deltaU)), parentheses(joules(work))]),
    note: heat === null ? 'Для вычисления Q нужны изменение внутренней энергии и работа газа.'
      : heat === 0 ? 'Суммарный теплообмен равен нулю.'
        : positive ? 'Положительное значение соответствует подводу тепла к газу.'
          : 'Отрицательное значение соответствует отводу тепла от газа.',
  });
}

function totalCalculations({ totals, steps }) {
  return [
    ['Работа газа', 'work', a],
    ['Изменение внутренней энергии', 'deltaU', u],
    ['Количество теплоты', 'heat', q],
  ].map(([label, key, symbol]) => calculation({
    label,
    symbolic: equation(symbol, '<mo>∑</mo>' + `<msub>${row(symbol)}<mi>i</mi></msub>`),
    result: totals[key] === null ? null : joules(totals[key]),
    detail: totals[key] === null ? '' : terms('+', steps.map(step => parentheses(joules(step[key])))),
    note: totals[key] === null ? 'Значение требуется для каждого участка маршрута.' : '',
  })).join('');
}

export function transitionFormulas(route, n, cv) {
  const formulas = route.steps.map(step => `<article class="formula-card" style="--process-color:${processInfo[step.type].color}">
    <header class="formula-card-heading">
      <span class="formula-leg">${step.from.number} → ${step.to.number}</span>
      <h3>${processInfo[step.type].label}</h3>
    </header>
    ${workCalculation(step, n)}
    ${internalCalculation(step, n, cv)}
    ${heatCalculation(step)}
  </article>`);
  if (route.steps.length > 1) {
    formulas.push(`<article class="formula-card formula-total">
      <header class="formula-card-heading"><h3>Итого по маршруту</h3></header>
      ${totalCalculations(route)}
    </article>`);
  }
  return formulas.join('');
}

export function stateFormula(state, n) {
  const nR = product(amount(n), gasConstant);
  const items = {
    p: {
      symbolic: fraction(variableProducts('n', 'R', 'T'), variable('V')),
      detail: fraction(product(nR, temperature(state)), volume(state)),
      result: pressure(state),
    },
    v: {
      symbolic: fraction(variableProducts('n', 'R', 'T'), variable('p')),
      detail: fraction(product(nR, temperature(state)), pressure(state)),
      result: volume(state),
    },
    t: {
      symbolic: fraction(variableProducts('p', 'V'), variableProducts('n', 'R')),
      detail: fraction(product(pressure(state), volume(state)), nR),
      result: temperature(state),
    },
  };
  const entry = items[state.derived];
  const symbol = variable(state.derived === 'p' ? 'p' : state.derived.toUpperCase());
  return calculation({
    label: `Состояние ${state.number}`,
    symbolic: equation(symbol, entry.symbolic),
    detail: terms('', [entry.detail]),
    result: entry.result,
  });
}
