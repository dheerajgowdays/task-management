const pool = require('../config/database');

const TASK_COLUMNS = 'id, title, description, status, priority, due_date, created_at, updated_at';

async function create({ title, description, status, priority, due_date }) {
  const query = `
    INSERT INTO tasks (title, description, status, priority, due_date)
    VALUES ($1, $2, COALESCE($3, 'TODO'), COALESCE($4, 'MEDIUM'), $5)
    RETURNING ${TASK_COLUMNS}
  `;
  const values = [title, description ?? null, status ?? null, priority ?? null, due_date ?? null];
  const { rows } = await pool.query(query, values);
  return rows[0];
}

async function findById(id) {
  const query = `SELECT ${TASK_COLUMNS} FROM tasks WHERE id = $1`;
  const { rows } = await pool.query(query, [id]);
  return rows[0] || null;
}

/**
 * Builds a WHERE clause + params from optional filters, shared by
 * findAll and count so the two stay in sync.
 */
function buildFilters({ status, priority, search }) {
  const conditions = [];
  const values = [];

  if (status) {
    values.push(status);
    conditions.push(`status = $${values.length}`);
  }

  if (priority) {
    values.push(priority);
    conditions.push(`priority = $${values.length}`);
  }

  if (search) {
    values.push(`%${search}%`);
    const idx = values.length;
    conditions.push(`(title ILIKE $${idx} OR description ILIKE $${idx})`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return { whereClause, values };
}

async function findAll({ status, priority, search, page, limit }) {
  const { whereClause, values } = buildFilters({ status, priority, search });
  const offset = (page - 1) * limit;

  const query = `
    SELECT ${TASK_COLUMNS}
    FROM tasks
    ${whereClause}
    ORDER BY created_at DESC
    LIMIT $${values.length + 1} OFFSET $${values.length + 2}
  `;
  const { rows } = await pool.query(query, [...values, limit, offset]);
  return rows;
}

async function count({ status, priority, search }) {
  const { whereClause, values } = buildFilters({ status, priority, search });
  const query = `SELECT COUNT(*)::int AS total FROM tasks ${whereClause}`;
  const { rows } = await pool.query(query, values);
  return rows[0].total;
}

async function update(id, fields) {
  const allowed = ['title', 'description', 'status', 'priority', 'due_date'];
  const setClauses = [];
  const values = [];

  for (const key of allowed) {
    if (Object.prototype.hasOwnProperty.call(fields, key)) {
      values.push(fields[key]);
      setClauses.push(`${key} = $${values.length}`);
    }
  }

  if (setClauses.length === 0) {
    return findById(id);
  }

  setClauses.push('updated_at = NOW()');
  values.push(id);

  const query = `
    UPDATE tasks
    SET ${setClauses.join(', ')}
    WHERE id = $${values.length}
    RETURNING ${TASK_COLUMNS}
  `;
  const { rows } = await pool.query(query, values);
  return rows[0] || null;
}

async function remove(id) {
  const query = 'DELETE FROM tasks WHERE id = $1 RETURNING id';
  const { rows } = await pool.query(query, [id]);
  return rows.length > 0;
}

module.exports = { create, findById, findAll, count, update, remove };
