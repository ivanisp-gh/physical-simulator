import { drawApparatus } from './apparatus.js';
import { drawPlot } from './plot.js';
import { equilibrium, evolve, format, gases, gasReadings, height, limits, processes } from './physics.js';

const kind = document.body.dataset.kind;
const piston = kind === 'piston';
const modes = piston ? ['isobaric', 'isochoric', 'isothermal'] : ['isochoric'];
const accent = piston ? '#68f0fa' : '#c4a4ff';
const settings = { temperature: 300, pressure: 100, diameter: 40, volume: 25 };
const mixture = [{ id: 0, amount: .5 }, { id: 1, amount: .5 }];
const labels = { temperature: 'Температура', pressure: 'Внешнее давление', diameter: 'Диаметр поршня', volume: 'Объём сосуда' };
const app = document.querySelector('#app');
const title = app.querySelector('h1').textContent;

function control(key) {
  const { min, max, step, unit } = limits[key];
  return `<label class="field">${labels[key]}<span class="number">
    <input type="number" name="${key}" min="${min}" max="${max}" step="${step}" value="${settings[key]}" required>
    <span>${unit}</span></span></label>`;
}

app.innerHTML = `
  <div class="tool-heading"><div><span class="mode">ИзоКолба / Установка</span><h1>${title}</h1></div>
    <a class="jump" href="#settings">Настроить опыт ↓</a></div>
  <section id="installation" class="panel installation" aria-labelledby="process-label">
    <div class="process-bar">
      <label id="process-label" for="process">Изопроцесс</label>
      <select id="process">${modes.map(key => `<option value="${key}">${processes[key].name}</option>`).join('')}</select>
      <span class="formula" id="formula"></span>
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
      <input type="range" id="drive" disabled>
      <p id="process-help"></p>
    </div>
  </section>
  <section id="graph" class="panel graph" aria-labelledby="plot-title">
    <h2 id="plot-title"></h2>
    <canvas id="plot" role="img" aria-labelledby="plot-title points"></canvas>
    <p class="points" id="points"></p>
  </section>
  <section id="settings" class="panel settings" aria-labelledby="settings-title">
    <h2 id="settings-title">Параметры опыта</h2>
    <form id="setup">
      <fieldset id="setup-fields"><legend>Начальные условия</legend>
        <div class="fields">${(piston ? ['diameter', 'pressure', 'temperature'] : ['volume', 'temperature']).map(control).join('')}</div>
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
const processSelect = $('process');
const drive = $('drive');
const setup = $('setup');
const setupFields = $('setup-fields');
const mixtureFields = $('mixture');
const plot = $('plot');
const apparatus = $('apparatus');
const context = apparatus.getContext('2d');
const reads = ['pressure', 'temperature', 'volume'].map(key => [key, $(key)]);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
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
  const key = processSelect.value;
  drawPlot(plot, initial, state, key, processes[key], accent);
}

function render() {
  const key = processSelect.value;
  const process = processes[key];
  const range = limits[process.input];
  $('formula').textContent = process.formula;
  $('plot-title').textContent = process.title;
  drive.min = range.min;
  drive.max = range.max;
  drive.step = range.step;
  drive.value = state[process.input];
  $('drive-label').textContent = labels[process.input];
  $('drive-value').textContent = `${format(state[process.input])} ${range.unit}`;
  const explanation = {
    isobaric: 'Давление постоянно. При изменении температуры поршень перемещается.',
    isochoric: piston ? 'Поршень зафиксирован. Температура меняет давление при постоянном объёме.' : 'Объём сосуда постоянен. При изменении температуры меняется давление.',
    isothermal: 'Температура постоянна. Внешнее давление меняет объём газа.',
  };
  $('process-help').textContent = running ? explanation[key] : 'Задайте начальные условия и нажмите «Начать процесс».';
  for (const [name, element] of reads) {
    element.textContent = `${format(state[name], state[name] < 1 ? 2 : 1)} ${limits[name].unit}`;
  }
  $('annotation').textContent = piston ? `Высота газа · ${format(height(state), 2)} см` : `Объём сосуда · ${format(state.volume)} л`;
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

setup.addEventListener('input', event => {
  const input = event.target;
  if (input.type !== 'number' || !input.validity.valid) return;
  if (input.name) settings[input.name] = input.valueAsNumber;
  else {
    mixture[Number(input.dataset.row)].amount = input.valueAsNumber;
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
  mixture.splice(index, 1);
  renderMixture();
  mixtureFields.querySelectorAll('select')[Math.min(index, mixture.length - 1)].focus();
  prepare();
});

$('add').addEventListener('click', () => {
  const id = gases.findIndex((_, index) => !mixture.some(gas => gas.id === index));
  mixture.push({ id, amount: .5 });
  renderMixture();
  mixtureFields.querySelector('.gas-row:last-child select').focus();
  prepare();
});

setup.addEventListener('submit', event => {
  event.preventDefault();
  running = true;
  setupFields.disabled = true;
  processSelect.disabled = true;
  drive.disabled = false;
  $('start').hidden = true;
  $('reset').hidden = false;
  $('run-status').textContent = 'Начальные условия зафиксированы';
  prepare();
  drive.focus();
});

$('reset').addEventListener('click', () => {
  running = false;
  setupFields.disabled = false;
  processSelect.disabled = false;
  drive.disabled = true;
  $('start').hidden = false;
  $('reset').hidden = true;
  $('run-status').textContent = 'Можно изменить начальные условия';
  prepare();
  $('start').focus();
});

processSelect.addEventListener('change', prepare);
drive.addEventListener('input', () => {
  state = evolve(initial, processSelect.value, drive.valueAsNumber);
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
