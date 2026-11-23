import { useCallback, useEffect, useRef, useState } from 'react'

const formats = {
  jsquash: [
    { value: 'image/avif', label: 'jSquash AVIF', shortLabel: 'AVIF', ext: 'avif' },
    { value: 'image/jpeg', label: 'jSquash MozJPEG', shortLabel: 'JPEG', ext: 'jpg' },
    { value: 'image/png', label: 'jSquash PNG', shortLabel: 'PNG', ext: 'png' },
    { value: 'image/webp', label: 'jSquash WebP', shortLabel: 'WebP', ext: 'webp' },
  ],
  browser: [
    { value: 'image/png', label: 'Browser PNG', shortLabel: 'PNG', ext: 'png' },
    { value: 'image/jpeg', label: 'Browser JPEG', shortLabel: 'JPEG', ext: 'jpg' },
    { value: 'image/webp', label: 'Browser WebP', shortLabel: 'WebP', ext: 'webp' },
  ],
}

const jsquashEncoders = {
  'image/avif': () => import('@jsquash/avif/encode.js').then((module) => module.default),
  'image/jpeg': () => import('@jsquash/jpeg/encode.js').then((module) => module.default),
  'image/png': () => import('@jsquash/png/encode.js').then((module) => module.default),
  'image/webp': () => import('@jsquash/webp/encode.js').then((module) => module.default),
}

const jsquashDefaults = {
  'image/avif': {
    quality: 50, qualityAlpha: -1, denoiseLevel: 0, tileColsLog2: 0,
    tileRowsLog2: 0, speed: 6, subsample: 1, chromaDeltaQ: false,
    sharpness: 0, tune: 0, enableSharpYUV: false, bitDepth: 8, lossless: false,
  },
  'image/jpeg': {
    quality: 75, baseline: false, arithmetic: false, progressive: true,
    optimize_coding: true, smoothing: 0, color_space: 3, quant_table: 3,
    trellis_multipass: false, trellis_opt_zero: false, trellis_opt_table: false,
    trellis_loops: 1, auto_subsample: true, chroma_subsample: 2,
    separate_chroma_quality: false, chroma_quality: 75,
  },
  'image/png': { bitDepth: 8 },
  'image/webp': {
    quality: 75, target_size: 0, target_PSNR: 0, method: 4, sns_strength: 50,
    filter_strength: 60, filter_sharpness: 0, filter_type: 1, partitions: 0,
    segments: 4, pass: 1, show_compressed: 0, preprocessing: 0, autofilter: 0,
    partition_limit: 0, alpha_compression: 1, alpha_filtering: 1,
    alpha_quality: 100, lossless: 0, exact: 0, image_hint: 0,
    emulate_jpeg_size: 0, thread_level: 0, low_memory: 0, near_lossless: 100,
    use_delta_palette: 0, use_sharp_yuv: 0,
  },
}

const optionChoices = {
  'image/avif': {
    bitDepth: [{ value: 8, label: '8 bit' }, { value: 10, label: '10 bit' }, { value: 12, label: '12 bit' }],
    tune: [{ value: 0, label: 'Auto' }, { value: 1, label: 'PSNR' }, { value: 2, label: 'SSIM' }],
  },
  'image/jpeg': {
    color_space: [{ value: 1, label: 'Grayscale' }, { value: 2, label: 'RGB' }, { value: 3, label: 'YCbCr' }],
  },
  'image/png': {
    bitDepth: [{ value: 8, label: '8 bit' }, { value: 16, label: '16 bit' }],
  },
}

function humanizeOption(name) {
  return name.replaceAll('_', ' ').replace(/([a-z])([A-Z])/g, '$1 $2')
}

function toHighBitDepth(imageData, bitDepth) {
  if (bitDepth === 8) return imageData
  const maximum = (2 ** bitDepth) - 1
  const data = new Uint16Array(imageData.data.length)
  for (let index = 0; index < data.length; index += 1) {
    data[index] = Math.round((imageData.data[index] / 255) * maximum)
  }
  return { data, width: imageData.width, height: imageData.height }
}

