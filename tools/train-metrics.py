import argparse
import json
import pickle
from pathlib import Path
from tempfile import NamedTemporaryFile

import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import confusion_matrix
from sklearn.model_selection import train_test_split
from sklearn.svm import SVC
from sklearn.tree import DecisionTreeClassifier

root = Path(__file__).resolve().parent.parent
csv = root / "data" / "Healthcare-Diabetes.csv"
rows = np.loadtxt(csv, delimiter=",", skiprows=1)[:, 1:]
seed = 42

parser = argparse.ArgumentParser(description="Reproduce the model evaluation.")
parser.add_argument("--save-model", action="store_true", help="Also replace the backend model artifact.")
args = parser.parse_args()


def evaluate(records, *, original):
    inputs, labels = records[:, :-1], records[:, -1]
    train, test, y_train, y_test = train_test_split(
        inputs, labels, test_size=0.33, random_state=seed
    )
    seen = set(map(tuple, train))
    matches = sum(tuple(row) in seen for row in test)

    bounds = np.percentile(inputs if original else train, [50, 95], axis=0)
    train, test = np.clip(train, *bounds), np.clip(test, *bounds)
    forest = RandomForestClassifier(n_estimators=100, max_depth=5, random_state=seed)
    classifiers = {
        "Random forest": forest,
        "Decision tree": DecisionTreeClassifier(random_state=seed),
        "Linear SVM": SVC(kernel="linear", random_state=seed),
    }
    models = {}
    for name, model in classifiers.items():
        model.fit(train, y_train)
        predictions = model.predict(test)
        tn, fp, fn, tp = confusion_matrix(y_test, predictions, labels=[0, 1]).ravel().tolist()
        models[name] = {"tn": tn, "fp": fp, "fn": fn, "tp": tp}
    return {"train": len(train), "test": len(test), "matches": matches, "models": models}, forest


_, first = np.unique(rows[:, :-1], axis=0, return_index=True)
if len(first) != len(np.unique(rows, axis=0)):
    raise ValueError("Identical profiles have different outcome labels")

original_metrics, forest = evaluate(rows, original=True)
distinct_metrics, _ = evaluate(rows[np.sort(first)], original=False)
metrics = {"original": original_metrics, "distinct": distinct_metrics}
target = root / "src" / "data" / "model-metrics.json"
target.write_text(json.dumps(metrics, indent=2) + "\n", encoding="utf-8")
print(f"wrote {target}")

if args.save_model:
    model_path = root / "backend" / "model.pkl"
    with NamedTemporaryFile(dir=model_path.parent, delete_on_close=False) as artifact:
        pickle.dump(forest, artifact, protocol=pickle.HIGHEST_PROTOCOL)
        artifact.close()
        Path(artifact.name).replace(model_path)
