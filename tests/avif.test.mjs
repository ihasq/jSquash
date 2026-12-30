import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import decode, { init } from '@jsquash/avif/decode.js'
import { muxAvif } from '../src/lib/avif.ts'

// Locally generated 16 × 16 testsrc2 key frames from FFmpeg/libaom, in
// low-overhead OBU format (8-bit YUV420, limited range). No external media.
const video = Buffer.from('EgAKCgAAAAGf+bXyAIAyhQEQAMAAEEAAKLroxGBlH77ySCIEfGvGD1Km2/03Gr6ewjvGP/EFYntwgmbHhQDa9qtWSVgUvUGUI4e1E8gzrRxryLgClMxQdvPT32w3PD3iGDv0/DTj3mvepM+8TOK63DTJfvZujodJniZRGEs5zX/s4tzW7w6tBJ4pk21z8DKM7eAKaEiA', 'base64')
const still = Buffer.from('EgAKBhgM/9oAgDKEARgAAggABRddAMRgZR++8kgiBHxrxg9Sptv9Nxq+nsI7xj/xBWJ7cIJmx4UA2varVklYFL1BlCOHtRPIM60ca8i4ApTMUHbz099sNzw94hg79Pw0495r3qTPvEziutw0yX72bo6HSZ4mURhLOc1/7OLc1u8OrQSeKZNtc/AyjO3gCmhIgA==', 'base64')
await init(await WebAssembly.compile(await readFile(new URL('../node_modules/@jsquash/avif/codec/dec/avif_dec.wasm', import.meta.url))))

for (const [name, encoded] of [['video key frame', video], ['reduced still-picture header', still]]) {
  test(`muxes ${name} into AVIF readable by libavif`, async () => {
    const buffer = muxAvif(encoded, 16, 16)
    assert.equal(Buffer.from(buffer).toString('ascii', 4, 12), 'ftypavif')
    const image = await decode(buffer)
    assert.equal(image.width, 16)
    assert.equal(image.height, 16)
    assert.equal(image.data.length, 16 * 16 * 4)
    assert.deepEqual(Array.from(image.data.subarray(0, 4)), [128, 4, 255, 255])
    assert.ok(image.data.some((value, index) => index % 4 !== 3 && value > 200))
    assert.ok(image.data.every((value, index) => index % 4 !== 3 || value === 255))
  })
}

test('removes temporal delimiters without changing the decoded image', async () => {
  // OBU_TEMPORAL_DELIMITER (0x12), zero-byte payload; then the sequence header.
  assert.deepEqual(video.subarray(0, 2), Buffer.from([0x12, 0]))
  assert.deepEqual(muxAvif(video, 16, 16), muxAvif(video.subarray(2), 16, 16))
})

test('rejects malformed AV1 rather than emitting an invalid AVIF', () => {
  assert.throws(() => muxAvif(new Uint8Array(), 16, 16), /no sequence header/)
  assert.throws(() => muxAvif(new Uint8Array([0x08]), 16, 16), /OBU header/)
  assert.throws(() => muxAvif(new Uint8Array([0x0a, 0x80]), 16, 16), /Truncated AV1 OBU/)
  assert.throws(() => muxAvif(new Uint8Array([0x0a, 5, 0]), 16, 16), /Truncated AV1 OBU/)
  assert.throws(() => muxAvif(new Uint8Array([0x0a, 0]), 16, 16), /Truncated AV1 sequence/)
  assert.throws(() => muxAvif(Buffer.concat([video, video]), 16, 16), /Multiple AV1 sequence/)
})
