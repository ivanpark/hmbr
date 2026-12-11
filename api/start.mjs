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
const host = process.env.HMBR_API_HOST || '127.0.0.1';
if (host !== '127.0.0.1' && !(host === '0.0.0.0' && process.env.HMBR_INTERNAL_CONTAINER === 'YES')) {
  console.error('Non-loopback bind denied. Use an isolated, unpublished container network with HMBR_INTERNAL_CONTAINER=YES.');
  process.exit(1);
}
const server = createHmbrServer({token});
server.listen(port, host, () => {
  console.log(`HMBR internal API listening on ${host}:${port}. Never publish the API port.`);
});
