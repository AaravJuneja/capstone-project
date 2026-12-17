export const FEATURES = [
  "Pregnancies",
  "Glucose",
  "BloodPressure",
  "SkinThickness",
  "Insulin",
  "BMI",
  "DiabetesPedigreeFunction",
  "Age",
] as const;

export type Feature = (typeof FEATURES)[number];
export type Inputs = Record<Feature, number>;

export interface SliderConfig {
  min: number;
  max: number;
  step: number;
  unit: string;
  label: string;
  help?: string;
}

export const sliderConfigs: Record<Feature, SliderConfig> = {
  Pregnancies: { min: 0, max: 20, step: 1, unit: "", label: "Pregnancies" },
  Glucose: {
    min: 0,
    max: 200,
    step: 1,
    unit: "mg/dL",
    label: "Blood glucose",
  },
  BloodPressure: {
    min: 0,
    max: 140,
    step: 1,
    unit: "mm Hg",
    label: "Diastolic pressure",
  },
  SkinThickness: {
    min: 0,
    max: 110,
    step: 1,
    unit: "mm",
    label: "Skinfold thickness",
  },
  Insulin: {
    min: 0,
    max: 900,
    step: 1,
    unit: "μU/ml",
    label: "Insulin",
  },
  BMI: {
    min: 10,
    max: 80,
    step: 0.1,
    unit: "kg/m²",
    label: "BMI",
  },
  DiabetesPedigreeFunction: {
    min: 0.05,
    max: 2.5,
    step: 0.01,
    unit: "",
    label: "Family history score",
    help: "The Diabetes Pedigree Function summarizes diabetes in your family, taking into account which relatives had diabetes and how closely they’re related to you. If you don’t know this score, leave it at the demo default.",
  },
  Age: { min: 21, max: 100, step: 1, unit: "years", label: "Age" },
};

export const defaultInputs: Inputs = {
  Pregnancies: 0,
  Glucose: 100,
  BloodPressure: 70,
  SkinThickness: 20,
  Insulin: 80,
  BMI: 25,
  DiabetesPedigreeFunction: 0.5,
  Age: 30,
};

export interface Person {
  id: string;
  name: string;
  createdAt: string;
}

export interface Checkin {
  id: string;
  personId: string;
  date: string;
  inputs: Inputs;
  risk: number | null;
  bandHits: number;
  distGap: number;
}

export type Status = "safe" | "watch" | "warning";
