import React, { useEffect, useState } from 'react';
import { Copy, Delete, Equal, Trash2 } from 'lucide-react';
import { db } from '@/db/database';
import { useApp } from '@/context/AppContext';
import type { MathHistoryEntry } from '@/types';
import { convertUnit, evaluateExpression, UNIT_CATEGORIES, type UnitCategory } from '@/utils/mathParser';
import { ToolMini3D } from '@/components/three/ToolMini3D';

type MathTab = 'scientific' | 'units' | 'calculators';

const CALC_KEYS = [
  ['(', ')', 'π', 'e', 'C'],
  ['sin(', 'cos(', 'tan(', '√(', '÷'],
  ['asin(', 'acos(', 'atan(', '^', '×'],
  ['7', '8', '9', 'log(', '−'],
  ['4', '5', '6', 'ln(', '+'],
  ['1', '2', '3', 'factorial(', '%'],
  ['0', '.', 'cbrt(', 'abs(', '='],
];

export const MathToolkitPage: React.FC = () => {
  const { recordToolVisit, pushToast } = useApp();
  const [tab, setTab] = useState<MathTab>('scientific');

  // Scientific calculator state
  const [expr, setExpr] = useState('');
  const [result, setResult] = useState<string>('0');
  const [error, setError] = useState<string | null>(null);
  const [angleUnit, setAngleUnit] = useState<'deg' | 'rad'>('deg');
  const [memory, setMemory] = useState<number>(0);
  const [history, setHistory] = useState<MathHistoryEntry[]>([]);

  // Unit converter state
  const [unitCat, setUnitCat] = useState<UnitCategory>('length');
  const [fromUnit, setFromUnit] = useState('m');
  const [toUnit, setToUnit] = useState('ft');
  const [unitInput, setUnitInput] = useState('1');

  // Extra calculators
  const [pctVal, setPctVal] = useState(25);
  const [pctTotal, setPctTotal] = useState(200);
  const [pctFrom, setPctFrom] = useState(80);
  const [pctTo, setPctTo] = useState(100);
  const [avgInput, setAvgInput] = useState('85, 90, 78, 92');
  const [ratioA, setRatioA] = useState(3);
  const [ratioB, setRatioB] = useState(4);
  const [ratioTargetA, setRatioTargetA] = useState(12);
  const [marksGot, setMarksGot] = useState(432);
  const [marksMax, setMarksMax] = useState(500);
  const [principal, setPrincipal] = useState(10000);
  const [rate, setRate] = useState(8);
  const [years, setYears] = useState(2);
  const [compoundsPerYear, setCompoundsPerYear] = useState(4);

  const loadHistory = async () => {
    const items = await db.mathHistory.toArray();
    setHistory(items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 25));
  };

  useEffect(() => {
    void recordToolVisit('math', 'Using Math Toolkit');
    void loadHistory();
  }, [recordToolVisit]);

  const handleEvaluate = async () => {
    const out = evaluateExpression(expr, angleUnit);
    if (!out.ok) {
      setError(out.error);
      return;
    }
    setError(null);
    setResult(out.formatted);
    await db.mathHistory.put({
      id: crypto.randomUUID(),
      expression: expr,
      result: out.formatted,
      angleUnit,
      createdAt: new Date().toISOString(),
    });
    await loadHistory();
  };

  const handleKeyPress = (k: string) => {
    if (k === 'C') {
      setExpr('');
      setResult('0');
      setError(null);
      return;
    }
    if (k === '=') {
      void handleEvaluate();
      return;
    }
    setExpr((prev) => prev + k);
  };

  const handleCategoryChange = (cat: UnitCategory) => {
    setUnitCat(cat);
    const units = UNIT_CATEGORIES[cat].units;
    setFromUnit(units[0].id);
    setToUnit(units[1]?.id || units[0].id);
  };

  const convertedValue = convertUnit(Number(unitInput) || 0, unitCat, fromUnit, toUnit);

  const avgNumbers = avgInput
    .split(/[\s,]+/)
    .map(Number)
    .filter((n) => Number.isFinite(n));
  const avgVal = avgNumbers.length > 0 ? avgNumbers.reduce((a, b) => a + b, 0) / avgNumbers.length : 0;

  const simpleInterest = (principal * rate * years) / 100;
  const compoundAmount =
    principal * Math.pow(1 + rate / 100 / Math.max(1, compoundsPerYear), Math.max(1, compoundsPerYear) * years);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Math Toolkit</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Safe expression-parsed scientific calculator, 10-category unit converter, and academic calculators.
          </p>
        </div>
        <ToolMini3D toolId="math" metricLabel="Angle Mode" metricValue={`${angleUnit.toUpperCase()} · Last: ${result}`} />
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['scientific', 'Scientific Calculator'],
            ['units', 'Unit Converter (10)'],
            ['calculators', 'Percentages, Average & Finance'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`min-h-10 rounded-xl px-4 text-xs font-bold ${
              tab === id ? 'bg-sky-600 text-white' : 'border border-slate-200 dark:border-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'scientific' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="sk-card p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAngleUnit('deg')}
                  className={`rounded-lg px-3 py-1 text-xs font-bold ${
                    angleUnit === 'deg' ? 'bg-sky-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
                  }`}
                >
                  DEG
                </button>
                <button
                  type="button"
                  onClick={() => setAngleUnit('rad')}
                  className={`rounded-lg px-3 py-1 text-xs font-bold ${
                    angleUnit === 'rad' ? 'bg-sky-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
                  }`}
                >
                  RAD
                </button>
              </div>
              <div className="flex items-center gap-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setMemory(0)}
                  className="rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-slate-800"
                >
                  MC
                </button>
                <button
                  type="button"
                  onClick={() => setExpr((e) => e + String(memory))}
                  className="rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-slate-800"
                >
                  MR ({memory})
                </button>
                <button
                  type="button"
                  onClick={() => setMemory((m) => m + (Number(result) || 0))}
                  className="rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-slate-800"
                >
                  M+
                </button>
                <button
                  type="button"
                  onClick={() => setMemory((m) => m - (Number(result) || 0))}
                  className="rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-slate-800"
                >
                  M-
                </button>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleEvaluate();
                }}
              >
                <input
                  value={expr}
                  onChange={(e) => setExpr(e.target.value)}
                  placeholder="Type expression e.g. (2 + 3) * 4 or sin(30)"
                  aria-label="Mathematical expression"
                  className="w-full bg-transparent text-right font-mono text-base outline-none"
                />
              </form>
              <div className="mt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(result);
                    pushToast({ title: `Copied ${result}`, variant: 'info' });
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy
                </button>
                <span className="font-mono text-3xl font-extrabold" data-testid="calc-result">
                  {result}
                </span>
              </div>
              {error && <p className="mt-1 text-right text-xs font-semibold text-red-500">{error}</p>}
            </div>

            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => setExpr((e) => e.slice(0, -1))}
                className="inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Delete className="h-3.5 w-3.5" /> Backspace
              </button>
            </div>

            <div className="mt-2 grid grid-cols-5 gap-2">
              {CALC_KEYS.flat().map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleKeyPress(key)}
                  className={`min-h-11 rounded-xl text-sm font-bold transition ${
                    key === '='
                      ? 'bg-sky-600 text-white hover:bg-sky-700'
                      : key === 'C'
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        : 'border border-slate-200 hover:bg-slate-100 dark:border-slate-800 dark:hover:bg-slate-800'
                  }`}
                >
                  {key === '=' ? <Equal className="mx-auto h-4 w-4" /> : key}
                </button>
              ))}
            </div>
          </section>

          <section className="sk-card p-5 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">History</h2>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    await db.mathHistory.clear();
                    await loadHistory();
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Clear
                </button>
              )}
            </div>
            {history.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">Your evaluated expressions appear here.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {history.map((h) => (
                  <li key={h.id}>
                    <button
                      type="button"
                      onClick={() => setExpr(h.expression)}
                      className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-left text-xs hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
                    >
                      <span className="font-mono text-slate-600 dark:text-slate-300">
                        {h.expression} ({h.angleUnit})
                      </span>
                      <strong className="font-mono text-sky-600">{h.result}</strong>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {tab === 'units' && (
        <section className="sk-card p-6">
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(UNIT_CATEGORIES) as UnitCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => handleCategoryChange(cat)}
                className={`min-h-9 rounded-xl px-3 text-xs font-bold ${
                  unitCat === cat
                    ? 'bg-sky-600 text-white'
                    : 'border border-slate-200 dark:border-slate-800'
                }`}
              >
                {UNIT_CATEGORIES[cat].label}
              </button>
            ))}
          </div>

          <div className="mt-5 grid items-end gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Value</label>
              <input
                type="number"
                value={unitInput}
                onChange={(e) => setUnitInput(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm dark:border-slate-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">From</label>
              <select
                value={fromUnit}
                onChange={(e) => setFromUnit(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                {UNIT_CATEGORIES[unitCat].units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">To</label>
              <select
                value={toUnit}
                onChange={(e) => setToUnit(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                {UNIT_CATEGORIES[unitCat].units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-5 rounded-2xl bg-sky-50 p-4 text-center dark:bg-sky-950/40">
            <p className="text-xs font-semibold text-slate-500">Converted Result</p>
            <p className="mt-1 font-mono text-3xl font-extrabold text-sky-700 dark:text-sky-300">
              {convertedValue}
            </p>
          </div>
        </section>
      )}

      {tab === 'calculators' && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="sk-card space-y-3 p-5">
            <h2 className="text-sm font-bold">Percentage & % Change</h2>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <input
                type="number"
                value={pctVal}
                onChange={(e) => setPctVal(Number(e.target.value))}
                placeholder="Value %"
                className="min-h-10 rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700"
              />
              <input
                type="number"
                value={pctTotal}
                onChange={(e) => setPctTotal(Number(e.target.value))}
                placeholder="Of"
                className="min-h-10 rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700"
              />
            </div>
            <p className="text-xs font-semibold">
              {pctVal}% of {pctTotal} = <strong>{((pctVal / 100) * pctTotal).toFixed(2)}</strong>
            </p>
            <div className="grid grid-cols-2 gap-2 border-t border-slate-200 pt-3 text-xs dark:border-slate-800">
              <input
                type="number"
                value={pctFrom}
                onChange={(e) => setPctFrom(Number(e.target.value))}
                className="min-h-10 rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700"
              />
              <input
                type="number"
                value={pctTo}
                onChange={(e) => setPctTo(Number(e.target.value))}
                className="min-h-10 rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700"
              />
            </div>
            <p className="text-xs font-semibold">
              Change: <strong>{pctFrom !== 0 ? (((pctTo - pctFrom) / pctFrom) * 100).toFixed(2) : 0}%</strong>
            </p>
          </div>

          <div className="sk-card space-y-3 p-5">
            <h2 className="text-sm font-bold">Average & Ratio</h2>
            <input
              value={avgInput}
              onChange={(e) => setAvgInput(e.target.value)}
              placeholder="Comma-separated numbers"
              className="min-h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-xs dark:border-slate-700"
            />
            <p className="text-xs font-semibold">
              Mean ({avgNumbers.length} numbers): <strong>{avgVal.toFixed(3)}</strong>
            </p>
            <div className="grid grid-cols-3 gap-2 border-t border-slate-200 pt-3 text-xs dark:border-slate-800">
              <input
                type="number"
                value={ratioA}
                onChange={(e) => setRatioA(Number(e.target.value))}
                className="min-h-10 rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700"
              />
              <input
                type="number"
                value={ratioB}
                onChange={(e) => setRatioB(Number(e.target.value))}
                className="min-h-10 rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700"
              />
              <input
                type="number"
                value={ratioTargetA}
                onChange={(e) => setRatioTargetA(Number(e.target.value))}
                className="min-h-10 rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700"
              />
            </div>
            <p className="text-xs font-semibold">
              Equivalent B: <strong>{ratioA !== 0 ? ((ratioTargetA * ratioB) / ratioA).toFixed(2) : 0}</strong>
            </p>
          </div>

          <div className="sk-card space-y-3 p-5">
            <h2 className="text-sm font-bold">Marks Percentage</h2>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <input
                type="number"
                value={marksGot}
                onChange={(e) => setMarksGot(Number(e.target.value))}
                className="min-h-10 rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700"
              />
              <input
                type="number"
                value={marksMax}
                onChange={(e) => setMarksMax(Number(e.target.value))}
                className="min-h-10 rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700"
              />
            </div>
            <p className="text-sm font-extrabold text-sky-600">
              {marksMax > 0 ? ((marksGot / marksMax) * 100).toFixed(2) : 0}%
            </p>
          </div>

          <div className="sk-card space-y-3 p-5">
            <h2 className="text-sm font-bold">Simple & Compound Interest</h2>
            <div className="grid grid-cols-4 gap-2 text-xs">
              <input
                type="number"
                value={principal}
                onChange={(e) => setPrincipal(Number(e.target.value))}
                aria-label="Principal"
                className="min-h-10 rounded-xl border border-slate-300 bg-transparent px-2 dark:border-slate-700"
              />
              <input
                type="number"
                value={rate}
                onChange={(e) => setRate(Number(e.target.value))}
                aria-label="Rate %"
                className="min-h-10 rounded-xl border border-slate-300 bg-transparent px-2 dark:border-slate-700"
              />
              <input
                type="number"
                value={years}
                onChange={(e) => setYears(Number(e.target.value))}
                aria-label="Years"
                className="min-h-10 rounded-xl border border-slate-300 bg-transparent px-2 dark:border-slate-700"
              />
              <input
                type="number"
                value={compoundsPerYear}
                onChange={(e) => setCompoundsPerYear(Number(e.target.value))}
                aria-label="Compounds per year"
                className="min-h-10 rounded-xl border border-slate-300 bg-transparent px-2 dark:border-slate-700"
              />
            </div>
            <p className="text-xs font-semibold">
              Simple Total: <strong>{(principal + simpleInterest).toFixed(2)}</strong> · Compound Total:{' '}
              <strong>{compoundAmount.toFixed(2)}</strong>
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
