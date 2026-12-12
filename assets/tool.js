import { drawApparatus } from './apparatus.js';
import { drawPlot } from './plot.js';
import { mountFormulaPanel } from './formula-panel.js';
import { describeTransition } from './transitions-physics.js';
import { equilibrium, evolve, format, gases, gasReadings, height, isothermalHeat, limits, linkedQuantities, mixtureHeatCapacity, processes } from './physics.js';

const kind = document.body.dataset.kind;
const instruments = {
  piston: {
    process: 'isobaric',
    derived: 'v',
    fields: ['diameter', 'pressure', 'temperature'],
    accent: '#68f0fa',
    help: 'Давление постоянно. Температура, объём и высота столба газа меняются вместе.',
  },
  vessel: {
    process: 'isochoric',
    derived: 'p',
    fields: ['temperature'],
    accent: '#c4a4ff',
    help: 'На выбранной изохоре температура и давление меняются вместе.',
  },
  chamber: {
    process: 'isothermal',
    derived: 'v',
    fields: ['pressure', 'temperature'],
    accent: '#91ffc7',
    help: 'Стенка без трения смещается до равновесия, а термостат удерживает газ при заданной температуре. Каждая точка показывает равновесное состояние при медленном изменении давления.',
  },
};
const instrument = instruments[kind];
const process = processes[instrument.process];
const range = limits[process.input];
const piston = kind === 'piston';
const chamber = kind === 'chamber';
const vessel = kind === 'vessel';
const settings = { temperature: 300, pressure: 100, diameter: 40, volume: 25 };
const mixture = [{ id: 0, amount: .5 }, { id: 1, amount: .5 }];
const labels = { temperature: 'Температура', pressure: 'Внешнее давление', diameter: 'Диаметр поршня', volume: 'Объём сосуда' };
const linkedLabels = {
  volume: 'Объём газа',
  height: 'Высота столба газа',
  pressure: 'Давление газа',
  heat: 'Теплота, полученная газом',
};
const linkedUnits = { height: 'см', heat: 'Дж' };
const entryDigits = 2;
const entryFormatter = new Intl.NumberFormat('ru', {
  useGrouping: false,
  minimumFractionDigits: entryDigits,
  maximumFractionDigits: entryDigits,
});
const [mainQuantity, ...extraQuantities] = linkedQuantities[instrument.process].map(control => ({
  ...control,
  id: `drive-${control.key}`,
  label: linkedLabels[control.key],
  unit: limits[control.key]?.unit ?? linkedUnits[control.key],
}));
const activeControls = [
  mainQuantity,
  {
    id: 'drive',
    label: labels[process.input],
    unit: range.unit,
    read: state => state[process.input],
    toInput: (_, value) => value,
  },
  ...extraQuantities,
];
const app = document.querySelector('#app');
const title = app.querySelector('h1').textContent;

function sliderAttributes({ min, max, step }) {
  return `min="${min}" max="${max}" step="${step}"`;
}

function control(key) {
  const bounds = sliderAttributes(limits[key]);
  const slider = key === process.input ? '' : `
    <input type="range" data-setting="${key}" aria-label="${labels[key]}" ${bounds} value="${settings[key]}" ${key === 'volume' ? 'aria-describedby="volume-help"' : ''}>`;
  return `<div class="field">
    <label for="setup-${key}">${labels[key]}</label>
    <span class="number">
      <input type="number" id="setup-${key}" name="${key}" ${bounds} value="${settings[key]}" required>
      <span>${limits[key].unit}</span>
    </span>
    ${slider}
  </div>`;
}

function processSlider({ id, label, unit }) {
  return `<div class="linked-slider">
    <label id="${id}-label" for="${id}-value">${label}</label>
    <span class="number linked-value">
      <input type="text" id="${id}-value" inputmode="decimal" autocomplete="off" spellcheck="false"
        aria-describedby="${id}-unit ${id}-error">
      <span id="${id}-unit">${unit}</span>
    </span>
    <input type="range" id="${id}" step="any" aria-labelledby="${id}-label">
    <p class="entry-error" id="${id}-error" role="status" hidden></p>
  </div>`;
}

