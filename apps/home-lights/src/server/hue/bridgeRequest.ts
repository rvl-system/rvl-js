import { readFileSync } from 'node:fs';
import { Agent, request } from 'node:https';
import { type PeerCertificate } from 'node:tls';

// Signify's private roots for a bridge's certificate, the active one first, as
// its "Using HTTPS" page gives them
const SIGNIFY_ROOTS = readFileSync(
  new URL('signify-roots.pem', import.meta.url),
  'utf8'
);

const TIME_LIMIT = 5000;

// The ID is what the bridge's certificate is issued for
export type Bridge = { address: string; id: string; applicationKey: string };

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

// Reads a path of the bridge's v2 API, as JSON. The calls share one
// connection kept alive between them, as Signify asks
export function createBridgeReader({
  address,
  id,
  applicationKey,
}: Bridge): (path: string) => Promise<unknown> {
  const agent = new Agent({
    keepAlive: true,
    maxSockets: 1,
    ca: SIGNIFY_ROOTS,
    checkServerIdentity: checkBridgeId(id),
  });
  return (path) =>
    new Promise((resolve, reject) => {
      const outgoing = request(
        {
          host: address,
          path,
          agent,
          headers: { 'hue-application-key': applicationKey },
          signal: AbortSignal.timeout(TIME_LIMIT),
        },
        (response) => {
          let body = '';
          response.setEncoding('utf8');
          response.on('data', (chunk: string) => {
            body += chunk;
          });
          response.on('error', reject);
          response.on('end', () => {
            if (response.statusCode !== 200) {
              reject(
                new Error(
                  `It answered ${path} with ${String(response.statusCode)}`
                )
              );
              return;
            }
            try {
              resolve(JSON.parse(body));
            } catch {
              reject(new Error(`It answered ${path} with something not JSON`));
            }
          });
        }
      );
      outgoing.on('error', reject);
      outgoing.end();
    });
}
