const jsquashEncoders = {
  avif: () => import('@jsquash/avif/encode.js').then((module) => module.default),
  jpeg: () => import('@jsquash/jpeg/encode.js').then((module) => module.default),
  png: () => import('@jsquash/png/encode.js').then((module) => module.default),
  webp: () => import('@jsquash/webp/encode.js').then((module) => module.default),
  oxipng: () => import('@jsquash/oxipng/optimise.js').then((module) => module.default),
  qoi: () => import('@jsquash/qoi/encode.js').then((module) => module.default),
}

const previewDecoders = {
  qoi: () => import('@jsquash/qoi/decode.js').then((module) => module.default),
}

let cachedSourceUrl = ''
let cachedSourceImage = null
let queuedJob = null
let isWorking = false

function toHighBitDepth(imageData, bitDepth) {
  if (bitDepth === 8) return imageData
  const maximum = (2 ** bitDepth) - 1
  const data = new Uint16Array(imageData.data.length)
  for (let index = 0; index < data.length; index += 1) {
    data[index] = Math.round((imageData.data[index] / 255) * maximum)
  }
  return { data, width: imageData.width, height: imageData.height }
}

async function getSourceImage(sourceUrl) {
  if (cachedSourceImage && cachedSourceUrl === sourceUrl) return cachedSourceImage

  const response = await fetch(sourceUrl)
  if (!response.ok) throw new Error(`Could not load source image (${response.status})`)
  const nextImage = await createImageBitmap(await response.blob())
  cachedSourceImage?.close()
  cachedSourceUrl = sourceUrl
  cachedSourceImage = nextImage
  return nextImage
}

async function processImage(job) {
  const { id, sourceUrl, engine, format, mime, quality, options, resize } = job
  const image = await getSourceImage(sourceUrl)
  const canvasWidth = resize.enabled ? Math.max(1, resize.width) : image.width
  const canvasHeight = resize.enabled ? Math.max(1, resize.height) : image.height
  const canvas = new OffscreenCanvas(canvasWidth, canvasHeight)
  const context = canvas.getContext('2d', { alpha: mime !== 'image/jpeg' })
  if (!context) throw new Error('OffscreenCanvas 2D is unavailable')

  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, canvasWidth, canvasHeight)

  let buffer
  let outputMime = mime
  let previewBuffer
  let previewMime
  if (engine === 'browser') {
    const blob = await canvas.convertToBlob({ type: mime, quality: quality / 100 })
    buffer = await blob.arrayBuffer()
    outputMime = blob.type
  } else {
    const imageData = context.getImageData(0, 0, canvasWidth, canvasHeight)
    const encode = await jsquashEncoders[format]()
    const encodeData = (format === 'avif' || format === 'png')
      ? toHighBitDepth(imageData, options.bitDepth)
      : imageData
    try {
      buffer = await encode(encodeData, options)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      throw new Error(`${format.toUpperCase()} encoding failed: ${message}`, { cause: error })
    }

    if (previewDecoders[format]) {
      const decode = await previewDecoders[format]()
      let decoded
      try {
        decoded = await decode(buffer)
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        throw new Error(`${format.toUpperCase()} preview decoding failed: ${message}`, { cause: error })
      }
      const previewCanvas = new OffscreenCanvas(decoded.width, decoded.height)
      const previewContext = previewCanvas.getContext('2d')
      if (!previewContext) throw new Error('Preview OffscreenCanvas 2D is unavailable')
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
  self.postMessage({ id, buffer, mime: outputMime, previewBuffer, previewMime, engine, format }, transfer)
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
      self.postMessage({
        id: job.id,
        error: error instanceof Error ? error.message : 'Encoding failed',
      })
    }
  }
  isWorking = false
}

self.addEventListener('message', (event) => {
  queuedJob = event.data
  drainQueue()
})
