import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowDownloadRegular,
  ArrowResetRegular,
  ArrowSwapRegular,
  ArrowUploadRegular,
  ChevronDownRegular,
  ClipboardPasteRegular,
  FullScreenMaximizeRegular,
  ImageRegular,
  LockClosedRegular,
  LockOpenRegular,
  SpinnerIosRegular,
  ZoomInRegular,
  ZoomOutRegular,
} from '@fluentui/react-icons'
import { Alert, AlertDescription } from '@/components/ui/alert.jsx'
import { Button } from '@/components/ui/button.jsx'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible.jsx'
import { Input } from '@/components/ui/input.jsx'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select.jsx'
import { Slider } from '@/components/ui/slider.jsx'
import { Switch } from '@/components/ui/switch.jsx'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group.jsx'
import { cn } from '@/lib/utils'

const formats = {
  jsquash: [
    { value: 'avif', mime: 'image/avif', label: 'jSquash AVIF', shortLabel: 'AVIF', ext: 'avif' },
    { value: 'jpeg', mime: 'image/jpeg', label: 'jSquash MozJPEG', shortLabel: 'JPEG', ext: 'jpg' },
    { value: 'png', mime: 'image/png', label: 'jSquash PNG', shortLabel: 'PNG', ext: 'png' },
    { value: 'webp', mime: 'image/webp', label: 'jSquash WebP', shortLabel: 'WebP', ext: 'webp' },
    { value: 'oxipng', mime: 'image/png', label: 'jSquash OxiPNG', shortLabel: 'OxiPNG', ext: 'png' },
    { value: 'qoi', mime: 'image/qoi', label: 'jSquash QOI', shortLabel: 'QOI', ext: 'qoi' },
  ],
  browser: [
    { value: 'png', mime: 'image/png', label: 'Browser PNG', shortLabel: 'PNG', ext: 'png' },
    { value: 'jpeg', mime: 'image/jpeg', label: 'Browser JPEG', shortLabel: 'JPEG', ext: 'jpg' },
    { value: 'webp', mime: 'image/webp', label: 'Browser WebP', shortLabel: 'WebP', ext: 'webp' },
  ],
}

