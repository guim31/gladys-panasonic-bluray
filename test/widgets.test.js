// -----------------------------------------------------------------------------
// The `remote` widget: valid content within the core budget in every state,
// buttons that act on the player, failures in red.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { formatPosition } from '../src/widgets.js';
import { FakePanasonic } from './helpers/fakePanasonic.js';
import { createWorld } from './helpers/world.js';

const ID = 'ext:test-integration:panasonic-bluray:1';

async function content(gladys, settings, language = 'fr') {
  const ack = await gladys.fake.widgetGet('remote', { settings, language });
  assert.equal(ack.success, true, JSON.stringify(ack.error));
  assert.deepEqual(validateWidgetContent(ack.data.content), []);
  const components = ack.data.content.components;
  assert.ok(components.length <= 8, 'core budget: 8 components');
  assert.ok(components.filter((c) => c.type === 'text').length <= 2, 'two texts at most');
  const keys = components.filter((c) => c.action).map((c) => c.action.key);
  assert.equal(new Set(keys).size, keys.length, 'distinct action keys');
  assert.ok(keys.length <= 4, 'four buttons at most');
  return ack.data.content;
}

const buttons = (data) =>
  data.components.filter((c) => c.type === 'button').map((c) => c.action.key);

test('playing: status, position and four buttons; optional buttons can be hidden', async (t) => {
  const player = new FakePanasonic().play();
  const { gladys, app } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  const data = await content(gladys, { device: ID });
  const [heading, , status] = data.components;
  assert.equal(heading.text, 'Panasonic Blu-ray');
  assert.deepEqual(
    status.items.map((item) => item.value),
    ['Lecture', '12:34 / 1:39:59'],
  );
  assert.deepEqual(buttons(data), ['play_pause', 'stop', 'open_close', 'power']);
  assert.equal(data.ttl_seconds, 15);

  const hidden = await content(gladys, { device: ID, hide_eject: true, hide_power: 'true' });
  assert.deepEqual(buttons(hidden), ['play_pause', 'stop']);
});

test('stopped, standby, off, unknown and unset device: valid content in every language', async (t) => {
  const player = new FakePanasonic();
  const { gladys, app, hub } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  for (const language of ['en', 'fr', 'de', 'es']) {
    await content(gladys, { device: ID }, language);
    await content(gladys, {}, language);
    await content(gladys, { device: 'ext:test-integration:panasonic-bluray:2' }, language);
  }
  assert.deepEqual(buttons(await content(gladys, { device: ID })), ['open_close', 'power']);
  player.mode = 'off';
  await hub.refreshAll();
  const standby = await content(gladys, { device: ID }, 'en');
  assert.deepEqual(buttons(standby), ['power']);
  assert.equal(standby.components.at(-1).label, 'Turn on');
  player.online = false;
  await hub.refreshAll();
  await hub.refreshAll(); // two missed readings: off
  const off = await content(gladys, { device: ID }, 'en');
  assert.equal(off.components[2].items[0].value, 'Off (not answering)');
});

test('the buttons act on the player; a failure is red', async (t) => {
  const player = new FakePanasonic().play();
  const { gladys, app } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  const act = (key) => gladys.fake.widgetAction('remote', key, {}, { settings: { device: ID } });

  const paused = await act('play_pause');
  assert.equal(paused.success, true);
  assert.equal(paused.data.message.fr, 'Envoyé à Panasonic Blu-ray.');
  assert.equal(player.mode, 'pause');
  await act('play_pause');
  assert.equal(player.mode, 'play');
  await act('stop');
  assert.equal(player.mode, 'stop');
  await act('open_close');
  assert.equal(player.mode, 'open');
  await act('power');
  assert.equal(player.mode, 'off');
  await act('power');
  assert.equal(player.keys.at(-1), 'POWERON');

  player.online = false;
  const failed = await act('stop');
  assert.equal(failed.success, false);
  assert.match(failed.error.fr, /ne répond pas/);
});

test('positions are written like a player shows them', () => {
  assert.equal(formatPosition(5025), '1:23:45');
  assert.equal(formatPosition(225), '3:45');
  assert.equal(formatPosition(-1), '');
});
