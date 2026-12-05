import { useState, type RefObject } from 'react'
import { CalendarDays, Check, ChevronDown, RotateCcw, Search } from 'lucide-react'
import type { Filters as FilterValues, Metadata } from '../../shared/contracts'

function ServicePicker({ services, value, onChange, trigger }: {
  services: string[]
  value?: string
  onChange: (service?: string) => void
  trigger: RefObject<HTMLButtonElement | null>
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const matching = services.filter(service => service.includes(query.trim().toLowerCase()))

  function close(restoreFocus: boolean) {
    setOpen(false)
    setQuery('')
    if (restoreFocus) trigger.current?.focus()
  }

  return <div className="filter-field picker" onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) close(false)
  }} onKeyDown={event => {
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      close(true)
    }
  }}>
    <span id="service-label" className="filter-label">Service</span>
    <button className="filter-input picker-trigger" type="button" ref={trigger}
      aria-labelledby="service-label service-value" aria-expanded={open} aria-controls={open ? 'service-menu' : undefined}
      onClick={() => open ? close(false) : setOpen(true)}>
      <Search size={16} aria-hidden="true" />
      <span id="service-value">{value ?? 'All services'}</span>
      <ChevronDown className="picker-chevron" size={15} aria-hidden="true" />
    </button>
    {open && <div id="service-menu" className="picker-menu">
      <input autoFocus className="filter-input" placeholder="Search services…" aria-label="Search services"
        value={query} onChange={event => setQuery(event.target.value)} />
      <ul aria-label="Service options" onMouseDown={event => {
        if (event.target instanceof Element && event.target.closest('button')) event.preventDefault()
      }}>
        {!query.trim() && <li><button type="button" aria-pressed={!value} onClick={() => {
          onChange()
          close(true)
        }}>All services{!value && <Check size={15} aria-hidden="true" />}</button></li>}
        {matching.map(service => <li key={service}><button type="button" aria-pressed={value === service} onClick={() => {
          onChange(service)
          close(true)
        }}>{service}{value === service && <Check size={15} aria-hidden="true" />}</button></li>)}
      </ul>
      {matching.length === 0 && <p role="status">No services match your search.</p>}
    </div>}
  </div>
}

export function DashboardFilters({ metadata, filters, onChange, serviceTrigger }: {
  metadata: Metadata
  filters: FilterValues
  onChange: (filters: FilterValues) => void
  serviceTrigger: RefObject<HTMLButtonElement | null>
}) {
  return <section className="panel filters" aria-label="Dashboard filters">
    <div className="filter-heading">
      <span className="section-icon"><CalendarDays size={19} aria-hidden="true" /></span>
      <div><h2>Dashboard filters</h2><p>Choose a service and reporting period.</p></div>
    </div>
    <div className="filter-controls">
      <ServicePicker services={metadata.services} value={filters.service} trigger={serviceTrigger}
        onChange={service => onChange({ ...filters, service })} />
      <label className="filter-field">
        <span className="filter-label">Start date</span>
        <input className="filter-input" type="date" value={filters.from}
          onChange={event => onChange({ ...filters, from: event.target.value })} />
      </label>
      <label className="filter-field">
        <span className="filter-label">End date</span>
        <input className="filter-input" type="date" value={filters.to}
          onChange={event => onChange({ ...filters, to: event.target.value })} />
      </label>
      <button className="button button-neutral reset" type="button"
        onClick={() => onChange({ from: metadata.minDate, to: metadata.maxDate })}>
        <RotateCcw size={15} aria-hidden="true" /> Reset
      </button>
    </div>
  </section>
}
