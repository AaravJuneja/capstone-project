# Diabetes risk assessment

Class XII CBSE Artificial Intelligence capstone (Code 843), aligned with SDG 3. The app estimates diabetes risk from eight health metrics and shows which inputs affect the score. It also includes personal tracking, CSV import/export, an analysis page, and an optional AI health coach.

[Open the assessment](https://capstone.squeakyfiddlepro.me)

## Data and model

Nandita Pore’s [Healthcare Diabetes Dataset](https://www.kaggle.com/datasets/nanditapore/healthcare-diabetes) is included as [data/Healthcare-Diabetes.csv](data/Healthcare-Diabetes.csv) under the [Apache License 2.0](data/LICENSE.txt). Only the line endings have changed.

The dataset contains 2,768 rows and 778 distinct combinations of the eight inputs. The app uses a 100-tree random forest with depth 5. Of its 914 test rows, 844 match a profile in the 1,854 training rows.

The analysis compares the original results with a second experiment that removes repeated profiles and calculates clipping limits on training data alone. Its descriptive table excludes likely zero placeholders separately for each measurement. The story explores the 14 distinct profiles with glucose of 125 mg/dL.

With Bun and uv installed, run `bun run data` to regenerate the dataset statistics and `bun run train` to reproduce the model evaluation. Run `bun run train --save-model` to also rebuild `backend/model.pkl` under the pinned scikit-learn version.

The dashboard sends the eight slider values to the scoring service. Check-ins are saved in the browser under a nickname. CSV exports contain dates and measurements. Imports skip incomplete or out-of-range rows and do not generate scores.

Generating a plan shares age, BMI, glucose, diastolic pressure and the model score with an AI service through OpenRouter. You can opt in to include a summary of the selected profile’s check-ins.

## Stack

Astro, React, and Tailwind CSS on Cloudflare Workers; a FastAPI scoring service on Render; OpenRouter for the optional coach.

## Disclaimer

For education only. This app does not provide medical advice or a diagnosis.
