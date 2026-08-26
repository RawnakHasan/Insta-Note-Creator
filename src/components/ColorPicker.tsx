import { useRef, useState, type ChangeEvent, type PointerEvent } from "react"
import { HsvColorPicker } from "react-colorful"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Check, ChevronDown, Copy, Pipette, Palette } from "lucide-react"

// ---------------------------------------------------------------------------
// Color math (HSV <-> RGB <-> HEX)
// ---------------------------------------------------------------------------

interface HsvColor {
  h: number
  s: number
  v: number
}

interface RgbColor {
  r: number
  g: number
  b: number
}

interface RgbChannelField {
  label: string
  value: number
  onChange: (value: number) => void
}

interface ColorPickerProps {
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  className?: string
  variant?: "full" | "swatch"
}

interface EyeDropperResult {
  sRGBHex: string
}

interface EyeDropper {
  open: () => Promise<EyeDropperResult>
}

interface EyeDropperConstructor {
  new (): EyeDropper
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

function hsvToRgb(h: number, s: number, v: number): RgbColor {
  const c = v * s
  const hh = h / 60
  const x = c * (1 - Math.abs((hh % 2) - 1))
  const m = v - c
  let r: number, g: number, b: number
  if (hh >= 0 && hh < 1) [r, g, b] = [c, x, 0]
  else if (hh < 2) [r, g, b] = [x, c, 0]
  else if (hh < 3) [r, g, b] = [0, c, x]
  else if (hh < 4) [r, g, b] = [0, x, c]
  else if (hh < 5) [r, g, b] = [x, 0, c]
  else [r, g, b] = [c, 0, x]
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
  }
}

function rgbToHsv(r: number, g: number, b: number): HsvColor {
  r /= 255
  g /= 255
  b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  let h = 0
  if (d !== 0) {
    if (max === r) h = 60 * (((g - b) / d) % 6)
    else if (max === g) h = 60 * ((b - r) / d + 2)
    else h = 60 * ((r - g) / d + 4)
  }
  if (h < 0) h += 360
  return { h, s: max === 0 ? 0 : d / max, v: max }
}

function toHex2(n: number): string {
  return clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0")
}

function hsvToHex(hsv: HsvColor): string {
  const { r, g, b } = hsvToRgb(hsv.h, hsv.s, hsv.v)
  return `#${toHex2(r)}${toHex2(g)}${toHex2(b)}`
}

function hexToHsv(hex?: string): HsvColor | null {
  if (!hex) return null
  let h = hex.trim().replace(/^#/, "")
  if (h.length === 4 || h.length === 8) h = h.slice(0, h.length === 4 ? 3 : 6) // drop any alpha
  if (h.length === 3)
    h = h
      .split("")
      .map((c) => c + c)
      .join("")
  if (h.length !== 6 || !/^[0-9a-fA-F]{6}$/.test(h)) return null
  const r = parseInt(h.slice(0, 2), 16)
  const g = parseInt(h.slice(2, 4), 16)
  const b = parseInt(h.slice(4, 6), 16)
  return rgbToHsv(r, g, b)
}

const cn = (...classes: Array<string | false | null | undefined>): string =>
  classes.filter(Boolean).join(" ")

// ---------------------------------------------------------------------------
// Hue slider (custom — see note in chat about why this isn't shadcn's Slider)
// ---------------------------------------------------------------------------

interface HueSliderProps {
  value: number
  onChange: (value: number) => void
  thumbColor: string
  ariaLabel: string
}

function HueSlider({ value, onChange, thumbColor, ariaLabel }: HueSliderProps) {
  const ref = useRef<HTMLDivElement>(null)

  const updateFromPointer = (e: PointerEvent<HTMLDivElement>) => {
    const rect = ref.current!.getBoundingClientRect()
    const x = clamp((e.clientX - rect.left) / rect.width, 0, 1)
    onChange(x)
  }

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    updateFromPointer(e)
  }

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.buttons !== 1) return
    updateFromPointer(e)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 0.1 : 0.02
    if (e.key === "ArrowRight" || e.key === "ArrowUp")
      onChange(clamp(value + step, 0, 1))
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown")
      onChange(clamp(value - step, 0, 1))
    else return
    e.preventDefault()
  }

  return (
    <div
      ref={ref}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onKeyDown={handleKeyDown}
      role="slider"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      className="relative h-3 w-full touch-none rounded-full border border-border/50 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      style={{
        backgroundImage:
          "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)",
      }}
    >
      <span
        className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.35)]"
        style={{ left: `${value * 100}%`, backgroundColor: thumbColor }}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Presets
