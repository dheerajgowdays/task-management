const express = require('express');
const taskRoutes = require('./routes/task.routes');
const { notFoundHandler, errorHandler } = require('./middleware/error.middleware');

const app = express();

app.use(express.json());

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api/tasks', taskRoutes);

// 404s for any unmatched route, then the central error handler.
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
