import assert from 'node:assert/strict';
import { test } from 'node:test';
import { identificarImagem } from './foto.js';

test('reconhece imagens pelo conteúdo e recusa o resto', () => {
  assert.equal(identificarImagem(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), 'image/jpeg');
  assert.equal(identificarImagem(Buffer.from('89504e470d0a1a0a00', 'hex')), 'image/png');
  assert.equal(identificarImagem(Buffer.from('RIFF1234WEBPVP8 ')), 'image/webp');
  assert.equal(identificarImagem(Buffer.from('<svg onload="alert(1)">')), null);
  assert.equal(identificarImagem(Buffer.alloc(0)), null);
});
