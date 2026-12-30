'use client'

import { useState, type ReactElement } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import {
  Button,
  Divider,
  IconButton,
  ListItemMultiSelect,
  Modal,
  TimeInput,
  type TimeParts,
} from '@/components/ui'
import { HoverTooltip } from '@/components/ui/tooltip/hover-tooltip'
import { DAY_NAMES, nextRange, rangesProblem } from '@/lib/applications/events'

import { ZonePicker } from './pickers'
import { clockOf, timePartsOf } from './time-parts'

import type { Availability, AvailabilityDay, TimeRange } from '@/lib/applications/events'

interface AvailabilityDialogProps {
  initial: Availability
  /** "Save and continue" on the way to a booking link; "Save Changes" on its own. */
  saveLabel: string
  saving: boolean
  error: string
  onSave: (next: Availability) => void
  onClose: () => void
}

function DayRow({
  day,
  problem,
  onChange,
}: {
  day: AvailabilityDay
  problem: string
  onChange: (next: AvailabilityDay) => void
}): ReactElement {
  const name = DAY_NAMES[day.day - 1]!
  const open = day.enabled && day.ranges.length > 0
  const added = nextRange(open ? day.ranges : [])

  function setRange(index: number, next: Partial<TimeRange>): void {
    onChange({
      ...day,
      ranges: day.ranges.map((range, at) => (at === index ? { ...range, ...next } : range)),
    })
  }

  function removeRange(index: number): void {
    const ranges = day.ranges.filter((_, at) => at !== index)
    // Not in Figma, which ticks days it calls Unavailable: no times unticks it.
    onChange({ ...day, enabled: ranges.length > 0, ranges })
  }

  const time = (index: number, edge: 'from' | 'to', range: TimeRange) => (
    <TimeInput
      label={`${name} ${edge}${index > 0 ? ` (slot ${index + 1})` : ''}`}
      hideLabel
      size="sm"
      withButton={false}
      // One width for every time, so the rows line up (time-input.figma.ts).
      className="w-[5.75rem] shrink-0"
      value={timePartsOf(range[edge])}
      onChange={(value: TimeParts) => {
        const clock = clockOf(value)
        if (clock) setRange(index, { [edge]: clock })
      }}
    />
  )

  return (
    // Not in Figma: on phones the times go under the day, where both fit.
    <div
      className={`flex w-full items-start gap-[20px] py-[3px] pr-[8px] ${open ? 'max-sm:flex-wrap max-sm:gap-y-0' : ''}`}
    >
      <ul
        role="listbox"
        aria-label={name}
        aria-multiselectable
        className={`w-[120px] shrink-0 ${open ? 'max-sm:flex-1' : ''}`}
      >
        <ListItemMultiSelect
          mainText={name}
          withIcon={false}
          withCheckbox
          selected={day.enabled}
          onChange={(enabled) =>
            onChange({
              ...day,
              enabled,
              ranges: enabled && day.ranges.length === 0 ? [nextRange([])!] : day.ranges,
            })
          }
        />
      </ul>
      <div
        className={`flex min-h-[32px] min-w-0 flex-1 flex-col justify-center gap-[10px] ${open ? 'max-sm:order-last max-sm:basis-full max-sm:pl-[28px]' : ''}`}
      >
        {open ? (
          day.ranges.map((range, index) => (
            <div key={index} className="group/range flex items-center gap-[6px]">
              {time(index, 'from', range)}
              <span className="w-[8px] shrink-0">
                <Divider />
              </span>
              {time(index, 'to', range)}
              {/* Figma draws it on hover; it stays on a touch screen and on focus. */}
              <span className="inline-flex transition-opacity duration-100 ease-figma-out group-has-focus-visible/range:opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover/range:opacity-100">
                <HoverTooltip label="Delete">
                  <IconButton
                    variant="light-w-hover"
                    size="sm"
                    aria-label={`Delete ${name} ${range.from} to ${range.to}`}
                    onClick={() => removeRange(index)}
                    icon={<DashboardIcon name="x-mark-solid" size={14} />}
                  />
                </HoverTooltip>
              </span>
            </div>
          ))
        ) : (
          <p className="text-body-s text-trim-cap text-text-tertiary">Unavailable</p>
        )}
        {problem ? (
          <p role="alert" className="text-body-xs text-text-error">
            {problem}
          </p>
        ) : null}
      </div>
      <span className="flex h-[32px] items-center">
        <HoverTooltip label="Add new time slot">
          <IconButton
            variant="tertiary"
            size="sm"
            aria-label={`Add new time slot on ${name}`}
            disabled={!added}
            onClick={() =>
              added &&
              onChange({ ...day, enabled: true, ranges: open ? [...day.ranges, added] : [added] })
            }
            icon={<DashboardIcon name="plus-solid" size={14} />}
          />
        </HoverTooltip>
      </span>
    </div>
  )
}

/** The hours candidates can book (Figma: Set booking availability, 12289:174507). */
function AvailabilityDialog({
  initial,
  saveLabel,
  saving,
  error,
  onSave,
  onClose,
}: AvailabilityDialogProps): ReactElement {
  const [value, setValue] = useState(initial)
  const problems = value.days.map((day) => (day.enabled ? rangesProblem(day.ranges) : ''))
  const none = !value.days.some((day) => day.enabled && day.ranges.length > 0)

  return (
    <Modal
      open
      title="Set booking availability"
      icon={<DashboardIcon name="pencil-square-solid" size={14} />}
      onClose={onClose}
      width={661}
    >
      {/* It scrolls, so it clips: tooltips in here are HoverTooltips, drawn over
          the page, not Icon Button's own. */}
      <div className="-my-[8px] flex max-h-[calc(100dvh-220px)] flex-col gap-[12px] overflow-y-auto py-[10px]">
        <p className="text-body-s leading-19_5 font-medium text-text-secondary">
          Candidates can only book inside these hours. Busy times in your calendar are hidden
          automatically.
        </p>
        <div className="flex flex-col gap-[3px] pt-[16px]">
          <Divider width="hairline" padded />
          {value.days.map((day, index) => (
            <div key={day.day} className="flex flex-col gap-[3px]">
              <DayRow
                day={day}
                problem={problems[index] ?? ''}
                onChange={(next) =>
                  setValue({
                    ...value,
                    days: value.days.map((item) => (item.day === next.day ? next : item)),
                  })
                }
              />
              <Divider width="hairline" padded />
            </div>
          ))}
        </div>
      </div>
      {error ? (
        <p role="alert" className="text-body-s text-text-error">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-[10px] pt-[6px]">
        <div className="flex items-center gap-[4px] pl-[3px]">
          <span className="text-body-xs font-medium text-trim-cap text-text-tertiary">
            Time Zone:
          </span>
          <ZonePicker
            zone={value.timezone}
            onChange={(timezone) => setValue({ ...value, timezone })}
          />
        </div>
        <div className="flex items-center gap-[10px]">
          <Button variant="primary" accent="default" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            accent="blue"
            size="md"
            disabled={none || problems.some(Boolean)}
            loading={saving}
            onClick={() => onSave(value)}
          >
            {saveLabel}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export { AvailabilityDialog }
