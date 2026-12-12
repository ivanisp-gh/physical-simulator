import { stateFormula, transitionFormulas } from './transition-formulas.js';

export function mountFormulaPanel(container) {
  container.innerHTML = `<section class="panel formula-panel" aria-labelledby="formulas-title">
      <header class="formulas-intro">
        <h2 id="formulas-title">Формулы и подстановка в СИ</h2>
        <dl class="formula-units" aria-label="Единицы величин в формулах">
          <div><dt>p</dt><dd>Па</dd></div><div><dt>V</dt><dd>м³</dd></div><div><dt>T</dt><dd>К</dd></div>
          <div><dt>n</dt><dd>моль</dd></div><div><dt>A, ΔU, Q</dt><dd>Дж</dd></div>
        </dl>
        <p class="formula-note">Числа в подстановках округлены для чтения.</p>
      </header>
      <details class="formula-theory" id="formula-theory" open>
        <summary>Обозначения и правила расчёта</summary>
        <div class="theory-columns">
          <section aria-labelledby="theory-state">
            <h3 id="theory-state">Состояние газа</h3>
            <dl class="theory-symbols">
              <div><dt><var>p</var></dt><dd>Давление газа, Па.</dd></div>
              <div><dt><var>V</var></dt><dd>Объём газа, м³.</dd></div>
              <div><dt><var>T</var></dt><dd>Абсолютная температура, К.</dd></div>
              <div><dt><var>n</var></dt><dd>Количество вещества, моль. Одинаково для всех состояний маршрута.</dd></div>
            </dl>
          </section>
          <section aria-labelledby="theory-constants">
            <h3 id="theory-constants">Параметры модели</h3>
            <dl class="theory-symbols">
              <div><dt><var>R</var></dt><dd>Универсальная газовая постоянная, примерно 8,314 Дж/(моль·К).</dd></div>
              <div><dt><var>C<sub>V</sub></var></dt><dd>Молярная теплоёмкость при постоянном объёме. Показывает, сколько теплоты нужно, чтобы нагреть один моль газа на 1 К при неизменном объёме. Единица — Дж/(моль·К).</dd></div>
            </dl>
          </section>
          <section aria-labelledby="theory-energy">
            <h3 id="theory-energy">Работа и энергия</h3>
            <dl class="theory-symbols">
              <div><dt><var>A</var></dt><dd>Работа, совершённая газом. Положительна при расширении и отрицательна при сжатии.</dd></div>
              <div><dt>Δ<var>U</var></dt><dd>Изменение внутренней энергии. Положительно, когда внутренняя энергия выросла.</dd></div>
              <div><dt><var>Q</var></dt><dd>Количество теплоты. Положительно, когда газ получает тепло, отрицательно, когда отдаёт.</dd></div>
            </dl>
          </section>
        </div>
        <div class="theory-rules">
          <div class="theory-rule">
            <math><mi>p</mi><mi>V</mi><mo>=</mo><mi>n</mi><mi>R</mi><mi>T</mi></math>
            <p>Уравнение состояния идеального газа связывает давление, объём и температуру. При заданном <var>n</var> двух величин достаточно, чтобы найти третью.</p>
          </div>
          <div class="theory-rule">
            <math><mi>Q</mi><mo>=</mo><mi>Δ</mi><mi>U</mi><mo>+</mo><mi>A</mi></math>
            <p>Первый закон термодинамики. Теплота равна сумме изменения внутренней энергии и работы газа.</p>
          </div>
        </div>
        <p class="theory-notation">Индексы 1 и 2 обозначают начало и конец участка. Например, <var>V</var><sub>2</sub> − <var>V</var><sub>1</sub> — изменение объёма. <b>ln</b> — натуральный логарифм, <b>∑</b> — сумма по участкам, <b>∫</b> — интеграл вдоль пути.</p>
      </details>
      <p id="formula-model" class="formula-note formula-model" hidden></p>
      <div id="route-formulas"></div>
      <details class="state-formulas" id="state-formulas" hidden>
        <summary>Подстановка для параметров состояний</summary>
        <div id="state-formula-values"></div>
      </details>
    </section>`;
  const routeFormulas = container.querySelector('#route-formulas');
  const stateFormulas = container.querySelector('#state-formulas');
  const stateValues = container.querySelector('#state-formula-values');
  const modelNote = container.querySelector('#formula-model');

  return (route, n, cv, description = '') => {
    routeFormulas.innerHTML = route ? transitionFormulas(route, n, cv) : '';
    stateFormulas.hidden = !route;
    stateValues.innerHTML = route?.nodes.map(state => stateFormula(state, n)).join('') ?? '';
    modelNote.textContent = description;
    modelNote.hidden = !description;
  };
}
