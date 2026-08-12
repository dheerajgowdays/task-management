const { z } = require('zod');

const STATUS_VALUES = ['TODO', 'IN_PROGRESS', 'DONE'];
const PRIORITY_VALUES = ['LOW', 'MEDIUM', 'HIGH'];

// A due_date must be a value JS Date() can parse (e.g. "2026-08-20" or full ISO).
const dueDateSchema = z
  .string()
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'due_date must be a valid date',
  });

const createTaskSchema = z.object({
  title: z
    .string({ required_error: 'title is required' })
    .trim()
    .min(2, 'title must be at least 2 characters')
    .max(150, 'title must be at most 150 characters'),
  description: z.string().trim().optional(),
  status: z.enum(STATUS_VALUES, {
    errorMap: () => ({ message: `status must be one of: ${STATUS_VALUES.join(', ')}` }),
  }).optional(),
  priority: z.enum(PRIORITY_VALUES, {
    errorMap: () => ({ message: `priority must be one of: ${PRIORITY_VALUES.join(', ')}` }),
  }).optional(),
  due_date: dueDateSchema.optional(),
});

// PATCH allows a partial update, but at least one field must be present.
const updateTaskSchema = createTaskSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
  });

const idParamSchema = z.object({
  id: z
    .string()
    .refine((val) => /^\d+$/.test(val), { message: 'id must be a positive integer' }),
});

const listQuerySchema = z.object({
  status: z.enum(STATUS_VALUES).optional(),
  priority: z.enum(PRIORITY_VALUES).optional(),
  search: z.string().trim().min(1).optional(),
  page: z
    .string()
    .optional()
    .transform((val) => (val === undefined ? 1 : Number(val)))
    .refine((val) => Number.isInteger(val) && val >= 1, { message: 'page must be a positive integer' }),
  limit: z
    .string()
    .optional()
    .transform((val) => (val === undefined ? 10 : Number(val)))
    .refine((val) => Number.isInteger(val) && val >= 1, { message: 'limit must be a positive integer' })
    .transform((val) => Math.min(val, 100)),
});

module.exports = {
  STATUS_VALUES,
  PRIORITY_VALUES,
  createTaskSchema,
  updateTaskSchema,
  idParamSchema,
  listQuerySchema,
};
