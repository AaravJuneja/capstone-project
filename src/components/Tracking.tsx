import { useMemo, useState } from "react";
import { ChartLine, ChevronDown, Download, Save, Trash2, Upload, UserPlus } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FEATURES, sliderConfigs, type Checkin, type Inputs, type Person } from "../lib/metrics";
import { assess, bandHits, distGap, riskSlope, statusClass, statusLabel } from "../lib/risk";
import {
  csvTemplate, download, exportCsv, loadSelected, loadStore, parseReportCsv,
  saveSelected, saveStore, today, uid, type Store,
} from "../lib/store";

interface Props {
  inputs: Inputs;
  risk: number | null;
  unavailable: boolean;
}

function checkin(personId: string, date: string, inputs: Inputs, risk: number | null): Checkin {
  return { id: uid(), personId, date, inputs, risk, bandHits: bandHits(inputs).count, distGap: distGap(inputs) };
}

function formatDate(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", {
    day: "numeric", month: "short", year: "numeric",
  });
}

function ScoreHistory({ readings }: { readings: Checkin[] }) {
  const scored = readings.filter((reading) => reading.risk !== null);
  const slope = riskSlope(scored.map((c) => c.risk));
  return (
    <section className="panel">
      <h2 className="flex items-center gap-2"><ChartLine size={22} className="text-brand-deep" />Score history</h2>
      {scored.length === 0 ? (
        <p className="text-muted mt-3">Save a scored check-in to start your chart.</p>
      ) : (
        <>
          <p className="text-muted mt-2">
            {slope === null ? "Save another scored check-in to see a trend." : (
              `Average change: ${slope > 0 ? "+" : ""}${slope} percentage points per check-in across the last ${Math.min(5, scored.length)} scores.`
            )}
          </p>
          <div className="h-56 mt-6">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={scored} margin={{ left: 0, right: 20, top: 6 }}>
                <CartesianGrid stroke="#eae5f1" vertical={false} />
                <XAxis dataKey="date" tickFormatter={(date) => formatDate(date).slice(0, -5)}
                  minTickGap={30} tick={{ fontSize: 12, fill: "#59536b" }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} unit="%" width={42}
                  tick={{ fontSize: 12, fill: "#59536b" }} axisLine={false} tickLine={false} />
                <Tooltip labelFormatter={(date) => formatDate(String(date))}
                  formatter={(value) => [`${Number(value).toFixed(1)}%`, "Model score"]} />
                <Line dataKey="risk" stroke="#7e3fb8" strokeWidth={3} dot={{ r: 4, fill: "white" }} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="text-sm text-muted">Each point is one scored check-in, in date order. Changes reflect the model’s inputs.</p>
        </>
      )}
    </section>
  );
}

