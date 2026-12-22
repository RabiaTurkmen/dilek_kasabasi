const test = require('node:test');
const assert = require('node:assert/strict');
const { createPool } = require('../server/database');
const { readOne } = require('../server/village');

test('Postane göndereni dışlar ve aynı mektubu iki kez vermez', {
  skip: process.env.TEST_NEON !== '1'
}, async () => {
  const pool = createPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('CREATE TEMP TABLE winter_letters (LIKE public.winter_letters INCLUDING ALL) ON COMMIT DROP');
    await client.query('SET LOCAL search_path TO pg_temp');
    await client.query('INSERT INTO winter_letters(sender_key,body) VALUES ($1,$2)', ['A','Merhaba']);
    assert.equal((await client.query(readOne,['A'])).rowCount, 0);
    assert.equal((await client.query(readOne,['B'])).rows[0].body, 'Merhaba');
    assert.equal((await client.query(readOne,['C'])).rowCount, 0);
  } finally {
    await client.query('ROLLBACK');
    client.release();
    await pool.end();
  }
});
