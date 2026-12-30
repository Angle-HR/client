'use client'

import { useState, type ReactElement } from 'react'

import { CopyIcon, useCopied } from '@/components/applications/copy-icon'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import {
  Button,
  Divider,
  GroupInput,
  GroupInputField,
  GroupInputLeftText,
  GroupInputRightText,
  LabelWrapper,
  Modal,
  RichTextInput,
  TextButton,
  TextInput,
} from '@/components/ui'
import {
  BOOKING_HOST,
  bookingUrl,
  cleanSlug,
  isBookingSlug,
  isTakenSlug,
  toProvider,
} from '@/lib/applications/events'

import { ProviderPicker } from './pickers'

import type { BookingLinkBody, MeetingProvider } from '@/lib/applications/events'

interface BookingLinkDialogProps {
  /** A new link, or one being changed. */
  mode: 'create' | 'edit'
  initial: BookingLinkBody
  /** The endings their other links have, which this one can't. */
  taken: readonly string[]
  /** "Mon-Fri, 09:00-17:00"; only a new link shows it. */
  hours?: string
  onEditHours?: () => void
  saving: boolean
  error: string
  onSave: (body: BookingLinkBody) => void
  /** Back when creating, Cancel when editing. */
  onBack: () => void
  onClose: () => void
  onCopied: () => void
}

/** A whole number of minutes between `min` and a day, or null. */
function minutes(text: string, min: number): number | null {
  if (!/^\d+$/.test(text)) return null
  const value = Number(text)
  return value >= min && value <= 24 * 60 ? value : null
}

/** What a booking link offers (Figma: Create booking link, 12289:174768). */
function BookingLinkDialog({
  mode,
  initial,
  taken,
  hours,
  onEditHours,
  saving,
  error,
  onSave,
  onBack,
  onClose,
  onCopied,
}: BookingLinkDialogProps): ReactElement {
  const { copied, showCopied } = useCopied()
  const [title, setTitle] = useState(initial.title)
  const [description, setDescription] = useState(initial.description)
  const [ending, setEnding] = useState(initial.slug)
  const [provider, setProvider] = useState<MeetingProvider>(toProvider(initial.provider))
  const [duration, setDuration] = useState(String(initial.duration_minutes))
  const [buffer, setBuffer] = useState(String(initial.buffer_minutes))

  const slug = cleanSlug(ending)
  const length = minutes(duration, 5)
  const gap = minutes(buffer, 0)
  // Not while saving: a new link joins the list just before this closes.
  const used = !saving && isTakenSlug(slug, taken)
  const slugError = !slug
    ? 'Enter an ending for the link'
    : !isBookingSlug(slug)
      ? 'Use letters, numbers, dashes and slashes only'
      : used
        ? 'You already have a link with this ending'
        : undefined
  const digits = (text: string) => text.replace(/\D/g, '').slice(0, 4)

  return (
    <Modal
      open
      title={mode === 'create' ? 'Create booking link' : 'Edit booking link'}
      icon={<DashboardIcon name="link-solid" size={14} />}
      onClose={onClose}
      width={661}
    >
      <div className="-my-[8px] flex max-h-[calc(100dvh-200px)] flex-col gap-[16px] overflow-y-auto py-[10px]">
        <TextInput
          label="Title"
          showHelper={false}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <RichTextInput
          label="Description"
          showHelper={false}
          showToolbar
          placeholder="Tell the candidate what to expect"
          value={description}
          onChange={setDescription}
        />
        <div className="grid grid-cols-2 gap-[10px] max-sm:grid-cols-1">
          <GroupInput label="URL" size="md" showHelper={false} errorText={slugError}>
            {/* Figma has https:// here and the whole address in the field. The
                host is ours, so only what follows it can be typed (the user's
                call, 30 Dec). It's never cut short: it says where the link goes. */}
            <GroupInputLeftText text={`${BOOKING_HOST}/`} className="max-w-none! shrink-0" />
            <GroupInputField
              position="right"
              aria-label={`URL, after ${BOOKING_HOST}/`}
              value={ending}
              onChange={(event) => setEnding(event.target.value)}
              // A whole address pasted in leaves just its ending.
              onBlur={() => setEnding(slug)}
              suffix="button"
              suffixButton={{
                icon: <CopyIcon copied={copied} look="outline" />,
                'aria-label': 'Copy link',
                onClick: () =>
                  void navigator.clipboard.writeText(bookingUrl({ slug })).then(
                    () => {
                      showCopied()
                      onCopied()
                    },
                    () => {},
                  ),
              }}
            />
          </GroupInput>
          <div className="flex flex-col gap-[6px]">
            <LabelWrapper label="Location" />
            {/* A custom link is for one meeting, so a booking link can't have one. */}
            <ProviderPicker
              provider={provider}
              only={['microsoft_teams', 'google_meet']}
              onChange={setProvider}
            />
          </div>
        </div>
        <Divider width="hairline" />
        <div className="grid grid-cols-2 gap-[10px] max-sm:grid-cols-1">
          <GroupInput
            label="Duration"
            size="md"
            showHelper={false}
            errorText={length === null ? 'Enter 5 minutes or more' : undefined}
          >
            <GroupInputField
              position="left"
              inputMode="numeric"
              aria-label="Duration in minutes"
              value={duration}
              onChange={(event) => setDuration(digits(event.target.value))}
            />
            <GroupInputRightText text="Minutes" />
          </GroupInput>
          <GroupInput
            label="Buffer"
            size="md"
            helperText="Time between bookings"
            errorText={gap === null ? 'Enter the minutes between bookings' : undefined}
          >
            <GroupInputField
              position="left"
              inputMode="numeric"
              aria-label="Buffer in minutes"
              value={buffer}
              onChange={(event) => setBuffer(digits(event.target.value))}
            />
            <GroupInputRightText text="Minutes" />
          </GroupInput>
        </div>
      </div>
      {error ? (
        <p role="alert" className="text-body-s text-text-error">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-[10px] pt-[6px]">
        {hours !== undefined ? (
          <div className="flex min-w-0 flex-1 items-center gap-[4px] pl-[3px]">
            <span className="text-body-xs font-medium text-trim-cap text-text-tertiary">
              Hours:
            </span>
            <TextButton
              size="lg"
              wrapped
              underline="never"
              className="min-w-0"
              iconLeft={<DashboardIcon name="pencil-square-solid" size={12} />}
              aria-label={`Edit hours: ${hours}`}
              onClick={onEditHours}
            >
              <span className="truncate">{hours}</span>
            </TextButton>
          </div>
        ) : null}
        <div className="ml-auto flex items-center gap-[10px]">
          <Button variant="primary" accent="default" size="md" onClick={onBack}>
            {mode === 'create' ? 'Back' : 'Cancel'}
          </Button>
          <Button
            variant="primary"
            accent="blue"
            size="md"
            disabled={!title.trim() || slugError !== undefined || length === null || gap === null}
            loading={saving}
            onClick={() =>
              onSave({
                title: title.trim(),
                description,
                slug,
                provider,
                duration_minutes: length ?? 30,
                buffer_minutes: gap ?? 0,
              })
            }
          >
            {mode === 'create' ? 'Save and continue' : 'Save Changes'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export { BookingLinkDialog }
