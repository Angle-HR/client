'use client'

import { useEffect, useRef, useState, type ReactElement } from 'react'

import { ZonePicker } from '@/components/applications/events/pickers'
import { clockOf, timePartsOf } from '@/components/applications/events/time-parts'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Button, Calendar, ListItemDefault, ListItemSelected, TimeInput } from '@/components/ui'
import { FloatingHeader, FloatingInput, FloatingInputSection } from '@/components/ui/floating-input'
import {
  sendPresets,
  sendTimeAt,
  sendTimeLabel,
  sendTimeProblem,
  type SendTime,
} from '@/lib/applications/send-later'
import { browserZone, isoToZoned } from '@/lib/applications/time'

interface ScheduleMenuProps {
  /** The time picked before, or null when it goes now. */
  value: SendTime | null
  /** Null clears it: the email goes when Send is pressed. */
  onPick: (value: SendTime | null) => void
  /**
   * Whether the calendar shows instead of the quick times. Kept by the parent,
   * so its `Floating` places the panel again for the calendar's size.
   */
  custom: boolean
  onCustom: (custom: boolean) => void
}

/**
 * The composer's Schedule menu: quick times, or a date and time of your own.
 * Not in Figma: Notion Mail's flow (the user's reference, 30 Dec) built from
 * our own list rows, calendar and time input.
 */
function ScheduleMenu({ value, onPick, custom, onCustom }: ScheduleMenuProps): ReactElement {
  // Going to the calendar and back takes focus along: the row that had it is gone.
  const box = useRef<HTMLDivElement>(null)
  const shown = useRef(custom)
  useEffect(() => {
    if (shown.current === custom) return
    shown.current = custom
    box.current
      ?.querySelector<HTMLElement>(
        custom ? '[role="gridcell"][tabindex="0"]' : '[role="listbox"][tabindex="0"]',
      )
      ?.focus({ preventScroll: true })
  }, [custom])
  return (
    <div ref={box} className="contents">
      {custom ? (
        <CustomTime value={value} onBack={() => onCustom(false)} onPick={onPick} />
      ) : (
        <QuickTimes value={value} onPick={onPick} onCustom={() => onCustom(true)} />
      )}
    </div>
  )
}

function QuickTimes({
  value,
  onPick,
  onCustom,
}: {
  value: SendTime | null
  onPick: (value: SendTime | null) => void
  onCustom: () => void
}): ReactElement {
  // Read once, so the times don't move while it's open.
  const [presets] = useState(() => sendPresets())

  const quick = presets.find((preset) => preset.at === value?.at)
  return (
    <FloatingInput width={300} listProps={{ 'aria-label': 'Schedule send' }}>
      <FloatingInputSection title="Schedule send" border>
        {presets.map((preset) => (
          <ListItemSelected
            key={preset.key}
            mainText={preset.label}
            subText={sendTimeLabel({ at: preset.at, zone: browserZone() })}
            subTextAlignment="right"
            icon={
              <DashboardIcon
                name={preset.key === 'afternoon' ? 'sun-solid' : 'clock-solid'}
                size={14}
              />
            }
            selected={preset === quick}
            onClick={() => onPick({ at: preset.at, zone: browserZone() })}
          />
        ))}
      </FloatingInputSection>
      <FloatingInputSection>
        <ListItemSelected
          mainText="Custom date"
          subText={value && !quick ? sendTimeLabel(value) : undefined}
          subTextAlignment="right"
          icon={<DashboardIcon name="calendar-days-solid" size={14} />}
          selected={Boolean(value && !quick)}
          onClick={onCustom}
        />
        {value ? (
          <ListItemDefault
            mainText="Don’t schedule"
            icon={<DashboardIcon name="x-mark-solid" size={14} />}
            onClick={() => onPick(null)}
          />
        ) : null}
      </FloatingInputSection>
    </FloatingInput>
  )
}

function CustomTime({
  value,
  onBack,
  onPick,
}: {
  value: SendTime | null
  onBack: () => void
  onPick: (value: SendTime) => void
}): ReactElement {
  const [zone, setZone] = useState(value?.zone ?? browserZone())
  // Starts from the time picked before, else tomorrow morning.
  const [start] = useState(() => isoToZoned(value?.at ?? sendPresets()[0]!.at, zone))
  const [day, setDay] = useState(start.slice(0, 10))
  const [time, setTime] = useState(() => timePartsOf(start.slice(11)))
  const at = sendTimeAt(day, clockOf(time), zone)
  const problem = sendTimeProblem(at)
  const own = browserZone()

  return (
    <FloatingInput
      width={266}
      header={<FloatingHeader title="Custom date" navigation="back" onNavigate={onBack} />}
      // Not a list: a calendar and fields, as the jobs filter's Created on.
      listProps={{ role: 'group', 'aria-label': 'Custom date', tabIndex: -1 }}
    >
      {/* As tall as a six-week month, so the panel doesn't move as months change. */}
      <div className="min-h-[249px] px-[4px] pt-[4px]">
        <Calendar
          wrapped={false}
          spacing="loose"
          value={day}
          min={isoToZoned(new Date().toISOString(), zone).slice(0, 10)}
          onSelect={setDay}
        />
      </div>
      <div className="flex flex-col gap-[10px] border-t border-border-transparent-light px-[10px] pt-[12px] pb-[6px]">
        <TimeInput label="Time" value={time} onChange={setTime} listPosition="up" />
        <div className="-ml-[4px]">
          <ZonePicker zone={zone} at={at ? new Date(at) : undefined} onChange={setZone} />
        </div>
        <p
          aria-live="polite"
          className={`px-[2px] text-body-xs leading-19_2 ${problem ? 'text-text-error' : 'text-text-tertiary'}`}
        >
          {problem ||
            (zone === own
              ? `Sends ${sendTimeLabel({ at, zone })}`
              : `${sendTimeLabel({ at, zone: own })}, your time`)}
        </p>
        <div className="flex justify-end gap-[8px]">
          <Button variant="secondary" size="sm" onClick={onBack}>
            Back
          </Button>
          <Button
            variant="primary"
            accent="blue"
            size="sm"
            disabled={problem !== ''}
            onClick={() => onPick({ at, zone })}
          >
            Set time
          </Button>
        </div>
      </div>
    </FloatingInput>
  )
}

export { ScheduleMenu }
