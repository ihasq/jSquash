import type { EncodeOptions as AvifOptions } from '@jsquash/avif/meta.js'
import type { EncodeOptions as JpegOptions } from '@jsquash/jpeg/meta.js'
import type { OptimiseOptions } from '@jsquash/oxipng/meta.js'
import type { EncodeOptions as WebpOptions } from '@jsquash/webp/meta.js'

export type Engine = 'jsquash' | 'browser'
export type BrowserFormat = 'avif' | 'png' | 'jpeg' | 'webp'

export interface CodecOptions {
  avif: Omit<AvifOptions, 'bitDepth'> & { bitDepth: 8 | 10 | 12 }
  jpeg: JpegOptions
  png: { bitDepth: 8 | 16 }
  webp: WebpOptions
  oxipng: OptimiseOptions
  qoi: Record<string, never>
}

export type CodecFormat = keyof CodecOptions

interface ProcessingSettings {
  id: number
  sourceUrl: string
  mime: string
  quality: number
  resize: { enabled: boolean; width: number; height: number }
}

type CodecRequest = {
  [Format in CodecFormat]: ProcessingSettings & {
    engine: 'jsquash'
    format: Format
    options: CodecOptions[Format]
  }
}[CodecFormat]

export type ProcessingRequest = CodecRequest | (ProcessingSettings & {
  engine: 'browser'
  format: BrowserFormat
})

export type ProcessingResponse = {
  id: number
  buffer: ArrayBuffer
  mime: string
  previewBuffer?: ArrayBuffer
  previewMime?: string
  engine: Engine
  format: CodecFormat
} | {
  id: number
  error: string
}

export function createProcessingRequest({
  engine,
  format,
  codecOptions,
  ...settings
}: ProcessingSettings & {
  engine: Engine
  format: CodecFormat
  codecOptions: CodecOptions
}): ProcessingRequest {
  if (engine === 'browser') {
    if (format !== 'avif' && format !== 'png' && format !== 'jpeg' && format !== 'webp') {
      throw new Error(`Unsupported browser format: ${format}`)
    }
    return { ...settings, engine, format }
  }

  switch (format) {
    case 'avif': return { ...settings, engine, format, options: codecOptions.avif }
    case 'jpeg': return { ...settings, engine, format, options: codecOptions.jpeg }
    case 'png': return { ...settings, engine, format, options: codecOptions.png }
    case 'webp': return { ...settings, engine, format, options: codecOptions.webp }
    case 'oxipng': return { ...settings, engine, format, options: codecOptions.oxipng }
    case 'qoi': return { ...settings, engine, format, options: codecOptions.qoi }
  }
}
