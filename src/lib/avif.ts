// AVIF image items and av1C follow the AOM specifications:
// https://aomediacodec.github.io/av1-avif/
// https://aomediacodec.github.io/av1-isobmff/#av1codecconfigurationbox
type Bytes = Uint8Array<ArrayBuffer>

function concat(...parts: Uint8Array[]): Bytes {
  const result = new Uint8Array(parts.reduce((size, part) => size + part.length, 0))
  let offset = 0
  for (const part of parts) {
    result.set(part, offset)
    offset += part.length
  }
  return result
}

function u16(value: number): Bytes {
  const result = new Uint8Array(2)
  new DataView(result.buffer).setUint16(0, value)
  return result
}

function u32(value: number): Bytes {
  const result = new Uint8Array(4)
  new DataView(result.buffer).setUint32(0, value)
  return result
}

function text(value: string): Bytes {
  return new TextEncoder().encode(value)
}

function box(type: string, ...parts: Uint8Array[]): Bytes {
  return concat(u32(8 + parts.reduce((size, part) => size + part.length, 0)), text(type), ...parts)
}

function fullBox(type: string, version: number, ...parts: Uint8Array[]): Bytes {
  return box(type, new Uint8Array([version, 0, 0, 0]), ...parts)
}

class BitReader {
  private offset = 0
  private readonly data: Uint8Array

  constructor(data: Uint8Array) { this.data = data }

  read(count: number): number {
    if (this.offset + count > this.data.length * 8) throw new Error('Truncated AV1 sequence header.')
    let value = 0
    for (let i = 0; i < count; i++) {
      const byte = this.data[this.offset >> 3]!
      value = value * 2 + ((byte >> (7 - (this.offset & 7))) & 1)
      this.offset += 1
    }
    return value
  }

  skip(count: number) { this.read(count) }

  skipUvlc() {
    let leadingZeros = 0
    while (leadingZeros < 32 && this.read(1) === 0) leadingZeros += 1
    if (leadingZeros < 32) this.skip(leadingZeros)
  }
}

// Read the actual sequence header: an encoder may choose a different level and
// color configuration than the requested codec string. Never guess av1C fields.
function sequenceProperties(header: Uint8Array) {
  const bits = new BitReader(header)
  const profile = bits.read(3)
  bits.skip(1) // still_picture
  const reduced = bits.read(1)
  let level = 0
  let tier = 0
  if (reduced) {
    level = bits.read(5)
  } else {
    let decoderModel = 0
    let bufferDelayLength = 0
    if (bits.read(1)) { // timing_info_present_flag
      bits.skip(64)
      if (bits.read(1)) bits.skipUvlc() // equal_picture_interval
      decoderModel = bits.read(1)
      if (decoderModel) {
        bufferDelayLength = bits.read(5) + 1
        bits.skip(42)
      }
    }
    const displayDelay = bits.read(1)
    const operatingPoints = bits.read(5) + 1
    for (let i = 0; i < operatingPoints; i++) {
      bits.skip(12) // operating_point_idc
      const pointLevel = bits.read(5)
      const pointTier = pointLevel > 7 ? bits.read(1) : 0
      if (i === 0) { level = pointLevel; tier = pointTier }
      if (decoderModel && bits.read(1)) bits.skip(2 * bufferDelayLength + 1)
      if (displayDelay && bits.read(1)) bits.skip(4)
    }
  }
  const widthBits = bits.read(4) + 1
  const heightBits = bits.read(4) + 1
  bits.skip(widthBits + heightBits)
  if (!reduced && bits.read(1)) bits.skip(7) // frame ID lengths
  bits.skip(3) // superblocks, filter intra, intra edge filter
  if (!reduced) {
    bits.skip(4) // inter-intra, masked compound, warped motion, dual filter
    const orderHint = bits.read(1)
    if (orderHint) bits.skip(2)
    const screenContentTools = bits.read(1) ? 2 : bits.read(1)
    if (screenContentTools > 0 && !bits.read(1)) bits.skip(1)
    if (orderHint) bits.skip(3)
  }
  bits.skip(3) // super-resolution, CDEF, restoration

  const highBitDepth = bits.read(1)
  const twelveBit = profile === 2 && highBitDepth ? bits.read(1) : 0
  const bitDepth = twelveBit ? 12 : highBitDepth ? 10 : 8
  const monochrome = profile === 1 ? 0 : bits.read(1)
  const colorDescription = bits.read(1)
  const primaries = colorDescription ? bits.read(8) : 2
  const transfer = colorDescription ? bits.read(8) : 2
  const matrix = colorDescription ? bits.read(8) : 2
  let fullRange: number
  let subsamplingX = 1
  let subsamplingY = 1
  let chromaPosition = 0
  if (monochrome) {
    fullRange = bits.read(1)
  } else if (primaries === 1 && transfer === 13 && matrix === 0) {
    fullRange = 1
    subsamplingX = subsamplingY = 0
  } else {
    fullRange = bits.read(1)
    if (profile === 1) {
      subsamplingX = subsamplingY = 0
    } else if (profile === 2) {
      subsamplingX = bitDepth === 12 ? bits.read(1) : 1
      subsamplingY = bitDepth === 12 && subsamplingX ? bits.read(1) : 0
    }
    if (subsamplingX && subsamplingY) chromaPosition = bits.read(2)
  }

  return {
    config: new Uint8Array([
      0x81, (profile << 5) | level,
      (tier << 7) | (highBitDepth << 6) | (twelveBit << 5) | (monochrome << 4)
        | (subsamplingX << 3) | (subsamplingY << 2) | chromaPosition,
      0,
    ]),
    bitDepth,
    channels: monochrome ? 1 : 3,
    color: concat(text('nclx'), u16(primaries), u16(transfer), u16(matrix), new Uint8Array([fullRange << 7])),
  }
}

