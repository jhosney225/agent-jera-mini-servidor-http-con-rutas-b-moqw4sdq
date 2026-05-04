
```javascript
import Anthropic from '@anthropic-ai/sdk';
import http from 'http';
import url from 'url';

const client = new Anthropic();

const PORT = 3000;

// Store conversation history for each session
const conversationHistory = new Map();

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  const query = parsedUrl.query;

  // Enable CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  try {
    // Route: GET /
    if (pathname === '/' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        message: 'Welcome to the Mini HTTP Server with Claude AI',
        endpoints: {
          'GET /': 'Server info',
          'GET /chat?message=<text>': 'Chat with Claude AI',
          'POST /chat': 'Chat with Claude AI (JSON body)',
          'GET /health': 'Health check',
          'GET /reset?sessionId=<id>': 'Reset conversation history'
        }
      }));
      return;
    }

    // Route: GET /health
    if (pathname === '/health' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
      }));
      return;
    }

    // Route: GET /chat?message=<text>
    if (pathname === '/chat' && req.method === 'GET') {
      const message = query.message;
      const sessionId = query.sessionId || 'default';

      if (!message) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Message parameter is required' }));
        return;
      }

      // Initialize conversation history if needed
      if (!conversationHistory.has(sessionId)) {
        conversationHistory.set(sessionId, []);
      }

      const history = conversationHistory.get(sessionId);

      // Add user message to history
      history.push({
        role: 'user',
        content: message
      });

      try {
        // Call Claude API with conversation history
        const response = await client.messages.create({
          model: 'claude-3-5-sonnet-20241022',
          max_tokens: 1024,
          messages: history
        });

        const assistantMessage = response.content[0].text;

        // Add assistant response to history
        history.push({
          role: 'assistant',
          content: assistantMessage
        });

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          sessionId,
          userMessage: message,
          assistantMessage,
          conversationLength: history.length,
          timestamp: new Date().toISOString()
        }));
      } catch (apiError) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          error: 'Failed to process message',
          details: apiError instanceof Error ? apiError.message : 'Unknown error'
        }));
      }
      return;
    }

    // Route: POST /chat with JSON body
    if (pathname === '/chat' && req.method === 'POST') {
      let body = '';

      req.on('data', chunk => {
        body += chunk.toString();
      });

      req.on('end', async () => {
        try {
          const data = JSON.parse(body);
          const message = data.message;
          const sessionId = data.sessionId || 'default';

          if (!message) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Message field is required' }));
            return;
          }

          // Initialize conversation history if needed
          if (!conversationHistory.has(sessionId)) {
            conversationHistory.set(sessionId, []);
          }

          const history = conversationHistory.get(sessionId);

          // Add user message to history
          history.push({
            role: 'user',
            content: message
          });

          try {
            // Call Claude API with conversation history
            const response = await client.messages.create({
              model: 'claude-3-5-sonnet-20241022',
              max_tokens: 1024,
              messages: history
            });

            const assistantMessage = response.content[0].text;

            // Add assistant response to history
            history.push({
              role: 'assistant',
              content: assistantMessage
            });

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
              sessionId,
              userMessage: message,
              assistantMessage,
              conversationLength: history.length,
              timestamp: new Date().toISOString()
            }));
          } catch (apiError) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
              error: 'Failed to process message',
              details: apiError instanceof Error ? apiError.message : 'Unknown error'
            }));
          }
        } catch (parseError) {
          res.