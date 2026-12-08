// -----------------------------------------------------------------------------
// The integration against the SDK's fake Gladys and fake players: discovery,
// states of the created devices (internal polling, no onPoll), commands,
// scene events, the UHD and legacy variants, a player that stops answering,
// quiet logs.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MUSIC_PLAYBACK_STATE as PLAYBACK } from '@gladysassistant/integration-sdk';
import { FakePanasonic, until } from './helpers/fakePanasonic.js';
import { configFor, createAll, createWorld } from './helpers/world.js';

const ID = 'ext:test-integration:panasonic-bluray:1';
const f = (key, slot = 1) => `ext:test-integration:panasonic-bluray:${slot}:${key}`;
const feature = (gladys, key) =>
  gladys.fake.discoveredDevices[0].features.find((item) => item.external_id === f(key));
const KEY = '0123456789ABCDEF0123456789ABCDEF';

async function created(options) {
  const world = await createWorld(options);
  await createAll(world.gladys);
  world.hub.startPolling();
  return world;
}

test('a configured player is discovered, even before it is added', async (t) => {
  const { gladys, app } = await createWorld();
  t.after(() => app.stop());
  const [device] = gladys.fake.discoveredDevices;
  assert.equal(device.external_id, ID);
  assert.equal(device.name, 'Panasonic Blu-ray');
  assert.equal(device.should_poll, false);
  assert.deepEqual(device.params, [{ name: 'PANASONIC_BLURAY_HOST', value: '192.0.2.20' }]);
  assert.equal(feature(gladys, 'power').name, 'Marche', 'French names by default');
  assert.equal(feature(gladys, 'position').read_only, true, 'no seek in the protocol');
  assert.equal(gladys.fake.states.length, 0, 'no state before the device exists');
  assert.equal(gladys.fake.connectionStatus.connected, true);
});

test('the created device gets every state, then only changes, from the internal timer', async (t) => {
  const player = new FakePanasonic().play();
  const { gladys, app } = await created({ players: [player] });
  t.after(() => app.stop());
  const poll = t.mock.method(gladys.fake, 'poll');

  assert.equal(gladys.fake.lastState(f('power')), 1);
  assert.equal(gladys.fake.lastState(f('mode')), 'Lecture');
  assert.equal(gladys.fake.lastState(f('playback_state')), PLAYBACK.PLAYING);
  assert.equal(gladys.fake.lastState(f('duration')), 5999);
  assert.equal(gladys.fake.lastState(f('position')), 754);

  const count = gladys.fake.states.length;
  await new Promise((resolve) => setTimeout(resolve, 80)); // several readings
  assert.equal(gladys.fake.states.length, count, 'nothing republished while nothing changes');

  player.mode = 'pause';
  await until(() => gladys.fake.lastState(f('playback_state')) === PLAYBACK.PAUSED, 1000, 'pause');
  player.press('OP_CL');
  await until(() => gladys.fake.lastState(f('mode')) === 'Tiroir ouvert', 1000, 'tray');
  assert.equal(gladys.fake.lastState(f('playback_state')), PLAYBACK.IDLE);
  assert.equal(gladys.fake.lastState(f('duration')), 0);
  player.mode = 'off';
  await until(() => gladys.fake.lastState(f('power')) === 0, 1000, 'standby');
  assert.equal(gladys.fake.lastState(f('mode')), 'Veille', 'Quick Start: standby answers');
  assert.equal(poll.mock.callCount(), 0, 'the core never had to poll');
});

test('a player that stops answering is off, then comes back; one log line each way', async (t) => {
  const player = new FakePanasonic().play();
  const lines = [];
  const logger = {};
  for (const level of ['debug', 'info', 'warn', 'error']) logger[level] = () => {};
  const { gladys, app } = await created({ players: [player], logger });
  t.after(() => app.stop());
  const previous = process.env.LOG_LEVEL;
  process.env.LOG_LEVEL = 'info';
  t.after(() => {
    process.env.LOG_LEVEL = previous;
  });
  const keep = (...args) => lines.push(args.map(String).join(' '));
  t.mock.method(console, 'log', keep);
  t.mock.method(console, 'error', keep);

  player.position += 30; // normal reading: nothing at info
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.deepEqual(lines, []);

  player.online = false;
  await until(() => gladys.fake.lastState(f('power')) === 0, 1000, 'off');
  assert.equal(gladys.fake.lastState(f('mode')), 'Éteint (ne répond pas)');
  assert.equal(gladys.fake.lastState(f('playback_state')), PLAYBACK.IDLE);
  await new Promise((resolve) => setTimeout(resolve, 60));
  player.online = true;
  await until(() => gladys.fake.lastState(f('power')) === 1, 1000, 'back');
  assert.equal(lines.length, 2, lines.join('\n'));
  assert.match(lines[0], /does not answer/);
  assert.match(lines[1], /answers/);
});

