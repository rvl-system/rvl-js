import type { NodeStatus } from 'rvl-node';
import { afterEach, beforeEach, expect, test } from 'vitest';

import type { ConfigureFields, Fleet } from '../src/common/messages.ts';
import {
  answering,
  board,
  type Client,
  silent,
  startTestHost,
} from './harness.ts';

type TestHost = Awaited<ReturnType<typeof startTestHost>>;

// Until the server's first listing ends
const OFFLINE: Fleet = { interface: 'en0', listed: false, connected: false };
const ONLINE: Fleet = {
  interface: 'en0',
  listed: false,
  connected: true,
  deviceId: 4,
};
const LISTED: Fleet = { ...ONLINE, listed: true };

let fleet: TestHost;

beforeEach(async () => {
  fleet = await startTestHost();
});

afterEach(() => fleet.stop());

// A client on a joined fleet with boards 2 and 3 listed, its frames consumed
async function connectListed(): Promise<Client> {
  const client = await fleet.connect();
  await client.next();
  await fleet.join(4);
  await client.next();
  await fleet.answer(fleet.calls('getNodes')[0], [board(2), board(3)]);
  // The boards, then the fleet as listed
  await client.next();
  await client.next();
  return client;
}

test('a client gets hello with the fleet and no boards', async () => {
  const client = await fleet.connect();
  expect(await client.next()).toEqual({
    type: 'hello',
    fleet: OFFLINE,
    boards: [],
  });
  expect(fleet.calls('getNodes')).toHaveLength(0);
});

test('joining the fleet tells every client and lists the boards at once', async () => {
  const client = await fleet.connect();
  await client.next();
  await fleet.join(4);
  expect(await client.next()).toEqual({ type: 'fleet', fleet: ONLINE });
  const [listing] = fleet.calls('getNodes');
  await fleet.answer(listing, [board(3), board(2, { nickname: 'Mini 1' })]);
  expect(await client.next()).toEqual({
    type: 'boards',
    boards: [answering(board(2, { nickname: 'Mini 1' })), answering(board(3))],
  });
});

test('the first listing sends the boards, then the fleet as listed', async () => {
  const client = await fleet.connect();
  await client.next();
  await fleet.join(4);
  expect(await client.next()).toEqual({ type: 'fleet', fleet: ONLINE });
  await fleet.answer(fleet.calls('getNodes')[0], [board(2)]);
  expect(await client.next()).toEqual({
    type: 'boards',
    boards: [answering(board(2))],
  });
  expect(await client.next()).toEqual({ type: 'fleet', fleet: LISTED });
});

test('a client connecting after the join gets the roster in hello', async () => {
  await connectListed();
  const second = await fleet.connect();
  expect(await second.next()).toEqual({
    type: 'hello',
    fleet: LISTED,
    boards: [answering(board(2)), answering(board(3))],
  });
});

test('boards are listed every 5 s, dropped after three misses and taken back', async () => {
  const client = await connectListed();
  await fleet.advance(5000);
  expect(fleet.calls('getNodes')).toHaveLength(2);
  await fleet.answer(fleet.calls('getNodes')[1], [board(3)]);
  expect(await client.next()).toEqual({
    type: 'boards',
    boards: [silent(board(2)), answering(board(3))],
  });
  await fleet.advance(5000);
  await fleet.answer(fleet.calls('getNodes')[2], [board(3)]);
  expect(await client.next()).toEqual({
    type: 'boards',
    boards: [silent(board(2)), answering(board(3))],
  });
  await fleet.advance(5000);
  await fleet.answer(fleet.calls('getNodes')[3], [board(3)]);
  expect(await client.next()).toEqual({
    type: 'boards',
    boards: [answering(board(3))],
  });
  await fleet.advance(5000);
  await fleet.answer(fleet.calls('getNodes')[4], [board(2), board(3)]);
  expect(await client.next()).toEqual({
    type: 'boards',
    boards: [answering(board(2)), answering(board(3))],
  });
});

test('a board that answers under a new device ID stays one board', async () => {
  const client = await connectListed();
  await fleet.advance(5000);
  const moved = board(7, { hardwareId: board(2).hardwareId });
  await fleet.answer(fleet.calls('getNodes')[1], [moved, board(3)]);
  expect(await client.next()).toEqual({
    type: 'boards',
    boards: [answering(moved), answering(board(3))],
  });
});

