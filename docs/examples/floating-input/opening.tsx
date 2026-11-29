'use client'

import { useEffect, useId, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  FloatingInput,
  FloatingInputSearch,
  FloatingInputSection,
} from '@/components/ui/floating-input'
import { MaskIcon } from '@/components/ui/icons/mask-icon'
import { ListItemDefault } from '@/components/ui/list'

const OFFICES = ['London', 'Manchester', 'Bristol', 'Edinburgh', 'Leeds']

/**
 * A button that opens the panel below it. The search has focus as soon as the
 * panel opens, so you can type straight away, and keeps it while you click
 * the list. Escape or a click outside closes it and puts focus back on the
 * button. The product's popover (`Floating`) does the placing for real.
 */
export default function FloatingInputOpening() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [office, setOffice] = useState('London')
  const wrapper = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panelId = useId()

  function close() {
    setOpen(false)
    setQuery('')
    trigger.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      if (!wrapper.current?.contains(event.target as Node)) close()
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const offices = OFFICES.filter((name) => name.toLowerCase().includes(query.trim().toLowerCase()))

  return (
    <div ref={wrapper} className="relative flex h-[300px] w-[246px] flex-col items-start">
      <Button
        ref={trigger}
        variant="secondary"
        size="sm"
        // Figma's Location icon (icon/location pin, Solid), as in the jobs filter.
        iconPrefix={<MaskIcon src="/dashboard/icons/location-pin-solid.svg" size={14} />}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => (open ? close() : setOpen(true))}
      >
        Office: {office}
      </Button>
      {open ? (
        // Figma's open dropdowns put the panel 3px under the trigger, lined up
        // on the left: the button is 24px tall, so 27px down. The panel is
        // positioned by this box, since FloatingInput itself is relative.
        <div className="absolute top-[27px] left-0 z-10">
          <FloatingInput
            id={panelId}
            search={
              <FloatingInputSearch
                aria-label="Find an office"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            }
            listProps={{ 'aria-label': 'Pick an office' }}
          >
            {offices.length > 0 ? (
              <FloatingInputSection title="Offices">
                {offices.map((name) => (
                  <ListItemDefault
                    key={name}
                    mainText={name}
                    selected={office === name}
                    onClick={() => {
                      setOffice(name)
                      close()
                    }}
                  />
                ))}
              </FloatingInputSection>
            ) : null}
          </FloatingInput>
        </div>
      ) : null}
    </div>
  )
}
