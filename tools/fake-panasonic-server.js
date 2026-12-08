// -----------------------------------------------------------------------------
// The fake Panasonic Blu-ray player as a real HTTP server, to exercise the
// integration in its locked-down container
// (node tools/fake-panasonic-server.js [port] [bd|uhd|legacy]).
// Not used by `npm test` (the tests never open a socket).
// -----------------------------------------------------------------------------

import { createServer } from 'node:http';
import { FakePanasonic } from '../test/helpers/fakePanasonic.js';

const port = Number(process.argv[2] ?? 80);
const variant = process.argv[3] ?? 'bd';
const player = new FakePanasonic({ host: `localhost:${port}`, variant }).play();

createServer((request, response) => {
  let body = '';
  request.on('data', (chunk) => {
    body += chunk;
  });
  request.on('end', () => {
    const url = new URL(request.url, 'http://localhost');
    const answer = player.handle(url.pathname, body, request.headers['user-agent']);
    console.log(`${request.method} ${url.pathname} ${body} -> ${answer.status} ${player.mode}`);
    response.writeHead(answer.status, { 'content-type': 'text/plain' }).end(answer.body);
  });
}).listen(port, () => console.log(`Fake Panasonic ${variant} on port ${port}`));
