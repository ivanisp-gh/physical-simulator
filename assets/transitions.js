import { R } from './physics.js';
import { initialView, drawTransitionPlot } from './transition-plot.js';
import { formatStateValue, makeRoute, processInfo, quantities, resolveState, scientific, stateAlong } from './transitions-physics.js';
import { mountFormulaPanel } from './formula-panel.js';

const $ = id => document.getElementById(id);
const fields = Object.keys(quantities);
const modes = { mono: 1.5 * R, di: 2.5 * R };
const states = [
  { id: 1, number: '1', p: '100', v: '25', t: '', derived: 't' },
  { id: 2, number: '2', p: '100', v: '40', t: '', derived: 't' },
  { id: 3, number: '3', p: '70', v: '40', t: '', derived: 't' },
];
const tbody = $('states');
const renderFormulas = mountFormulaPanel($('formulas'));
const chart = $('route-chart');
const fromSelect = $('route-from');
const toSelect = $('route-to');
const axisX = $('axis-x');
const axisY = $('axis-y');
const play = $('play-route');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let sequence = states.length;
let knownStates = new Map();
let numberOfMoles;
let route;
let traces = [];
let marker = null;
let graphMode = '2d';
let view = { ...initialView };
let frame = 0;
let dragging = null;

function addOptions(select, options, value) {
  select.replaceChildren(...options.map(([key, text]) => new Option(text, key)));
  select.value = String(value);
}

const axisOptions = fields.map(key => {
  const { symbol, unit } = quantities[key];
  return [key, `${symbol}, ${unit}`];
});
addOptions(axisX, axisOptions, 'v');
addOptions(axisY, axisOptions, 'p');

function parse(text) {
  const decimal = text.trim().replace(',', '.');
  if (!/^\+?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(decimal)) return NaN;
  const number = Number(decimal);
  return Number.isFinite(number) && number > 0 ? number : NaN;
}

function markInvalid(input, invalid) {
  if (invalid) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
}

function readMarked(input) {
  const value = parse(input.value);
  markInvalid(input, !Number.isFinite(value));
  return value;
}

function stateNumber(raw) {
  const number = Number(raw);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
}

function refreshRouteOptions(preferredEnd = toSelect.value) {
  const previousStart = Number(fromSelect.value);
  const previousEnd = Number(preferredEnd);
  const options = states.map(state => [state.id, stateNumber(state.number) ?? '—']);
  const start = states.some(state => state.id === previousStart) ? previousStart : states[0].id;
  const end = states.some(state => state.id === previousEnd) ? previousEnd : states.at(-1).id;
  addOptions(fromSelect, options, start);
  addOptions(toSelect, options, end);
}

function showRowInputs(row, draft) {
  for (const key of fields) {
    const input = row.querySelector(`[name="${key}"]`);
    input.readOnly = key === draft.derived;
    input.title = input.readOnly ? 'Рассчитано по уравнению pV = nRT' : '';
    input.value = draft[key];
  }
}

function renderRows() {
  tbody.innerHTML = states.map(draft => `<tr data-id="${draft.id}">
    <td><input name="number" type="number" min="1" step="1" aria-label="Номер состояния в строке ${draft.id}"></td>
    ${fields.map(key => `<td><input name="${key}" type="text" inputmode="decimal" aria-label="${quantities[key].label}, ${quantities[key].unit}, строка ${draft.id}"></td>`).join('')}
    <td><select name="derived" aria-label="Вычисляемый параметр в строке ${draft.id}">
      ${fields.map(key => `<option value="${key}">${quantities[key].symbol}</option>`).join('')}
    </select></td>
    <td><button class="secondary state-remove" type="button" aria-label="Удалить строку ${draft.id}" ${states.length <= 2 ? 'disabled' : ''}>×</button></td>
  </tr>`).join('');
  states.forEach((draft, index) => {
    const row = tbody.rows[index];
    row.querySelector('[name="number"]').value = draft.number;
    row.querySelector('[name="derived"]').value = draft.derived;
    showRowInputs(row, draft);
  });
}

function collectStates(n) {
  const count = new Map();
  for (const draft of states) {
    const number = stateNumber(draft.number);
    count.set(number, (count.get(number) || 0) + 1);
  }
  knownStates = new Map();
  let badNumber = false;
  let badValue = false;
  states.forEach((draft, index) => {
    const row = tbody.rows[index];
    const number = stateNumber(draft.number);
    const validNumber = number !== null && count.get(number) === 1;
    markInvalid(row.querySelector('[name="number"]'), !validNumber);
    if (!validNumber) badNumber = true;

    const given = {};
    for (const key of fields) {
      if (key !== draft.derived) given[key] = readMarked(row.querySelector(`[name="${key}"]`));
    }
    const value = Object.values(given).every(Number.isFinite) && Number.isFinite(n)
      ? resolveState(given, draft.derived, n) : null;
    const calculated = row.querySelector(`[name="${draft.derived}"]`);
    calculated.removeAttribute('aria-invalid');
    calculated.value = value ? formatStateValue(value[draft.derived]) : '';
    if (!value) {
      badValue = true;
      return;
    }
    const roundedInputs = fields.filter(key => key !== draft.derived && /^\+?\d*[,.]\d{1,2}$/.test(draft[key].trim()));
    knownStates.set(draft.id, { number, derived: draft.derived, roundedInputs, ...value });
  });
  return { badNumber, badValue };
}

