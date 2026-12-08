# Data

`raw/` is not committed. To get the crop dataset (148 KB, 2,200 rows, 22 crops):

```bash
curl -sSfL -o backend/data/raw/crop_recommendation.csv \
  https://raw.githubusercontent.com/Gladiator07/Harvestify/master/Data-processed/crop_recommendation.csv
```

Expected SHA-256: `808e1d84a544647f1ab2fdae04f434b1842692d6be09eee18a5c2d43eb78d77c`

Then train the model: `cd backend && .venv/bin/python -m app.ml.train_crop`
