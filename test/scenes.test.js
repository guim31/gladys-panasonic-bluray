// -----------------------------------------------------------------------------
// Scene actions and the "Test the players" action: a success resolves (green
// in Gladys), every failure throws the four-language message (red).
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakePanasonic } from './helpers/fakePanasonic.js';
import { createWorld } from './helpers/world.js';

const ID = 'ext:test-integration:panasonic-bluray:1';

test('send_key presses the remote key; unknown keys and devices fail in red', async (t) => {
  const { gladys, app, player } = await createWorld();
  t.after(() => app.stop());
  const ack = await gladys.fake.sceneAction('send_key', { device: ID, key: 'open_close' });
  assert.equal(ack.success, true);
  assert.equal(player.keys.at(-1), 'OP_CL');
  assert.equal(player.mode, 'open');
  const bad = await gladys.fake.sceneAction('send_key', { device: ID, key: 'self_destruct' });
  assert.equal(bad.success, false);
  assert.equal(bad.error.fr, 'Touche de télécommande inconnue.');
  const toggle = await gladys.fake.sceneAction('send_key', { device: ID, key: 'power' });
  assert.equal(toggle.success, false, 'the blind toggle is not offered');
  const unknown = await gladys.fake.sceneAction('send_key', {
    device: 'ext:test-integration:panasonic-bluray:3',
    key: 'stop',
  });
  assert.equal(unknown.success, false);
  assert.match(unknown.error.fr, /n'est plus configuré/);
});

test('send_key power_off and power_on use the discrete keys', async (t) => {
  const { gladys, app, player } = await createWorld();
  t.after(() => app.stop());
  assert.equal(
    (await gladys.fake.sceneAction('send_key', { device: ID, key: 'power_off' })).success,
    true,
  );
  assert.equal(player.mode, 'off');
  assert.equal(
    (await gladys.fake.sceneAction('send_key', { device: ID, key: 'power_on' })).success,
    true,
  );
  assert.equal(player.mode, 'stop');
  assert.deepEqual(player.keys, ['POWEROFF', 'POWERON']);
});

test('a player in standby without Quick Start cannot be woken: red', async (t) => {
  const player = new FakePanasonic({ mode: 'off', quickStart: false });
  const { gladys, app } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  const off = await gladys.fake.sceneAction('send_key', { device: ID, key: 'power_on' });
  assert.equal(off.success, false);
  assert.match(off.error.fr, /ne répond pas.*Démarrage rapide/);
  assert.match(off.error.es, /no responde/);
});

test('test_connection: green when the players answer, red when none does', async (t) => {
  const off = new FakePanasonic({ host: '192.0.2.21' });
  off.online = false;
  const { gladys, app, players } = await createWorld({
    players: [new FakePanasonic().play(), off],
  });
  t.after(() => app.stop());
  const some = await gladys.fake.action('test_connection', {});
  assert.equal(some.success, true);
  assert.match(some.data.message.fr, /Panasonic Blu-ray \(192\.0\.2\.20\) — Lecture/);
  assert.match(some.data.message.fr, /Ne répondent pas : Panasonic Blu-ray 2 \(192\.0\.2\.21\)/);

  players[0].online = false;
  const none = await gladys.fake.action('test_connection', {});
  assert.equal(none.success, false);
  assert.match(none.error.fr, /Aucun lecteur Panasonic n’a répondu/);
});

test('test_connection without any address fails in red', async (t) => {
  const { gladys, app } = await createWorld({ config: {} });
  t.after(() => app.stop());
  const ack = await gladys.fake.action('test_connection', {});
  assert.equal(ack.success, false);
  assert.match(ack.error.en, /No Panasonic player is configured/);
});
