export const R = 8.314462618;
export const gases = [
  { name: 'Гелий', symbol: 'He', mass: 4.0026, cv: 1.5 * R, color: '#b6a0ff' },
  { name: 'Азот', symbol: 'N₂', mass: 28.0134, cv: 2.5 * R, color: '#ffc473' },
  { name: 'Кислород', symbol: 'O₂', mass: 31.998, cv: 2.5 * R, color: '#68e9a6' },
  { name: 'Аргон', symbol: 'Ar', mass: 39.948, cv: 1.5 * R, color: '#61d9ff' },
  { name: 'Углекислый газ', symbol: 'CO₂', mass: 44.01, cv: 28.9, color: '#ff86aa' },
  { name: 'Неон', symbol: 'Ne', mass: 20.1797, cv: 1.5 * R, color: '#ffe96a' },
];

export const limits = {
  temperature: { min: 150, max: 800, step: 1, unit: 'К' },
  pressure: { min: 20, max: 300, step: 1, unit: 'кПа' },
  diameter: { min: 10, max: 100, step: 1, unit: 'см' },
  volume: { min: 5, max: 100, step: 0.5, unit: 'л' },
};

export const processes = {
  isobaric: { name: 'Изобарный', formula: 'V / T = const', input: 'temperature', title: 'Объём от температуры', x: 'temperature', y: 'volume', xLabel: 'T, К', yLabel: 'V, л' },
  isochoric: { name: 'Изохорный', formula: 'p / T = const', input: 'temperature', title: 'Давление от температуры', x: 'temperature', y: 'pressure', xLabel: 'T, К', yLabel: 'p, кПа' },
  isothermal: { name: 'Изотермический', formula: 'pV = const', input: 'pressure', title: 'Давление от объёма', x: 'volume', y: 'pressure', xLabel: 'V, л', yLabel: 'p, кПа' },
};

export function equilibrium(kind, settings, mixture) {
  const n = mixture.reduce((sum, gas) => sum + gas.amount, 0);
  const { temperature, diameter } = settings;
  const volume = kind === 'vessel' ? settings.volume : n * R * temperature / settings.pressure;
  const pressure = kind === 'vessel' ? n * R * temperature / volume : settings.pressure;
  return { n, temperature, diameter, volume, pressure };
}

export function evolve(initial, process, value) {
  switch (process) {
    case 'isobaric':
      return { ...initial, temperature: value, volume: initial.n * R * value / initial.pressure };
    case 'isochoric':
      return { ...initial, temperature: value, pressure: initial.n * R * value / initial.volume };
    case 'isothermal':
      return { ...initial, pressure: value, volume: initial.n * R * initial.temperature / value };
    default:
      throw new RangeError('Неизвестный изопроцесс');
  }
}

// Heat added to an ideal gas along a reversible isotherm (joules).
export function isothermalHeat(initial, state) {
  return initial.n * R * initial.temperature * Math.log(state.volume / initial.volume);
}

// Constant ideal-gas values; the CO₂ value is an approximation near 300 K.
export function mixtureHeatCapacity(mixture, n) {
  return mixture.reduce((sum, gas) => sum + gas.amount * gases[gas.id].cv, 0) / n;
}

export function gasReadings(state, gas) {
  return {
    pressure: gas.amount * R * state.temperature / state.volume,
    speed: Math.sqrt(3 * R * state.temperature / (gases[gas.id].mass / 1000)),
  };
}

export function height(state) {
  return state.volume * 1000 / (Math.PI * (state.diameter / 2) ** 2);
}

// Each editable quantity maps back to the one independent variable of its process.
export const linkedQuantities = {
  isobaric: [
    { key: 'volume', read: state => state.volume, toInput: (initial, value) => value * initial.pressure / (initial.n * R) },
    { key: 'height', read: height, toInput: (initial, value) => value * initial.temperature / height(initial) },
  ],
  isochoric: [
    { key: 'pressure', read: state => state.pressure, toInput: (initial, value) => value * initial.volume / (initial.n * R) },
  ],
  isothermal: [
    { key: 'volume', read: state => state.volume, toInput: (initial, value) => initial.n * R * initial.temperature / value },
    {
      key: 'heat',
      read: (state, initial) => isothermalHeat(initial, state),
      toInput: (initial, value) => initial.pressure * Math.exp(-value / (initial.n * R * initial.temperature)),
    },
  ],
};

const formatters = [0, 1, 2].map(digits => new Intl.NumberFormat('ru', {
  maximumFractionDigits: digits,
}));

export function format(value, digits = 2) {
  return formatters[digits].format(value);
}
