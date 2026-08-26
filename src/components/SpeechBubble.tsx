import type { ReactNode } from "react"
import { getTextColor } from "@/lib/colorContrast"

interface SpeechBubbleProps {
  /** The bubble's fill color — the tail dots use it directly, the text color is derived from it. */
  color: string
  /** The note text shown inside the bubble. */
  text: React.ReactNode
  /**
   * Rendered in the bubble's bottom-right corner, hidden until the bubble
   * is hovered. Bring your own trigger (e.g. a ColorPicker swatch) — this
   * slot only handles position and hover visibility, not the trigger's
   * own border/shadow/sizing.
   */
  cornerAction?: ReactNode
  /** Extra classes merged onto the bubble's positioning wrapper, for repositioning against a different avatar size. */
  className?: string
}

/**
 * A comic-style note bubble with a two-dot tail trailing down toward
 * whatever it's pointing at (an avatar, typically).
 *
 * Positioning is absolute and calibrated for a 168px (size-42) avatar —
 * render it as a sibling of that avatar inside a `relative` wrapper, the
 * same way the original App.tsx did. Pass `className` to override the
 * bubble's own position if you use it against a different avatar size.
 */
export function SpeechBubble({
  color,
  text,
  cornerAction,
  className,
}: SpeechBubbleProps) {
  return (
    <>
      <div
        className={`group absolute bottom-36 left-0 z-1 max-w-50${
          className ? ` ${className}` : ""
        }`}
      >
        <span
          style={{ backgroundColor: color, color: getTextColor(color) }}
          className="warp-pretty text-md block rounded-2xl px-2 py-1 text-center"
          spellCheck="false"
        >
          {text}
        </span>

        {cornerAction && (
          <div
            style={{ color: getTextColor(color) }}
            className="absolute -right-2 -bottom-2 z-2 opacity-0 group-hover:opacity-100"
          >
            {cornerAction}
          </div>
        )}
      </div>

      <div
        style={{ backgroundColor: color }}
        className="absolute bottom-34 left-4 z-2 size-4 rounded-full"
      />
      <div
        style={{ backgroundColor: color }}
        className="absolute bottom-32 left-8 z-2 size-2.5 rounded-full"
      />
    </>
  )
}
