const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { app } = require('../server');

test('authentication endpoints rate-limit repeated attempts', async (t) => {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => {
    server.closeAllConnections();
    server.close(resolve);
  }));
  const address = server.address();
  const url = `http://127.0.0.1:${address.port}/api/auth/register`;

  for (let attempt = 1; attempt <= 21; attempt += 1) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}'
    });
    await response.arrayBuffer();
    assert.equal(response.status, attempt <= 20 ? 400 : 429);
  }
});
