import { useEffect, useRef, useState } from "react";
import { BrainCircuit, LoaderCircle } from "lucide-react";
import type { Inputs } from "../lib/metrics";
import { summarizeHistory } from "../lib/risk";
import { loadSelected, loadStore } from "../lib/store";

interface Props {
  inputs: Inputs;
  score: number | null;
}

export default function HealthCoach({ inputs, score }: Props) {
  const [tips, setTips] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [history, setHistory] = useState<{ name: string; trend: string } | null>(null);
  const [includeHistory, setIncludeHistory] = useState(false);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    const { persons, checkins } = loadStore();
    const id = loadSelected();
    const selected = persons.find((person) => person.id === id);
    if (!selected) return;
    const trend = summarizeHistory(checkins.filter((c) => c.personId === selected.id));
    if (trend) setHistory({ name: selected.name, trend });
  }, []);

  useEffect(() => {
    setTips([]);
    setLoading(false);
    setError(false);
    return () => request.current?.abort();
  }, [inputs, includeHistory]);

  async function generate() {
    if (score === null || loading) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError(false);
    setTips([]);
    const timeout = setTimeout(() => controller.abort("timeout"), 60000);
    try {
      const response = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patient: inputs, risk_score: score, trend: includeHistory ? history?.trend : undefined }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error();
      const payload: unknown = await response.json();
      if (!payload || typeof payload !== "object" || !("coach_advice" in payload)) throw new Error();
      const { coach_advice } = payload;
      if (typeof coach_advice !== "string" || !coach_advice.trim()) throw new Error();
      if (!controller.signal.aborted) setTips(coach_advice.trim().split(/\n+/));
    } catch {
      if (!controller.signal.aborted || controller.signal.reason === "timeout") setError(true);
    } finally {
      clearTimeout(timeout);
      if (controller === request.current) setLoading(false);
    }
  }

  return (
    <section className="mt-6 rounded-3xl bg-brand-soft p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-5">
        <div className="max-w-[62ch]">
          <h2 className="flex items-center gap-2"><BrainCircuit className="text-brand-deep" /> AI Health Coach</h2>
          <p className="mt-2 text-muted">Get three general wellness tips. Generating a plan shares your age, BMI, glucose, diastolic pressure and score with an AI service through OpenRouter.</p>
          {history && <label className="flex gap-2 items-center mt-3 text-sm cursor-pointer">
            <input type="checkbox" className="size-4 accent-brand-deep" checked={includeHistory}
              onChange={(event) => setIncludeHistory(event.target.checked)} />
            Include a summary of {history.name}’s saved check-ins
          </label>}
        </div>
        <button className="primary max-sm:w-full" onClick={generate} disabled={loading || score === null}>
          {loading && <LoaderCircle className="motion-safe:animate-spin" size={18} />}
          {loading ? "Generating plan…" : "Generate Action Plan"}
        </button>
      </div>
      {error && <p role="alert" className="mt-4 text-red-800">The coach couldn’t generate a plan. Please try again later.</p>}
      <div aria-live="polite">
        {tips.length > 0 && (
          <ol className="mt-6 space-y-3 list-decimal pl-6 marker:text-brand-deep marker:font-semibold">
            {tips.map((tip, i) => <li className="pl-2" key={i}>{tip}</li>)}
          </ol>
        )}
      </div>
    </section>
  );
}
