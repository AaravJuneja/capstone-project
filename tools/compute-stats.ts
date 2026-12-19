import { writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { file } from "bun";
import { FEATURES, type Feature } from "../src/lib/metrics";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const csvPath = join(root, "data", "Healthcare-Diabetes.csv");
const outDir = join(root, "src", "data");

const raw = await file(csvPath).text();
const lines = raw.trim().split("\n");
const header = lines[0].split(",");
const idx: Record<string, number> = Object.fromEntries(
  header.map((h, i) => [h.trim(), i]),
);

type Row = Record<Feature | "Outcome", number>;
const rows: Row[] = lines.slice(1).map((line) => {
  const cells = line.split(",");
  const get = (k: string) => Number(cells[idx[k]]);
  return {
    Pregnancies: get("Pregnancies"),
    Glucose: get("Glucose"),
    BloodPressure: get("BloodPressure"),
    SkinThickness: get("SkinThickness"),
    Insulin: get("Insulin"),
    BMI: get("BMI"),
    DiabetesPedigreeFunction: get("DiabetesPedigreeFunction"),
    Age: get("Age"),
    Outcome: get("Outcome"),
  };
});

const round2 = (n: number) => Math.round(n * 100) / 100;

function quantile(sorted: number[], q: number) {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  return sorted[base] + (sorted[base + 1] !== undefined ? rest * (sorted[base + 1] - sorted[base]) : 0);
}

function stats(vals: number[]) {
  const sorted = [...vals].sort((a, b) => a - b);
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  const variance =
    vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length;
  return {
    mean: round2(mean),
    std: round2(Math.sqrt(variance)),
    median: round2(quantile(sorted, 0.5)),
    p75: round2(quantile(sorted, 0.75)),
  };
}

function pearson(xs: number[], ys: number[]) {
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    dx += (xs[i] - mx) ** 2;
    dy += (ys[i] - my) ** 2;
  }
  return num / Math.sqrt(dx * dy);
}

const diabetic = rows.filter((r) => r.Outcome === 1);
const healthy = rows.filter((r) => r.Outcome === 0);
const profiles = new Map<string, Row>();
for (const row of rows) {
  const key = FEATURES.map((f) => row[f]).join(",");
  const previous = profiles.get(key);
  if (previous && previous.Outcome !== row.Outcome) {
    throw new Error("Identical profiles have different outcome labels");
  }
  profiles.set(key, row);
}
const distinct = [...profiles.values()];
const missingZeros = new Set<Feature>(["Glucose", "BloodPressure", "SkinThickness", "Insulin", "BMI"]);

const features: Record<string, unknown> = {};
const means: Partial<Record<Feature, number>> = {};
const badRegionFeatures: Record<string, unknown> = {};
const diabeticCentroid: number[] = [];
const healthyCentroid: number[] = [];
const stds: number[] = [];

for (const f of FEATURES) {
  const all = rows.map((r) => r[f]);
  const d = diabetic.map((r) => r[f]);
  const h = healthy.map((r) => r[f]);
  const sAll = stats(all);
  const sD = stats(d);
  const sH = stats(h);
  const observed = distinct.filter((r) => !missingZeros.has(f) || r[f] !== 0);
  const values = observed.map((r) => r[f]);
  const { mean, median } = stats(values);
  features[f] = {
    n: observed.length,
    mean,
    median,
    diabetic: stats(observed.filter((r) => r.Outcome === 1).map((r) => r[f])).median,
    healthy: stats(observed.filter((r) => r.Outcome === 0).map((r) => r[f])).median,
    correlation: round2(pearson(values, observed.map((r) => r.Outcome))),
  };

  means[f] = sAll.mean;
  badRegionFeatures[f] = {
    bad_min: sD.median,
    diabetic_median: sD.median,
    diabetic_p75: sD.p75,
    diabetic_mean: sD.mean,
    healthy_median: sH.median,
  };
  diabeticCentroid.push(sD.mean);
  healthyCentroid.push(sH.mean);
  stds.push(sAll.std || 1);
}

const reading = 125;
const matching = distinct.filter((r) => r.Glucose === reading).sort((a, b) => a.Age - b.Age);
const ages = (outcome: number) => matching.filter((r) => r.Outcome === outcome).map((r) => r.Age);
const datasetStats = {
  rows: rows.length,
  diabetic: diabetic.length,
  healthy: healthy.length,
  distinct: distinct.length,
  example: {
    reading,
    rows: rows.filter((r) => r.Glucose === reading).length,
    withDiabetes: ages(1),
    withoutDiabetes: ages(0),
  },
  features,
};

const badRegion = {
  source: "Rows with Outcome=1 in data/Healthcare-Diabetes.csv",
  n_diabetic: diabetic.length,
  n_healthy: healthy.length,
  features: badRegionFeatures,
  centroids: {
    diabetic: diabeticCentroid.map(round2),
    healthy: healthyCentroid.map(round2),
    stds: stds.map(round2),
    order: [...FEATURES],
  },
};

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "dataset-stats.json"), JSON.stringify(datasetStats, null, 2) + "\n");
writeFileSync(join(outDir, "bad-region.json"), JSON.stringify(badRegion, null, 2) + "\n");

writeFileSync(join(root, "backend", "means.json"), JSON.stringify(means, null, 2) + "\n");

console.log(`rows=${rows.length} diabetic=${diabetic.length} healthy=${healthy.length}`);
console.log("wrote src/data/dataset-stats.json + src/data/bad-region.json + backend/means.json");