test('commands from Gladys reach the player and their result is published', async (t) => {
  const player = new FakePanasonic().play();
  const { gladys, app } = await created({ players: [player] });
  t.after(() => app.stop());
  const [device] = gladys.fake.discoveredDevices;
  const set = (key, value) => gladys.fake.setValue(device, feature(gladys, key), value);

  assert.deepEqual(await set('playback_state', PLAYBACK.PAUSED), { success: true });
  assert.equal(player.keys.at(-1), 'PAUSE');
  assert.equal(gladys.fake.lastState(f('playback_state')), PLAYBACK.PAUSED);
  await set('play', 1);
  assert.equal(player.mode, 'play');
  await set('next', 1);
  assert.equal(player.keys.at(-1), 'SKIPFWD');
  await set('up', 1);
  assert.equal(player.keys.at(-1), 'UP');
  await set('menu', 1);
  assert.equal(player.keys.at(-1), 'TITLE');
  await set('playback_state', PLAYBACK.IDLE);
  assert.equal(player.mode, 'stop');
  assert.equal(gladys.fake.lastState(f('playback_state')), PLAYBACK.IDLE);

  const refused = await set('pause', 1);
  assert.equal(refused.success, false, 'nothing to pause');
  assert.equal(refused.error.fr, "Rien n'est en lecture sur Panasonic Blu-ray.");
  await set('power', 0);
  assert.equal(player.keys.at(-1), 'POWEROFF');
  assert.equal(gladys.fake.lastState(f('power')), 0);
  await set('power', 1);
  assert.equal(player.keys.at(-1), 'POWERON');
  await until(() => gladys.fake.lastState(f('power')) === 1, 1000, 'on');
  const count = player.keys.length;
  await set('power', 1);
  assert.equal(player.keys.length, count, 'already on: no key, the toggle is never risked');
});

test('every request carries the User-Agent the players require', async (t) => {
  const player = new FakePanasonic().play();
  const { gladys, app } = await created({ players: [player] });
  t.after(() => app.stop());
  // The fake refuses any other User-Agent: a reading that works proves it.
  assert.equal(gladys.fake.lastState(f('power')), 1);
  assert.match(player.requests[0].body, /^cCMD_REVIEW\.x=100&cCMD_REVIEW\.y=100$/);
});

test('a legacy BD model: PST/GET_STATUS reading and the POWER toggle', async (t) => {
  const player = new FakePanasonic({ variant: 'legacy' }).play({ mode: 'pause' });
  const { gladys, app } = await created({ players: [player] });
  t.after(() => app.stop());
  const [device] = gladys.fake.discoveredDevices;
  assert.equal(gladys.fake.lastState(f('playback_state')), PLAYBACK.PAUSED);
  assert.equal(gladys.fake.lastState(f('duration')), 5999);
  await gladys.fake.setValue(device, feature(gladys, 'power'), 0);
  assert.deepEqual(player.keys.slice(-1), ['POWER'], 'POWEROFF refused, then the toggle');
  assert.equal(player.mode, 'off');
  assert.equal(gladys.fake.lastState(f('mode')), 'Veille', 'GET_STATUS tells standby from stop');
});

test('a UHD model: no duration, keys refused without the player key', async (t) => {
  const player = new FakePanasonic({ variant: 'uhd', playerKey: KEY }).play();
  const { gladys, app } = await created({ players: [player] });
  t.after(() => app.stop());
  const [device] = gladys.fake.discoveredDevices;
  assert.equal(gladys.fake.lastState(f('position')), 754);
  assert.equal(gladys.fake.lastState(f('duration')), 0, 'GET_STATUS answers 404 on UHD');
  const refused = await gladys.fake.setValue(device, feature(gladys, 'stop'), 1);
  assert.equal(refused.success, false);
  assert.match(refused.error.fr, /clé du lecteur/);
  assert.equal(player.mode, 'play');
});

