const { Router } = require('express');
const controller = require('../controllers/task.controller');
const validate = require('../middleware/validate.middleware');
const {
  createTaskSchema,
  updateTaskSchema,
  idParamSchema,
  listQuerySchema,
} = require('../validation/task.validation');

const router = Router();

router.post('/', validate(createTaskSchema, 'body'), controller.createTask);
router.get('/', validate(listQuerySchema, 'query'), controller.getTasks);
router.get('/:id', validate(idParamSchema, 'params'), controller.getTaskById);
router.patch(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(updateTaskSchema, 'body'),
  controller.updateTask,
);
router.delete('/:id', validate(idParamSchema, 'params'), controller.deleteTask);

module.exports = router;
