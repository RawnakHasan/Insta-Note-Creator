import { Download, Loader2, Minus, Plus } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ColorPicker } from "./ColorPicker"
import type { Person } from "@/types/Person"

interface SidebarProps {
  people: Person[]
  onUpdatePerson: (id: number, patch: Partial<Person>) => void
  count: number
  minCount: number
  maxCount: number
  onCountChange: (count: number) => void
  onExport: () => void
  exporting: boolean
}

export function Sidebar({
  people,
  onUpdatePerson,
  count,
  minCount,
  maxCount,
  onCountChange,
  onExport,
  exporting,
}: SidebarProps) {
  return (
    <aside className="sticky top-0 flex h-screen w-80 shrink-0 flex-col gap-4 overflow-y-auto border-l border-white/10 bg-white/2 p-4">
      <div className="flex flex-col items-center gap-3">
        <Label
          htmlFor="person-count"
          className="text-xs font-medium tracking-[0.15em] text-muted-foreground uppercase"
        >
          How many people?
        </Label>

        <div className="flex items-center gap-1 rounded-2xl border border-white/10 bg-white/4 p-1 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]">
          <button
            type="button"
            onClick={() => onCountChange(count - 1)}
            disabled={count <= minCount}
            aria-label="Decrease number of people"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <Minus className="h-4 w-4" />
          </button>

          <input
            id="person-count"
            type="number"
            inputMode="numeric"
            min={minCount}
            max={maxCount}
            value={count}
            onChange={(e) => onCountChange(Number(e.target.value))}
            className="w-10 [appearance:textfield] bg-transparent text-center text-lg font-semibold text-foreground tabular-nums outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />

          <button
            type="button"
            onClick={() => onCountChange(count + 1)}
            disabled={count >= maxCount}
            aria-label="Increase number of people"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>

      <Button
        type="button"
        variant="outline"
        onClick={onExport}
        disabled={exporting}
        className="w-full"
      >
        {exporting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Download className="h-4 w-4" />
        )}
        {exporting ? "Exporting..." : "Export as PNG"}
      </Button>

      <h2 className="text-xs font-medium tracking-[0.15em] text-muted-foreground uppercase">
        Edit people
      </h2>

      <div className="flex flex-col gap-3">
        {people.map((person, index) => (
          <div
            key={person.id}
            className="flex flex-col gap-2 rounded-xl border border-white/10 bg-white/3 p-3"
          >
            <div className="flex items-center gap-2">
              <Avatar size="sm">
                {person.avatar && (
                  <AvatarImage
                    src={person.avatar}
                    alt={person.name || `Person ${index + 1}`}
                  />
                )}
                <AvatarFallback>
                  {person.name?.[0]?.toUpperCase() || index + 1}
                </AvatarFallback>
              </Avatar>

              <Input
                value={person.name}
                onChange={(e) =>
                  onUpdatePerson(person.id, { name: e.target.value })
                }
                placeholder={`Person ${index + 1}`}
                aria-label={`Name for person ${index + 1}`}
                className="h-7 flex-1 text-sm"
              />

              <ColorPicker
                variant="swatch"
                value={person.color}
                onChange={(color) => onUpdatePerson(person.id, { color })}
              />
            </div>

            <Textarea
              value={person.note}
              onChange={(e) =>
                onUpdatePerson(person.id, { note: e.target.value })
              }
              placeholder="Add a note..."
              aria-label={`Note for person ${index + 1}`}
              className="min-h-12 text-sm"
            />
          </div>
        ))}
      </div>
    </aside>
  )
}
