import { useRef, useState } from 'react'
import {
  ChevronDown,
  ListFilter,
  Search,
  SlidersHorizontal,
  X,
} from '@/components/icons'
import { matchesSearch, searchPlaceholder } from '@/lib/search'
import {
  emptyFilters,
  facetValue,
  fits,
  type Field,
  type Filters,
  type Entry,
  type Facet,
} from './catalog-model'

export function SearchBox({
  value,
  label,
  onChange,
}: {
  value: string
  label: string
  onChange: (value: string) => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div className="catalog-search">
      <Search aria-hidden />
      <input
        ref={ref}
        type="search"
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        aria-label={label}
        value={value}
        placeholder={searchPlaceholder}
        onChange={(ev) => onChange(ev.target.value)}
      />
      {value && (
        <button
          type="button"
          aria-label="Очистить поиск"
          onClick={() => {
            onChange('')
            ref.current?.focus()
          }}
        >
          <X aria-hidden />
        </button>
      )}
    </div>
  )
}

function toggle(filters: Filters, key: Facet, id: string) {
  const ids = filters[key]
  return {
    ...filters,
    [key]: ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id],
  }
}

function FilterGroup({
  field,
  entries,
  value,
  onChange,
}: {
  field: Field
  entries: Entry[]
  value: Filters
  onChange: (next: Filters) => void
}) {
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState(false)
  const { key, title, options } = field
  if (!options.length) return null
  const counts = new Map<string, number>()
  for (const entry of entries) {
    if (!fits(entry, value, key)) continue
    const id = facetValue(entry, key)
    counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  const choices = options.filter(([, label]) => matchesSearch(query, label))
  const short = choices.length > 6 && !query.trim()
  const shown =
    short && !expanded
      ? choices.filter(([id], i) => i < 5 || value[key].includes(id))
      : choices
  return (
    <fieldset className="facet">
      <legend>{title}</legend>
      {options.length > 6 && (
        <SearchBox
          label={'Поиск по фильтру «' + title + '»'}
          value={query}
          onChange={setQuery}
        />
      )}
      <div className="facet-list">
        {shown.map(([id, label]) => {
          const checked = value[key].includes(id),
            count = counts.get(id) ?? 0
          return (
            <label key={id}>
              <input
                type="checkbox"
                checked={checked}
                disabled={!checked && !count}
                onChange={() => onChange(toggle(value, key, id))}
              />
              <span>{label}</span>
              <small>{count}</small>
            </label>
          )
        })}
        {!choices.length && <p>Нет совпадений</p>}
      </div>
      {short && (expanded || shown.length < choices.length) && (
        <button
          type="button"
          className="catalog-reset"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? 'Свернуть' : 'Показать все · ' + choices.length}
        </button>
      )}
    </fieldset>
  )
}

export function CatalogFilters({
  fields,
  sort,
  entries,
  query,
  onQuery,
  label,
  value,
  onChange,
  clear,
}: {
  fields: Field[]
  sort: Omit<Field, 'key'>
  entries: Entry[]
  query: string
  onQuery: (next: string) => void
  label: string
  value: Filters
  onChange: (next: Filters) => void
  clear: () => void
}) {
  const sheet = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState<Filters | null>(null)
  const active = fields.flatMap(({ key, options }) =>
    value[key].map((id) => ({
      key,
      id,
      label: options.find(([v]) => v === id)?.[1] ?? id,
    })),
  )
  const count = draft ? entries.filter((r) => fits(r, draft)).length : 0
  return (
    <>
      <div className="catalog-filters">
        <SearchBox value={query} onChange={onQuery} label={label} />
        {fields.some((field) => field.options.length > 0) && (
          <button
            type="button"
            className="catalog-toggle filter-trigger"
            aria-haspopup="dialog"
            data-active={!!active.length}
            onClick={() => {
              setDraft(value)
              sheet.current?.showModal()
            }}
          >
            <SlidersHorizontal aria-hidden />
            Фильтры{active.length > 0 && <b>{active.length}</b>}
          </button>
        )}
        <label className="catalog-dropdown" data-active={!!value.sort}>
          <ListFilter aria-hidden />
          <span>
            {sort.options.find(([id]) => id === value.sort)?.[1] ??
              sort.placeholder}
          </span>
          <ChevronDown aria-hidden />
          <select
            aria-label={sort.title}
            value={value.sort}
            onChange={(e) => onChange({ ...value, sort: e.target.value })}
          >
            <option value="">
              {sort.placeholder === 'Сортировка'
                ? 'По умолчанию'
                : sort.placeholder}
            </option>
            {sort.options.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {active.length > 0 && (
        <div className="catalog-tags">
          {active.map(({ key, id, label }) => (
            <button
              type="button"
              key={key + ':' + id}
              aria-label={'Убрать фильтр: ' + label}
              onClick={() => onChange(toggle(value, key, id))}
            >
              {label}
              <X aria-hidden />
            </button>
          ))}
          <button type="button" className="catalog-reset" onClick={clear}>
            Сбросить всё
          </button>
        </div>
      )}
      <dialog
        className="catalog-sheet"
        ref={sheet}
        aria-label="Фильтры"
        onClose={() => setDraft(null)}
        onClick={(e) => {
          if (e.target === e.currentTarget) sheet.current?.close()
        }}
      >
        {draft && (
          <div className="facet-body">
            <header>
              <h2>Фильтры</h2>
              <button
                type="button"
                aria-label="Закрыть"
                onClick={() => sheet.current?.close()}
              >
                <X />
              </button>
            </header>
            <div className="facet-scroll">
              {fields.map((field) => (
                <FilterGroup
                  key={field.key}
                  field={field}
                  value={draft}
                  onChange={setDraft}
                  entries={entries}
                />
              ))}
            </div>
            <footer>
              <button
                type="button"
                className="catalog-reset"
                onClick={() => setDraft({ ...emptyFilters, sort: value.sort })}
              >
                Сбросить
              </button>
              <button
                type="button"
                className="app-primary"
                onClick={() => {
                  onChange(draft)
                  sheet.current?.close()
                }}
              >
                Показать · {count}
              </button>
            </footer>
          </div>
        )}
      </dialog>
    </>
  )
}