app.innerHTML = `
  <div class="tool-heading"><div><span class="mode">ИзоКолба / Установка</span><h1>${title}</h1></div>
    <a class="jump" href="#settings">Настроить опыт ↓</a></div>
  <section id="installation" class="panel installation" aria-labelledby="process-label">
    <div class="process-bar">
      <span class="process-name" id="process-label">${process.name} процесс</span>
      <span class="formula">${process.formula}</span>
    </div>
    <div class="experiment">
      <div class="visualization">
        <div class="stage">
          <canvas id="apparatus" width="460" height="330" aria-hidden="true"></canvas>
          <span class="annotation" id="annotation"></span>
        </div>
        <dl class="readings">
          <div><dt>Давление</dt><dd id="pressure"></dd></div>
          <div><dt>Температура</dt><dd id="temperature"></dd></div>
          <div><dt>Объём</dt><dd id="volume"></dd></div>
        </dl>
      </div>
      <div id="settings" class="settings">
        <h2>Параметры опыта</h2>
        <div class="drive">
          ${activeControls.map(processSlider).join('')}
          <p>${instrument.help}</p>
          ${chamber ? '<p id="heat" class="heat"></p>' : ''}
          <p id="quick-start">Опыт начнётся при первом изменении связанной величины.</p>
        </div>
        <form id="setup">
          ${vessel ? `<div class="volume-control">
            ${control('volume')}
            <p id="volume-help">Изменение объёма выбирает новую изохору при текущей температуре.</p>
          </div>` : ''}
          <fieldset id="setup-fields"><legend>Начальные условия</legend>
            <div class="fields">${instrument.fields.map(control).join('')}</div>
            <details class="mixture-options">
              <summary>Состав смеси</summary>
              <p class="mixture-units">Количество, моль</p>
              <div id="mixture"></div>
              <button class="secondary" id="add" type="button">＋ Добавить газ</button>
            </details>
          </fieldset>
          <div class="actions">
            <button class="primary" id="start" type="submit">Начать процесс</button>
            <button class="secondary" id="reset" type="button" hidden>Вернуться к настройке</button>
            <span id="run-status" role="status" class="visually-hidden"></span>
          </div>
        </form>
      </div>
    </div>
  </section>
  <section id="graph" class="panel graph" aria-labelledby="plot-title">
    <h2 id="plot-title">${process.title}</h2>
    <canvas id="plot" role="img" aria-labelledby="plot-title points"></canvas>
    <p class="points" id="points"></p>
    ${vessel ? '<p class="points" id="comparison" hidden></p>' : ''}
  </section>
  <section class="panel results" aria-labelledby="gas-title">
    <h2 id="gas-title">Параметры газов</h2>
    <div class="table-wrap"><table><thead><tr>
      <th scope="col">Газ</th><th scope="col">Парциальное давление, кПа</th>
      <th scope="col">Среднеквадратичная скорость, м/с</th>
    </tr></thead><tbody id="gas-results"></tbody></table></div>
  </section>
  <div id="formulas"></div>
  <nav class="tool-nav" aria-label="Разделы инструмента">
    <a href="#installation">Установка</a><a href="#graph">График</a><a href="#settings">Параметры</a><a href="#formulas">Формулы</a>
  </nav>`;

const $ = id => document.getElementById(id);
const drive = $('drive');
const renderFormulas = mountFormulaPanel($('formulas'));
const sliders = activeControls.map(control => ({
  ...control,
  input: $(control.id),
  entry: $(`${control.id}-value`),
  error: $(`${control.id}-error`),
}));
const quickStart = $('quick-start');
const setup = $('setup');
const setupFields = $('setup-fields');
const mixtureFields = $('mixture');
const plot = $('plot');
const apparatus = $('apparatus');
const context = apparatus.getContext('2d');
const reads = ['pressure', 'temperature', 'volume'].map(key => [key, $(key)]);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let reference;
let initial;
let state;
let particleColors;
let running = false;
let visible = true;
let frame = 0;
let lastDraw = 0;
let animationTime = 0;

