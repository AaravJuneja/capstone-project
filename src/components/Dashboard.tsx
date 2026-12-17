import { lazy, Suspense, useEffect, useState } from "react";
import {
  Baby, Cake, Dna, Droplets, HeartPulse, LoaderCircle, RotateCcw, Ruler,
  Scale, Syringe, type LucideIcon,
} from "lucide-react";
import { defaultInputs, FEATURES, sliderConfigs, type Feature, type Inputs } from "../lib/metrics";
import HealthCoach from "./HealthCoach";

const Tracking = lazy(() => import("./Tracking"));
const API_URL = import.meta.env.PUBLIC_API_URL ?? "https://capstone-project-l46z.onrender.com";

const icons: Record<Feature, LucideIcon> = {
  Pregnancies: Baby, Glucose: Droplets, BloodPressure: HeartPulse,
  SkinThickness: Ruler, Insulin: Syringe, BMI: Scale,
  DiabetesPedigreeFunction: Dna, Age: Cake,
};

interface Prediction {
  risk_score: number;
  contributions: Record<Feature, number>;
}

function Metrics({ inputs, update }: { inputs: Inputs; update: (next: Inputs) => void }) {
  return (
    <section className="panel flex flex-col lg:row-span-2">
      <div className="flex items-center justify-between mb-4">
        <h2>Health metrics</h2>
        <button className="text-brand-deep inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"
          onClick={() => update(defaultInputs)}><RotateCcw size={15} /> Reset</button>
      </div>
      <div className="metrics">
        {FEATURES.map((key) => {
          const { label, min, max, step, unit, help } = sliderConfigs[key];
          const helpId = help ? `${key}-help` : undefined;
          const Icon = icons[key];
          const progress = 100 * (inputs[key] - min) / (max - min);
          return (
            <div key={key}>
              <div className="flex items-center justify-between gap-1">
                <label htmlFor={key} className="flex items-center gap-2 text-[.94rem]">
                  <Icon className="text-brand-deep shrink-0" size={18} />{label}
                </label>
                <span className="whitespace-nowrap text-brand-deep font-semibold tabular-nums">
                  {inputs[key]} <span className="text-xs font-normal text-muted">{unit}</span>
                </span>
              </div>
              <input type="range" id={key} name={key} value={inputs[key]} min={min} max={max} step={step}
                aria-describedby={helpId}
                aria-valuetext={`${inputs[key]} ${unit}`.trim()}
                style={{ backgroundSize: `${progress}% 5px, 100% 5px` }}
                onChange={(e) => update({ ...inputs, [key]: e.target.valueAsNumber })} />
              {help && <p id={helpId} className="text-sm text-muted">{help}</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Gauge({ score }: { score: number | null }) {
  const band = score === null ? "" : score < 35 ? "Low" : score < 60 ? "Elevated" : "High";
  return (
    <div className="gauge">
      <svg viewBox="0 0 220 124" className="w-full" aria-hidden="true">
        {[[0, 34, "#72e4c5"], [35, 24, "#ffce77"], [60, 40, "#ff90a4"]].map(([start, length, color]) => (
          <path key={start} d="M12 110a98 98 0 0 1 196 0" fill="none" pathLength="100"
            stroke={String(color)} strokeWidth="14" strokeDasharray={`${length} 100`}
            strokeDashoffset={-Number(start)} />
        ))}
        {score !== null && (
          <circle cx="12" cy="110" r="9" transform={`rotate(${score * 1.8} 110 110)`}
            fill="white" stroke="#38205a" strokeWidth="4" />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-end font-semibold">
        {score !== null && <>
          <span className="gauge-number">{score.toFixed(1)}%</span>
          <span className="gauge-band">{band}</span>
        </>}
      </div>
    </div>
  );
}

function Breakdown({ prediction }: { prediction: Prediction | null }) {
  const points = FEATURES.map((key) => ({ key, value: (prediction?.contributions[key] ?? 0) * 100 }));
  const max = Math.max(...points.map(({ value }) => Math.abs(value)), 0.01);
  return (
    <section className="panel">
      <h2>What changed the score?</h2>
      <p className="mt-1 text-sm text-muted">
        Each bar compares one input with the dataset average, keeping the others fixed. Values are in percentage points.
      </p>
      <div className="my-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-teal" />Lower score</span>
        <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-[#be4368]" />Higher score</span>
      </div>
      <dl className="text-sm">
        {points.map(({ key, value }) => (
          <div className="impact" key={key}>
            <dt>{sliderConfigs[key].label}</dt>
            <dd className="flex items-center gap-2">
              <div className="relative flex-1 h-3 bg-[#f6f4fa] rounded-sm" aria-hidden="true">
                <div className={`absolute h-full rounded-xs ${value < 0 ? "right-1/2 bg-teal" : "left-1/2 bg-[#be4368]"}`}
                  style={{ width: `${Math.abs(value) / max * 50}%` }} />
              </div>
              <span className="w-14 text-right font-semibold tabular-nums">
                {!prediction ? "…" : `${value > 0 ? "+" : ""}${value.toFixed(2)}`}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function Dashboard() {
  const [inputs, setInputs] = useState(defaultInputs);
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [error, setError] = useState("");
  const [tracking, setTracking] = useState(false);
  const score = prediction?.risk_score ?? null;

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const timeout = setTimeout(() => controller.abort("timeout"), 30000);
      try {
        const response = await fetch(`${API_URL}/predict`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(inputs), signal: controller.signal,
        });
        if (!response.ok) throw new Error();
        const data: Prediction = await response.json();
        if (!Number.isFinite(data.risk_score) || data.risk_score < 0 || data.risk_score > 100 ||
            !FEATURES.every((key) => Number.isFinite(data.contributions?.[key]))) throw new Error();
        if (!controller.signal.aborted) setPrediction(data);
      } catch {
        if (controller.signal.reason === "timeout") setError("The scoring service is taking longer than expected.");
        else if (!controller.signal.aborted) setError("Couldn’t get a score. Check your connection.");
      } finally {
        clearTimeout(timeout);
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [inputs]);

  function update(next: Inputs) {
    setError("");
    setPrediction(null);
    setInputs({ ...next });
  }

  return (
    <article className="dashboard px-5 sm:px-8 pt-8 sm:pt-10 pb-4">
      <header className="flex flex-wrap justify-between items-center gap-5 mb-7">
        <div>
          <h1 className="text-[clamp(2rem,4vw,2.65rem)] font-semibold leading-tight tracking-tight">Diabetes Risk Assessment</h1>
          <p className="mt-2 text-muted">Explore how eight health measures affect a model score. For education only.</p>
        </div>
        <div className="switcher" role="group" aria-label="Dashboard view">
          <button aria-pressed={!tracking} onClick={() => setTracking(false)}>Risk Assessment</button>
          <button aria-pressed={tracking} onClick={() => setTracking(true)}>My Tracking</button>
        </div>
      </header>

      {tracking ? (
        <Suspense fallback={<p role="status">Loading tracking…</p>}>
          <Tracking inputs={inputs} risk={score} unavailable={!!error} />
        </Suspense>
      ) : (
        <>
          <div className="grid gap-5 lg:grid-cols-[.82fr_1.18fr] lg:grid-rows-[auto_1fr] lg:gap-x-6">
            <div className="grid gap-5 lg:contents">
              <Metrics inputs={inputs} update={update} />
              <section className="score-panel" role="status" aria-live="polite" aria-atomic="true">
                <Gauge score={score} />
                <div>
                  <h2>Model score</h2>
                  {error ? <>
                    <p>{error}</p>
                    <button className="inline-flex gap-2 items-center underline mt-1 text-sm" onClick={() => update(inputs)}>
                      <RotateCcw size={14} />Try again
                    </button>
                  </> : score === null ? (
                    <p className="flex items-center gap-2"><LoaderCircle size={16} className="motion-safe:animate-spin" />Updating score…</p>
                  ) : <p>Move a slider to recalculate. <span className="hidden sm:inline">This score can’t diagnose diabetes or predict when it might develop.</span></p>}
                </div>
              </section>
            </div>
            <Breakdown prediction={prediction} />
          </div>
          <HealthCoach inputs={inputs} score={score} />
        </>
      )}
    </article>
  );
}
