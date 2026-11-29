# Paper pipeline

Runs daily at 00:30 UTC (or manually from GitHub Actions). Fetches the previous UTC day's papers from the official arXiv API for the categories in `config.yaml`, deduplicates by arXiv ID against Firestore, and writes new papers to `papers/{arxivId}`.

## Setup

```bash
cd paper-pipeline
python -m venv .venv && . .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python fetch_papers.py --dry-run              # no Firestore writes
```

For real runs, add a GitHub repository secret named **FIREBASE_SERVICE_ACCOUNT** containing the full service-account JSON. The workflow passes it as an environment variable; nothing is written to the repository. Locally you can set the same variable to the JSON text or to a key-file path.

Never commit a service-account file. Keys are gitignored.

`config.yaml` holds categories, interests, the daily pick count and the request delay. Scoring uses the interests list in phase 2.