test('a UHD model with its player key: authenticated keys', async (t) => {
  const player = new FakePanasonic({ variant: 'uhd', playerKey: KEY }).play();
  const spaced = KEY.replace(/(.{8})/g, '$1 ').trim();
  const { gladys, app } = await created({
    players: [player],
    config: configFor([player], { player_key_1: spaced }),
  });
  t.after(() => app.stop());
  assert.equal(gladys.fake.connectionStatus.connected, true);
  const [device] = gladys.fake.discoveredDevices;
  const ack = await gladys.fake.setValue(device, feature(gladys, 'stop'), 1);
  assert.deepEqual(ack, { success: true });
  assert.equal(player.mode, 'stop');
  const nonce = player.requests.find((request) => request.path === '/cgi-bin/get_nonce.cgi');
  assert.equal(nonce.body, 'SID=1234ABCD');
  assert.match(
    player.requests.at(-2).body,
    /^cCMD_RC_STOP\.x=100&cCMD_RC_STOP\.y=100&cAUTH_FORM=01&cAUTH_VALUE=[0-9A-F]{64}$/,
  );
});

test('a player key that is not one is reported, the player still works', async (t) => {
  const player = new FakePanasonic();
  const { gladys, app } = await createWorld({
    players: [player],
    config: configFor([player], { player_key_1: 'not-a-key' }),
  });
  t.after(() => app.stop());
  const status = gladys.fake.connectionStatus;
  assert.equal(status.connected, false);
  assert.match(status.message.fr, /Clé du lecteur 1 ignorée/);
  assert.equal(gladys.fake.discoveredDevices.length, 1);
});

test('a player on another subnet (HTTP 404) says so', async (t) => {
  const player = new FakePanasonic().play();
  const { gladys, app, hub } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  hub.players.get(1).client.fetch = async () => new Response('Not Found', { status: 404 });
  const ack = await gladys.fake.sceneAction('send_key', { device: ID, key: 'stop' });
  assert.equal(ack.success, false);
  assert.match(ack.error.fr, /HTTP 404.*sous-réseau/);
});

test('scene events: start and end of a playback, not at start-up', async (t) => {
  const player = new FakePanasonic().play();
  const { gladys, app } = await created({ players: [player] });
  t.after(() => app.stop());
  assert.equal(gladys.fake.sceneEvents.length, 0, 'what plays at start-up did not just start');

  player.press('STOP');
  await until(() => gladys.fake.sceneEvents.length === 1, 1000, 'stopped');
  player.press('PLAYBACK');
  await until(() => gladys.fake.sceneEvents.length === 2, 1000, 'started');
  player.mode = 'pause';
  await new Promise((resolve) => setTimeout(resolve, 60));
  player.mode = 'forward';
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.equal(gladys.fake.sceneEvents.length, 2, 'pause and search are still the same playback');
  const [stopped, started] = gladys.fake.sceneEvents;
  const data = (event) => event.data ?? event.payload ?? event;
  assert.equal(stopped.key ?? stopped.type, 'playback_stopped');
  assert.equal(started.key ?? started.type, 'playback_started');
  assert.equal(data(started).device, ID);
  assert.equal(data(started).player, 'Panasonic Blu-ray');
});

test('an address that is not one is reported in the Configuration screen', async (t) => {
  const { gladys, app } = await createWorld({ config: { host_1: '192.0.2.20', host_2: 'a b' } });
  t.after(() => app.stop());
  const status = gladys.fake.connectionStatus;
  assert.equal(status.connected, false);
  assert.match(status.message.fr, /lecteur 2/);
  assert.equal(typeof status.message.de, 'string', 'the four languages, not a string');
});

test('one missed reading during a movie is not the end of the movie', async (t) => {
  const player = new FakePanasonic().play();
  const { gladys, app, hub } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  await createAll(gladys);
  player.online = false;
  await hub.refreshAll();
  player.online = true;
  await hub.refreshAll();
  assert.deepEqual(gladys.fake.sceneEvents, [], 'no stopped/started pair');
  assert.equal(gladys.fake.lastState(f('power')), 1);
  player.online = false;
  await hub.refreshAll();
  await hub.refreshAll();
  assert.equal(gladys.fake.lastState(f('power')), 0, 'two missed readings: off');
  assert.equal(gladys.fake.sceneEvents.length, 1);
});