function renderMixture() {
  mixtureFields.innerHTML = mixture.map((gas, index) => `
    <div class="gas-row">
      <span class="dot" style="--gas:${gases[gas.id].color}" aria-hidden="true"></span>
      <select data-row="${index}" aria-label="Газ ${index + 1}">${gases.map((entry, id) =>
        `<option value="${id}" ${id === gas.id ? 'selected' : ''} ${id !== gas.id && mixture.some(other => other.id === id) ? 'disabled' : ''}>${entry.name} · ${entry.symbol}</option>`).join('')}</select>
      <input type="number" data-row="${index}" aria-label="Количество газа ${index + 1}, моль" value="${gas.amount}" min="0.01" max="10" step="0.01" required>
      <button type="button" class="secondary remove" data-row="${index}" aria-label="Удалить газ ${index + 1}" ${mixture.length === 1 ? 'disabled' : ''}>×</button>
      <input type="range" data-row="${index}" aria-label="Количество: ${gases[gas.id].name}, моль" value="${gas.amount}" min="0.01" max="10" step="0.01">
    </div>`).join('');
  $('add').disabled = mixture.length === gases.length;
  updateParticleColors();
}

function updateParticleColors() {
  const total = mixture.reduce((sum, gas) => sum + gas.amount, 0);
  particleColors = mixture.flatMap(gas => Array(Math.max(2, Math.round(gas.amount / total * 36))).fill(gases[gas.id].color));
}

function drawScene(time = 0) {
  const relativeHeight = piston ? height(state) / 22 : 1;
  drawApparatus(context, kind, {
    fill: .19 + .72 * relativeHeight / (.65 + relativeHeight),
    chamberRatio: chamber ? limits.pressure.min / state.pressure : undefined,
    widthScale: (state.diameter - limits.diameter.min) / (limits.diameter.max - limits.diameter.min),
    scale: .59 + .48 * Math.cbrt(state.volume / 100),
    colors: particleColors,
    time,
  });
}

function animate(now) {
  frame = 0;
  if (!visible || document.hidden || reducedMotion.matches) return;
  if (now - lastDraw >= 33) {
    animationTime += Math.min((now - lastDraw) / 1000, .05) * Math.sqrt(state.temperature / 300);
    drawScene(animationTime);
    lastDraw = now;
  }
  frame = requestAnimationFrame(animate);
}

function syncAnimation() {
  const shouldAnimate = visible && !document.hidden && !reducedMotion.matches;
  if (shouldAnimate && !frame) frame = requestAnimationFrame(animate);
  if (!shouldAnimate && frame) {
    cancelAnimationFrame(frame);
    frame = 0;
  }
}

function renderPlot() {
  const comparison = reference && reference.volume !== initial.volume ? reference : undefined;
  drawPlot(plot, initial, state, instrument.process, process, instrument.accent, comparison);
  if (vessel) {
    $('comparison').hidden = !comparison;
    if (comparison) $('comparison').textContent = `Пунктир — исходный объём: ${format(comparison.volume)} л`;
  }
}

function renderProcessControls() {
  const lower = evolve(initial, instrument.process, range.min);
  const upper = evolve(initial, instrument.process, range.max);
  for (const slider of sliders) {
    const a = slider.read(lower, initial);
    const b = slider.read(upper, initial);
    slider.input.min = Math.min(a, b);
    slider.input.max = Math.max(a, b);
    const value = slider.read(state, initial);
    slider.input.value = value;
    const text = `${formatEntry(value)} ${slider.unit}`;
    slider.entry.value = formatEntry(value);
    setEntryError(slider, '');
    slider.input.setAttribute('aria-valuetext', text);
  }
}

