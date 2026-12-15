import { create, all } from 'mathjs';

const math = create(all, {
  number: 'number',
  precision: 14,
});

// Lock down unsafe evaluation functions so mathjs only evaluates pure math expressions
const SAFE_DEG_SCOPE = {
  pi: Math.PI,
  e: Math.E,
  sin: (x: number) => Math.sin((x * Math.PI) / 180),
  cos: (x: number) => Math.cos((x * Math.PI) / 180),
  tan: (x: number) => {
    const rad = (x * Math.PI) / 180;
    if (Math.abs(Math.cos(rad)) < 1e-12) throw new Error('Tangent undefined at this angle');
    return Math.tan(rad);
  },
  asin: (x: number) => (Math.asin(x) * 180) / Math.PI,
  acos: (x: number) => (Math.acos(x) * 180) / Math.PI,
  atan: (x: number) => (Math.atan(x) * 180) / Math.PI,
  ln: (x: number) => {
    if (x <= 0) throw new Error('Logarithm requires positive input');
    return Math.log(x);
  },
  log: (x: number) => {
    if (x <= 0) throw new Error('Logarithm requires positive input');
    return Math.log10(x);
  },
  log10: (x: number) => {
    if (x <= 0) throw new Error('Logarithm requires positive input');
    return Math.log10(x);
  },
  sqrt: (x: number) => {
    if (x < 0) throw new Error('Square root requires non-negative input');
    return Math.sqrt(x);
  },
  cbrt: (x: number) => Math.cbrt(x),
  abs: (x: number) => Math.abs(x),
  factorial: (n: number) => math.factorial(n),
};

const SAFE_RAD_SCOPE = {
  ...SAFE_DEG_SCOPE,
  sin: (x: number) => Math.sin(x),
  cos: (x: number) => Math.cos(x),
  tan: (x: number) => Math.tan(x),
  asin: (x: number) => Math.asin(x),
  acos: (x: number) => Math.acos(x),
  atan: (x: number) => Math.atan(x),
};

function sanitizeExpression(raw: string): string {
  return raw
    .trim()
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√\(/g, 'sqrt(')
    .replace(/(\d+(?:\.\d+)?)%/g, '($1/100)');
}

export function evaluateExpression(
  expression: string,
  angleUnit: 'deg' | 'rad' = 'deg',
): { ok: true; value: number; formatted: string } | { ok: false; error: string } {
  const cleaned = sanitizeExpression(expression);
  if (!cleaned) {
    return { ok: false, error: 'Enter an expression' };
  }
  if (/import|createUnit|evaluate|parse|simplify|derivative/i.test(cleaned)) {
    return { ok: false, error: 'Unsupported expression token' };
  }

  try {
    const scope = angleUnit === 'deg' ? SAFE_DEG_SCOPE : SAFE_RAD_SCOPE;
    const compiled = math.compile(cleaned);
    const result = compiled.evaluate(scope);

    if (typeof result !== 'number' || !Number.isFinite(result)) {
      if (result === Infinity || result === -Infinity) {
        return { ok: false, error: 'Division by zero or overflow' };
      }
      return { ok: false, error: 'Invalid numeric result' };
    }

    const rounded = Math.abs(result) < 1e-12 ? 0 : Number(result.toPrecision(12));
    return { ok: true, value: rounded, formatted: String(rounded) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Invalid mathematical expression',
    };
  }
}

export type UnitCategory =
  | 'length'
  | 'mass'
  | 'temperature'
  | 'area'
  | 'volume'
  | 'speed'
  | 'time'
  | 'energy'
  | 'storage'
  | 'datatransfer';

export interface UnitDefinition {
  id: string;
  label: string;
  toBase: (v: number) => number;
  fromBase: (v: number) => number;
}

const linear = (factor: number): Pick<UnitDefinition, 'toBase' | 'fromBase'> => ({
  toBase: (v) => v * factor,
  fromBase: (v) => v / factor,
});

export const UNIT_CATEGORIES: Record<
  UnitCategory,
  { label: string; units: UnitDefinition[] }