test('readings and commands of a player never interleave', async (t) => {
  const player = new FakePanasonic();
  const { gladys, app, hub } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  await createAll(gladys);
  const entry = hub.players.get(1);
  const fetch = entry.client.fetch;
  let release;
  entry.client.fetch = async (url, options) => {
    const answer = await fetch(url, options); // read before the command
    await new Promise((resolve) => {
      release = resolve;
    });
    return answer;
  };
  const reading = hub.refresh(entry);
  await until(() => release, 1000, 'reading in flight');
  entry.client.fetch = fetch;
  const action = gladys.fake.sceneAction('send_key', { device: ID, key: 'play' });
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.deepEqual(player.keys, [], 'the command waits for the reading');
  release();
  await reading;
  assert.equal((await action).success, true);
  // A poll started while the command runs reads after it, never before.
  await Promise.all([hub.refresh(entry), hub.refresh(entry)]);
  assert.equal(gladys.fake.lastState(f('playback_state')), PLAYBACK.PLAYING);
  assert.deepEqual(
    gladys.fake.sceneEvents.map((event) => event.key ?? event.type),
    ['playback_started'],
  );
});

test('two power commands at once never undo each other with the toggle', async (t) => {
  const player = new FakePanasonic({ variant: 'legacy' }).play();
  const { gladys, app } = await created({ players: [player] });
  t.after(() => app.stop());
  const off = () => gladys.fake.sceneAction('send_key', { device: ID, key: 'power_off' });
  const acks = await Promise.all([off(), off()]);
  assert.deepEqual(
    acks.map((ack) => ack.success),
    [true, true],
  );
  assert.equal(player.mode, 'off');
  assert.equal(player.keys.filter((key) => key === 'POWER').length, 1);
});

test('one refusal of cCMD_REVIEW at start-up does not cost the status modes', async (t) => {
  const player = new FakePanasonic().play();
  const { hub, app } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  const entry = hub.players.get(1);
  const fetch = entry.client.fetch;
  let refuse = true;
  entry.client.fetch = async (url, options) => {
    if (refuse && options.body.startsWith('cCMD_REVIEW')) {
      refuse = false;
      return new Response('52, "", 1\r\n');
    }
    return fetch(url, options);
  };
  assert.equal((await entry.client.status()).mode, 'play', 'PST fallback this time');
  player.press('OP_CL');
  assert.equal((await entry.client.status()).mode, 'open', 'REVIEW again next time');
});

test('an undocumented REVIEW code during a playback is still a playback', async (t) => {
  const player = new FakePanasonic().play();
  const { gladys, app, hub } = await created({ players: [player] });
  t.after(() => app.stop());
  const entry = hub.players.get(1);
  const fetch = entry.client.fetch;
  entry.client.fetch = async (url, options) => {
    const answer = await fetch(url, options);
    const text = await answer.text();
    return new Response(text.replace(/^(F,,,)08,/m, '$103,'), { status: answer.status });
  };
  await hub.refreshAll();
  assert.equal(gladys.fake.lastState(f('playback_state')), PLAYBACK.PLAYING);
  assert.deepEqual(gladys.fake.sceneEvents, []);
});

test('the music states are sent again after 6 hours (heartbeat)', async (t) => {
  let now = 0;
  const player = new FakePanasonic();
  const { gladys, app, hub } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  hub.now = () => now;
  await createAll(gladys);
  const count = () =>
    gladys.fake.states.filter((s) => s.device_feature_external_id === f('playback_state')).length;
  const before = count();
  await hub.refreshAll();
  assert.equal(count(), before, 'unchanged: nothing sent');
  now = 6 * 60 * 60 * 1000;
  await hub.refreshAll();
  assert.equal(count(), before + 1);
});

test('the reading interval of the configuration drives the timer', async (t) => {
  const { app, hub } = await createWorld({
    config: { host_1: '192.0.2.20', poll_seconds: '30' },
    timings: { requestTimeout: 200, followUp: 10 },
  });
  t.after(() => app.stop());
  assert.equal(hub.timings.pollInterval, 30_000);
});