function formatEntry(value) {
  return entryFormatter.format(value === 0 ? 0 : value);
}

function setEntryError({ entry, error }, message) {
  if (message) entry.setAttribute('aria-invalid', 'true');
  else entry.removeAttribute('aria-invalid');
  error.textContent = message;
  error.hidden = !message;
}

function renderExperimentFormulas() {
  const snapshot = ({ pressure: p, volume: v, temperature: t }, number) => ({
    p, v, t, number, derived: instrument.derived,
  });
  const from = snapshot(initial, 1);
  const to = snapshot(state, 2);
  const n = initial.n;
  const cv = chamber ? null : mixtureHeatCapacity(mixture, n);
  const step = describeTransition(from, to, n, cv, instrument.process);
  const period = vessel
    ? 'Расчёт от начальной до текущей температуры на выбранной изохоре.'
    : 'Расчёт от начального до текущего состояния опыта.';
  const capacity = chamber ? '' : ` Cᵥ смеси = ${format(cv)} Дж/(моль·К), среднее по молярным долям при постоянных теплоёмкостях компонентов.`;
  const approximation = !chamber && mixture.some(gas => gases[gas.id].symbol === 'CO₂')
    ? ' Для CO₂ используется приближение при 300 К.' : '';
  renderFormulas({ nodes: [from, to], steps: [step] }, n, cv, period + capacity + approximation);
}

function render() {
  renderProcessControls();
  if (chamber) {
    const heat = isothermalHeat(initial, state);
    $('heat').textContent = heat === 0
      ? 'Термостат · теплообмен от начала опыта: 0 Дж'
      : `Термостат · ${heat > 0 ? 'газ получил' : 'газ отдал'} ${format(Math.abs(heat))} Дж от начала опыта`;
  }
  for (const [name, element] of reads) {
    element.textContent = `${format(state[name])} ${limits[name].unit}`;
  }
  $('annotation').textContent = piston
    ? `Высота газа · ${format(height(state))} см`
    : `${chamber ? 'Объём газа' : 'Объём сосуда'} · ${format(state.volume)} л`;
  $('points').textContent = `Начало (${format(initial[process.x])}; ${format(initial[process.y])}) · Сейчас (${format(state[process.x])}; ${format(state[process.y])})`;
  $('gas-results').innerHTML = mixture.map(gas => {
    const { name, symbol, color } = gases[gas.id];
    const result = gasReadings(state, gas);
    return `<tr><th scope="row"><span class="dot" style="--gas:${color}"></span>${name} (${symbol})</th>
      <td>${format(result.pressure)}</td><td>${format(result.speed)}</td></tr>`;
  }).join('');
  drawScene(animationTime);
  renderPlot();
  renderExperimentFormulas();
}

function prepare() {
  initial = equilibrium(kind, settings, mixture);
  state = initial;
  render();
}

function syncField(key, value, source) {
  for (const control of [setup.elements.namedItem(key), setup.querySelector(`[data-setting="${key}"]`)]) {
    if (control && control !== source) control.value = value;
  }
}

setup.addEventListener('input', event => {
  const input = event.target;
  if (!input.matches('input[type="number"], input[type="range"]') || !input.validity.valid) return;
  const value = input.valueAsNumber;
  const key = input.dataset.setting || input.name;
  if (key) {
    settings[key] = value;
    syncField(key, value, input);
    if (vessel && key === 'volume') {
      if (value === state.volume) return;
      reference ??= initial;
      const temperature = state.temperature;
      initial = equilibrium(kind, settings, mixture);
      state = evolve(initial, instrument.process, temperature);
      render();
      return;
    }
  } else {
    reference = undefined;
    mixture[Number(input.dataset.row)].amount = value;
    const pairedType = input.type === 'number' ? 'range' : 'number';
    input.closest('.gas-row').querySelector(`input[type="${pairedType}"]`).value = value;
    updateParticleColors();
  }
  prepare();
});

