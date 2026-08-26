import { useCallback, useRef, useState } from "react"
import { createPortal } from "react-dom"
import type { ChangeEvent, PointerEvent as ReactPointerEvent } from "react"
import { Camera, Check, X, ZoomIn } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"

// Diameter of the on-screen circular cropper, in px.
const CROPPER_SIZE = 288
// Resolution of the exported square image (before circular clipping).
const OUTPUT_SIZE = 512

interface Offset {
  x: number
  y: number
}

interface Geometry {
  scale: number
  drawnW: number
  drawnH: number
  maxOffsetX: number
  maxOffsetY: number
}

interface CircularImageUploadProps {
  /** Called with a PNG data URL once the user confirms a crop. */
  onChange?: (dataUrl: string) => void
  /** Initial avatar to show before any upload. */
  defaultValue?: string
  /** Diameter of the displayed circle, in px. Defaults to 144. */
  size?: number
  className?: string
}

export default function CircularImageUpload({
  onChange,
  defaultValue,
  size = 144,
  className,
}: CircularImageUploadProps) {
  const [rawImage, setRawImage] = useState<string | null>(null)
  const [avatar, setAvatar] = useState<string | null>(defaultValue ?? null)
  // Set only inside the <img>'s onLoad handler (never read from imgRef during render).
  const [naturalSize, setNaturalSize] = useState<{
    w: number
    h: number
  } | null>(null)
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState<Offset>({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)

  const dragStart = useRef<{ x: number; y: number; offset: Offset } | null>(
    null
  )
  const imgRef = useRef<HTMLImageElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Geometry of the image at a given zoom level: how big it renders inside
  // the cropper, and how far it can be dragged before revealing empty space.
  const getGeometryFor = useCallback(
    (zoomVal: number): Geometry | null => {
      if (!naturalSize) return null
      const { w: nw, h: nh } = naturalSize

      const baseScale = Math.max(CROPPER_SIZE / nw, CROPPER_SIZE / nh) // "cover"
      const scale = baseScale * zoomVal
      const drawnW = nw * scale
      const drawnH = nh * scale

      return {
        scale,
        drawnW,
        drawnH,
        maxOffsetX: Math.max(0, (drawnW - CROPPER_SIZE) / 2),
        maxOffsetY: Math.max(0, (drawnH - CROPPER_SIZE) / 2),
      }
    },
    [naturalSize]
  )

  const clampOffset = useCallback(
    (o: Offset, zoomVal: number): Offset => {
      const geo = getGeometryFor(zoomVal)
      if (!geo) return o
      return {
        x: Math.min(geo.maxOffsetX, Math.max(-geo.maxOffsetX, o.x)),
        y: Math.min(geo.maxOffsetY, Math.max(-geo.maxOffsetY, o.y)),
      }
    },
    [getGeometryFor]
  )

  const geometry = getGeometryFor(zoom)

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = "" // allow re-selecting the same file later
    if (!file || !file.type.startsWith("image/")) return

    const reader = new FileReader()
    reader.onload = () => {
      setNaturalSize(null)
      setZoom(1)
      setOffset({ x: 0, y: 0 })
      setRawImage(reader.result as string)
    }
    reader.readAsDataURL(file)
  }

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    ;(e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId)
    dragStart.current = { x: e.clientX, y: e.clientY, offset }
    setDragging(true)
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragStart.current) return
    const dx = e.clientX - dragStart.current.x
    const dy = e.clientY - dragStart.current.y
    setOffset(
      clampOffset(
        {
          x: dragStart.current.offset.x + dx,
          y: dragStart.current.offset.y + dy,
        },
        zoom
      )
    )
  }

  const onPointerUp = () => {
    dragStart.current = null
    setDragging(false)
  }

  const handleZoomChange = (value: number | readonly number[]) => {
    const nextZoom = typeof value === "number" ? value : value[0]
    setZoom(nextZoom)
    setOffset((prev) => clampOffset(prev, nextZoom))
  }

  const confirmCrop = () => {
    const img = imgRef.current
    const geo = getGeometryFor(zoom)
    if (!img || !geo) return

    // Top-left of the rendered image, in cropper-local coordinates.
    const Lx = CROPPER_SIZE / 2 - geo.drawnW / 2 + offset.x
    const Ly = CROPPER_SIZE / 2 - geo.drawnH / 2 + offset.y

    // Map the visible CROPPER_SIZE x CROPPER_SIZE window back to source-image pixels.
    const srcX = -Lx / geo.scale
    const srcY = -Ly / geo.scale
    const srcSize = CROPPER_SIZE / geo.scale

    const canvas = document.createElement("canvas")
    canvas.width = OUTPUT_SIZE
    canvas.height = OUTPUT_SIZE
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    ctx.save()
    ctx.beginPath()
    ctx.arc(OUTPUT_SIZE / 2, OUTPUT_SIZE / 2, OUTPUT_SIZE / 2, 0, Math.PI * 2)
    ctx.clip()
    ctx.drawImage(
      img,
      srcX,
      srcY,
      srcSize,
      srcSize,
      0,
      0,
      OUTPUT_SIZE,
      OUTPUT_SIZE
    )
    ctx.restore()

    const dataUrl = canvas.toDataURL("image/png")
    setAvatar(dataUrl)
    setRawImage(null)
    onChange?.(dataUrl)
  }

  const cancelCrop = () => setRawImage(null)

  return (
    <div className={className}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        style={{ width: size, height: size }}
        className="group relative shrink-0 overflow-hidden rounded-full border-2 border-dashed border-muted-foreground/40 bg-muted transition hover:border-primary/60"
      >
        {avatar ? (
          <>
            <img
              src={avatar}
              alt="Avatar"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition group-hover:bg-black/40 group-hover:opacity-100">
              <Camera className="h-6 w-6 text-white" />
            </div>
          </>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-muted-foreground transition-colors group-hover:text-primary">
            <Camera className="h-6 w-6" />
            <span className="text-xs">Upload</span>
          </div>
        )}
      </button>

      {rawImage &&
        createPortal(
          <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black/70 p-4">
            <div
              className="relative touch-none overflow-hidden rounded-full bg-black select-none"
              style={{
                width: CROPPER_SIZE,
                height: CROPPER_SIZE,
                cursor: dragging ? "grabbing" : "grab",
              }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerLeave={onPointerUp}
            >
              <img
                ref={imgRef}
                src={rawImage}
                alt="Crop preview"
                draggable={false}
                className="absolute top-1/2 left-1/2 max-w-none"
                style={{
                  width: geometry?.drawnW,
                  height: geometry?.drawnH,
                  transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px)`,
                }}
                onLoad={(e) => {
                  const img = e.currentTarget
                  setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight })
                }}
              />
            </div>

            <div className="flex w-64 items-center gap-3">
              <ZoomIn className="h-4 w-4 shrink-0 text-white/70" />
              <Slider
                value={[zoom]}
                min={1}
                max={3}
                step={0.01}
                onValueChange={handleZoomChange}
              />
            </div>

            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={cancelCrop}
              >
                <X className="mr-1 h-4 w-4" /> Cancel
              </Button>
              <Button type="button" size="sm" onClick={confirmCrop}>
                <Check className="mr-1 h-4 w-4" /> Save
              </Button>
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}
