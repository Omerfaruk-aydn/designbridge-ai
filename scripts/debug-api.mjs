import http from 'node:http';

const data = JSON.stringify({ name: 'DesignBridge Demo Workspace' });

const req = http.request({
  hostname: 'localhost',
  port: 3001,
  path: '/v1/workspaces',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': '<SECRET_8eec9cf1>',
    'Content-Length': Buffer.byteLength(data),
  },
}, (res) => {
  let body = '';
  res.on('data', chunk => body += chunk);
  res.on('end', () => {
    console.log('STATUS:', res.statusCode);
    console.log('BODY:', body);
  });
});

req.on('error', (e) => console.error('Request error:', e.message));
req.write(data);
req.end();