mixtureFields.addEventListener('change', event => {
  if (event.target.tagName !== 'SELECT') return;
  const index = Number(event.target.dataset.row);
  mixture[index].id = Number(event.target.value);
  renderMixture();
  mixtureFields.querySelectorAll('select')[index].focus();
  prepare();
});

mixtureFields.addEventListener('click', event => {
  if (!event.target.matches('.remove')) return;
  const index = Number(event.target.dataset.row);
  reference = undefined;
  mixture.splice(index, 1);
  renderMixture();
  mixtureFields.querySelectorAll('select')[Math.min(index, mixture.length - 1)].focus();
  prepare();
});

$('add').addEventListener('click', () => {
  const id = gases.findIndex((_, index) => !mixture.some(gas => gas.id === index));
  reference = undefined;
  mixture.push({ id, amount: .5 });
  renderMixture();
  mixtureFields.querySelector('.gas-row:last-child select').focus();
  prepare();
});

setup.addEventListener('invalid', event => {
  const details = event.target.closest('details');
  if (details) details.open = true;
}, true);

function startProcess() {
  running = true;
  setupFields.disabled = true;
  setupFields.hidden = true;
  quickStart.hidden = true;
  $('start').hidden = true;
  $('reset').hidden = false;
  $('run-status').textContent = vessel ? 'Состав и начальная температура зафиксированы' : 'Начальные условия зафиксированы';
  reference = vessel ? initial : undefined;
}

setup.addEventListener('submit', event => {
  event.preventDefault();
  if (running) return;
  startProcess();
  render();
  drive.focus();
});

$('reset').addEventListener('click', () => {
  running = false;
  reference = undefined;
  setupFields.disabled = false;
  setupFields.hidden = false;
  quickStart.hidden = false;
  $('start').hidden = false;
  $('reset').hidden = true;
  $('run-status').textContent = 'Можно изменить начальные условия';
  prepare();
  setupFields.querySelector('input').focus();
});

function applyProcessValue(slider, value) {
  if (!running) {
    if (!setup.reportValidity()) {
      renderProcessControls();
      return;
    }
    startProcess();
  }
  const input = slider.toInput(initial, value);
  const bounded = Math.min(range.max, Math.max(range.min, input));
  state = evolve(initial, instrument.process, bounded);
  render();
}

function commitEntry(slider) {
  const { entry, input, unit } = slider;
  const edited = entry.value.trim();
  if (edited === formatEntry(slider.read(state, initial))) {
    entry.value = edited;
    setEntryError(slider, '');
    return;
  }
  const decimal = edited.replace(',', '.').replace('−', '-');
  const value = Number(decimal);
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(decimal) || !Number.isFinite(value)) {
    setEntryError(slider, 'Введите число.');
    return;
  }
  const min = Number(input.min);
  const max = Number(input.max);
  // A displayed endpoint can be rounded by at most half of the last decimal place.
  const tolerance = .5 * 10 ** -entryDigits;
  if (value < min - tolerance || value > max + tolerance) {
    setEntryError(slider, `Допустимый диапазон: ${formatEntry(min)}–${formatEntry(max)} ${unit}.`);
    return;
  }
  applyProcessValue(slider, Math.min(max, Math.max(min, value)));
}

for (const slider of sliders) {
  slider.input.addEventListener('input', () => applyProcessValue(slider, slider.input.valueAsNumber));
  slider.entry.addEventListener('change', () => commitEntry(slider));
  slider.entry.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commitEntry(slider);
    }
  });
}

renderMixture();
prepare();
new ResizeObserver(renderPlot).observe(plot);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  syncAnimation();
}).observe(apparatus);
document.addEventListener('visibilitychange', syncAnimation);
reducedMotion.addEventListener('change', syncAnimation);