const jsquashDefaults = {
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

const optionChoices = {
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

function humanizeOption(name) {
  return name.replaceAll('_', ' ').replace(/([a-z])([A-Z])/g, '$1 $2')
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
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-full" aria-label="Output format">
        <SelectValue>{choices.find((choice) => choice.value === value)?.label}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {choices.map((format) => (
          <SelectItem key={format.value} value={format.value} textValue={format.label} className="group">
            <span className="flex w-full items-center justify-between gap-6"><span>{format.label}</span><span className="text-[9px] uppercase tracking-wider text-muted-foreground group-data-[highlighted]:text-accent-foreground/60">.{format.ext}</span></span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function CodecOption({ format, name, value, onChange }) {
  const choices = optionChoices[format]?.[name]
  if (typeof value === 'boolean') {
    return (
      <div className="option-row">
        <span className="option-name">{humanizeOption(name)}</span>
        <Switch checked={value} onCheckedChange={onChange} aria-label={humanizeOption(name)} />
      </div>
    )
  }
  return (
    <div className="option-row">
      <span className="option-name">{humanizeOption(name)}</span>
      {choices ? (
        <Select value={String(value)} onValueChange={(nextValue) => onChange(Number(nextValue))}>
          <SelectTrigger className="h-7 w-[104px] px-2 font-mono text-[10px]" aria-label={humanizeOption(name)}><SelectValue /></SelectTrigger>
          <SelectContent>{choices.map((choice) => <SelectItem key={choice.value} value={String(choice.value)}>{choice.label}</SelectItem>)}</SelectContent>
        </Select>
      ) : (
        <Input className="h-7 w-[104px] px-2 font-mono text-[10px]" type="number" value={value} aria-label={humanizeOption(name)} onChange={(event) => onChange(Number(event.target.value))} />
      )}
    </div>
  )
}

export default function App() {
  const fileInput = useRef(null)
  const viewportRef = useRef(null)
  const outputUrlRef = useRef('')
  const outputPreviewUrlRef = useRef('')
  const processorRef = useRef(null)
  const processorRequestRef = useRef(0)
  const zoomRef = useRef(100)
  const panRef = useRef({ x: 0, y: 0 })
  const panGestureRef = useRef(null)
  const [sourceUrl, setSourceUrl] = useState('/sample-landscape.svg')
  const [fileName, setFileName] = useState('mountain-escape.jpg')
  const [sourceSize, setSourceSize] = useState(2_480_000)
  const [dimensions, setDimensions] = useState({ width: 1600, height: 1000 })
  const [engine, setEngine] = useState('jsquash')
  const [format, setFormat] = useState('webp')
  const [quality, setQuality] = useState(74)
  const [codecOptions, setCodecOptions] = useState(() => structuredClone(jsquashDefaults))
  const [showCodecOptions, setShowCodecOptions] = useState(false)
  const [resizeEnabled, setResizeEnabled] = useState(false)
  const [width, setWidth] = useState(1600)
  const [height, setHeight] = useState(1000)
  const [lockRatio, setLockRatio] = useState(true)
  const [outputUrl, setOutputUrl] = useState('')
  const [outputPreviewUrl, setOutputPreviewUrl] = useState('')
  const [outputSize, setOutputSize] = useState(416_000)
  const [outputFormat, setOutputFormat] = useState('webp')
  const [outputEngine, setOutputEngine] = useState('jsquash')
  const [encodeError, setEncodeError] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)
  const [split, setSplit] = useState(50)
  const [zoom, setZoom] = useState(100)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [isPanning, setIsPanning] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [isPasting, setIsPasting] = useState(false)
  const [importError, setImportError] = useState('')

  const processImage = useCallback((requestId) => {
    setIsProcessing(true)
    setEncodeError('')
    if (!processorRef.current) {
      setEncodeError('Image processing Worker is unavailable')
      setIsProcessing(false)
      return
    }
    processorRef.current.postMessage({
      id: requestId,
      sourceUrl,
      engine,
      format,
      mime: formats[engine].find((item) => item.value === format).mime,
      quality,
      options: codecOptions[format],
      resize: { enabled: resizeEnabled, width, height },
    })
  }, [sourceUrl, engine, format, quality, codecOptions, resizeEnabled, width, height])

  useEffect(() => {
    const processor = new Worker(new URL('./image-processor.worker.js', import.meta.url), { type: 'module' })
    processorRef.current = processor

    processor.addEventListener('message', (event) => {
      const { id, buffer, mime, previewBuffer, previewMime, engine: resultEngine, format: resultFormat, error } = event.data
      if (id !== processorRequestRef.current) return
      if (error) {
        console.error('Could not process image', error)
        setEncodeError(error)
        setIsProcessing(false)
        return
      }
      const blob = new Blob([buffer], { type: mime })
      if (outputUrlRef.current) URL.revokeObjectURL(outputUrlRef.current)
      if (outputPreviewUrlRef.current) URL.revokeObjectURL(outputPreviewUrlRef.current)
      const nextUrl = URL.createObjectURL(blob)
      const nextPreviewUrl = previewBuffer
        ? URL.createObjectURL(new Blob([previewBuffer], { type: previewMime }))
        : ''
      outputUrlRef.current = nextUrl
      outputPreviewUrlRef.current = nextPreviewUrl
      setOutputUrl(nextUrl)
      setOutputPreviewUrl(nextPreviewUrl)
      setOutputSize(blob.size)
      setOutputFormat(resultFormat)
      setOutputEngine(resultEngine)
      setIsProcessing(false)
    })

    processor.addEventListener('error', (event) => {
      console.error('Image processing Worker failed', event.error || event.message)
      setEncodeError(event.message || 'Image processing Worker failed')
      setIsProcessing(false)
    })

    return () => {
      processorRequestRef.current += 1
      processorRef.current = null
      processor.terminate()
    }
  }, [])

  useEffect(() => {
    const requestId = ++processorRequestRef.current
    const timer = window.setTimeout(() => processImage(requestId), 180)
    return () => window.clearTimeout(timer)
  }, [processImage])

  useEffect(() => () => {
    if (outputUrlRef.current) URL.revokeObjectURL(outputUrlRef.current)
    if (outputPreviewUrlRef.current) URL.revokeObjectURL(outputPreviewUrlRef.current)
  }, [])

  const acceptFile = async (file) => {
    if (!file?.type?.startsWith('image/')) return
    setImportError('')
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
      zoomRef.current = 100
      setZoom(100)
      panRef.current = { x: 0, y: 0 }
      setPan(panRef.current)
    } catch {
      URL.revokeObjectURL(url)
      setImportError('Could not open this image. Try another image.')
    }
  }

  const pasteImage = async () => {
    setImportError('')
    if (!navigator.clipboard?.read) {
      setImportError('Clipboard image reading is unavailable. Use a supported browser over HTTPS or localhost.')
      return
    }

    setIsPasting(true)
    try {
      const items = await navigator.clipboard.read()
      for (const item of items) {
        const type = item.types.find((type) => type.startsWith('image/'))
        if (!type) continue
        const blob = await item.getType(type)
        const extension = type === 'image/jpeg' ? 'jpg' : type.split('/')[1].split('+')[0]
        await acceptFile(new File([blob], `clipboard.${extension}`, { type }))
        return
      }
      setImportError('No image found in the clipboard. Copy an image and try again.')
    } catch (error) {
      setImportError(error.name === 'NotAllowedError'
        ? 'Clipboard access was not allowed. Allow clipboard access and try Paste again.'
        : 'Could not read the clipboard. Copy an image and try again.')
    } finally {
      setIsPasting(false)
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

  const updatePan = (nextPan) => {
    panRef.current = nextPan
    setPan(nextPan)
  }

  const resetView = () => {
    zoomRef.current = 100
    setZoom(100)
    updatePan({ x: 0, y: 0 })
  }

  const zoomAtPoint = (requestedZoom, clientX, clientY) => {
    const viewport = viewportRef.current
    if (!viewport) return
    const nextZoom = Math.max(25, Math.min(300, requestedZoom))
    const currentZoom = zoomRef.current
    if (nextZoom === currentZoom) return

    const rect = viewport.getBoundingClientRect()
    const focusX = (clientX ?? rect.left + (rect.width / 2)) - rect.left - (rect.width / 2)
    const focusY = (clientY ?? rect.top + (rect.height / 2)) - rect.top - (rect.height / 2)
    const ratio = nextZoom / currentZoom
    const currentPan = panRef.current
    updatePan({
      x: focusX - ((focusX - currentPan.x) * ratio),
      y: focusY - ((focusY - currentPan.y) * ratio),
    })
    zoomRef.current = nextZoom
    setZoom(nextZoom)
  }

  const handlePreviewWheel = (event) => {
    event.preventDefault()
    const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY
    const nextZoom = Math.round(zoomRef.current * Math.exp(-delta * 0.0015))
    zoomAtPoint(nextZoom, event.clientX, event.clientY)
  }

  const startPan = (event) => {
    if (event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    panGestureRef.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      panX: panRef.current.x,
      panY: panRef.current.y,
    }
    setIsPanning(true)
  }

  const movePan = (event) => {
    const gesture = panGestureRef.current
    if (!gesture || gesture.pointerId !== event.pointerId) return
    updatePan({
      x: gesture.panX + event.clientX - gesture.clientX,
      y: gesture.panY + event.clientY - gesture.clientY,
    })
  }

  const stopPan = (event) => {
    const gesture = panGestureRef.current
    if (!gesture || gesture.pointerId !== event.pointerId) return
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    panGestureRef.current = null
    setIsPanning(false)
  }

  const updateSplit = (event) => {
    if (!viewportRef.current) return
    const rect = viewportRef.current.getBoundingClientRect()
    setSplit(Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100)))
  }

  const startSplitDrag = (event) => {
    event.preventDefault()
    event.stopPropagation()
    const move = (moveEvent) => updateSplit(moveEvent)
    const stop = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
  }

  const sizeChange = sourceSize > 0 ? Math.round(((outputSize - sourceSize) / sourceSize) * 100) : 0
  const selectedFormat = formats[engine].find((item) => item.value === format)
  const effectiveFormat = formats[outputEngine].find((item) => item.value === outputFormat) || selectedFormat
  const downloadName = `${fileName.replace(/\.[^.]+$/, '')}-compressed.${effectiveFormat.ext}`
  const downloadDisabled = isProcessing || !outputUrl || Boolean(encodeError)
  const hasQuality = engine === 'browser' ? format !== 'png' : Object.hasOwn(codecOptions[format], 'quality')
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
    if (!formats[nextEngine].some((item) => item.value === format)) setFormat('webp')
  }

  return (
    <main className="h-dvh min-h-0 overflow-hidden bg-background text-foreground">
      <section className="relative h-full w-full overflow-hidden">
        <div className={`absolute inset-0 overflow-hidden transition ${dragging ? 'bg-muted' : 'bg-background'}`} onDragEnter={(event) => { event.preventDefault(); setDragging(true) }} onDragOver={(event) => event.preventDefault()} onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false) }} onDrop={(event) => { event.preventDefault(); setDragging(false); acceptFile(event.dataTransfer.files[0]) }}>
          <div className="absolute inset-0 dot-grid opacity-50" />

          <div className="absolute left-3 top-3 z-30 flex items-center gap-2 rounded-2xl border border-border bg-card/90 p-2 shadow-2xl shadow-black/40 backdrop-blur-xl sm:left-4 sm:top-4">
            <Button size="sm" className="rounded-xl text-[11px] font-bold" onClick={() => fileInput.current?.click()}><ArrowUploadRegular className="size-[15px]" /> Open</Button>
            <Button variant="secondary" size="sm" className="rounded-xl text-[11px] font-bold" onClick={pasteImage} disabled={isPasting} aria-busy={isPasting}>
              {isPasting ? <SpinnerIosRegular className="size-[15px] animate-spin" /> : <ClipboardPasteRegular className="size-[15px]" />} Paste
            </Button>
          </div>

          {importError && <Alert variant="destructive" className="absolute left-3 top-44 z-50 max-w-[min(360px,calc(100vw-24px))] shadow-xl sm:left-4 lg:top-20"><AlertDescription className="text-xs">{importError}</AlertDescription></Alert>}

          <div className="absolute left-3 top-[4.75rem] z-30 flex items-center rounded-xl border border-border bg-popover/90 p-1 shadow-2xl shadow-black/40 backdrop-blur-xl sm:left-4 lg:left-1/2 lg:top-4 lg:-translate-x-1/2">
            <Button variant="ghost" size="icon" className="size-8" onClick={() => zoomAtPoint(zoomRef.current - 25)} aria-label="Zoom out" title="Zoom out"><ZoomOutRegular className="size-[17px]" /></Button>
            <Button variant="ghost" size="sm" className="h-8 min-w-[58px] px-2 text-[11px] text-foreground/80" onClick={resetView}>{Math.round(zoom)}%</Button>
            <Button variant="ghost" size="icon" className="size-8" onClick={() => zoomAtPoint(zoomRef.current + 25)} aria-label="Zoom in" title="Zoom in"><ZoomInRegular className="size-[17px]" /></Button>
            <span className="mx-1 hidden h-5 w-px bg-border sm:block" />
            <Button variant="ghost" size="icon" className="hidden size-8 sm:inline-flex" onClick={resetView} aria-label="Fit" title="Fit"><FullScreenMaximizeRegular className="size-[17px]" /></Button>
            <Button variant="ghost" size="icon" className="hidden size-8 sm:inline-flex" onClick={() => setSplit(50)} aria-label="Reset split" title="Reset split"><ArrowResetRegular className="size-[17px]" /></Button>
          </div>

          <div
            ref={viewportRef}
            className={cn('comparison absolute inset-0 touch-none select-none overflow-hidden', isPanning ? 'cursor-grabbing' : 'cursor-grab')}
            onWheel={handlePreviewWheel}
            onPointerDown={startPan}
            onPointerMove={movePan}
            onPointerUp={stopPan}
            onPointerCancel={stopPan}
          >
            <img src={outputPreviewUrl || outputUrl || sourceUrl} className="absolute inset-0 h-full w-full origin-center object-contain will-change-transform" style={{ transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom / 100})` }} draggable="false" alt="Compressed preview" />
            <div className="absolute inset-0" style={{ clipPath: `polygon(0 0, ${split}% 0, ${split}% 100%, 0 100%)` }}><img src={sourceUrl} className="absolute inset-0 h-full w-full origin-center object-contain will-change-transform" style={{ transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom / 100})` }} draggable="false" alt="Original preview" /></div>
            <div className="absolute inset-y-0 z-20 w-px bg-white/90 shadow-[0_0_12px_rgba(0,0,0,.55)]" style={{ left: `${split}%` }}>
              <Button variant="outline" size="icon" className="absolute left-1/2 top-1/2 size-11 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize rounded-full border-primary/50 bg-primary text-primary-foreground shadow-xl hover:bg-primary/90 hover:text-primary-foreground dark:bg-primary dark:hover:bg-primary/90" onPointerDown={startSplitDrag} aria-label="Drag comparison handle"><ArrowSwapRegular className="size-5" /></Button>
            </div>
            <div className="preview-label left-4 !top-32 lg:!top-24"><span className="h-1.5 w-1.5 rounded-full bg-white/50" />ORIGINAL</div>
            <div className="preview-label right-4 !top-32 lg:!top-24"><span className="h-1.5 w-1.5 rounded-full bg-primary" />COMPRESSED</div>
            {isProcessing && <div className="absolute inset-0 z-10 grid place-items-center bg-black/10 backdrop-blur-[1px]"><SpinnerIosRegular className="size-7 animate-spin text-primary" aria-label="Processing image" role="status" /></div>}
          </div>

          {dragging && <div className="pointer-events-none absolute inset-4 z-50 grid place-items-center rounded-3xl border-2 border-dashed border-primary bg-card/90 backdrop-blur-lg"><div className="text-center"><ImageRegular className="size-[38px] mx-auto mb-3 text-primary"/><p className="font-bold">Drop your image here</p><p className="mt-1 text-xs text-muted-foreground">JPG, PNG, WebP, AVIF or SVG</p></div></div>}
          <div className="absolute bottom-4 left-4 z-30 hidden items-center gap-2 rounded-full border border-border bg-popover/90 px-3 py-2 text-[11px] text-muted-foreground shadow-xl backdrop-blur-lg sm:flex"><ArrowSwapRegular className="size-[14px]" /> Wheel to zoom · Drag to pan</div>
        </div>

        <aside className="absolute bottom-3 right-3 z-40 flex max-h-[min(60dvh,calc(100dvh-12rem))] w-[min(370px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-border bg-card/95 shadow-[0_24px_80px_rgba(0,0,0,.58)] backdrop-blur-xl sm:bottom-4 sm:right-4 sm:max-h-[calc(100dvh-32px)]">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div className="min-w-0"><p className="truncate text-[13px] font-semibold text-foreground">{fileName}</p><p className="mt-1 text-[10px] font-medium text-muted-foreground">{dimensions.width} × {dimensions.height} · {formatBytes(sourceSize)}</p></div>
            <Button variant="ghost" size="icon" className="shrink-0" aria-label="Choose another image" title="Choose another image" onClick={() => fileInput.current?.click()}><ArrowUploadRegular className="size-[18px]" /></Button>
          </div>

          <div className="settings-scroll flex-1 overflow-y-auto px-5 py-5">
            <div className="mb-6">
              <div className="section-label"><span>Encoder</span><span className="normal-case text-primary">{engine === 'jsquash' ? 'WebAssembly' : 'Canvas API'}</span></div>
              <ToggleGroup type="single" value={engine} onValueChange={(value) => value && selectEngine(value)} aria-label="Encoder" className="mb-5 grid w-full grid-cols-2 rounded-lg bg-muted p-1" spacing={1}>
                <ToggleGroupItem value="jsquash" className="text-xs">jSquash</ToggleGroupItem>
                <ToggleGroupItem value="browser" className="text-xs">Browser</ToggleGroupItem>
              </ToggleGroup>
              <div className="section-label"><span>Output format</span><span className="normal-case text-primary">{selectedFormat.label}</span></div>
              <FormatPicker engine={engine} value={format} onChange={setFormat} />
              <p className="mt-2 text-[9px] leading-relaxed text-muted-foreground">{engine === 'jsquash' ? 'Encoded locally with jSquash WebAssembly codecs.' : 'Encoded locally with your browser\'s native Canvas API.'}</p>
              {encodeError && <Alert variant="destructive" className="mt-2"><AlertDescription className="text-xs">{encodeError}</AlertDescription></Alert>}
            </div>
            <div className={`mb-6 transition ${!hasQuality ? 'opacity-35' : ''}`}>
              <div className="section-label"><span>Quality</span><span className="rounded-md bg-muted px-2 py-1 font-mono text-[11px] text-foreground/80">{hasQuality ? activeQuality : 'N/A'}</span></div>
              <Slider min={1} max={100} value={[activeQuality]} disabled={!hasQuality} onValueChange={([value]) => updateActiveQuality(value)} aria-label="Quality" />
              <div className="mt-1.5 flex justify-between text-[9px] font-semibold uppercase tracking-wider text-muted-foreground"><span>Smaller</span><span>Better</span></div>
            </div>
            <div className="mb-5 rounded-xl border border-border bg-muted/30 p-4">
              <label className="flex cursor-pointer items-center justify-between"><span><span className="block text-[12px] font-semibold">Resize</span><span className="mt-0.5 block text-[10px] text-muted-foreground">Change image dimensions</span></span><Switch checked={resizeEnabled} onCheckedChange={setResizeEnabled} aria-label="Resize" /></label>
              {resizeEnabled && <div className="mt-4 flex items-end gap-2"><label className="min-w-0 flex-1"><span className="input-label">Width</span><Input className="font-mono text-[11px]" type="number" value={width} onChange={(event) => updateWidth(event.target.value)} /></label><Button variant={lockRatio ? 'secondary' : 'outline'} size="icon" aria-pressed={lockRatio} className={cn('mb-0.5', lockRatio ? 'border border-primary/60 bg-primary/15 text-primary' : 'text-muted-foreground')} onClick={() => setLockRatio(!lockRatio)} aria-label="Lock aspect ratio" title="Lock aspect ratio">{lockRatio ? <LockClosedRegular className="size-[16px]" /> : <LockOpenRegular className="size-[16px]" />}</Button><label className="min-w-0 flex-1"><span className="input-label">Height</span><Input className="font-mono text-[11px]" type="number" value={height} onChange={(event) => updateHeight(event.target.value)} /></label></div>}
            </div>
            {engine === 'jsquash' && (
              <Collapsible open={showCodecOptions} onOpenChange={setShowCodecOptions} className="overflow-hidden rounded-xl border border-border bg-muted/30">
                <CollapsibleTrigger className="flex w-full items-center justify-between px-4 py-3 text-left outline-none transition hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/60">
                  <span><span className="block text-[11px] font-bold uppercase tracking-[.11em] text-muted-foreground">All codec parameters</span><span className="mt-1 block text-[9px] text-muted-foreground">{Object.keys(codecOptions[format]).length} options · {selectedFormat.shortLabel}</span></span>
                  <ChevronDownRegular className={cn('size-4 text-muted-foreground transition-transform', showCodecOptions && 'rotate-180')} />
                </CollapsibleTrigger>
                <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down">
                  <div className="border-t border-border px-4 pb-4 pt-2">
                    {Object.entries(codecOptions[format]).filter(([name]) => name !== 'quality').map(([name, value]) => (
                      <CodecOption key={name} format={format} name={name} value={value} onChange={(nextValue) => updateCodecOption(name, nextValue)} />
                    ))}
                    <Button variant="outline" size="sm" className="mt-3 w-full text-[10px] text-muted-foreground" onClick={resetCodecOptions}><ArrowResetRegular className="size-[14px]" /> Reset {selectedFormat.shortLabel} defaults</Button>
                  </div>
                </CollapsibleContent>
              </Collapsible>
            )}
          </div>

          <div className="border-t border-border bg-background p-4">
            <div className="mb-3 flex items-end justify-between px-1"><div><p className="text-[9px] font-bold uppercase tracking-[.15em] text-muted-foreground">New size</p><p className="mt-0.5 text-xl font-bold tracking-tight">{formatBytes(sourceSize)} → {formatBytes(outputSize)}</p></div><div className="text-right"><p className="text-[9px] font-bold uppercase tracking-[.15em] text-muted-foreground">Savings</p><p className={`mt-0.5 text-[14px] font-bold ${sizeChange > 0 ? 'text-destructive' : 'text-primary'}`}>{sizeChange > 0 ? `+${sizeChange}` : sizeChange < 0 ? `−${Math.abs(sizeChange)}` : '0'}%</p></div></div>
            <Button
              asChild
              className="h-12 w-full rounded-xl text-[13px] font-bold aria-disabled:pointer-events-none aria-disabled:opacity-50 active:scale-[.99]"
            >
              <a href={downloadDisabled ? undefined : outputUrl} download={downloadName} aria-disabled={downloadDisabled} tabIndex={downloadDisabled ? -1 : undefined} aria-busy={isProcessing} aria-label={isProcessing ? 'Compressing image' : undefined}>
                {isProcessing
                  ? <SpinnerIosRegular aria-hidden="true" className="size-[20px] animate-spin" />
                  : <><ArrowDownloadRegular className="size-[18px]" /> Download · {outputEngine === 'jsquash' ? 'jSquash' : 'Browser'} {effectiveFormat.shortLabel}</>}
              </a>
            </Button>
          </div>
        </aside>
      </section>
      <input ref={fileInput} className="hidden" type="file" accept="image/*" onChange={(event) => acceptFile(event.target.files?.[0])} />
    </main>
  )
}
