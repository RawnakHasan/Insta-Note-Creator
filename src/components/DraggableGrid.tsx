import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react"
import type { PointerEvent as ReactPointerEvent } from "react"
import { GripVertical } from "lucide-react"
import { cn } from "@/lib/utils"
import { PersonCard } from "./PersonCard"
import type { Person } from "@/types/Person"

interface DraggableGridProps {
  people: Person[]
  onPersonChange: (id: number, patch: Partial<Person>) => void
  onReorder: (people: Person[]) => void
}

interface Point {
  x: number
  y: number
}

// How long the "snapped in" glow pulses for after a drop.
const SNAP_GLOW_MS = 550

export function DraggableGrid({
  people,
  onPersonChange,
  onReorder,
}: DraggableGridProps) {
  const cardRefs = useRef(new Map<number, HTMLDivElement>())
  const prevRects = useRef(new Map<number, DOMRect>())

  const [draggingId, setDraggingId] = useState<number | null>(null)
  const [dropIndex, setDropIndex] = useState<number | null>(null)
  const [pointerPos, setPointerPos] = useState<Point>({ x: 0, y: 0 })
  const [grabOffset, setGrabOffset] = useState<Point>({ x: 0, y: 0 })
  const [justDroppedId, setJustDroppedId] = useState<number | null>(null)

  // people, reordered to preview where the dragged card would land if
  // dropped right now. Only diverges from `people` mid-drag.
  const previewPeople = useMemo(() => {
    if (draggingId === null || dropIndex === null) return people
    const dragged = people.find((p) => p.id === draggingId)
    if (!dragged) return people
    const rest = people.filter((p) => p.id !== draggingId)
    const index = Math.max(0, Math.min(dropIndex, rest.length))
    const next = [...rest]
    next.splice(index, 0, dragged)
    return next
  }, [people, draggingId, dropIndex])

  // FLIP: whenever the preview order changes (including live, mid-drag),
  // slide every card from its old screen position to its new one instead
  // of letting it jump.
  useLayoutEffect(() => {
    const nextRects = new Map<number, DOMRect>()
    cardRefs.current.forEach((el, id) =>
      nextRects.set(id, el.getBoundingClientRect())
    )

    prevRects.current.forEach((prevRect, id) => {
      const el = cardRefs.current.get(id)
      const nextRect = nextRects.get(id)
      if (!el || !nextRect) return
      const dx = prevRect.left - nextRect.left
      const dy = prevRect.top - nextRect.top
      if (!dx && !dy) return

      el.style.transition = "none"
      el.style.transform = `translate(${dx}px, ${dy}px)`
      el.getBoundingClientRect() // force reflow before animating away
      requestAnimationFrame(() => {
        el.style.transition = "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)"
        el.style.transform = ""
      })
    })

    prevRects.current = nextRects
  }, [previewPeople])

  // Which slot the pointer is currently closest to, expressed as an index
  // into `people` with the dragged card removed.
  const computeDropIndex = useCallback(
    (x: number, y: number, excludeId: number) => {
      const rest = people.filter((p) => p.id !== excludeId)
      let bestIndex = rest.length
      let bestDist = Infinity
      rest.forEach((person, index) => {
        const el = cardRefs.current.get(person.id)
        if (!el) return
        const rect = el.getBoundingClientRect()
        const cx = rect.left + rect.width / 2
        const cy = rect.top + rect.height / 2
        const dist = Math.hypot(x - cx, y - cy)
        if (dist < bestDist) {
          bestDist = dist
          bestIndex = x > cx ? index + 1 : index
        }
      })
      return bestIndex
    },
    [people]
  )

  const handleGripPointerDown =
    (id: number) => (e: ReactPointerEvent<HTMLButtonElement>) => {
      const card = cardRefs.current.get(id)
      if (!card) return
      const rect = card.getBoundingClientRect()
      setGrabOffset({ x: e.clientX - rect.left, y: e.clientY - rect.top })
      setPointerPos({ x: e.clientX, y: e.clientY })
      setDraggingId(id)
      setDropIndex(people.findIndex((p) => p.id === id))
      e.currentTarget.setPointerCapture(e.pointerId)
    }

  const handleGripPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (draggingId === null) return
    setPointerPos({ x: e.clientX, y: e.clientY })
    setDropIndex(computeDropIndex(e.clientX, e.clientY, draggingId))
  }

  const handleGripPointerUp = () => {
    if (draggingId === null) return
    const changed = previewPeople.some((p, i) => p.id !== people[i]?.id)
    if (changed) onReorder(previewPeople)

    const droppedId = draggingId
    if (changed) {
      setJustDroppedId(droppedId)
      window.setTimeout(
        () => setJustDroppedId((cur) => (cur === droppedId ? null : cur)),
        SNAP_GLOW_MS
      )
    }

    setDraggingId(null)
    setDropIndex(null)
  }

  const draggedPerson = people.find((p) => p.id === draggingId) ?? null

  return (
    <div className="relative flex w-full flex-wrap justify-center gap-12">
      {previewPeople.map((person) => (
        <div
          key={person.id}
          ref={(el) => {
            if (el) cardRefs.current.set(person.id, el)
            else cardRefs.current.delete(person.id)
          }}
          className={cn(
            "group relative rounded-3xl",
            draggingId === person.id && "opacity-25",
            justDroppedId === person.id && "animate-snap-glow"
          )}
        >
          <button
            type="button"
            onPointerDown={handleGripPointerDown(person.id)}
            onPointerMove={handleGripPointerMove}
            onPointerUp={handleGripPointerUp}
            onPointerCancel={handleGripPointerUp}
            aria-label={`Drag to reorder ${person.name || "person"}`}
            className="absolute -top-2 -left-2 z-20 flex h-6 w-6 touch-none items-center justify-center rounded-full border border-border bg-background text-muted-foreground opacity-0 shadow-sm transition-opacity group-hover:opacity-100 active:cursor-grabbing"
          >
            <GripVertical className="h-3.5 w-3.5" />
          </button>

          <PersonCard
            person={person}
            onChange={(patch) => onPersonChange(person.id, patch)}
          />
        </div>
      ))}

      {draggedPerson && (
        <div
          className="dragging-clone pointer-events-none fixed z-50 rounded-3xl"
          style={{
            left: pointerPos.x - grabOffset.x,
            top: pointerPos.y - grabOffset.y,
            transform: "rotate(-2deg) scale(1.03)",
          }}
        >
          <PersonCard person={draggedPerson} onChange={() => {}} />
        </div>
      )}
    </div>
  )
}
