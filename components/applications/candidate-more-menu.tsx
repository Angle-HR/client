'use client'

import { useState, type ReactElement } from 'react'

import { useAnchor } from '@/components/applications/events/pickers'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, underOrOver } from '@/components/jobs/floating'
import { MENU_B_ROW, MENU_B_WIDTH } from '@/components/jobs/job-menus'
import { IconButton, ListItemDefault, ListItemWithIcon } from '@/components/ui'
import {
  FloatingHeader,
  FloatingInput,
  FloatingInputSearch,
  FloatingInputSection,
} from '@/components/ui/floating-input'
import { isLiveOffer, type Offer } from '@/lib/applications/communications'
import { useApplicationOffers, useJobs } from '@/lib/queries'

/** The job a candidate is moved to. */
interface TargetJob {
  id: string
  title: string
}

interface CandidateMoreMenuProps {
  jobId: string
  appId: string
  name: string
  /** Their record has loaded, so there's something to print. */
  ready: boolean
  canOffer: boolean
  canChangeJob: boolean
  canEdit: boolean
  canDelete: boolean
  onShare: () => void
  onPrint: () => void
  onMoveToJob: (job: TargetJob) => void
  onCopyToJob: (job: TargetJob) => void
  /** `live` is an offer they already have, or its draft. */
  onSendOffer: (live: Offer | undefined) => void
  onEdit: () => void
  onDelete: () => void
}

/**
 * The panel's ··· button and its menu. Not in Figma: the rows are the user's
 * (31 Dec), at the row menu's sizes (CandidateRowMenu), with Delete candidate
 * last after a line as Figma has it there (11311:249895). Move to another job and Copy
 * to another job swap in a searchable list of open jobs under a Back header, as Figma's
 * Move to stage does (11311:249926).
 */
function CandidateMoreMenu({
  jobId,
  appId,
  name,
  ready,
  canOffer,
  canChangeJob,
  canEdit,
  canDelete,
  onShare,
  onPrint,
  onMoveToJob,
  onCopyToJob,
  onSendOffer,
  onEdit,
  onDelete,
}: CandidateMoreMenuProps): ReactElement {
  const { button, anchor, toggle, close } = useAnchor<HTMLButtonElement>()
  const [list, setList] = useState<'actions' | 'move' | 'copy'>('actions')
  const open = anchor !== null
  // A second offer can't be sent while one is out, so it waits until that's known.
  const offers = useApplicationOffers(jobId, appId, open && canOffer)

  function choose(action: () => void): void {
    close()
    action()
  }

  return (
    <>
      <IconButton
        ref={button}
        variant="tertiary"
        size="md"
        aria-label="More actions"
        tooltip={open ? undefined : 'More actions'}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setList('actions')
          toggle()
        }}
        icon={<DashboardIcon name="ellipsis-horizontal-solid" size={14} />}
      />
      {anchor ? (
        <Floating
          // Placed again for the other list's size.
          key={list}
          anchor={anchor}
          place={(size) => underOrOver(anchor, size, { gap: 4, left: anchor.right - size.width })}
          inside={[button]}
          returnFocus={() => button.current}
          onClose={close}
        >
          {list !== 'actions' ? (
            <JobList
              title={list === 'move' ? 'Move to another job' : 'Copy to another job'}
              jobId={jobId}
              onBack={() => setList('actions')}
              onPick={(job) =>
                choose(() => (list === 'move' ? onMoveToJob(job) : onCopyToJob(job)))
              }
            />
          ) : (
            <FloatingInput
              width={MENU_B_WIDTH}
              listProps={{ 'aria-label': `More actions for ${name}` }}
            >
              <FloatingInputSection border>
                <Row icon="share-solid" label="Share candidate" onClick={() => choose(onShare)} />
                <Row
                  icon="printer-solid"
                  label="Print profile"
                  disabled={!ready}
                  onClick={() => choose(onPrint)}
                />
                <ListItemWithIcon
                  icon={<DashboardIcon name="briefcase-solid" size={14} />}
                  mainText="Move to another job"
                  trailingIcon={<DashboardIcon name="chevron-right-solid" size={14} />}
                  disabled={!canChangeJob}
                  className={MENU_B_ROW}
                  onClick={() => setList('move')}
                />
                <ListItemWithIcon
                  icon={<DashboardIcon name="document-duplicate-solid" size={14} />}
                  mainText="Copy to another job"
                  trailingIcon={<DashboardIcon name="chevron-right-solid" size={14} />}
                  disabled={!canChangeJob}
                  className={MENU_B_ROW}
                  onClick={() => setList('copy')}
                />
                <Row
                  icon="document-text-solid"
                  label="Send offer"
                  disabled={!canOffer || !offers.data}
                  onClick={() => choose(() => onSendOffer(offers.data?.find(isLiveOffer)))}
                />
                <Row
                  icon="pencil-solid"
                  label="Edit candidate"
                  disabled={!canEdit}
                  onClick={() => choose(onEdit)}
                />
              </FloatingInputSection>
              <FloatingInputSection>
                <Row
                  icon="trash-solid"
                  label="Delete candidate"
                  danger
                  disabled={!canDelete}
                  onClick={() => choose(onDelete)}
                />
              </FloatingInputSection>
            </FloatingInput>
          )}
        </Floating>
      ) : null}
    </>
  )
}

/** The jobs that take candidates, open or paused, without the one they are in. */
function JobList({
  title,
  jobId,
  onBack,
  onPick,
}: {
  title: string
  jobId: string
  onBack: () => void
  onPick: (job: TargetJob) => void
}): ReactElement {
  const jobs = useJobs()
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()
  const shown = (jobs.data ?? []).filter(
    (job) =>
      job.id !== jobId &&
      (job.status === 'open' || job.status === 'paused') &&
      job.title.toLowerCase().includes(term),
  )
  const empty = jobs.isError
    ? 'Couldn’t load the jobs'
    : jobs.isPending
      ? 'Loading…'
      : term
        ? 'No matches'
        : 'No other open jobs'

  return (
    <FloatingInput
      width={MENU_B_WIDTH}
      maxHeight={304}
      header={<FloatingHeader size="small" navigation="back" title={title} onNavigate={onBack} />}
      search={
        <FloatingInputSearch
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search…"
          aria-label="Search jobs"
          autoFocus
        />
      }
      listProps={{ 'aria-label': title }}
    >
      <FloatingInputSection>
        {shown.map((job) => (
          <ListItemDefault
            key={job.id}
            icon={<DashboardIcon name="briefcase-solid" size={14} />}
            mainText={job.title}
            className={MENU_B_ROW}
            onClick={() => onPick({ id: job.id, title: job.title })}
          />
        ))}
        {shown.length === 0 ? (
          <ListItemDefault withIcon={false} mainText={empty} disabled className={MENU_B_ROW} />
        ) : null}
      </FloatingInputSection>
    </FloatingInput>
  )
}

/** One row at the jobs menu's size: 28px, a 14px icon. */
function Row({
  icon,
  label,
  danger = false,
  disabled = false,
  onClick,
}: {
  icon: string
  label: string
  danger?: boolean
  disabled?: boolean
  onClick: () => void
}): ReactElement {
  return (
    <ListItemDefault
      icon={<DashboardIcon name={icon} size={14} />}
      mainText={label}
      danger={danger}
      disabled={disabled}
      onClick={onClick}
      className={MENU_B_ROW}
    />
  )
}

export { CandidateMoreMenu }
export type { CandidateMoreMenuProps, TargetJob }
