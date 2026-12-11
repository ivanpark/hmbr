import { createHmbrServer } from './server.mjs';
const token = process.env.HMBR_API_TOKEN;
if (!token || token.length < 24) {
  console.error('Set HMBR_API_TOKEN to a random secret of at least 24 characters; refusing unauthenticated startup.');
  process.exit(1);
}
const port = Number(process.env.HMBR_API_PORT || 8734);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('Invalid HMBR_API_PORT'); process.exit(1);
}
const server = createHmbrServer({token});
server.listen(port, '127.0.0.1', () => {
  console.log(`HMBR internal API listening on 127.0.0.1:${port} (not publicly exposed)`);
});
