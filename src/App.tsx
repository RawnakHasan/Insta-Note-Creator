import { useRef, useState } from "react"
import { toPng } from "html-to-image"
import { DraggableGrid } from "./components/DraggableGrid"
import { Sidebar } from "./components/Sidebar"
import type { Person } from "@/types/Person"

const DEFAULT_COUNT = 3
const MAX_PEOPLE = 15
const MIN_PEOPLE = 1
const DEFAULT_COLOR = "#4D4D4D"

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

function createPerson(id: number): Person {
  return { id, name: "", note: "", avatar: null, color: DEFAULT_COLOR }
}

const App = () => {
  const [people, setPeople] = useState<Person[]>(() =>
    Array.from({ length: DEFAULT_COUNT }, (_, i) => createPerson(i))
  )
  const nextId = useRef(DEFAULT_COUNT)
  const exportRef = useRef<HTMLDivElement>(null)
  const [exporting, setExporting] = useState(false)

  const handleCountChange = (raw: number) => {
    const count = clamp(raw || 1, MIN_PEOPLE, MAX_PEOPLE)
    setPeople((prev) => {
      if (count > prev.length) {
        const added = Array.from({ length: count - prev.length }, () =>
          createPerson(nextId.current++)
        )
        return [...prev, ...added]
      }
      return prev.slice(0, count)
    })
  }

  const updatePerson = (id: number, patch: Partial<Person>) => {
    setPeople((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)))
  }

  const handleExport = async () => {
    const node = exportRef.current
    if (!node || exporting) return

    setExporting(true)
    try {
      const dataUrl = await toPng(node, {
        pixelRatio: 3,
        cacheBust: true,
        backgroundColor: getComputedStyle(node).backgroundColor,
      })
      const link = document.createElement("a")
      link.download = "people.png"
      link.href = dataUrl
      link.click()
    } catch (err) {
      console.error("Export failed:", err)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="flex min-h-screen">
      <div
        ref={exportRef}
        className="flex flex-1 flex-col items-center justify-center gap-12 bg-background p-12"
      >
        <DraggableGrid
          people={people}
          onPersonChange={updatePerson}
          onReorder={setPeople}
        />
      </div>

      <Sidebar
        people={people}
        onUpdatePerson={updatePerson}
        count={people.length}
        minCount={MIN_PEOPLE}
        maxCount={MAX_PEOPLE}
        onCountChange={handleCountChange}
        onExport={handleExport}
        exporting={exporting}
      />
    </div>
  )
}

export default App