export default function Tracking({ inputs, risk, unavailable }: Props) {
  const [store, setStore] = useState(loadStore);
  const [selectedId, setSelectedId] = useState(loadSelected);
  const [name, setName] = useState("");
  const [date, setDate] = useState(today);
  const [notice, setNotice] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const selected = store.persons.find((p) => p.id === selectedId);
  const mine = useMemo(() => store.checkins.filter((c) => c.personId === selectedId)
    .sort((a, b) => a.date.localeCompare(b.date)), [store, selectedId]);

  function select(id: string) {
    setSelectedId(id);
    saveSelected(id);
    setNotice("");
    setErrors([]);
  }

  function persist(next: Store, message: string) {
    try {
      saveStore(next);
    } catch {
      setNotice("Couldn’t save changes. Check your browser’s storage settings and available space.");
      return false;
    }
    setStore(next);
    setNotice(message);
    setErrors([]);
    return true;
  }

  function addProfile() {
    if (!name.trim()) return;
    const person: Person = { id: uid(), name: name.trim(), createdAt: new Date().toISOString() };
    if (persist({ ...store, persons: [...store.persons, person] }, "")) {
      select(person.id);
      setName("");
    }
  }

  function removeProfile() {
    if (!selected || !confirm(`Delete ${selected.name} and all their check-ins from this browser?`)) return;
    const persons = store.persons.filter((p) => p.id !== selectedId);
    const checkins = store.checkins.filter((c) => c.personId !== selectedId);
    if (persist({ persons, checkins }, "")) select("");
  }

  function save() {
    if (!selected || risk === null || !date) return;
    const next = checkin(selected.id, date, inputs, risk);
    persist({ ...store, checkins: [...store.checkins, next] }, `Saved ${selected.name}’s check-in for ${formatDate(date)}.`);
  }

  async function importFile(file: File) {
    let text: string;
    try {
      text = await file.text();
    } catch {
      setErrors(["Couldn’t read the file. Select a CSV file and try again."]);
      return;
    }
    const { rows, errors } = parseReportCsv(text);
    const imported = rows.map((row) => checkin(selectedId, row.date, row.inputs, null));
    if (imported.length) {
      persist({ ...store, checkins: [...store.checkins, ...imported] },
        `Imported ${imported.length} ${imported.length === 1 ? "reading" : "readings"} without scores.`);
    } else setNotice("");
    setErrors(errors);
  }

  return (
    <div className="space-y-6">
      <section className="panel">
        <h2>Profiles</h2>
        <p className="text-muted mt-2">Use a nickname to keep readings together. Check-ins are saved in this browser. Export a CSV to keep a copy of your readings.</p>
        <div className="flex flex-wrap gap-4 justify-between mt-5">
          {store.persons.length > 0 && (
            <div className="flex items-center gap-3 flex-wrap min-w-0">
              <select value={selectedId} onChange={(e) => select(e.target.value)} aria-label="Current profile">
                <option value="">Select a profile</option>
                {store.persons.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              {selected && <button onClick={removeProfile} className="inline-flex gap-2 items-center text-red-800 text-sm hover:underline">
                <Trash2 size={16} />Delete profile
              </button>}
            </div>
          )}
          <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); addProfile(); }}>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} maxLength={48}
              placeholder="New profile nickname" aria-label="New profile nickname" required />
            <button className="primary" disabled={!name.trim()}><UserPlus size={17} />Add profile</button>
          </form>
        </div>
      </section>
      {notice && <p role="status" className="text-brand-deep font-semibold">{notice}</p>}
      {selected && (
        <>
          <section className="rounded-3xl bg-brand-soft p-5 sm:p-7 flex flex-wrap items-center justify-between gap-5">
            <div>
              <h2>New check-in for {selected.name}</h2>
              <p className="text-muted mt-2">
                {risk === null ? (unavailable ? "Return to Risk Assessment to retry scoring." : "Waiting for the current score…") : (
                  <>Save the current slider settings and model score of <strong className="text-brand-deep font-semibold">{risk.toFixed(1)}%</strong>.</>
                )}
              </p>
            </div>
            <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); save(); }}>
              <input type="date" aria-label="Check-in date" value={date} onChange={(e) => setDate(e.target.value)} required />
              <button className="primary" disabled={risk === null || !date}><Save size={17} />Save check-in</button>
            </form>
          </section>
          <ScoreHistory readings={mine} />
          <section className="panel">
            <div className="flex flex-wrap justify-between gap-4 items-center">
              <h2>Saved readings ({mine.length})</h2>
              <div className="flex flex-wrap gap-2">
                <label className="secondary cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-brand-deep">
                  <Upload size={16} />Import CSV
                  <input type="file" className="sr-only" accept=".csv,text/csv" onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void importFile(file);
                    e.target.value = "";
                  }} />
                </label>
                <button className="secondary" onClick={() => download("template.csv", csvTemplate())}>Template</button>
                <button className="secondary" disabled={!mine.length} onClick={() => download(`${selected.name}-checkins.csv`, exportCsv(mine))}>
                  <Download size={16} />Export CSV
                </button>
              </div>
            </div>
            <p className="text-muted text-sm mt-3">CSV files include dates and measurements only. Imported readings don’t receive an automatic score.</p>
            {errors.length > 0 && <ul role="alert" className="mt-4 text-sm text-red-800">
              {errors.map((msg, i) => <li key={i}>{msg}</li>)}
            </ul>}
            {mine.length === 0 ? <p className="mt-5">Save a check-in above or download the template to import past readings.</p> : (
              <ul className="mt-5 divide-y divide-[#e4dfee]">
                {[...mine].reverse().map((c) => {
                  const status = assess(c.risk, c.bandHits, c.distGap);
                  return (
                    <li key={c.id} className="flex items-start gap-2 py-2">
                      <details className="flex-1 group">
                        <summary className="flex gap-2 items-center py-2 cursor-pointer text-sm sm:text-base">
                          <ChevronDown size={16} className="shrink-0 group-open:rotate-180" />
                          <span>{formatDate(c.date)}</span>
                          <span className="ml-auto font-semibold">{c.risk === null ? "Unscored" : `${c.risk.toFixed(1)}%`}</span>
                        </summary>
                        <dl className="grid sm:grid-cols-2 gap-x-8 gap-y-2 py-4 text-sm">
                          {FEATURES.map((key) => <div key={key} className="flex justify-between gap-2">
                            <dt className="text-muted">{sliderConfigs[key].label}</dt>
                            <dd>{c.inputs[key]} {sliderConfigs[key].unit}</dd>
                          </div>)}
                        </dl>
                        <p className="text-sm text-muted mb-3 leading-relaxed">
                          <span className={`inline-block mr-2 px-2 rounded-md font-semibold ${statusClass[status]}`}>{statusLabel[status]}</span>
                          {c.bandHits} of 8 measurements reached the median for records labelled with diabetes. Distance difference: {c.distGap}.
                        </p>
                      </details>
                      <button className="text-muted p-2 hover:text-red-800" aria-label={`Delete reading for ${formatDate(c.date)}`}
                        onClick={() => {
                          if (confirm(`Delete the reading for ${formatDate(c.date)}?`)) {
                            persist({ ...store, checkins: store.checkins.filter((item) => item.id !== c.id) }, "Reading deleted.");
                          }
                        }}><Trash2 size={18} /></button>
                    </li>
                  );
                })}
              </ul>
            )}
            {mine.length > 0 && <details className="mt-4 text-sm text-muted max-w-[74ch]">
              <summary className="font-semibold text-brand-deep cursor-pointer">How do tracking flags work?</summary>
              <p className="mt-2">Flags use the score when available, the number of measurements at or above the diabetes group’s medians, and the difference in distance to the two groups’ averages. A negative difference means the profile is closer to the diabetes group.</p>
              <p className="mt-2">These comparisons use the original dataset, including repeated records and missing values recorded as zero. They are experimental and can’t identify early signs of illness.</p>
            </details>}
          </section>
        </>
      )}
    </div>
  );
}
