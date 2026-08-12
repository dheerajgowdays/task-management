# Task Management API

A small, interview-ready REST API for managing tasks. Built to demonstrate
fundamental Node.js and Express backend skills: layered architecture, request
validation, parameterized SQL, filtering/search/pagination, and consistent
error handling.

This is a standalone project — no relation to any other API in this workspace.

## Purpose

Show a clean, minimal implementation of a CRUD backend:

- Express for HTTP routing
- PostgreSQL (via the `pg` driver, no ORM) for storage
- Zod for request validation
- A layered architecture that keeps HTTP, business logic, and SQL separate

No authentication, caching, or containerization is included by design — the
goal is to keep the surface area small and easy to read end-to-end.

## Architecture

```
Request
  → routes            (URL + HTTP method → controller, attaches validation)
  → middleware         (Zod validation, error handling)
  → controllers        (parse req/res, call service, set status code)
  → services            (business logic, e.g. "does this task exist?")
  → repositories        (raw parameterized SQL against PostgreSQL)
  → PostgreSQL
```

Each layer only talks to the layer directly below it:

| Layer | Responsibility |
|---|---|
| `routes/` | Maps HTTP verb + path to a controller, wires up validation middleware |
| `controllers/` | Reads `req`, calls the service, sends the HTTP response |
| `services/` | Business rules — e.g. throwing 404 when a task doesn't exist |
| `repositories/` | All SQL lives here, using parameterized queries only |
| `validation/` | Zod schemas for request body/params/query |
| `middleware/` | Generic validation runner + centralized error handler |
| `config/` | Database connection pool |

## Project structure

```
task-api/
├── db/
│   └── schema.sql
├── src/
│   ├── config/
│   │   └── database.js
│   ├── controllers/
│   │   └── task.controller.js
│   ├── middleware/
│   │   ├── error.middleware.js
│   │   └── validate.middleware.js
│   ├── repositories/
│   │   └── task.repository.js
│   ├── routes/
│   │   └── task.routes.js
│   ├── services/
│   │   └── task.service.js
│   ├── validation/
│   │   └── task.validation.js
│   ├── app.js
│   └── server.js
├── tests/
│   └── task.test.js
├── .env.example
├── jest.config.js
├── package.json
└── README.md
```

## Setup

### Prerequisites

- Node.js 18+
- A running PostgreSQL instance (local or remote)

### Install

```bash
npm install
```

### Environment variables

Copy `.env.example` to `.env` and adjust as needed:

```bash
cp .env.example .env
```

| Variable | Description | Default |
|---|---|---|
| `PORT` | Port the Express server listens on | `3000` |
| `PGHOST` | PostgreSQL host | `localhost` |
| `PGPORT` | PostgreSQL port | `5432` |
| `PGUSER` | PostgreSQL user | `postgres` |
| `PGPASSWORD` | PostgreSQL password | `postgres` |
| `PGDATABASE` | Database name | `task_management_db` |

These are standard `pg` environment variable names — the `pg` driver picks
them up automatically without any extra config code.

### Database setup

Create the database, then apply the schema:

```bash
createdb task_management_db
psql -d task_management_db -f db/schema.sql
```

(Or run the contents of `db/schema.sql` through any PostgreSQL client.)

### Run the server

```bash
npm start
```

The API will be available at `http://localhost:3000`.

## API endpoints

| Method | Path | Description | Success status |
|---|---|---|---|
| GET | `/health` | Health check | 200 |
| POST | `/api/tasks` | Create a task | 201 |
| GET | `/api/tasks` | List tasks (filter/search/paginate) | 200 |
| GET | `/api/tasks/:id` | Get a single task | 200 |
| PATCH | `/api/tasks/:id` | Update a task (partial) | 200 |
| DELETE | `/api/tasks/:id` | Delete a task | 204 |

### Task fields

| Field | Type | Notes |
|---|---|---|
| `id` | integer | Auto-generated |
| `title` | string | Required, 2–150 characters |
| `description` | string | Optional |
| `status` | enum | `TODO`, `IN_PROGRESS`, `DONE` (default `TODO`) |
| `priority` | enum | `LOW`, `MEDIUM`, `HIGH` (default `MEDIUM`) |
| `due_date` | date | Optional, must be a valid date |
| `created_at` | timestamp | Auto-generated |
| `updated_at` | timestamp | Auto-updated on every change |

### Query parameters for `GET /api/tasks`

| Param | Description |
|---|---|
| `status` | Filter by exact status |
| `priority` | Filter by exact priority |
| `search` | Case-insensitive `ILIKE` match against `title` and `description` |
| `page` | Page number, default `1` |
| `limit` | Page size, default `10`, capped at `100` |

Filters, search, and pagination can all be combined, e.g.:

```
GET /api/tasks?status=TODO&priority=HIGH&search=api&page=1&limit=20
```

### Error responses

| Status | Meaning |
|---|---|
| 400 | Request failed Zod validation |
| 404 | Task (or route) not found |
| 500 | Unexpected server error |

Error body shape:

```json
{ "error": "Validation failed", "details": ["title must be at least 2 characters"] }
```

## Request examples

### Create a task

```bash
curl -X POST http://localhost:3000/api/tasks \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Write API tests",
    "description": "Cover CRUD and validation",
    "status": "TODO",
    "priority": "HIGH",
    "due_date": "2026-09-01"
  }'
```

### List tasks with filters, search, and pagination

```bash
curl "http://localhost:3000/api/tasks?status=DONE&priority=HIGH&search=api&page=1&limit=10"
```

### Get a single task

```bash
curl http://localhost:3000/api/tasks/1
```

### Update a task

```bash
curl -X PATCH http://localhost:3000/api/tasks/1 \
  -H "Content-Type: application/json" \
  -d '{"status": "DONE"}'
```

### Delete a task

```bash
curl -X DELETE http://localhost:3000/api/tasks/1
```

## Testing

Tests run against a real PostgreSQL database (no mocking of the DB layer) —
set the same environment variables as above, pointing at a database you're
okay truncating between test runs.

```bash
npm test
```

The suite covers: create, list, get by id, update, delete, task-not-found,
invalid title / status / priority, filtering, search, and pagination.
