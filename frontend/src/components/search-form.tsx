import { Search } from 'lucide-react'
import { useState, type SyntheticEvent } from 'react'
import { Input } from '@/components/ui/input'

interface SearchFormProps {
  /** What it searches, for a screen reader. */
  label: string
  placeholder: string
  /** The search the list has on now, from the URL. */
  applied: string | undefined
  /** Gets the text once someone presses Enter, or undefined when the box is empty. */
  onSearch: (text: string | undefined) => void
}

/** The search box above a list. */
export function SearchForm({ label, placeholder, applied = '', onSearch }: SearchFormProps) {
  const [text, setText] = useState(applied)
  const [lastApplied, setLastApplied] = useState(applied)

  // Going back, or clearing the filters, changes the search from outside of this box.
  if (applied !== lastApplied) {
    setLastApplied(applied)
    setText(applied)
  }

  function apply(event: SyntheticEvent) {
    event.preventDefault()
    onSearch(text.trim() || undefined)
  }

  return (
    <form
      role="search"
      className="relative w-full sm:w-auto sm:min-w-40 sm:flex-1 lg:w-56 lg:flex-none"
      onSubmit={apply}
    >
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        enterKeyHint="search"
        maxLength={200}
        className="ps-8"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
    </form>
  )
}