function Icon({ name, size = 20, className = '' }) {
  const paths = {
    upload: <><path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5"/><path d="M5 15v4h14v-4"/></>,
    download: <><path d="M12 4v12m0 0l-4.5-4.5M12 16l4.5-4.5"/><path d="M5 20h14"/></>,
    reset: <><path d="M4 8V3m0 0h5M4 3l4 4"/><path d="M5.8 17.6a8 8 0 1 0 .1-11.3"/></>,
    zoomIn: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M10.5 7.5v6m-3-3h6"/></>,
    zoomOut: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M7.5 10.5h6"/></>,
    fit: <path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/>,
    swap: <><path d="M7 7h12l-3-3M17 17H5l3 3"/><path d="M19 7l-3 3M5 17l3-3"/></>,
    image: <><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 15-5-5L5 20"/></>,
  }
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—'
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), 3)
  return `${(bytes / (1024 ** i)).toFixed(i > 1 ? 2 : 1)} ${units[i]}`
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = url
  })
}

function FormatPicker({ engine, value, onChange }) {
  const choices = formats[engine]
  return (
    <div className={`grid rounded-xl bg-black/30 p-1 ${choices.length === 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>
      {choices.map((format) => (
        <button key={format.value} className={`rounded-lg px-2 py-2 text-[12px] font-semibold transition ${value === format.value ? 'bg-[#8759ff] text-white shadow-lg shadow-violet-950/30' : 'text-white/45 hover:text-white/75'}`} onClick={() => onChange(format.value)}>
          {format.shortLabel}
        </button>
      ))}
    </div>
  )
}

function Slider({ value, onChange }) {
  return <input className="range" style={{ '--range-progress': `${value}%`, '--range-accent': '#946cff' }} type="range" min="1" max="100" value={value} onChange={(event) => onChange(Number(event.target.value))} />
}

function CodecOption({ mime, name, value, onChange }) {
  const choices = optionChoices[mime]?.[name]
  if (typeof value === 'boolean') {
    return (
      <label className="option-row cursor-pointer">
        <span className="option-name">{humanizeOption(name)}</span>
        <input type="checkbox" className="toggle" checked={value} onChange={(event) => onChange(event.target.checked)} />
      </label>
    )
  }
  return (
    <label className="option-row">
      <span className="option-name">{humanizeOption(name)}</span>
      {choices ? (
        <select className="option-input" value={value} onChange={(event) => onChange(Number(event.target.value))}>
          {choices.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
        </select>
      ) : (
        <input className="option-input" type="number" value={value} onChange={(event) => onChange(Number(event.target.value))} />
      )}
    </label>
  )
}

export default function App() {
  const fileInput = useRef(null)
  const viewportRef = useRef(null)
  const outputUrlRef = useRef('')
  const [sourceUrl, setSourceUrl] = useState('/sample-landscape.svg')
  const [fileName, setFileName] = useState('mountain-escape.jpg')
  const [sourceSize, setSourceSize] = useState(2_480_000)
  const [dimensions, setDimensions] = useState({ width: 1600, height: 1000 })
  const [engine, setEngine] = useState('jsquash')
  const [format, setFormat] = useState('image/webp')
  const [quality, setQuality] = useState(74)
  const [codecOptions, setCodecOptions] = useState(() => structuredClone(jsquashDefaults))
  const [showCodecOptions, setShowCodecOptions] = useState(true)
  const [resizeEnabled, setResizeEnabled] = useState(false)
  const [width, setWidth] = useState(1600)
  const [height, setHeight] = useState(1000)
  const [lockRatio, setLockRatio] = useState(true)
  const [outputUrl, setOutputUrl] = useState('')
  const [outputSize, setOutputSize] = useState(416_000)
  const [outputMime, setOutputMime] = useState('image/webp')
  const [outputEngine, setOutputEngine] = useState('jsquash')
  const [encodeError, setEncodeError] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)
  const [split, setSplit] = useState(50)
  const [zoom, setZoom] = useState(100)
  const [dragging, setDragging] = useState(false)

  const processImage = useCallback(async () => {
    setIsProcessing(true)
    setEncodeError('')
    try {
      const image = await loadImage(sourceUrl)
      const canvas = document.createElement('canvas')
      canvas.width = resizeEnabled ? Math.max(1, width) : image.naturalWidth
      canvas.height = resizeEnabled ? Math.max(1, height) : image.naturalHeight
      const context = canvas.getContext('2d', { alpha: format !== 'image/jpeg' })
      if (!context) throw new Error('Canvas 2D is unavailable')
      context.imageSmoothingEnabled = true
      context.imageSmoothingQuality = 'high'
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      let blob
      if (engine === 'browser') {
        blob = await new Promise((resolve) => canvas.toBlob(resolve, format, quality / 100))
      } else {
        const imageData = context.getImageData(0, 0, canvas.width, canvas.height)
        const encode = await jsquashEncoders[format]()
        const options = codecOptions[format]
        const encodeData = (format === 'image/avif' || format === 'image/png')
          ? toHighBitDepth(imageData, options.bitDepth)
          : imageData
        const encoded = await encode(encodeData, options)
        blob = new Blob([encoded], { type: format })
      }
      if (!blob) throw new Error(`This browser cannot encode ${format}`)
      if (outputUrlRef.current) URL.revokeObjectURL(outputUrlRef.current)
      const nextUrl = URL.createObjectURL(blob)
      outputUrlRef.current = nextUrl
      setOutputUrl(nextUrl)
      setOutputSize(blob.size)
      setOutputMime(blob.type)
      setOutputEngine(engine)
    } catch (error) {
      console.error('Could not process image', error)
      setEncodeError(error instanceof Error ? error.message : 'Encoding failed')
    } finally {
      setIsProcessing(false)
    }
  }, [sourceUrl, engine, format, quality, codecOptions, resizeEnabled, width, height])

  useEffect(() => {
    const timer = window.setTimeout(processImage, 180)
    return () => window.clearTimeout(timer)
  }, [processImage])

  useEffect(() => () => {
    if (outputUrlRef.current) URL.revokeObjectURL(outputUrlRef.current)
  }, [])

  const acceptFile = async (file) => {
    if (!file?.type?.startsWith('image/')) return
    const url = URL.createObjectURL(file)
    try {
      const image = await loadImage(url)
      setSourceUrl((previous) => {
        if (previous.startsWith('blob:')) URL.revokeObjectURL(previous)
        return url
      })
      setFileName(file.name)
      setSourceSize(file.size)
      setDimensions({ width: image.naturalWidth, height: image.naturalHeight })
      setWidth(image.naturalWidth)
      setHeight(image.naturalHeight)
      setSplit(50)
      setZoom(100)
    } catch {
      URL.revokeObjectURL(url)
    }
  }

  const updateWidth = (value) => {
    const next = Math.max(1, Number(value) || 1)
    setWidth(next)
    if (lockRatio) setHeight(Math.max(1, Math.round(next * dimensions.height / dimensions.width)))
  }

  const updateHeight = (value) => {
    const next = Math.max(1, Number(value) || 1)
    setHeight(next)
    if (lockRatio) setWidth(Math.max(1, Math.round(next * dimensions.width / dimensions.height)))
  }

  const updateSplit = (event) => {
    if (!viewportRef.current) return
    const rect = viewportRef.current.getBoundingClientRect()
    setSplit(Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100)))
  }

  const startSplitDrag = (event) => {
    event.preventDefault()
    const move = (moveEvent) => updateSplit(moveEvent)
    const stop = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
  }

  const reduction = Math.max(0, Math.round((1 - outputSize / sourceSize) * 100))
  const selectedFormat = formats[engine].find((item) => item.value === format)
  const effectiveFormat = formats[outputEngine].find((item) => item.value === outputMime) || selectedFormat
  const downloadName = `${fileName.replace(/\.[^.]+$/, '')}-compressed.${effectiveFormat.ext}`
  const hasQuality = format !== 'image/png'
  const activeQuality = engine === 'jsquash' ? (codecOptions[format].quality ?? 100) : quality

  const updateCodecOption = (name, value) => {
    setCodecOptions((current) => ({
      ...current,
      [format]: { ...current[format], [name]: value },
    }))
  }

  const updateActiveQuality = (value) => {
    if (engine === 'jsquash') updateCodecOption('quality', value)
    else setQuality(value)
  }

  const resetCodecOptions = () => {
    setCodecOptions((current) => ({ ...current, [format]: { ...jsquashDefaults[format] } }))
  }

  const selectEngine = (nextEngine) => {
    setEngine(nextEngine)
    if (!formats[nextEngine].some((item) => item.value === format)) setFormat('image/webp')
  }

  return (
    <main className="h-dvh min-h-0 overflow-hidden bg-[#0d1015] text-[#f5f6f8]">
      <section className="relative h-full w-full overflow-hidden">
        <div className={`absolute inset-0 overflow-hidden transition ${dragging ? 'bg-[#171c27]' : 'bg-[#0b0e12]'}`} onDragEnter={(event) => { event.preventDefault(); setDragging(true) }} onDragOver={(event) => event.preventDefault()} onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false) }} onDrop={(event) => { event.preventDefault(); setDragging(false); acceptFile(event.dataTransfer.files[0]) }}>
          <div className="absolute inset-0 dot-grid opacity-50" />

          <div className="absolute left-3 top-3 z-30 flex items-center gap-2 rounded-2xl border border-white/10 bg-[#15191f]/88 p-2 shadow-2xl shadow-black/40 backdrop-blur-xl sm:left-4 sm:top-4">
            <button className="flex h-9 items-center gap-2 rounded-xl bg-white px-3 text-[11px] font-bold text-[#15171c] transition hover:bg-[#e6e1ff]" onClick={() => fileInput.current?.click()}><Icon name="upload" size={15} /> Open</button>
          </div>

          <div className="absolute left-1/2 top-3 z-30 flex -translate-x-1/2 items-center rounded-xl border border-white/10 bg-[#171b22]/90 p-1 shadow-2xl shadow-black/40 backdrop-blur-xl sm:top-4">
            <button className="tool-button" onClick={() => setZoom((value) => Math.max(25, value - 25))} title="Zoom out"><Icon name="zoomOut" size={17} /></button>
            <button className="h-8 min-w-[58px] rounded-lg text-[11px] font-semibold text-white/70 hover:bg-white/5" onClick={() => setZoom(100)}>{zoom}%</button>
            <button className="tool-button" onClick={() => setZoom((value) => Math.min(300, value + 25))} title="Zoom in"><Icon name="zoomIn" size={17} /></button>
            <span className="mx-1 hidden h-5 w-px bg-white/10 sm:block" />
            <button className="tool-button hidden sm:grid" onClick={() => setZoom(100)} title="Fit"><Icon name="fit" size={17} /></button>
            <button className="tool-button hidden sm:grid" onClick={() => setSplit(50)} title="Reset split"><Icon name="reset" size={17} /></button>
          </div>

          <div ref={viewportRef} className="comparison absolute inset-0 select-none overflow-hidden" style={{ transform: `scale(${zoom / 100})` }}>
            <img src={outputUrl || sourceUrl} className="absolute inset-0 h-full w-full object-contain" draggable="false" alt="Compressed preview" />
            <div className="absolute inset-0" style={{ clipPath: `polygon(0 0, ${split}% 0, ${split}% 100%, 0 100%)` }}><img src={sourceUrl} className="absolute inset-0 h-full w-full object-contain" draggable="false" alt="Original preview" /></div>
            <div className="absolute inset-y-0 z-20 w-px bg-white/90 shadow-[0_0_12px_rgba(0,0,0,.55)]" style={{ left: `${split}%` }}>
              <button className="absolute left-1/2 top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize place-items-center rounded-full border border-white/50 bg-white text-[#16191f] shadow-xl" onPointerDown={startSplitDrag} aria-label="Drag comparison handle"><span className="flex gap-[3px]"><i className="h-3 w-px bg-black/55"/><i className="h-3 w-px bg-black/55"/></span></button>
            </div>
            <div className="preview-label left-4 !top-20 sm:!top-24"><span className="h-1.5 w-1.5 rounded-full bg-white/50" />ORIGINAL</div>
            <div className="preview-label right-4 !top-20 sm:!top-24"><span className="h-1.5 w-1.5 rounded-full bg-[#9c7cff]" />COMPRESSED</div>
            {isProcessing && <div className="absolute inset-0 z-10 grid place-items-center bg-black/10 backdrop-blur-[1px]"><span className="spinner" /></div>}
          </div>

          {dragging && <div className="pointer-events-none absolute inset-4 z-50 grid place-items-center rounded-3xl border-2 border-dashed border-[#9b7aff] bg-[#171b25]/90 backdrop-blur-lg"><div className="text-center"><Icon name="image" size={38} className="mx-auto mb-3 text-[#a88eff]"/><p className="font-bold">Drop your image here</p><p className="mt-1 text-xs text-white/40">JPG, PNG, WebP, AVIF or SVG</p></div></div>}
          <div className="absolute bottom-4 left-4 z-30 hidden items-center gap-2 rounded-full border border-white/10 bg-[#171b22]/90 px-3 py-2 text-[11px] text-white/45 shadow-xl backdrop-blur-lg sm:flex"><Icon name="swap" size={14} /> Drag to compare</div>
        </div>

        <aside className="absolute bottom-3 right-3 z-40 flex max-h-[calc(100dvh-24px)] w-[min(370px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#12151b]/95 shadow-[0_24px_80px_rgba(0,0,0,.58)] backdrop-blur-xl sm:bottom-4 sm:right-4 sm:max-h-[calc(100dvh-32px)]">
          <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
            <div className="min-w-0"><p className="truncate text-[13px] font-semibold text-white/90">{fileName}</p><p className="mt-1 text-[10px] font-medium text-white/35">{dimensions.width} × {dimensions.height} · {formatBytes(sourceSize)}</p></div>
            <button className="icon-button grid shrink-0" title="Choose another image" onClick={() => fileInput.current?.click()}><Icon name="upload" size={18}/></button>
          </div>

          <div className="settings-scroll flex-1 overflow-y-auto px-5 py-5">
            <div className="mb-6">
              <div className="section-label"><span>Encoder</span><span className="normal-case text-[#a98cff]">{engine === 'jsquash' ? 'WebAssembly' : 'Canvas API'}</span></div>
              <div className="mb-5 grid grid-cols-2 rounded-xl bg-black/30 p-1">
                <button className={`rounded-lg py-2 text-[12px] font-semibold transition ${engine === 'jsquash' ? 'bg-white/[0.1] text-white shadow' : 'text-white/40 hover:text-white/70'}`} onClick={() => selectEngine('jsquash')}>jSquash</button>
                <button className={`rounded-lg py-2 text-[12px] font-semibold transition ${engine === 'browser' ? 'bg-white/[0.1] text-white shadow' : 'text-white/40 hover:text-white/70'}`} onClick={() => selectEngine('browser')}>Browser</button>
              </div>
              <div className="section-label"><span>Output format</span><span className="normal-case text-[#a98cff]">{selectedFormat.label}</span></div>
              <FormatPicker engine={engine} value={format} onChange={setFormat} />
              <p className="mt-2 text-[9px] leading-relaxed text-white/25">{engine === 'jsquash' ? 'Encoded locally with jSquash WebAssembly codecs.' : 'Encoded locally with your browser\'s native Canvas API.'}</p>
              {encodeError && <p className="mt-2 rounded-lg bg-red-500/10 px-2.5 py-2 text-[10px] leading-relaxed text-red-300">{encodeError}</p>}
            </div>
            <div className={`mb-6 transition ${!hasQuality ? 'opacity-35' : ''}`}>
              <div className="section-label"><span>Quality</span><span className="rounded-md bg-white/[0.06] px-2 py-1 font-mono text-[11px] text-white/70">{hasQuality ? activeQuality : 'N/A'}</span></div>
              <div className={!hasQuality ? 'pointer-events-none' : ''}><Slider value={activeQuality} onChange={updateActiveQuality} /></div>
              <div className="mt-1.5 flex justify-between text-[9px] font-semibold uppercase tracking-wider text-white/20"><span>Smaller</span><span>Better</span></div>
            </div>
            <div className="mb-5 rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">
              <label className="flex cursor-pointer items-center justify-between"><span><span className="block text-[12px] font-semibold">Resize</span><span className="mt-0.5 block text-[10px] text-white/30">Change image dimensions</span></span><input type="checkbox" className="toggle" checked={resizeEnabled} onChange={(event) => setResizeEnabled(event.target.checked)} /></label>
              {resizeEnabled && <div className="mt-4 flex items-end gap-2"><label className="min-w-0 flex-1"><span className="input-label">Width</span><input className="number-input" type="number" value={width} onChange={(event) => updateWidth(event.target.value)} /></label><button className={`mb-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg border transition ${lockRatio ? 'border-[#8e6aff]/60 bg-[#8e6aff]/15 text-[#ae96ff]' : 'border-white/10 text-white/30'}`} onClick={() => setLockRatio(!lockRatio)} title="Lock aspect ratio">↔</button><label className="min-w-0 flex-1"><span className="input-label">Height</span><input className="number-input" type="number" value={height} onChange={(event) => updateHeight(event.target.value)} /></label></div>}
            </div>
            {engine === 'jsquash' && (
              <div className="overflow-hidden rounded-xl border border-white/[0.07] bg-white/[0.025]">
                <button className="flex w-full items-center justify-between px-4 py-3 text-left" onClick={() => setShowCodecOptions((value) => !value)}>
                  <span><span className="block text-[11px] font-bold uppercase tracking-[.11em] text-white/55">All codec parameters</span><span className="mt-1 block text-[9px] text-white/25">{Object.keys(codecOptions[format]).length} options · {selectedFormat.shortLabel}</span></span>
                  <span className={`text-[15px] text-white/30 transition ${showCodecOptions ? 'rotate-180' : ''}`}>⌄</span>
                </button>
                {showCodecOptions && (
                  <div className="border-t border-white/[0.06] px-4 pb-4 pt-2">
                    {Object.entries(codecOptions[format]).filter(([name]) => name !== 'quality').map(([name, value]) => (
                      <CodecOption key={name} mime={format} name={name} value={value} onChange={(nextValue) => updateCodecOption(name, nextValue)} />
                    ))}
                    <button className="mt-3 w-full rounded-lg border border-white/[0.08] py-2 text-[10px] font-semibold text-white/35 transition hover:bg-white/[0.04] hover:text-white/65" onClick={resetCodecOptions}>Reset {selectedFormat.shortLabel} defaults</button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="border-t border-white/[0.07] bg-[#0f1217] p-4">
            <div className="mb-3 flex items-end justify-between px-1"><div><p className="text-[9px] font-bold uppercase tracking-[.15em] text-white/30">New size</p><p className="mt-0.5 text-xl font-bold tracking-tight">{formatBytes(outputSize)}</p></div><div className="text-right"><p className="text-[9px] font-bold uppercase tracking-[.15em] text-white/30">Savings</p><p className="mt-0.5 text-[14px] font-bold text-[#77e5ab]">−{reduction}%</p></div></div>
            <a className={`flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#8b61ff] text-[13px] font-bold text-white shadow-lg shadow-violet-950/25 transition hover:bg-[#9b78ff] active:scale-[.99] ${!outputUrl || encodeError ? 'pointer-events-none opacity-60' : ''}`} href={outputUrl} download={downloadName}><Icon name="download" size={18} /> Download · {outputEngine === 'jsquash' ? 'jSquash' : 'Browser'} {effectiveFormat.shortLabel}</a>
          </div>
        </aside>
      </section>
      <input ref={fileInput} className="hidden" type="file" accept="image/*" onChange={(event) => acceptFile(event.target.files?.[0])} />
    </main>
  )
}
