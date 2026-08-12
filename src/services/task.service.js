const taskRepository = require('../repositories/task.repository');
const { AppError } = require('../middleware/error.middleware');

async function createTask(data) {
  return taskRepository.create(data);
}

async function getTasks({ status, priority, search, page, limit }) {
  const filters = { status, priority, search };

  const [items, total] = await Promise.all([
    taskRepository.findAll({ ...filters, page, limit }),
    taskRepository.count(filters),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(Math.ceil(total / limit), 1),
    },
  };
}

async function getTaskById(id) {
  const task = await taskRepository.findById(id);
  if (!task) {
    throw new AppError(404, `Task with id ${id} not found`);
  }
  return task;
}

async function updateTask(id, data) {
  // Ensures a 404 is thrown before attempting the update.
  await getTaskById(id);
  return taskRepository.update(id, data);
}

async function deleteTask(id) {
  // Ensures a 404 is thrown before attempting the delete.
  await getTaskById(id);
  await taskRepository.remove(id);
}

module.exports = { createTask, getTasks, getTaskById, updateTask, deleteTask };