function imageItem(data: Uint8Array) {
  let offset = 0
  let sequence: Uint8Array | undefined
  const obus: Uint8Array[] = []
  while (offset < data.length) {
    const start = offset
    const header = data[offset++]!
    if (header & 0x81 || !(header & 2)) throw new Error('Invalid low-overhead AV1 OBU header.')
    const type = (header >> 3) & 15
    if (header & 4) offset += 1 // extension header
    let size = 0
    let complete = false
    for (let i = 0; i < 8; i++) {
      if (offset >= data.length) break
      const byte = data[offset++]!
      size += (byte & 127) * 2 ** (7 * i)
      if (!(byte & 128)) { complete = true; break }
    }
    if (!complete || !Number.isSafeInteger(size) || size > data.length - offset) {
      throw new Error('Truncated AV1 OBU payload.')
    }
    if (type === 1) {
      if (sequence) throw new Error('Multiple AV1 sequence headers in a single image.')
      sequence = data.subarray(offset, offset + size)
    }
    offset += size
    // Temporal delimiters are video framing, not part of the AVIF image item.
    if (type !== 2) obus.push(data.subarray(start, offset))
  }
  if (!sequence) throw new Error('The AV1 key frame has no sequence header.')
  return { data: concat(...obus), ...sequenceProperties(sequence) }
}

/** Wrap one WebCodecs AV1 key frame in a single-image AVIF (ISO BMFF). */
export function muxAvif(encoded: Uint8Array, width: number, height: number): ArrayBuffer {
  const item = imageItem(encoded)
  const ftyp = box('ftyp', text('avif'), u32(0), text('avifmif1miaf'))
  const properties = box('iprp',
    box('ipco',
      fullBox('ispe', 0, u32(width), u32(height)),
      fullBox('pixi', 0, new Uint8Array([item.channels, ...Array<number>(item.channels).fill(item.bitDepth)])),
      box('av1C', item.config),
      box('colr', item.color),
    ),
    fullBox('ipma', 0, u32(1), u16(1), new Uint8Array([4, 1, 2, 0x83, 4])),
  )
  const makeMeta = (dataOffset: number) => fullBox('meta', 0,
    fullBox('hdlr', 0, u32(0), text('pict'), new Uint8Array(12), text('Picture\0')),
    fullBox('pitm', 0, u16(1)),
    fullBox('iloc', 0, new Uint8Array([0x44, 0]), u16(1),
      u16(1), u16(0), u16(1), u32(dataOffset), u32(item.data.length)),
    fullBox('iinf', 0, u16(1),
      fullBox('infe', 2, u16(1), u16(0), text('av01'), text('Color\0'))),
    properties,
  )
  const meta = makeMeta(ftyp.length + makeMeta(0).length + 8)
  return concat(ftyp, meta, box('mdat', item.data)).buffer
}
