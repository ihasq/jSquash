import type { ImageData16bit } from '@jsquash/avif/meta.js'
import type { ProcessingRequest, ProcessingResponse } from './lib/image-processing'
import { encodeBrowserAvif } from './lib/browser-avif'

declare const self: DedicatedWorkerGlobalScope

let cachedSourceUrl = ''
let cachedSourceImage: ImageBitmap | null = null
let queuedJob: ProcessingRequest | null = null
let isWorking = false

function toHighBitDepth(imageData: ImageData, bitDepth: 10 | 12 | 16): ImageData16bit {
  const maximum = (2 ** bitDepth) - 1
  const data = new Uint16Array(imageData.data.length)
  for (const [index, value] of imageData.data.entries()) {
    data[index] = Math.round((value / 255) * maximum)
  }
  return { data, width: imageData.width, height: imageData.height }
}

async function getSourceImage(sourceUrl: string): Promise<ImageBitmap> {
  if (cachedSourceImage && cachedSourceUrl === sourceUrl) return cachedSourceImage

  const response = await fetch(sourceUrl)
  if (!response.ok) throw new Error(`Could not load source image (${response.status})`)
  const nextImage = await createImageBitmap(await response.blob())
  cachedSourceImage?.close()
  cachedSourceUrl = sourceUrl
  cachedSourceImage = nextImage
  return nextImage
}

async function encodeImage(job: Extract<ProcessingRequest, { engine: 'jsquash' }>, imageData: ImageData): Promise<ArrayBuffer> {
  switch (job.format) {
    case 'avif': {
      const { default: encode } = await import('@jsquash/avif/encode.js')
      const { bitDepth } = job.options
      return bitDepth === 8
        ? encode(imageData, { ...job.options, bitDepth })
        : encode(toHighBitDepth(imageData, bitDepth), { ...job.options, bitDepth })
    }
    case 'png': {
      const { default: encode } = await import('@jsquash/png/encode.js')
      const { bitDepth } = job.options
      return bitDepth === 8
        ? encode(imageData, { bitDepth })
        : encode(toHighBitDepth(imageData, bitDepth), { bitDepth })
    }
    case 'jpeg': {
      const { default: encode } = await import('@jsquash/jpeg/encode.js')
      return encode(imageData, job.options)
    }
    case 'webp': {
      const { default: encode } = await import('@jsquash/webp/encode.js')
      return encode(imageData, job.options)
    }
    case 'oxipng': {
      const { default: optimise } = await import('@jsquash/oxipng/optimise.js')
      return optimise(imageData, job.options)
    }
    case 'qoi': {
      const { default: encode } = await import('@jsquash/qoi/encode.js')
      return encode(imageData)
    }
  }
}

function postResponse(response: ProcessingResponse, transfer: Transferable[] = []) {
  self.postMessage(response, transfer)
}

async function processImage(job: ProcessingRequest) {
  const { id, sourceUrl, engine, format, mime, quality, resize } = job
  const image = await getSourceImage(sourceUrl)
  const canvasWidth = resize.enabled ? Math.max(1, resize.width) : image.width
  const canvasHeight = resize.enabled ? Math.max(1, resize.height) : image.height
  const canvas = new OffscreenCanvas(canvasWidth, canvasHeight)
  const context = canvas.getContext('2d', { alpha: mime !== 'image/jpeg' })
  if (!context) throw new Error('OffscreenCanvas 2D is unavailable')

  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  if (engine === 'browser' && format === 'avif') {
    // WebCodecs AV1 has no alpha support. Composite before discarding alpha.
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvasWidth, canvasHeight)
  }
  context.drawImage(image, 0, 0, canvasWidth, canvasHeight)

  let buffer: ArrayBuffer
  let outputMime = mime
  let previewBuffer: ArrayBuffer | undefined
  let previewMime: string | undefined
  if (engine === 'browser') {
    if (format === 'avif') {
      buffer = await encodeBrowserAvif(canvas, quality)
      outputMime = 'image/avif'
    } else {
      const blob = await canvas.convertToBlob({ type: mime, quality: quality / 100 })
      buffer = await blob.arrayBuffer()
      outputMime = blob.type
    }
  } else {
    const imageData = context.getImageData(0, 0, canvasWidth, canvasHeight)
    try {
      buffer = await encodeImage(job, imageData)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      throw new Error(`${format.toUpperCase()} encoding failed: ${message}`, { cause: error })
    }

    if (format === 'qoi') {
      const { default: decode } = await import('@jsquash/qoi/decode.js')
      let decoded: Pick<ImageData, 'data' | 'width' | 'height'>
      try {
        decoded = await decode(buffer)
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        throw new Error(`${format.toUpperCase()} preview decoding failed: ${message}`, { cause: error })
      }
      const previewCanvas = new OffscreenCanvas(decoded.width, decoded.height)
      const previewContext = previewCanvas.getContext('2d')
      if (!previewContext) throw new Error('Preview OffscreenCanvas 2D is unavailable')
      // The decoder can return a plain object despite its ImageData declaration.
      const previewImage = decoded instanceof ImageData
        ? decoded
        : new ImageData(new Uint8ClampedArray(decoded.data), decoded.width, decoded.height)
      previewContext.putImageData(previewImage, 0, 0)
      const previewBlob = await previewCanvas.convertToBlob({ type: 'image/png' })
      previewBuffer = await previewBlob.arrayBuffer()
      previewMime = previewBlob.type
    }
  }

  const transfer = previewBuffer ? [buffer, previewBuffer] : [buffer]
  postResponse({ id, buffer, mime: outputMime, previewBuffer, previewMime, engine, format }, transfer)
}

async function drainQueue() {
  if (isWorking) return
  isWorking = true
  while (queuedJob) {
    const job = queuedJob
    queuedJob = null
    try {
      await processImage(job)
    } catch (error) {
      postResponse({
        id: job.id,
        error: error instanceof Error ? error.message : 'Encoding failed',
      })
    }
  }
  isWorking = false
}

self.addEventListener('message', (event: MessageEvent<ProcessingRequest>) => {
  queuedJob = event.data
  drainQueue()
})
