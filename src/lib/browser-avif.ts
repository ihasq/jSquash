import { muxAvif } from './avif'

// The DOM declarations do not yet include the AV1 per-frame quantizer extension.
interface Av1EncodeOptions extends VideoEncoderEncodeOptions {
  av1: { quantizer: number }
}

export async function encodeBrowserAvif(canvas: OffscreenCanvas, quality: number): Promise<ArrayBuffer> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    throw new Error('Browser AVIF requires WebCodecs AV1 encoding support. Use a supported browser over HTTPS or localhost.')
  }

  const config: VideoEncoderConfig = {
    codec: 'av01.0.13M.08',
    width: canvas.width,
    height: canvas.height,
    framerate: 1,
    bitrateMode: 'quantizer',
    latencyMode: 'quality',
    alpha: 'discard',
  }
  const support = await VideoEncoder.isConfigSupported(config)
  if (!support.supported || support.config?.bitrateMode !== 'quantizer') {
    throw new Error(`Browser AVIF: WebCodecs AV1 encoding with quality control is unavailable for ${canvas.width} × ${canvas.height}.`)
  }

  let chunk: EncodedVideoChunk | undefined
  let chunkCount = 0
  let encodingError: DOMException | undefined
  const encoder = new VideoEncoder({
    output: (output) => { chunk = output; chunkCount += 1 },
    error: (error) => { encodingError = error },
  })
  let frame: VideoFrame | undefined
  try {
    encoder.configure(config)
    frame = new VideoFrame(canvas, { timestamp: 0, duration: 1_000_000, alpha: 'discard' })
    // AV1's WebCodecs quantizer is 0 (best) through 255 (smallest).
    const options: Av1EncodeOptions = {
      keyFrame: true,
      av1: { quantizer: Math.round((100 - Math.max(0, Math.min(100, quality))) * 255 / 100) },
    }
    encoder.encode(frame, options)
    frame.close()
    frame = undefined
    await encoder.flush()
    if (encodingError) throw encodingError
    if (chunkCount !== 1 || !chunk || chunk.type !== 'key') {
      throw new Error('The AV1 encoder did not produce a single key frame.')
    }
    const data = new Uint8Array(chunk.byteLength)
    chunk.copyTo(data)
    return muxAvif(data, canvas.width, canvas.height)
  } catch (error) {
    const cause = encodingError ?? error
    const message = cause instanceof Error ? cause.message : String(cause)
    throw new Error(`Browser AVIF encoding failed: ${message}`, { cause })
  } finally {
    frame?.close()
    if (encoder.state !== 'closed') encoder.close()
  }
}
