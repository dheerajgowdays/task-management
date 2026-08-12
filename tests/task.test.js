const fs = require('fs');
const path = require('path');
const request = require('supertest');
const app = require('../src/app');
const pool = require('../src/config/database');

// Ensures the schema exists, then wipes the table before every test so
// each test starts from a known, empty state.
beforeAll(async () => {
  const schema = fs.readFileSync(path.join(__dirname, '../db/schema.sql'), 'utf8');
  await pool.query(schema);
});

beforeEach(async () => {
  await pool.query('TRUNCATE TABLE tasks RESTART IDENTITY CASCADE');
});

afterAll(async () => {
  await pool.end();
});

function baseTask(overrides = {}) {
  return {
    title: 'Write API tests',
    description: 'Cover CRUD, validation, filtering, search and pagination',
    status: 'TODO',
    priority: 'HIGH',
    due_date: '2026-12-31',
    ...overrides,
  };
}

describe('GET /health', () => {
  it('returns 200 ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});

describe('POST /api/tasks', () => {
  it('creates a task and returns 201', async () => {
    const res = await request(app).post('/api/tasks').send(baseTask());

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: 'Write API tests',
      status: 'TODO',
      priority: 'HIGH',
    });
    expect(res.body.id).toBeDefined();
    expect(res.body.created_at).toBeDefined();
    expect(res.body.updated_at).toBeDefined();
  });

  it('applies default status and priority when omitted', async () => {
    const res = await request(app)
      .post('/api/tasks')
      .send({ title: 'Minimal task' });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('TODO');
    expect(res.body.priority).toBe('MEDIUM');
  });

  it('rejects a title that is too short', async () => {
    const res = await request(app).post('/api/tasks').send(baseTask({ title: 'A' }));
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });

  it('rejects a missing title', async () => {
    const res = await request(app).post('/api/tasks').send(baseTask({ title: undefined }));
    expect(res.status).toBe(400);
  });

  it('rejects an invalid status', async () => {
    const res = await request(app).post('/api/tasks').send(baseTask({ status: 'DOING' }));
    expect(res.status).toBe(400);
  });

  it('rejects an invalid priority', async () => {
    const res = await request(app).post('/api/tasks').send(baseTask({ priority: 'URGENT' }));
    expect(res.status).toBe(400);
  });

  it('rejects an invalid due_date', async () => {
    const res = await request(app).post('/api/tasks').send(baseTask({ due_date: 'not-a-date' }));
    expect(res.status).toBe(400);
  });
});

describe('GET /api/tasks/:id', () => {
  it('returns the task when it exists', async () => {
    const created = await request(app).post('/api/tasks').send(baseTask());

    const res = await request(app).get(`/api/tasks/${created.body.id}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(created.body.id);
  });

  it('returns 404 when the task does not exist', async () => {
    const res = await request(app).get('/api/tasks/999999');
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/not found/i);
  });

  it('returns 400 for a non-numeric id', async () => {
    const res = await request(app).get('/api/tasks/abc');
    expect(res.status).toBe(400);
  });
});

describe('PATCH /api/tasks/:id', () => {
  it('updates a task and returns 200', async () => {
    const created = await request(app).post('/api/tasks').send(baseTask());

    const res = await request(app)
      .patch(`/api/tasks/${created.body.id}`)
      .send({ status: 'IN_PROGRESS' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('IN_PROGRESS');
    expect(res.body.title).toBe(created.body.title);
  });

  it('returns 404 when updating a task that does not exist', async () => {
    const res = await request(app).patch('/api/tasks/999999').send({ status: 'DONE' });
    expect(res.status).toBe(404);
  });

  it('rejects an invalid status on update', async () => {
    const created = await request(app).post('/api/tasks').send(baseTask());
    const res = await request(app)
      .patch(`/api/tasks/${created.body.id}`)
      .send({ status: 'NOT_A_STATUS' });
    expect(res.status).toBe(400);
  });
});

describe('DELETE /api/tasks/:id', () => {
  it('deletes a task and returns 204', async () => {
    const created = await request(app).post('/api/tasks').send(baseTask());

    const res = await request(app).delete(`/api/tasks/${created.body.id}`);
    expect(res.status).toBe(204);

    const getRes = await request(app).get(`/api/tasks/${created.body.id}`);
    expect(getRes.status).toBe(404);
  });

  it('returns 404 when deleting a task that does not exist', async () => {
    const res = await request(app).delete('/api/tasks/999999');
    expect(res.status).toBe(404);
  });
});

describe('GET /api/tasks (list, filtering, search, pagination)', () => {
  beforeEach(async () => {
    await request(app).post('/api/tasks').send(
      baseTask({ title: 'Set up Node project', description: 'Bootstrap express app', status: 'DONE', priority: 'LOW' }),
    );
    await request(app).post('/api/tasks').send(
      baseTask({ title: 'Build REST endpoints', description: 'CRUD for tasks', status: 'IN_PROGRESS', priority: 'HIGH' }),
    );
    await request(app).post('/api/tasks').send(
      baseTask({ title: 'Write documentation', description: 'Explain the node backend', status: 'DONE', priority: 'MEDIUM' }),
    );
  });

  it('lists tasks with default pagination', async () => {
    const res = await request(app).get('/api/tasks');
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(3);
    expect(res.body.pagination).toMatchObject({ page: 1, limit: 10, total: 3 });
  });

  it('filters by status', async () => {
    const res = await request(app).get('/api/tasks?status=DONE');
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(2);
    expect(res.body.items.every((t) => t.status === 'DONE')).toBe(true);
  });

  it('filters by priority', async () => {
    const res = await request(app).get('/api/tasks?priority=HIGH');
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].priority).toBe('HIGH');
  });

  it('combines status and priority filters', async () => {
    const res = await request(app).get('/api/tasks?status=DONE&priority=LOW');
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].title).toBe('Set up Node project');
  });

  it('searches title and description with ILIKE (case-insensitive)', async () => {
    const res = await request(app).get('/api/tasks?search=node');
    expect(res.status).toBe(200);
    // Matches "Set up Node project" (title) and "Explain the node backend" (description)
    expect(res.body.items).toHaveLength(2);
  });

  it('paginates results', async () => {
    const pageOne = await request(app).get('/api/tasks?page=1&limit=2');
    expect(pageOne.body.items).toHaveLength(2);
    expect(pageOne.body.pagination).toMatchObject({ page: 1, limit: 2, total: 3, totalPages: 2 });

    const pageTwo = await request(app).get('/api/tasks?page=2&limit=2');
    expect(pageTwo.body.items).toHaveLength(1);
  });

  it('caps limit at 100', async () => {
    const res = await request(app).get('/api/tasks?limit=500');
    expect(res.status).toBe(200);
    expect(res.body.pagination.limit).toBe(100);
  });
});
