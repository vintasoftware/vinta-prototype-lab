import { Check, ChevronDown, ChevronsUpDown } from 'lucide-react'
import { useRef, useState } from 'react'
import { useIsMobile } from '../hooks/use-is-mobile'
import { ALL_VERSIONS } from '../lib/version'
import type { PrototypeVersion } from '../types'
import { Button, Command, CommandItem, CommandList } from '../ui'
import { Flyout, FlyoutContent, FlyoutTrigger } from './flyout'
import { PICKER_BUTTON_CLASS, PICKER_LINK_CLASS, SHEET_LIST_CLASS } from './prototype-picker'

export interface VersionPickerProps {
  versions: readonly PrototypeVersion[]
  /** The picked version's id. Left out for All. */
  selected: string | undefined
  /** Called with a version id, or `undefined` for All. */
  onSelect: (version: string | undefined) => void
  /** Draws it as a link rather than a boxed button, as it is over the stage on a phone. */
  link?: boolean
}

/**
 * The version switcher: each version the prototype declares, in order, then All. It opens like the
 * prototype picker, with the list focused: arrows move, Enter picks, Escape closes. On a phone it
 * is a sheet, as that is. As a link it has no box to say what it picks, so All reads "All versions".
 */
export function VersionPicker({ versions, selected, onSelect, link = false }: VersionPickerProps) {
  const [open, setOpen] = useState(false)
  const mobile = useIsMobile()
  const list = useRef<HTMLDivElement>(null)
  const current = versions.find(version => version.id === selected)
  const options = [
    ...versions.map(version => ({ value: version.id, label: version.label })),
    { value: ALL_VERSIONS, label: 'All' },
  ]

  return (
    <Flyout open={open} onOpenChange={setOpen}>
      <FlyoutTrigger asChild>
        <Button
          variant={link ? 'link' : 'outline'}
          size='sm'
          role='combobox'
          aria-expanded={open}
          aria-label='Version'
          title={`Version: ${current?.label ?? 'All'}`}
          className={link ? PICKER_LINK_CLASS : PICKER_BUTTON_CLASS}
        >
          <span className='truncate'>{current?.label ?? (link ? 'All versions' : 'All')}</span>
          {link ? <ChevronDown /> : <ChevronsUpDown className='text-muted-foreground' />}
        </Button>
      </FlyoutTrigger>
      <FlyoutContent
        title='Version'
        align='start'
        className='w-64 p-0'
        sheetClassName='p-1'
        // The list has no search field, so the list itself takes the focus and its keys.
        onOpenAutoFocus={event => {
          event.preventDefault()
          list.current?.focus()
        }}
      >
        <Command ref={list} tabIndex={-1} defaultValue={selected ?? ALL_VERSIONS} className='outline-none'>
          <CommandList label='Versions' {...(mobile ? { className: SHEET_LIST_CLASS } : {})}>
            {options.map(option => {
              const picked = option.value === (selected ?? ALL_VERSIONS)
              return (
                <CommandItem
                  key={option.value}
                  value={option.value}
                  keywords={[option.label]}
                  onSelect={() => {
                    onSelect(option.value === ALL_VERSIONS ? undefined : option.value)
                    setOpen(false)
                  }}
                >
                  <span className='truncate'>{option.label}</span>
                  {picked && <Check className='ml-auto' aria-label='Picked' />}
                </CommandItem>
              )
            })}
          </CommandList>
        </Command>
      </FlyoutContent>
    </Flyout>
  )
}
