const path = require('path');
const express = require('express');
const { SequentialAI } = require('@sequential-ai/sdk');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function createClient(source = {}) {
  return new SequentialAI({
    apiKey: source.apiKey || process.env.SEQUENTIAL_API_KEY || 'test-api-key',
    baseURL: source.baseURL || 'http://localhost:5000/api/v1',
  });
}

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.post('/test', async (req, res) => {
  try {
    const client = createClient(req.body);
    const tasks = await client.tasks.list();

    res.json({
      success: true,
      message: 'Successfully queried the main sequential server!',
      clientBaseUrl: client.baseURL,
      data: tasks,
    });
  } catch (error) {
    console.error('Error querying SDK:', error);
    res.status(error.status || 500).json({ success: false, error: error.message, details: error.body });
  }
});

app.post('/create-task', async (req, res) => {
  try {
    const client = createClient(req.body);
    const task = await client.tasks.create({
      query: req.body.query || 'What is the meaning of life?',
      mode: req.body.mode || 'FAST',
      responseFormat: req.body.responseFormat,
      includeTrace: req.body.includeTrace,
      taskSpec: req.body.taskSpec,
    });

    res.json({ success: true, task });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, error: error.message, details: error.body });
  }
});

app.post('/run-task', async (req, res) => {
  try {
    const client = createClient(req.body);
    const task = await client.tasks.run({
      query: req.body.query || 'What is the meaning of life?',
      mode: req.body.mode || 'FAST',
      responseFormat: req.body.responseFormat,
      includeTrace: req.body.includeTrace,
      taskSpec: req.body.taskSpec,
      pollInterval: 1500,
      timeout: 300000,
    });

    res.json({ success: true, task });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, error: error.message, details: error.body });
  }
});

app.get('/task/:id', async (req, res) => {
  try {
    const client = createClient(req.query);
    const task = await client.tasks.retrieve(req.params.id);

    res.json({ success: true, task });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, error: error.message, details: error.body });
  }
});

app.post('/task/:id/cancel', async (req, res) => {
  try {
    const client = createClient(req.body);
    const task = await client.tasks.cancel(req.params.id);

    res.json({ success: true, task });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, error: error.message, details: error.body });
  }
});

app.get('/task/:id/stream', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  try {
    const client = createClient(req.query);
    for await (const event of client.tasks.stream(req.params.id)) {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    }
    res.write('event: done\ndata: {}\n\n');
    res.end();
  } catch (error) {
    res.write(`event: error\ndata: ${JSON.stringify({ error: error.message })}\n\n`);
    res.end();
  }
});

app.listen(PORT, () => {
  console.log(`SDK Test Playground running at http://localhost:${PORT}`);
});
