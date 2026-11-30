import { drawApparatus } from './apparatus.js';
import { drawPlot } from './plot.js';
import { equilibrium, evolve, format, gases, gasReadings, height, isothermalHeat, limits, processes } from './physics.js';

const kind = document.body.dataset.kind;
const instruments = {
  piston: {
    process: 'isobaric',
    fields: ['diameter', 'pressure', 'temperature'],
    accent: '#68f0fa',
    help: 'Давление постоянно. При изменении температуры поршень перемещается.',
  },
  vessel: {
    process: 'isochoric',
    fields: ['volume', 'temperature'],
    accent: '#c4a4ff',
    help: 'Объём сосуда постоянен. При изменении температуры меняется давление.',
  },
  chamber: {
    process: 'isothermal',
    fields: ['pressure', 'temperature'],
    accent: '#91ffc7',
    help: 'Ползунок задаёт внешнее давление. Стенка без трения смещается до равновесия, а термостат удерживает газ при заданной температуре. Каждая точка показывает равновесное состояние при медленном изменении давления.',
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
const app = document.querySelector('#app');
const title = app.querySelector('h1').textContent;

function sliderAttributes({ min, max, step }) {
  return `min="${min}" max="${max}" step="${step}"`;
}

function control(key) {
  const bounds = sliderAttributes(limits[key]);
  return `<div class="field">
    <label for="setup-${key}">${labels[key]}</label>
    <span class="number">
      <input type="number" id="setup-${key}" name="${key}" ${bounds} value="${settings[key]}" required>
      <span>${limits[key].unit}</span>
    </span>
    <input type="range" data-setting="${key}" aria-label="${labels[key]}" ${bounds} value="${settings[key]}">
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
    <div class="stage">
      <canvas id="apparatus" width="460" height="330" aria-hidden="true"></canvas>
      <span class="annotation" id="annotation"></span>
    </div>
    <dl class="readings">
      <div><dt>Давление</dt><dd id="pressure"></dd></div>
      <div><dt>Температура</dt><dd id="temperature"></dd></div>
      <div><dt>Объём</dt><dd id="volume"></dd></div>
    </dl>
    <div class="drive">
      <label for="drive" id="drive-label"></label><output id="drive-value" for="drive"></output>
      <input type="range" id="drive" ${sliderAttributes(range)} disabled>
      ${vessel ? `
        <label for="vessel-volume">Объём сосуда</label><output id="vessel-volume-value" for="vessel-volume"></output>
        <input type="range" id="vessel-volume" ${sliderAttributes(limits.volume)} aria-describedby="volume-help">
        <p id="volume-help">Выберите объём для новой изохоры. При перемещении ползунка текущая температура сохраняется.</p>
      ` : ''}
      <p id="process-help"></p>
      ${chamber ? '<p id="heat" class="heat"></p>' : ''}
    </div>
  </section>
  <section id="graph" class="panel graph" aria-labelledby="plot-title">
    <h2 id="plot-title"></h2>
    <canvas id="plot" role="img" aria-labelledby="plot-title points"></canvas>
    <p class="points" id="points"></p>
    ${vessel ? '<p class="points" id="comparison" hidden></p>' : ''}
  </section>
  <section id="settings" class="panel settings" aria-labelledby="settings-title">
    <h2 id="settings-title">Параметры опыта</h2>
    <form id="setup">
      <fieldset id="setup-fields"><legend>Начальные условия</legend>
        <div class="fields">${instrument.fields.map(control).join('')}</div>
        <div class="mixture-head"><h3>Состав смеси</h3><span>Количество, моль</span></div>
        <div id="mixture"></div>
        <button class="secondary" id="add" type="button">＋ Добавить газ</button>
      </fieldset>
      <div class="actions">
        <button class="primary" id="start" type="submit">Начать процесс</button>
        <button class="secondary" id="reset" type="button" hidden>Вернуться к настройке</button>
        <span id="run-status" role="status"></span>
      </div>
    </form>
  </section>
  <section class="panel results" aria-labelledby="gas-title">
    <h2 id="gas-title">Параметры газов</h2>
    <div class="table-wrap"><table><thead><tr>
      <th scope="col">Газ</th><th scope="col">Парциальное давление, кПа</th>
      <th scope="col">Среднеквадратичная скорость, м/с</th>
    </tr></thead><tbody id="gas-results"></tbody></table></div>
  </section>
  <nav class="tool-nav" aria-label="Разделы инструмента">
    <a href="#installation">Установка</a><a href="#graph">График</a><a href="#settings">Параметры</a>
  </nav>`;

const $ = id => document.getElementById(id);
const drive = $('drive');
const vesselVolume = $('vessel-volume');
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

function render() {
  $('plot-title').textContent = process.title;
  drive.value = state[process.input];
  $('drive-label').textContent = labels[process.input];
  $('drive-value').textContent = `${format(state[process.input])} ${range.unit}`;
  $('process-help').textContent = running
    ? instrument.help
    : 'Задайте начальные условия и нажмите «Начать процесс».';
  if (vessel) {
    vesselVolume.value = state.volume;
    $('vessel-volume-value').textContent = `${format(state.volume)} л`;
  }
  if (chamber) {
    const heat = isothermalHeat(initial, state);
    $('heat').textContent = heat === 0
      ? 'Термостат · теплообмен от начала опыта: 0 Дж'
      : `Термостат · ${heat > 0 ? 'газ получил' : 'газ отдал'} ${format(Math.abs(heat))} Дж от начала опыта`;
  }
  for (const [name, element] of reads) {
    element.textContent = `${format(state[name], state[name] < 1 ? 2 : 1)} ${limits[name].unit}`;
  }
  $('annotation').textContent = piston
    ? `Высота газа · ${format(height(state), 2)} см`
    : `${chamber ? 'Объём газа' : 'Объём сосуда'} · ${format(state.volume, state.volume < 1 ? 2 : 1)} л`;
  $('points').textContent = `Начало (${format(initial[process.x], 2)}; ${format(initial[process.y], 2)}) · Сейчас (${format(state[process.x], 2)}; ${format(state[process.y], 2)})`;
  $('gas-results').innerHTML = mixture.map(gas => {
    const { name, symbol, color } = gases[gas.id];
    const result = gasReadings(state, gas);
    return `<tr><th scope="row"><span class="dot" style="--gas:${color}"></span>${name} (${symbol})</th>
      <td>${format(result.pressure, 2)}</td><td>${format(result.speed, 0)}</td></tr>`;
  }).join('');
  drawScene(animationTime);
  renderPlot();
}

function prepare() {
  initial = equilibrium(kind, settings, mixture);
  state = initial;
  render();
}

function syncField(key, value, source) {
  for (const control of [setup.elements.namedItem(key), setup.querySelector(`[data-setting="${key}"]`)]) {
    if (control !== source) control.value = value;
  }
}

setup.addEventListener('input', event => {
  const input = event.target;
  if (!input.matches('input[type="number"], input[type="range"]') || !input.validity.valid) return;
  const value = input.valueAsNumber;
  const key = input.dataset.setting || input.name;
  if (key) {
    if (vessel && key === 'volume' && value !== state.volume) reference ??= initial;
    settings[key] = value;
    syncField(key, value, input);
  } else {
    reference = undefined;
    mixture[Number(input.dataset.row)].amount = value;
    const pairedType = input.type === 'number' ? 'range' : 'number';
    input.closest('.gas-row').querySelector(`input[type="${pairedType}"]`).value = value;
    updateParticleColors();
  }
  prepare();
});

vesselVolume?.addEventListener('input', () => {
  const volume = vesselVolume.valueAsNumber;
  if (volume === state.volume) return;
  reference ??= initial;
  settings.volume = volume;
  syncField('volume', volume);
  const temperature = state.temperature;
  initial = equilibrium(kind, settings, mixture);
  state = evolve(initial, instrument.process, temperature);
  render();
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

setup.addEventListener('submit', event => {
  event.preventDefault();
  running = true;
  setupFields.disabled = true;
  drive.disabled = false;
  $('start').hidden = true;
  $('reset').hidden = false;
  $('run-status').textContent = vessel ? 'Состав и начальная температура зафиксированы' : 'Начальные условия зафиксированы';
  reference = vessel ? equilibrium(kind, settings, mixture) : undefined;
  prepare();
  drive.focus();
});

$('reset').addEventListener('click', () => {
  running = false;
  reference = undefined;
  setupFields.disabled = false;
  drive.disabled = true;
  $('start').hidden = false;
  $('reset').hidden = true;
  $('run-status').textContent = 'Можно изменить начальные условия';
  prepare();
  $('start').focus();
});

drive.addEventListener('input', () => {
  state = evolve(initial, instrument.process, drive.valueAsNumber);
  render();
});

renderMixture();
prepare();
new ResizeObserver(renderPlot).observe(plot);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  syncAnimation();
}).observe(apparatus);
document.addEventListener('visibilitychange', syncAnimation);
reducedMotion.addEventListener('change', syncAnimation);
