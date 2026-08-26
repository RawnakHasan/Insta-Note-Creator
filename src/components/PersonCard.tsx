import { useRef } from "react"
import { cn } from "@/lib/utils"
import { SpeechBubble } from "./SpeechBubble"
import { ColorPicker } from "./ColorPicker"
import CircularImageUpload from "./CircularImageUpload"
import type { Person } from "@/types/Person"

interface PersonCardProps {
  person: Person
  onChange: (patch: Partial<Person>) => void
  className?: string
}

// Grows/shrinks with its content instead of scrolling, so the speech
// bubble keeps sizing itself off the text the same way it did with a
// plain string.
function AutoGrowTextarea({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
}) {
  const ref = useRef<HTMLTextAreaElement>(null)

  const resize = () => {
    const el = ref.current
    if (!el) return
    el.style.height = "auto"
    el.style.height = `${el.scrollHeight}px`
  }

  return (
    <textarea
      ref={ref}
      value={value}
      onChange={(e) => {
        onChange(e.target.value)
        resize()
      }}
      onPointerDown={(e) => e.stopPropagation()}
      placeholder={placeholder}
      rows={1}
      className={cn(
        "w-full resize-none overflow-hidden bg-transparent outline-none placeholder:text-current/50",
        className
      )}
    />
  )
}

export function PersonCard({ person, onChange, className }: PersonCardProps) {
  return (
    <div
      className={cn(
        "flex w-42 shrink-0 flex-col items-center gap-2",
        className
      )}
    >
      <div className="relative">
        <CircularImageUpload
          size={168}
          defaultValue={person.avatar ?? undefined}
          onChange={(dataUrl) => onChange({ avatar: dataUrl })}
        />

        <SpeechBubble
          color={person.color}
          text={
            <AutoGrowTextarea
              value={person.note}
              onChange={(note) => onChange({ note })}
              placeholder="Add a note..."
            />
          }
          cornerAction={
            <ColorPicker
              variant="swatch"
              value={person.color}
              onChange={(color) => onChange({ color })}
            />
          }
        />
      </div>

      <input
        value={person.name}
        onChange={(e) => onChange({ name: e.target.value })}
        placeholder="Name"
        aria-label="Name"
        className="w-full rounded-md bg-transparent px-1 text-center outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
      />
    </div>
  )
}