test('a board that takes a device ID replaces the one that had it at once', async () => {
  const client = await connectListed();
  await fleet.advance(5000);
  const newcomer = board(2, { hardwareId: '24:dc:c3:00:00:ff' });
  await fleet.answer(fleet.calls('getNodes')[1], [newcomer, board(3)]);
  expect(await client.next()).toEqual({
    type: 'boards',
    boards: [answering(board(3)), answering(newcomer)],
  });
});

test('leaving the fleet stops the listing and rejoining resumes it', async () => {
  const client = await connectListed();
  await fleet.leave();
  expect(await client.next()).toEqual({
    type: 'fleet',
    fleet: { ...OFFLINE, listed: true },
  });
  await fleet.advance(5000);
  expect(fleet.calls('getNodes')).toHaveLength(1);
  await fleet.join(4);
  expect(await client.next()).toEqual({ type: 'fleet', fleet: LISTED });
  expect(fleet.calls('getNodes')).toHaveLength(2);
});

test('a changed device ID tells every client and leaves the listing as it was', async () => {
  const client = await connectListed();
  await fleet.changeDeviceId(27);
  expect(await client.next()).toEqual({
    type: 'fleet',
    fleet: { interface: 'en0', listed: true, connected: true, deviceId: 27 },
  });
  expect(fleet.calls('getNodes')).toHaveLength(1);
  await fleet.advance(5000);
  expect(fleet.calls('getNodes')).toHaveLength(2);
});

test('an rvl-node error reaches onFleetError', () => {
  const error = new Error('Another RVL Node holds port 4979');
  fleet.fail(error);
  expect(fleet.onFleetError).toHaveBeenCalledWith(error);
});

test('identify asks rvl-node and answers the requester after the roster', async () => {
  const client = await connectListed();
  const second = await fleet.connect();
  await second.next();
  client.send({
    type: 'identify',
    requestId: 7,
    hardwareId: board(2).hardwareId,
  });
  await fleet.flush();
  const [call] = fleet.calls('identifyNode');
  expect(call.args).toEqual([2]);
  const renamed = board(2, { nickname: 'Mini 1' });
  await fleet.answer(call, renamed);
  const roster = [answering(renamed), answering(board(3))];
  expect(await client.next()).toEqual({ type: 'boards', boards: roster });
  expect(await client.next()).toEqual({
    type: 'result',
    requestId: 7,
    board: answering(renamed),
  });
  expect(await second.next()).toEqual({ type: 'boards', boards: roster });
  expect(second.frames).toHaveLength(0);
  const third = await fleet.connect();
  expect(await third.next()).toMatchObject({ type: 'hello', boards: roster });
});

test('an identify the board does not answer is an error result alone', async () => {
  const client = await connectListed();
  client.send({
    type: 'identify',
    requestId: 8,
    hardwareId: board(2).hardwareId,
  });
  await fleet.flush();
  await fleet.reject(
    fleet.calls('identifyNode')[0],
    'The board did not answer'
  );
  expect(await client.next()).toEqual({
    type: 'result',
    requestId: 8,
    error: 'The board did not answer',
  });
  expect(client.frames).toHaveLength(0);
});

const CONFIGURES: { fields: ConfigureFields; applied: Partial<NodeStatus> }[] =
  [
    { fields: { property: 'channel', value: 1 }, applied: { channel: 1 } },
    {
      fields: { property: 'brightness', value: 128 },
      applied: { brightness: 128 },
    },
    {
      fields: { property: 'pixelCount', value: 24 },
      applied: { pixelCount: 24 },
    },
    {
      fields: { property: 'colorOrder', value: 'BGR' },
      applied: { colorOrder: 'BGR' },
    },
    {
      fields: { property: 'statusLedBrightness', value: 10 },
      applied: { statusLedBrightness: 10 },
    },
    {
      fields: { property: 'nickname', value: 'left bar' },
      applied: { nickname: 'left bar' },
    },
    {
      fields: { property: 'currentLimit', value: 3000 },
      applied: { currentLimit: 3000 },
    },
    {
      fields: { property: 'pixelOffset', value: 54 },
      applied: { pixelOffset: 54 },
    },
    {
      fields: { property: 'direction', value: 'reverse' },
      applied: { direction: 'reverse' },
    },
  ];

