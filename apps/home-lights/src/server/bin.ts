#!/usr/bin/env node
import { parseArgs } from 'node:util';

import { startServer } from './server.ts';

const DEFAULT_PORT = 4981;

const { values } = parseArgs({
  options: {
    port: { type: 'string', default: String(DEFAULT_PORT) },
    interface: { type: 'string' },
    dev: { type: 'boolean', default: false },
  },
});

const port = Number(values.port);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error(`--port must be a port number, got ${values.port}`);
  process.exit(1);
}

// Most likely a variable that wasn't read, which RVL off would hide
if (values.interface?.trim() === '') {
  console.error('--interface must name a network interface, got none');
  process.exit(1);
}

try {
  await startServer({
    port,
    networkInterface: values.interface,
    dev: values.dev,
    onFleetError: (error) => {
      console.error(error.message);
      process.exit(1);
    },
  });
} catch (error) {
  if (!(error instanceof Error)) {
    throw error;
  }
  const portInUse = 'code' in error && error.code === 'EADDRINUSE';
  console.error(
    portInUse
      ? `Port ${port} is in use. Is another home-lights running? Pick another with --port`
      : error.message
  );
  process.exit(1);
}

console.log(`home-lights is at http://localhost:${port}`);