function refreshPlot() {
  drawTransitionPlot(chart, {
    nodes: route?.nodes ?? [], traces, mode: graphMode,
    x: axisX.value, y: axisY.value, view, marker,
  });
}

function stopAnimation() {
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  marker = null;
  $('route-current').hidden = true;
  play.textContent = '▶ Воспроизвести переход';
}

function renderEnergy(cv) {
  const display = value => value === null ? '—' : `${scientific(value)} Дж`;
  $('route-path').textContent = route ? route.nodes.map(node => node.number).join(' → ') : '—';
  $('total-work').textContent = display(route?.totals.work ?? null);
  $('total-delta').textContent = display(route?.totals.deltaU ?? null);
  $('total-heat').textContent = display(route?.totals.heat ?? null);
  $('energy-rows').innerHTML = route
    ? route.steps.map(step => `<tr>
      <th scope="row">${step.from.number} → ${step.to.number}</th>
      <td><span class="dot" style="--gas:${processInfo[step.type].color}"></span>${processInfo[step.type].label}</td>
      <td>${scientific(step.work)}</td><td>${scientific(step.deltaU)}</td><td>${scientific(step.heat)}</td>
    </tr>`).join('')
    : '<tr><td colspan="5">Укажите корректные параметры состояний.</td></tr>';
  renderFormulas(route, numberOfMoles, cv);
}

function canAnimate(step) {
  return step.type !== 'unknown' && step.type !== 'same';
}

function renderGraphState() {
  const notes = [];
  if (!route) notes.push('Введите корректные значения, чтобы построить график.');
  else if (route.steps.some(step => step.type === 'unknown')) {
    notes.push('Пунктир связывает состояния без заданной траектории. Работа и теплота для этих участков не определены.');
    if (route.steps.some(canAnimate)) notes.push('Анимация показывает распознанные участки.');
  } else if (traces.length) {
    notes.push('Стрелки показывают направление перехода.');
  } else {
    notes.push('Параметры на выбранном участке совпадают.');
  }
  if (route?.steps.some(step => step.approximate)) {
    notes.push('Совпадение параметров определено с учётом округления в полях.');
  }
  if (graphMode === '3d') notes.push('Перетащите график или воспользуйтесь стрелками клавиатуры для поворота.');
  $('graph-summary').textContent = notes.join(' ');
  refreshPlot();
}

function render() {
  stopAnimation();
  numberOfMoles = readMarked($('amount'));
  const custom = $('capacity').value === 'custom';
  $('custom-capacity').hidden = !custom;
  const cv = custom ? readMarked($('cv')) || null : modes[$('capacity').value];
  const { badNumber, badValue } = collectStates(numberOfMoles);
  const issues = [];
  if (!Number.isFinite(numberOfMoles)) issues.push('Укажите положительное количество газа.');
  if (badNumber) issues.push('Номера состояний должны быть разными положительными целыми числами.');
  if (badValue && Number.isFinite(numberOfMoles)) issues.push('В каждом состоянии задайте два положительных параметра.');
  if (cv === null) issues.push('Укажите положительную теплоёмкость для расчёта энергии и теплоты.');
  $('state-feedback').textContent = issues.join(' ') || 'Для всех состояний используется одно количество газа.';
  $('state-feedback').classList.toggle('has-issue', issues.length > 0);

  const start = states.findIndex(state => state.id === Number(fromSelect.value));
  const end = states.findIndex(state => state.id === Number(toSelect.value));
  const direct = $('route-mode').value === 'direct';
  route = !badNumber && knownStates.size === states.length
    ? makeRoute(states.map(draft => knownStates.get(draft.id)), start, end, direct, numberOfMoles, cv)
    : null;
  traces = route?.steps.filter(step => step.type !== 'same').map(step => ({
    type: step.type,
    samples: step.type === 'unknown' ? [step.from, step.to]
      : Array.from({ length: 41 }, (_, i) => stateAlong(step, i / 40, numberOfMoles)).filter(Boolean),
  })) ?? [];
  play.disabled = !route?.steps.some(canAnimate);
  renderGraphState();
  renderEnergy(cv);
}

tbody.addEventListener('input', event => {
  if (event.target.tagName !== 'INPUT' || event.target.readOnly) return;
  const draft = states[event.target.closest('tr').sectionRowIndex];
  draft[event.target.name] = event.target.value;
  if (event.target.name === 'number') refreshRouteOptions();
  render();
});