// ---------------------------------------------------------------------------

const PRESETS = [
  "#ef4444",
  "#f97316",
  "#f59e0b",
  "#eab308",
  "#84cc16",
  "#22c55e",
  "#10b981",
  "#14b8a6",
  "#06b6d4",
  "#0ea5e9",
  "#3b82f6",
  "#6366f1",
  "#8b5cf6",
  "#a855f7",
  "#d946ef",
  "#ec4899",
  "#f43f5e",
  "#78716c",
  "#0f172a",
  "#ffffff",
]

// ---------------------------------------------------------------------------
// ColorPicker
// ---------------------------------------------------------------------------

export function ColorPicker({
  value,
  defaultValue = "#6366f1",
  onChange,
  className,
  variant = "full",
}: ColorPickerProps) {
  const [internalHsv, setInternalHsv] = useState<HsvColor>(
    () => hexToHsv(value ?? defaultValue) ?? { h: 243, s: 0.59, v: 0.91 }
  )
  const [lastEmitted, setLastEmitted] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const hsv =
    value !== undefined && value !== lastEmitted
      ? (hexToHsv(value) ?? internalHsv)
      : internalHsv

  const hex = hsvToHex(hsv)
  const rgb = hsvToRgb(hsv.h, hsv.s, hsv.v)
  const solidHueColor = `hsl(${hsv.h}, 100%, 50%)`

  const [hexInput, setHexInput] = useState(hex.toUpperCase())
  const displayedHexInput =
    value !== undefined && value !== lastEmitted ? hex.toUpperCase() : hexInput

  function commit(next: HsvColor): void {
    setInternalHsv(next)
    const nextHex = hsvToHex(next)
    setHexInput(nextHex.toUpperCase())
    setLastEmitted(nextHex)
    onChange?.(nextHex)
  }

  function handleHexInputChange(e: ChangeEvent<HTMLInputElement>): void {
    const v = e.target.value
    setHexInput(v)
    const parsed = hexToHsv(v)
    if (parsed) commit(parsed)
  }

  function handleHexBlur() {
    if (!hexToHsv(displayedHexInput)) setHexInput(hex.toUpperCase())
  }

  function updateRgbChannel(channel: keyof RgbColor, raw: number): void {
    const n = clamp(Number.isNaN(raw) ? 0 : Math.round(raw), 0, 255)
    const nextRgb = { ...rgb, [channel]: n }
    commit(rgbToHsv(nextRgb.r, nextRgb.g, nextRgb.b))
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(hex.toUpperCase())
      setCopied(true)
      setTimeout(() => setCopied(false), 1200)
    } catch {
      // clipboard unavailable — ignore
    }
  }

  const supportsEyeDropper =
    typeof window !== "undefined" && "EyeDropper" in window
  async function handleEyeDropper() {
    try {
      const eyeDropper = new (
        window as unknown as Window & { EyeDropper: EyeDropperConstructor }
      ).EyeDropper()
      const result = await eyeDropper.open()
      const parsed = hexToHsv(result.sRGBHex)
      if (parsed) commit(parsed)
    } catch {
      // user cancelled — ignore
    }
  }

  return (
    <Popover>
      <PopoverTrigger
        render={
          variant === "swatch" ? (
            <button
              type="button"
              aria-label={`Bubble color, currently ${hex.toUpperCase()}`}
              className={cn(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 shadow transition-transform hover:scale-110",
                className
              )}
              style={{ backgroundColor: hex }}
            >
              <Palette className="size-4" />
            </button>
          ) : (
            <Button
              type="button"
              variant="outline"
              className={cn("w-50 justify-start gap-2 font-normal", className)}
            >
              <span
                className="h-4 w-4 shrink-0 rounded-sm border border-border"
                style={{ backgroundColor: hex }}
              />
              <span className="truncate font-mono text-xs">
                {hex.toUpperCase()}
              </span>
              <ChevronDown className="ml-auto h-4 w-4 shrink-0 opacity-50" />
            </Button>
          )
        }
      />

      <PopoverContent className="w-64 space-y-3 p-3">
        {/* react-colorful's saturation box, hue bar hidden since HueSlider
            below is the one actually driving hue. s/v are 0–100 here,
            0–1 everywhere else in this file — hence the *100 / /100. */}
        <div className="h-40 w-full overflow-hidden rounded-md border border-border">
          <HsvColorPicker
            color={{ h: hsv.h, s: hsv.s * 100, v: hsv.v * 100 }}
            onChange={({ s, v }) => commit({ ...hsv, s: s / 100, v: v / 100 })}
            className="h-full! w-full! rounded-none! border-0! [&_.react-colorful\_\_hue]:hidden!"
          />
        </div>

        <div className="flex items-center gap-2">
          <HueSlider
            ariaLabel="Hue"
            value={hsv.h / 360}
            onChange={(x) => commit({ ...hsv, h: x * 360 })}
            thumbColor={solidHueColor}
          />
          {supportsEyeDropper && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-8 w-8 shrink-0"
              onClick={handleEyeDropper}
              aria-label="Pick color from screen"
            >
              <Pipette className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>

        <div className="flex items-end gap-1.5">
          <div className="flex-1 space-y-1">
            <Label
              htmlFor="cp-hex"
              className="text-[10px] text-muted-foreground uppercase"
            >
              Hex
            </Label>
            <Input
              id="cp-hex"
              value={displayedHexInput}
              onChange={handleHexInputChange}
              onBlur={handleHexBlur}
              className="h-8 font-mono text-xs"
              spellCheck={false}
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={handleCopy}
            aria-label="Copy hex value"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {[
            {
              label: "R",
              value: rgb.r,
              onChange: (n: number) => updateRgbChannel("r", n),
            },
            {
              label: "G",
              value: rgb.g,
              onChange: (n: number) => updateRgbChannel("g", n),
            },
            {
              label: "B",
              value: rgb.b,
              onChange: (n: number) => updateRgbChannel("b", n),
            },
          ].map((field: RgbChannelField) => (
            <div key={field.label} className="space-y-1">
              <Label className="text-[10px] text-muted-foreground uppercase">
                {field.label}
              </Label>
              <Input
                type="number"
                min={0}
                max={255}
                value={field.value}
                onChange={(e) => field.onChange(Number(e.target.value))}
                className="h-8 px-2 text-xs"
              />
            </div>
          ))}
        </div>

        <div className="space-y-1.5">
          <Label className="text-[10px] text-muted-foreground uppercase">
            Presets
          </Label>
          <div className="grid grid-cols-10 gap-1.5">
            {PRESETS.map((preset) => {
              const isSelected = hex.toLowerCase() === preset.toLowerCase()
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    const color = hexToHsv(preset)
                    if (color) commit(color)
                  }}
                  aria-label={preset}
                  className={cn(
                    "h-5 w-5 rounded-sm border border-border/60 transition-transform hover:scale-110",
                    isSelected &&
                      "ring-2 ring-ring ring-offset-1 ring-offset-background"
                  )}
                  style={{ backgroundColor: preset }}
                />
              )
            })}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
