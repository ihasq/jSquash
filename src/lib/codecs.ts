import type { BrowserFormat, CodecFormat, CodecOptions, Engine } from './image-processing'

interface FormatChoice<Format extends CodecFormat = CodecFormat> {
  value: Format
  mime: string
  label: string
  shortLabel: string
  ext: string
}

interface OptionChoice {
  value: number
  label: string
}

export const formats: {
  jsquash: readonly [FormatChoice, ...FormatChoice[]]
  browser: readonly [FormatChoice<BrowserFormat>, ...FormatChoice<BrowserFormat>[]]
} = {
  jsquash: [
    { value: 'avif', mime: 'image/avif', label: 'jSquash AVIF', shortLabel: 'AVIF', ext: 'avif' },
    { value: 'jpeg', mime: 'image/jpeg', label: 'jSquash MozJPEG', shortLabel: 'JPEG', ext: 'jpg' },
    { value: 'png', mime: 'image/png', label: 'jSquash PNG', shortLabel: 'PNG', ext: 'png' },
    { value: 'webp', mime: 'image/webp', label: 'jSquash WebP', shortLabel: 'WebP', ext: 'webp' },
    { value: 'oxipng', mime: 'image/png', label: 'jSquash OxiPNG', shortLabel: 'OxiPNG', ext: 'png' },
    { value: 'qoi', mime: 'image/qoi', label: 'jSquash QOI', shortLabel: 'QOI', ext: 'qoi' },
  ],
  browser: [
    { value: 'avif', mime: 'image/avif', label: 'Browser AVIF', shortLabel: 'AVIF', ext: 'avif' },
    { value: 'png', mime: 'image/png', label: 'Browser PNG', shortLabel: 'PNG', ext: 'png' },
    { value: 'jpeg', mime: 'image/jpeg', label: 'Browser JPEG', shortLabel: 'JPEG', ext: 'jpg' },
    { value: 'webp', mime: 'image/webp', label: 'Browser WebP', shortLabel: 'WebP', ext: 'webp' },
  ],
}

export const jsquashDefaults: CodecOptions = {
  avif: {
    quality: 50, qualityAlpha: -1, denoiseLevel: 0, tileColsLog2: 0,
    tileRowsLog2: 0, speed: 6, subsample: 1, chromaDeltaQ: false,
    sharpness: 0, tune: 0, enableSharpYUV: false, bitDepth: 8, lossless: false,
  },
  jpeg: {
    quality: 75, baseline: false, arithmetic: false, progressive: true,
    optimize_coding: true, smoothing: 0, color_space: 3, quant_table: 3,
    trellis_multipass: false, trellis_opt_zero: false, trellis_opt_table: false,
    trellis_loops: 1, auto_subsample: true, chroma_subsample: 2,
    separate_chroma_quality: false, chroma_quality: 75,
  },
  png: { bitDepth: 8 },
  webp: {
    quality: 75, target_size: 0, target_PSNR: 0, method: 4, sns_strength: 50,
    filter_strength: 60, filter_sharpness: 0, filter_type: 1, partitions: 0,
    segments: 4, pass: 1, show_compressed: 0, preprocessing: 0, autofilter: 0,
    partition_limit: 0, alpha_compression: 1, alpha_filtering: 1,
    alpha_quality: 100, lossless: 0, exact: 0, image_hint: 0,
    emulate_jpeg_size: 0, thread_level: 0, low_memory: 0, near_lossless: 100,
    use_delta_palette: 0, use_sharp_yuv: 0,
  },
  oxipng: { level: 2, interlace: false, optimiseAlpha: false },
  qoi: {},
}

export const optionChoices: Partial<Record<CodecFormat, Record<string, readonly OptionChoice[]>>> = {
  avif: {
    bitDepth: [{ value: 8, label: '8 bit' }, { value: 10, label: '10 bit' }, { value: 12, label: '12 bit' }],
    tune: [{ value: 0, label: 'Auto' }, { value: 1, label: 'PSNR' }, { value: 2, label: 'SSIM' }],
  },
  jpeg: {
    color_space: [{ value: 1, label: 'Grayscale' }, { value: 2, label: 'RGB' }, { value: 3, label: 'YCbCr' }],
  },
  png: {
    bitDepth: [{ value: 8, label: '8 bit' }, { value: 16, label: '16 bit' }],
  },
}

export function getFormat(engine: Engine, format: CodecFormat): FormatChoice {
  return formats[engine].find((choice) => choice.value === format) ?? formats[engine][0]
}
