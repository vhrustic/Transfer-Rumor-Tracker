# Transfer Rumor Tracker

A hands-on learning project for RAG, vector search, reranking, grounded citations, and a lightweight custom agent loop — built around a deliberately mundane but realistic domain: football transfer rumors, where the same fact can be reported, denied, and reversed multiple times before it's resolved.

The corpus mixes a hand-seeded synthetic transfer saga (with a built-in contradiction and a confirmed resolution, so certain failure modes are guaranteed to be reproducible) with live RSS football news, so you get both a controlled test case and a realistic, messy real-world one in the same system.

## What this app actually does

Given a natural-language question about a transfer situation, the app:

1. Embeds the question and does a vector similarity search over ingested news chunks (Qdrant)
2. Widens the candidate pool, then reranks it with an LLM that's explicitly instructed to prefer current, resolved information over stale or contradicted claims — not just topically similar text
3. Synthesizes a grounded answer from the top reranked chunks, with citations traceable back to specific source articles
4. Runs a confidence check on its own answer, and — if the answer looks under-supported *and* better source material plausibly exists — reformulates the question and retries once

The point of building it this way, one stage at a time, is that each stage is individually inspectable: you can see raw vector search results before reranking, reranked results before synthesis, and the agent's retry reasoning, not just a final answer.

## Tech stack

- **NestJS** (TypeScript) — API and pipeline orchestration
- **PostgreSQL** — system of record for articles (via TypeORM, migration-based schema)
- **Qdrant** — vector store for chunk embeddings
- **Google Gemini API** — embeddings (`gemini-embedding-001`) and LLM calls (rerank, synthesis, confidence check)
- **Docker Compose** — runs Postgres + Qdrant; the NestJS app itself runs locally, not in Docker

## Prerequisites

- Node.js and npm
- Docker and Docker Compose
- A free Gemini API key from [aistudio.google.com](https://aistudio.google.com) (no card required — free tier covers this project comfortably)

## Environment variables

Copy `.env.example` to `.env` and fill in your own Gemini key.

| Variable | Description | Example |
|---|---|---|
| `DB_HOST` | Postgres host | `localhost` |
| `DB_PORT` | Postgres port | `5432` |
| `DB_USER` | Postgres user | `tracker` |
| `DB_PASSWORD` | Postgres password | `tracker` |
| `DB_NAME` | Postgres database name | `transfer_tracker` |
| `QDRANT_URL` | Qdrant REST endpoint | `http://localhost:6333` |
| `QDRANT_COLLECTION` | Qdrant collection name (auto-created on boot if missing) | `transfer_chunks` |
| `GEMINI_API_KEY` | Your Gemini API key | *(secret — never commit this)* |
| `EMBEDDING_MODEL` | Embedding model name | `gemini-embedding-001` |
| `EMBEDDING_DIMENSIONS` | Output vector size (must match the Qdrant collection's configured size) | `768` |
| `RERANK_MODEL` | Model used for LLM-based reranking | `models/gemini-3.1-flash-lite-preview` |
| `SYNTHESIS_MODEL` | Model used for answer synthesis and the agent's confidence check | `models/gemini-3.1-flash-lite-preview` |

**Note on `EMBEDDING_DIMENSIONS`:** if you ever change this after the Qdrant collection already exists, you must delete and let it recreate — a dimension mismatch will fail every upsert with a `Wrong input: Vector dimension error`. See Troubleshooting below.

## Setup

```bash
# 1. Start Postgres and Qdrant
docker compose up -d

# 2. Configure environment
cp .env.example .env
# then edit .env and add your GEMINI_API_KEY

# 3. Install dependencies and run migrations
npm install
npm run migration:run

# 4. Start the app
npm run start:dev
```

The app runs at `http://localhost:3000`.

## Populating data

Run these once, in order, after the app is up:

```bash
# Load the synthetic seed saga (idempotent — safe to re-run)
curl -X POST http://localhost:3000/ingest/seed

# Pull live football news from BBC/Guardian/Sky RSS feeds (idempotent, re-run any time for fresh news)
curl -X POST http://localhost:3000/ingest/rss

# Embed every unembedded article into Qdrant (safe to re-run — only processes new articles)
curl -X POST http://localhost:3000/ingest/embed
```

## Endpoints

### Ingestion
| Method | Path | Description |
|---|---|---|
| `POST` | `/ingest/seed` | Load the synthetic transfer saga fixture |
| `POST` | `/ingest/rss` | Fetch and store new articles from configured RSS feeds |
| `POST` | `/ingest/embed` | Embed all articles that don't yet have a vector in Qdrant |
| `GET` | `/ingest/debug/points` | Inspect a sample of stored vectors + metadata directly from Qdrant |
| `GET` | `/articles` | List all stored articles, newest first (`?source=` to filter) |
| `GET` | `/articles/:id` | Fetch a single article |

### Retrieval and answering
| Method | Path | Description |
|---|---|---|
| `POST` | `/query` | Raw pipeline debug view — returns vector-search-only, pure-relevance-reranked, and recency-aware-reranked results side by side (no LLM answer) |
| `POST` | `/answer` | Full RAG pipeline — retrieval → rerank → synthesis, returns an answer with citations |
| `POST` | `/agent/answer` | Same as `/answer`, wrapped in the confidence-check/retry agent loop; returns `agentTrace` showing each attempt and the judge's reasoning |

All three take `{ "question": "..." }` in the request body.

## Testing the app

### Manually, via curl
```bash
curl -X POST http://localhost:3000/agent/answer \
  -H "Content-Type: application/json" \
  -d '{"question": "Is the Vidović to Rovanto deal off or still happening?"}'
```

Start with `/query` if you want to see the raw retrieval/rerank comparison before the LLM writes an answer — it's the most useful endpoint for understanding *why* an answer came out the way it did.

### Automated eval harness
A fixed set of test questions with expected outcomes lives in `src/eval/fixtures/eval-questions.json` and runs against a live server:

```bash
# with the app already running in another terminal
npm run eval
```

This checks each question's answer and citations against expected substrings (not exact matches, since LLM phrasing varies), and reports pass/fail with a non-zero exit code on failure — usable as a CI gate later if you take this further. Failures are informative on their own: they tell you whether a prompt or model change regressed something you'd already verified by hand.

## Project structure

```
src/
  ingestion/    — article storage, RSS + seed fixture loading
  embedding/    — Gemini embedding calls, Qdrant client/collection management
  retrieval/    — vector similarity search over Qdrant
  rerank/       — LLM-based reranking (relevance-only and recency-aware modes)
  query/        — orchestrates retrieval → rerank → synthesis, returns grounded answers
  agent/        — confidence-check + single-retry loop on top of the query pipeline
  eval/         — fixed-question regression test script
```

Each module maps to one stage of the pipeline: ingest → embed → retrieve → rerank → synthesize → judge. `QueryService` wires the middle stages together; `AgentService` wraps the whole thing with a judgment/retry layer.

## Known limitations (by design)

This is a learning project, not a production system. Deliberately out of scope:
- No authentication
- No production-grade scraping/rate-limit handling for RSS
- RSS articles are typically short snippets, not full article text — real production RAG would need a separate full-text scrape step
- No scheduling — ingestion is manually triggered via the endpoints above
- The confidence-check judge only sees chunk *titles*, not full retrieval recall, so it can't always distinguish "retrieval missed something" from "the corpus genuinely doesn't cover this"