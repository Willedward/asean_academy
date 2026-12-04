# ASEAN Academy

An ASEAN scholarship preparation platform in early development.

- [Planning and documentation index](docs/plan/README.md) links the current handoff,
  launch roadmap, reviewer guide, engineering runbooks and historical plans.
- [OCR extractor](ocr_extractor/README.md) covers exam PDF extraction and review.
- [Question categorizer](question_categorizer/README.md) covers Mathematics syllabus mapping.
- [Learning API](services/learning_api/README.md) covers application setup and the database.

Run the extractor from the repository root:

```bash
uv sync --project ocr_extractor --locked --extra paddle
uv run --project ocr_extractor --extra paddle ocr-extract extract backend_resources/sample_papers
uv run --project ocr_extractor ocr-extract review
```

Open http://localhost:8765 to compare source crops with editable text, LaTeX,
tables and diagrams. The default pipeline runs local models; failed or uncertain
regions go to human review without automatic vision API calls. Extracted content
remains `needs_review` until academic verification and publication are implemented.

Run the applications locally from the repository root:

```bash
corepack pnpm install
uv sync --project services/learning_api --locked
corepack pnpm dev:api
```

```bash
corepack pnpm dev:web
```

Open <http://localhost:3000>. See the [learning API guide](services/learning_api/README.md)
for local database and authentication setup.
