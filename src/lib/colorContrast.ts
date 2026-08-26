// Perceived-brightness helpers for choosing a readable text/border color
// against an arbitrary hex background (e.g. a person's assigned color).

function hexToRgb(hex: string) {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return { r, g, b }
}

// YIQ perceived brightness — higher means a lighter background.
function brightnessOf(hex: string): number {
  const { r, g, b } = hexToRgb(hex)
  return (r * 299 + g * 587 + b * 114) / 1000
}

/** Black or white — whichever reads clearly on top of `hex`. */
export function getTextColor(hex: string): string {
  return brightnessOf(hex) > 150 ? "#000000" : "#ffffff"
}

/**
 * A border shade derived from `hex` itself: darker on light backgrounds,
 * lighter on dark ones, so the outline stays visible against its own fill
 * either way.
 */
export function getBorderColor(hex: string): string {
  const { r, g, b } = hexToRgb(hex)
  const light = brightnessOf(hex) > 150
  const amount = 0.25

  const adjust = (channel: number) =>
    light
      ? Math.round(channel * (1 - amount))
      : Math.round(channel + (255 - channel) * amount)

  const toHex = (n: number) => n.toString(16).padStart(2, "0")
  return `#${toHex(adjust(r))}${toHex(adjust(g))}${toHex(adjust(b))}`
}
