// End-to-end check of the Socket.io protocol: lock → host opens ceremony → unlock → spawn reaches stage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { io } from 'socket.io-client';

const PORT = 3900 + Math.floor(Math.random() * 90);
const URL = `http://localhost:${PORT}`;
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function startServer() {
  const child = spawn(process.execPath, ['server.js'], {
    env: { ...process.env, PORT: String(PORT), HOST_PIN: '4321', UNLOCK_DELAY_MS: '200', SPAWN_COOLDOWN_MS: '0' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  return new Promise((resolve) => child.stdout.on('data', (d) => { if (String(d).includes('running')) resolve(child); }));
}
const connect = (role) => new Promise((resolve) => {
  const s = io(URL, { transports: ['websocket'], forceNew: true });
  s.on('connect', () => s.emit('join', { role }, () => resolve(s)));
});
const ack = (s, ev, data) => new Promise((resolve) => s.emit(ev, data, resolve));
const once = (s, ev) => new Promise((resolve) => s.once(ev, resolve));

test('ceremony flow over Socket.io', async () => {
  const server = await startServer();
  try {
    const stage = await connect('stage');
    const phone = await connect('participant');
    const host = await connect('host');
    const k = { id: 'user_1', languageMode: 'JP_TO_TH', selectedWishId: 'happiness', colors: { base: '#112233' }, handwritingImageBase64: PNG, displayName: 'ทานากะ' };

    assert.deepEqual(await ack(phone, 'spawn_krathong', k), { ok: false, error: 'ceremony_locked' });
    assert.equal((await ack(host, 'start_ceremony', {})).error, 'not_host');
    assert.equal((await ack(host, 'host_auth', { pin: '0000' })).ok, false);
    assert.equal((await ack(host, 'host_auth', { pin: '4321' })).ok, true);

    const opened = once(stage, 'ceremony_open');
    const unlocked = new Promise((resolve) => phone.on('ceremony_state', (s) => s.opened && resolve(s)));
    assert.equal((await ack(host, 'start_ceremony', { krathong: { displayName: 'ลอยกระทง' } })).ok, true);
    const open = await opened;
    assert.equal(open.krathong.isHost, true);
    await unlocked;

    const arrived = once(stage, 'spawn_krathong');
    const res = await ack(phone, 'spawn_krathong', { ...k, isHost: true });
    assert.equal(res.ok, true);
    const got = await arrived;
    assert.equal(got.displayName, 'ทานากะ');
    assert.equal(got.isHost, false);
    assert.equal(got.colors.base, '#112233');
    assert.equal(got.handwritingImageBase64, PNG);

    const removed = once(stage, 'remove_krathong');
    await ack(host, 'remove_krathong', { id: got.id });
    assert.equal((await removed).id, got.id);
    [stage, phone, host].forEach((s) => s.close());
  } finally {
    server.kill();
  }
});

test('a retried send floats one krathong; a new send floats another', async () => {
  const server = await startServer();
  const sockets = [];
  try {
    const [stage, phone, host] = await Promise.all(['stage', 'participant', 'host'].map(connect));
    sockets.push(stage, phone, host);
    await ack(host, 'host_auth', { pin: '4321' });
    const unlocked = new Promise((resolve) => phone.on('ceremony_state', (s) => s.opened && resolve(s)));
    await ack(host, 'start_ceremony', { krathong: { displayName: 'ลอยกระทง' } });
    await unlocked;

    let arrivals = 0;
    stage.on('spawn_krathong', () => { arrivals++; });
    const k = { id: 'user_2', languageMode: 'TH_TO_JP', selectedWishId: 'success', handwritingImageBase64: PNG, displayName: 'ソムチャイ', sendId: 'try_1' };
    const first = await ack(phone, 'spawn_krathong', k);
    const retry = await ack(phone, 'spawn_krathong', k);
    assert.equal(first.ok, true);
    assert.equal(retry.ok, true);
    assert.equal(retry.id, first.id);
    const again = await ack(phone, 'spawn_krathong', { ...k, sendId: 'try_2' });
    assert.equal(again.ok, true);
    assert.notEqual(again.id, first.id);
    await new Promise((r) => setTimeout(r, 150));
    assert.equal(arrivals, 2);
  } finally {
    sockets.forEach((s) => s.close());
    server.kill();
  }
});

test('only the host picks the song, only YouTube links pass, and only the stage reports a failed song', async () => {
  const server = await startServer();
  const sockets = [];
  try {
    const [stage, phone, host] = await Promise.all(['stage', 'participant', 'host'].map(connect));
    sockets.push(stage, phone, host);
    assert.equal((await ack(phone, 'set_bgm', { url: 'https://youtu.be/dQw4w9WgXcQ' })).error, 'not_host');
    await ack(host, 'host_auth', { pin: '4321' });
    assert.equal((await ack(host, 'set_bgm', { url: 'https://example.com/song.mp3' })).error, 'invalid_url');
    const changed = once(stage, 'bgm_changed');
    assert.deepEqual(await ack(host, 'set_bgm', { url: '' }), { ok: true, name: null });
    assert.deepEqual(await changed, { name: null });
    assert.equal((await (await fetch(`${URL}/api/assets`)).json()).bgmYoutube, null);
    let failures = 0;
    host.on('bgm_failed', () => { failures++; });
    phone.emit('bgm_failed');
    stage.emit('bgm_failed');
    await new Promise((r) => setTimeout(r, 150));
    assert.equal(failures, 1);
  } finally {
    sockets.forEach((s) => s.close());
    server.kill();
  }
});
