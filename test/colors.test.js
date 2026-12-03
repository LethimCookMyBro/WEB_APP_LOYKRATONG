import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as server from '../lib/validate.js';
import * as model from '../public/js/krathong-model.js';

test('server and 3D model agree on the default and host krathong colours', () => {
  assert.deepEqual(server.DEFAULT_COLORS, model.DEFAULT_COLORS);
  assert.deepEqual(server.HOST_COLORS, model.HOST_COLORS);
});
