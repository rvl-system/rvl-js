import { afterEach, beforeEach, expect, test } from 'vitest';

import {
  answering,
  board,
  type Client,
  silent,
  startTestHost,
} from './harness.ts';

type TestHost = Awaited<ReturnType<typeof startTestHost>>;

let fleet: TestHost;

beforeEach(async () => {
  fleet = await startTestHost();
});

afterEach(() => fleet.stop());

// A client on a joined fleet with boards 2 and 3 listed, its frames consumed
// and the host's calls so far forgotten
async function connectListed(): Promise<Client> {
  await fleet.join(4);
  await fleet.answer(fleet.calls('getNodes')[0], [board(2), board(3)]);
  const client = await fleet.connect();
  await client.next();
  fleet.onBoardsChange.mockClear();
  return client;
}

// Vitest fails a run on any uncaught exception, so its own listeners step
// aside while one is expected
async function collectUncaughtExceptions(
  act: () => Promise<void>
): Promise<unknown[]> {
  const thrown: unknown[] = [];
  const collect = (error: unknown) => {
    thrown.push(error);
  };
  const listeners = process.listeners('uncaughtException');
  process.removeAllListeners('uncaughtException');
  process.on('uncaughtException', collect);
  try {
    await act();
  } finally {
    process.off('uncaughtException', collect);
    for (const listener of listeners) {
      process.on('uncaughtException', listener);
    }
  }
  return thrown;
}

test('the boards are listed with no client connected', async () => {
  await fleet.join(4);
  expect(fleet.calls('getNodes')).toHaveLength(1);
  await fleet.advance(5000);
  expect(fleet.calls('getNodes')).toHaveLength(2);
});

test('the host gets the boards after every listing, changed or not', async () => {
  await fleet.join(4);
  expect(fleet.onBoardsChange).not.toHaveBeenCalled();
  await fleet.answer(fleet.calls('getNodes')[0], [board(3), board(2)]);
  const roster = [answering(board(2)), answering(board(3))];
  expect(fleet.onBoardsChange.mock.calls).toEqual([[roster]]);
  await fleet.advance(5000);
  await fleet.answer(fleet.calls('getNodes')[1], [board(2), board(3)]);
  expect(fleet.onBoardsChange.mock.calls).toEqual([[roster], [roster]]);
});

test('the host gets a board that missed a listing, marked as not answering', async () => {
  await connectListed();
  await fleet.advance(5000);
  await fleet.answer(fleet.calls('getNodes')[1], [board(3)]);
  expect(fleet.onBoardsChange.mock.calls).toEqual([
    [[silent(board(2)), answering(board(3))]],
  ]);
});

test('the host gets the boards after a board answers a configure or an identify', async () => {
  const client = await connectListed();
  client.send({
    type: 'configure',
    requestId: 1,
    hardwareId: board(2).hardwareId,
    property: 'pixelCount',
    value: 24,
  });
  await fleet.flush();
  const resized = board(2, { pixelCount: 24 });
  await fleet.answer(fleet.calls('configureNode')[0], resized);
  expect(fleet.onBoardsChange.mock.calls).toEqual([
    [[answering(resized), answering(board(3))]],
  ]);
  client.send({
    type: 'identify',
    requestId: 2,
    hardwareId: board(3).hardwareId,
  });
  await fleet.flush();
  const renamed = board(3, { nickname: 'Mini 1' });
  await fleet.answer(fleet.calls('identifyNode')[0], renamed);
  expect(fleet.onBoardsChange).toHaveBeenCalledTimes(2);
  // A named board lists ahead of an unnamed one
  expect(fleet.onBoardsChange).toHaveBeenLastCalledWith([
    answering(renamed),
    answering(resized),
  ]);
});

test('a throw from the host is uncaught, and the request still succeeds', async () => {
  const client = await connectListed();
  const failure = new Error('The host failed');
  fleet.onBoardsChange.mockImplementation(() => {
    throw failure;
  });
  const resized = board(2, { pixelCount: 24 });
  const thrown = await collectUncaughtExceptions(async () => {
    client.send({
      type: 'configure',
      requestId: 1,
      hardwareId: board(2).hardwareId,
      property: 'pixelCount',
      value: 24,
    });
    await fleet.flush();
    await fleet.answer(fleet.calls('configureNode')[0], resized);
  });
  expect(thrown).toEqual([failure]);
  expect(await client.next()).toEqual({
    type: 'boards',
    boards: [answering(resized), answering(board(3))],
  });
  expect(await client.next()).toEqual({
    type: 'result',
    requestId: 1,
    board: answering(resized),
  });
});