> = {
  length: {
    label: 'Length',
    units: [
      { id: 'm', label: 'Meters (m)', ...linear(1) },
      { id: 'km', label: 'Kilometers (km)', ...linear(1000) },
      { id: 'cm', label: 'Centimeters (cm)', ...linear(0.01) },
      { id: 'mm', label: 'Millimeters (mm)', ...linear(0.001) },
      { id: 'mi', label: 'Miles (mi)', ...linear(1609.344) },
      { id: 'yd', label: 'Yards (yd)', ...linear(0.9144) },
      { id: 'ft', label: 'Feet (ft)', ...linear(0.3048) },
      { id: 'in', label: 'Inches (in)', ...linear(0.0254) },
    ],
  },
  mass: {
    label: 'Mass',
    units: [
      { id: 'kg', label: 'Kilograms (kg)', ...linear(1) },
      { id: 'g', label: 'Grams (g)', ...linear(0.001) },
      { id: 'mg', label: 'Milligrams (mg)', ...linear(1e-6) },
      { id: 'lb', label: 'Pounds (lb)', ...linear(0.45359237) },
      { id: 'oz', label: 'Ounces (oz)', ...linear(0.028349523125) },
      { id: 't', label: 'Metric Tons (t)', ...linear(1000) },
    ],
  },
  temperature: {
    label: 'Temperature',
    units: [
      { id: 'c', label: 'Celsius (°C)', toBase: (v) => v, fromBase: (v) => v },
      {
        id: 'f',
        label: 'Fahrenheit (°F)',
        toBase: (v) => ((v - 32) * 5) / 9,
        fromBase: (v) => (v * 9) / 5 + 32,
      },
      {
        id: 'k',
        label: 'Kelvin (K)',
        toBase: (v) => v - 273.15,
        fromBase: (v) => v + 273.15,
      },
    ],
  },
  area: {
    label: 'Area',
    units: [
      { id: 'sqm', label: 'Square Meters (m²)', ...linear(1) },
      { id: 'sqkm', label: 'Square Kilometers (km²)', ...linear(1e6) },
      { id: 'sqft', label: 'Square Feet (ft²)', ...linear(0.09290304) },
      { id: 'acre', label: 'Acres', ...linear(4046.8564224) },
      { id: 'ha', label: 'Hectares (ha)', ...linear(10000) },
    ],
  },
  volume: {
    label: 'Volume',
    units: [
      { id: 'l', label: 'Liters (L)', ...linear(1) },
      { id: 'ml', label: 'Milliliters (mL)', ...linear(0.001) },
      { id: 'm3', label: 'Cubic Meters (m³)', ...linear(1000) },
      { id: 'gal', label: 'US Gallons (gal)', ...linear(3.785411784) },
      { id: 'cup', label: 'US Cups', ...linear(0.2365882365) },
    ],
  },
  speed: {
    label: 'Speed',
    units: [
      { id: 'mps', label: 'Meters/sec (m/s)', ...linear(1) },
      { id: 'kph', label: 'Kilometers/hr (km/h)', ...linear(1 / 3.6) },
      { id: 'mph', label: 'Miles/hr (mph)', ...linear(0.44704) },
      { id: 'knot', label: 'Knots (kn)', ...linear(0.514444) },
    ],
  },
  time: {
    label: 'Time',
    units: [
      { id: 's', label: 'Seconds (s)', ...linear(1) },
      { id: 'min', label: 'Minutes (min)', ...linear(60) },
      { id: 'hr', label: 'Hours (hr)', ...linear(3600) },
      { id: 'day', label: 'Days', ...linear(86400) },
      { id: 'wk', label: 'Weeks', ...linear(604800) },
    ],
  },
  energy: {
    label: 'Energy',
    units: [
      { id: 'j', label: 'Joules (J)', ...linear(1) },
      { id: 'kj', label: 'Kilojoules (kJ)', ...linear(1000) },
      { id: 'cal', label: 'Calories (cal)', ...linear(4.184) },
      { id: 'kcal', label: 'Kilocalories (kcal)', ...linear(4184) },
      { id: 'kwh', label: 'Kilowatt-hours (kWh)', ...linear(3600000) },
    ],
  },
  storage: {
    label: 'Digital Storage',
    units: [
      { id: 'b', label: 'Bytes (B)', ...linear(1) },
      { id: 'kb', label: 'Kilobytes (KB)', ...linear(1024) },
      { id: 'mb', label: 'Megabytes (MB)', ...linear(1024 ** 2) },
      { id: 'gb', label: 'Gigabytes (GB)', ...linear(1024 ** 3) },
      { id: 'tb', label: 'Terabytes (TB)', ...linear(1024 ** 4) },
    ],
  },
  datatransfer: {
    label: 'Data Transfer',
    units: [
      { id: 'bps', label: 'Bits/sec (bps)', ...linear(1) },
      { id: 'kbps', label: 'Kilobits/sec (Kbps)', ...linear(1e3) },
      { id: 'mbps', label: 'Megabits/sec (Mbps)', ...linear(1e6) },
      { id: 'gbps', label: 'Gigabits/sec (Gbps)', ...linear(1e9) },
      { id: 'MBps', label: 'Megabytes/sec (MB/s)', ...linear(8e6) },
    ],
  },
};

export function convertUnit(
  value: number,
  category: UnitCategory,
  fromUnitId: string,
  toUnitId: string,
): number {
  if (!Number.isFinite(value)) return 0;
  const units = UNIT_CATEGORIES[category].units;
  const from = units.find((u) => u.id === fromUnitId);
  const to = units.find((u) => u.id === toUnitId);
  if (!from || !to) throw new Error('Invalid unit selection');
  const base = from.toBase(value);
  const out = to.fromBase(base);
  return Math.abs(out) < 1e-12 ? 0 : Number(out.toPrecision(10));
}