test.each(CONFIGURES)(
  'configure $fields.property sends the typed value and answers with the board',
  async ({ fields, applied }) => {
    const client = await connectListed();
    client.send({
      type: 'configure',
      requestId: 9,
      hardwareId: board(2).hardwareId,
      ...fields,
    });
    await fleet.flush();
    const [call] = fleet.calls('configureNode');
    expect(call.args).toEqual([2, fields.property, fields.value]);
    await fleet.answer(call, board(2, applied));
    expect(await client.next()).toMatchObject({ type: 'boards' });
    expect(await client.next()).toEqual({
      type: 'result',
      requestId: 9,
      board: answering(board(2, applied)),
    });
  }
);

test('a nickname another board has is refused, and rvl-node is not asked', async () => {
  const client = await fleet.connect();
  await client.next();
  await fleet.join(4);
  await client.next();
  await fleet.answer(fleet.calls('getNodes')[0], [
    board(2),
    board(3, { nickname: 'left bar' }),
  ]);
  await client.next();
  await client.next();
  client.send(configureWith('nickname', 'left bar'));
  expect(await client.next()).toEqual({
    type: 'result',
    requestId: 1,
    error: 'Another board is already named "left bar"',
  });
  expect(fleet.calls('configureNode')).toHaveLength(0);
});

test('an empty nickname is allowed while another board has none too', async () => {
  const client = await connectListed();
  client.send(configureWith('nickname', ''));
  await fleet.flush();
  const [call] = fleet.calls('configureNode');
  expect(call.args).toEqual([2, 'nickname', '']);
  await fleet.answer(call, board(2));
  expect(await client.next()).toMatchObject({ type: 'boards' });
  expect(await client.next()).toEqual({
    type: 'result',
    requestId: 1,
    board: answering(board(2)),
  });
});

const UNREADABLE: [string, string][] = [
  ['text that is not JSON', 'not json'],
  ['an array', '[]'],
  [
    'a missing requestId',
    JSON.stringify({ type: 'identify', hardwareId: board(2).hardwareId }),
  ],
];

function configureWith(property: string, value: unknown): object {
  return {
    type: 'configure',
    requestId: 1,
    hardwareId: board(2).hardwareId,
    property,
    value,
  };
}

const REFUSED: [string, object][] = [
  [
    'a hardwareId that is no string',
    { type: 'identify', requestId: 1, hardwareId: 2 },
  ],
  [
    'an unknown type',
    { type: 'reboot', requestId: 1, hardwareId: board(2).hardwareId },
  ],
  ['an unknown property', configureWith('mode', 1)],
  ['a string channel', configureWith('channel', '1')],
  ['a color order that is not one', configureWith('colorOrder', 'XYZ')],
  ['a direction that is not one', configureWith('direction', 'left')],
  ['a numeric nickname', configureWith('nickname', 5)],
];

async function expectKeptFromFleet(client: Client): Promise<void> {
  await fleet.flush();
  expect(fleet.calls('configureNode')).toHaveLength(0);
  expect(fleet.calls('identifyNode')).toHaveLength(0);
  expect(fleet.warn).toHaveBeenCalledTimes(1);
  expect(client.frames).toHaveLength(0);
  client.send({
    type: 'identify',
    requestId: 2,
    hardwareId: board(2).hardwareId,
  });
  await fleet.flush();
  expect(fleet.calls('identifyNode')).toHaveLength(1);
}

test.each(UNREADABLE)(
  '%s is ignored and the socket stays usable',
  async (_, text) => {
    const client = await connectListed();
    client.sendText(text);
    await expectKeptFromFleet(client);
  }
);

test.each(REFUSED)(
  '%s is answered with an error and the socket stays usable',
  async (_, message) => {
    const client = await connectListed();
    client.send(message);
    expect(await client.next()).toEqual({
      type: 'result',
      requestId: 1,
      error: 'The server does not understand the request',
    });
    await expectKeptFromFleet(client);
  }
);

test('a binary frame is ignored and the socket stays usable', async () => {
  const client = await connectListed();
  client.sendBinary();
  await expectKeptFromFleet(client);
});

test('a configure rvl-node rejects is an error result alone', async () => {
  const client = await connectListed();
  client.send({
    type: 'configure',
    requestId: 9,
    hardwareId: board(2).hardwareId,
    property: 'brightness',
    value: 10,
  });
  await fleet.flush();
  await fleet.reject(
    fleet.calls('configureNode')[0],
    'The board did not answer'
  );
  expect(await client.next()).toEqual({
    type: 'result',
    requestId: 9,
    error: 'The board did not answer',
  });
  expect(client.frames).toHaveLength(0);
});