tbody.addEventListener('change', event => {
  if (event.target.name !== 'derived') return;
  const row = event.target.closest('tr');
  const draft = states[row.sectionRowIndex];
  const old = knownStates.get(draft.id)?.[draft.derived];
  if (old !== undefined) draft[draft.derived] = String(Number(old.toPrecision(14)));
  draft.derived = event.target.value;
  showRowInputs(row, draft);
  render();
});

tbody.addEventListener('click', event => {
  if (!event.target.classList.contains('state-remove') || states.length <= 2) return;
  const index = event.target.closest('tr').sectionRowIndex;
  states.splice(index, 1);
  renderRows();
  refreshRouteOptions();
  render();
  tbody.rows[Math.min(index, states.length - 1)].querySelector('[name="number"]').focus();
});

$('add-state').addEventListener('click', () => {
  const used = new Set(states.map(state => stateNumber(state.number)));
  let number = states.length + 1;
  while (used.has(number)) number++;
  const previous = states.at(-1);
  const draft = { ...previous, id: ++sequence, number: String(number) };
  states.push(draft);
  renderRows();
  refreshRouteOptions(draft.id);
  render();
  tbody.rows[states.length - 1].querySelector('[name="number"]').focus();
});

for (const input of [$('amount'), $('cv')]) input.addEventListener('input', render);
for (const select of [$('capacity'), fromSelect, toSelect, $('route-mode')]) select.addEventListener('change', render);
for (const axis of [axisX, axisY]) {
  axis.addEventListener('change', () => {
    const other = axis === axisX ? axisY : axisX;
    if (axis.value === other.value) other.value = fields.find(key => key !== axis.value);
    refreshPlot();
  });
}

function setGraphMode(mode) {
  graphMode = mode;
  $('graph-2d').setAttribute('aria-pressed', String(mode === '2d'));
  $('graph-3d').setAttribute('aria-pressed', String(mode === '3d'));
  $('axis-fields').hidden = mode === '3d';
  $('chart-rotation').hidden = mode === '2d';
  chart.classList.toggle('rotate', mode === '3d');
  renderGraphState();
}
$('graph-2d').addEventListener('click', () => setGraphMode('2d'));
$('graph-3d').addEventListener('click', () => setGraphMode('3d'));
$('reset-view').addEventListener('click', () => {
  view = { ...initialView };
  refreshPlot();
});

function rotate(dx, dy) {
  view.yaw += dx;
  view.pitch = Math.max(.13, Math.min(1.37, view.pitch + dy));
  refreshPlot();
}

chart.addEventListener('pointerdown', event => {
  if (graphMode !== '3d' || event.button !== 0) return;
  dragging = { id: event.pointerId, x: event.clientX, y: event.clientY };
  chart.setPointerCapture(event.pointerId);
});
chart.addEventListener('pointermove', event => {
  if (event.pointerId !== dragging?.id) return;
  rotate((event.clientX - dragging.x) * .012, (event.clientY - dragging.y) * .01);
  dragging.x = event.clientX;
  dragging.y = event.clientY;
});
chart.addEventListener('lostpointercapture', () => { dragging = null; });
chart.addEventListener('keydown', event => {
  if (graphMode !== '3d') return;
  const directions = { ArrowLeft: [-.14, 0], ArrowRight: [.14, 0], ArrowUp: [0, -.12], ArrowDown: [0, .12] };
  if (!Object.hasOwn(directions, event.key)) return;
  event.preventDefault();
  rotate(...directions[event.key]);
});

play.addEventListener('click', () => {
  if (frame) {
    stopAnimation();
    refreshPlot();
    return;
  }
  const steps = route.steps.filter(step => step.type !== 'same');
  const lastKnown = steps.findLast(canAnimate);
  const missingPath = steps.some(step => step.type === 'unknown');
  const readout = $('route-current');
  const elapsedStart = performance.now();

  function paint(now) {
    const progress = reducedMotion.matches ? steps.length : Math.max(0, (now - elapsedStart) / 1100);
    const finished = progress >= steps.length;
    const index = Math.floor(progress);
    const step = finished ? lastKnown : steps[index];
    const fraction = finished ? 1 : progress - index;
    marker = step.type === 'unknown' ? null : stateAlong(step, fraction, numberOfMoles);
    const section = `${step.from.number} → ${step.to.number}`;
    readout.hidden = false;
    if (marker) {
      const values = fields.map(key => `${quantities[key].symbol} = ${scientific(marker[key])} ${quantities[key].unit}`);
      const suffix = finished && missingPath ? ' · Участки без траектории пропущены.' : '';
      readout.textContent = `${section} · ${values.join(' · ')}${suffix}`;
    } else {
      readout.textContent = `${section} · Путь не задан, участок пропущен.`;
    }
    refreshPlot();
    frame = finished ? 0 : requestAnimationFrame(paint);
    play.textContent = frame ? '■ Остановить' : '↻ Повторить переход';
  }
  frame = requestAnimationFrame(paint);
});

new ResizeObserver(refreshPlot).observe(chart);
renderRows();
refreshRouteOptions();
render();
