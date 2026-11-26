const http = require('http');

const options = {
  host: '127.0.0.1',
  port: parseInt(process.env.PORT, 10) || 5000,
  path: '/api/health',
  timeout: 3000,
};

const req = http.request(options, (res) => {
  // Any 2xx or 3xx HTTP status code is healthy
  if (res.statusCode >= 200 && res.statusCode < 400) {
    process.exit(0);
  } else {
    console.error(`Healthcheck failed with status: ${res.statusCode}`);
    process.exit(1);
  }
});

req.on('error', (err) => {
  console.error(`Healthcheck connection error: ${err.message}`);
  process.exit(1);
});

req.on('timeout', () => {
  req.destroy();
  console.error('Healthcheck timed out');
  process.exit(1);
});

req.end();
