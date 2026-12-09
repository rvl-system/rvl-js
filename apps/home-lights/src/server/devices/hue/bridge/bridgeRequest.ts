import { readFileSync } from 'node:fs';
import { Agent, request } from 'node:https';
import type { PeerCertificate } from 'node:tls';

// Signify's private roots for a bridge's certificate, the active one first, as
// its "Using HTTPS" page gives them
const SIGNIFY_ROOTS = readFileSync(
  new URL('signify-roots.pem', import.meta.url),
  'utf8'
);

const TIME_LIMIT = 5000;

// The ID is what the bridge's certificate is issued for
export type Bridge = { address: string; id: string; applicationKey: string };

// The status, and the body as JSON
type BridgeAnswer = { status: number; body: unknown };

// One connection, kept alive between calls as Signify asks, so the listings
// and the lights' states go to the bridge one after the other. Made once, at
// the start
let connection: { bridge: Bridge; agent: Agent } | undefined;

// The certificate names the bridge's ID and not its address, so the check of
// its name is against the ID
function checkBridgeId(id: string) {
  return (_host: string, certificate: PeerCertificate): Error | undefined => {
    const name = certificate.subject.CN;
    return typeof name === 'string' && name.toLowerCase() === id.toLowerCase()
      ? undefined
      : new Error(`Its certificate is not for the bridge ${id}`);
  };
}

export function openBridgeConnection(bridge: Bridge): void {
  connection = {
    bridge,
    agent: new Agent({
      keepAlive: true,
      maxSockets: 1,
      ca: SIGNIFY_ROOTS,
      checkServerIdentity: checkBridgeId(bridge.id),
    }),
  };
}

// One call to the bridge's v2 API, with any status. Rejects when no answer
// comes, in 5 s, or when it isn't JSON
export function requestFromBridge(
  method: 'GET' | 'PUT',
  path: string,
  body?: unknown
): Promise<BridgeAnswer> {
  const opened = connection;
  if (opened === undefined) {
    return Promise.reject(new Error('No Philips Hue bridge is connected'));
  }
  const { bridge, agent } = opened;
  const payload = body === undefined ? undefined : JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const outgoing = request(
      {
        host: bridge.address,
        path,
        method,
        agent,
        headers: {
          'hue-application-key': bridge.applicationKey,
          ...(payload === undefined
            ? {}
            : {
                'content-type': 'application/json',
                'content-length': Buffer.byteLength(payload),
              }),
        },
        signal: AbortSignal.timeout(TIME_LIMIT),
      },
      (response) => {
        let text = '';
        response.setEncoding('utf8');
        response.on('data', (chunk: string) => {
          text += chunk;
        });
        response.on('error', reject);
        response.on('end', () => {
          try {
            resolve({
              status: response.statusCode ?? 0,
              body: JSON.parse(text),
            });
          } catch {
            reject(
              new Error(
                `It answered ${path} with ${String(response.statusCode)} and something not JSON`
              )
            );
          }
        });
      }
    );
    outgoing.on('error', reject);
    outgoing.end(payload);
  });
}
