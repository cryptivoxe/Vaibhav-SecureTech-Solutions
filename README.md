# Vaibhav SecureTech Solution

Phase 1 frontend restructuring of the existing business management prototype.

## Run locally
Use a local static web server (do not rely on `file://` for PWA testing).

Python:
```bash
python -m http.server 8000
```
Then open http://localhost:8000

## Project structure
```text
.
├── index.html
├── recover.html
├── manifest.json
├── service-worker.js
├── logo.jpeg
├── assets/
│   ├── css/main.css
│   └── js/app.js
└── docs/PHASE-1-REQUIREMENTS.md
```

## Important
- Existing browser records remain in localStorage under `vstrecords` and counters under `vstcounters`.
- Keep using the same browser profile until the records are exported or migrated.
- This phase is frontend-only. No server-side database or authentication has been connected.
- Bootstrap 5, jsPDF, jsPDF-AutoTable and Chart.js are loaded from CDNs.
