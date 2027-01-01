'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { DashboardErrorState } from '@/components/dashboard/dashboard-states'
import { DashboardIcon, SHOW_UNBUILT_NAV } from '@/components/dashboard/nav-config'
import { NoMatches } from '@/components/dashboard/no-matches'
import { InviteModal } from '@/components/jobs/create/permission-modals'
import { ChooseTemplateModal, StartJobModal } from '@/components/jobs/create/start-modals'
import { toAnchor } from '@/components/jobs/floating'
import { FirstJobArt } from '@/components/jobs/job-art'
import { FilterBar, FilterPopovers } from '@/components/jobs/job-filters'
import { ColumnMenu, JobRowMenu } from '@/components/jobs/job-menus'
import {
  AssignJobsModal,
  ClosingDateModal,
  DeleteJobsModal,
  ExportJobsModal,
  StatusConfirmModal,
} from '@/components/jobs/job-modals'
import { JOB_STATUS_META, JOB_STATUS_ORDER } from '@/components/jobs/job-status'
import { JobToast } from '@/components/jobs/job-toast'
import { JobsBoard } from '@/components/jobs/jobs-board'
import { JobsLoading } from '@/components/jobs/jobs-loading'
import { JobsTable } from '@/components/jobs/jobs-table'
import { SelectionToolbar } from '@/components/jobs/selection-toolbar'
import { TemplatesPanel } from '@/components/jobs/templates/templates-panel'
import { useJobsController } from '@/components/jobs/use-jobs-controller'
import { Button, Tabs, TextButton, TextInput } from '@/components/ui'
import { isUnauthorized } from '@/lib/api-error'
import { allDrafts, searchJobs, statusTargets } from '@/lib/jobs/actions'
import { serverJobQuery } from '@/lib/jobs/api'
import { applyFilters, applySort } from '@/lib/jobs/filters'
import {
  LIMITED_PERMISSIONS,
  canChangeClosingDate,
  withPermissionsOverride,
} from '@/lib/jobs/permissions'
import {
  applicantsFromJobs,
  jobsViewFrom,
  type JobsTab,
  type JobsView,
} from '@/lib/jobs/return-to-jobs'
import {
  useJobCounts,
  useJobPermissions,
  useJobTemplates,
  useJobs,
  useMe,
  useUsApplicants,
  usePeople,
} from '@/lib/queries'
import { nextSelection, type SelectionAnchor } from '@/lib/selection'
import { toShortId } from '@/lib/short-id'
import { useSettledValue } from '@/lib/use-settled-value'

import type { AnchorRect } from '@/components/jobs/floating'
import type { FilterPopover } from '@/components/jobs/job-filters'
import type { JobRowAction } from '@/components/jobs/job-menus'
import type { JobGroup, SelectJob } from '@/components/jobs/jobs-table'
import type { TabOption } from '@/components/ui'
import type { JobFilter, JobSort } from '@/lib/jobs/filters'
import type { Job, JobManager, JobStatus } from '@/lib/jobs/types'

/** Which statuses each tab lists; groups always follow JOB_STATUS_ORDER. */
const TAB_STATUSES: Record<JobsTab, JobStatus[]> = {
  all: JOB_STATUS_ORDER,
  drafts: ['draft'],
  archived: ['archived'],
  // Templates are their own flow and are not jobs with a status.
  templates: [],
}

function groupJobs(jobs: Job[], statuses: JobStatus[]): JobGroup[] {
  return JOB_STATUS_ORDER.filter((status) => statuses.includes(status))
    .map((status) => ({ status, jobs: jobs.filter((job) => job.status === status) }))
    .filter((group) => group.jobs.length > 0)
}

/** Board columns are always newest first — "ordered by date created". */
function byNewest(groups: JobGroup[]): JobGroup[] {
  return groups.map((group) => ({
    ...group,
    jobs: [...group.jobs].sort((a, b) => b.postedAt.localeCompare(a.postedAt)),
  }))
}

function JobsPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const controller = useJobsController()
  const { jobs, jobsQuery, dialog } = controller
  const templatesQuery = useJobTemplates()
  const templates = templatesQuery.data ?? []
  const peopleQuery = usePeople()
  const people = useMemo(() => peopleQuery.data ?? [], [peopleQuery.data])
  // Nothing extra until the API says so. `?permissions=tier2` previews a lower tier.
  const permissions = withPermissionsOverride(
    useJobPermissions().data ?? LIMITED_PERMISSIONS,
    searchParams.get('permissions'),
  )
  const templateCount = templates.length
  const counts = useJobCounts().data
  const me = useMe()

  // Deep links such as ?tab=templates open on that tab.
  const [tab, setTab] = useState<JobsTab>(() => {
    const requested = searchParams.get('tab')
    return requested === 'drafts' || requested === 'archived' || requested === 'templates'
      ? requested
      : 'all'
  })
  const [starting, setStarting] = useState<'choice' | 'template' | null>(null)
  // Coming back from a job's applicants (?view=board) opens the grid again.
  const [view, setView] = useState<JobsView>(() => jobsViewFrom(searchParams))
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<JobFilter[]>([])
  const [sort, setSort] = useState<JobSort | null>(null)
  const [filterPopover, setFilterPopover] = useState<FilterPopover | null>(null)
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set())
  const [rowMenu, setRowMenu] = useState<{
    jobId: string
    anchor: AnchorRect
    atPoint: boolean
  } | null>(null)
  const [columnMenu, setColumnMenu] = useState<{ status: JobStatus; anchor: AnchorRect } | null>(
    null,
  )

  const jobsLoading = jobsQuery.isPending
  const tabs = useMemo<TabOption<JobsTab>[]>(() => {
    // The API's counts; until they arrive, what the loaded list holds. With
    // neither loaded yet, no number rather than a wrong 0.
    const count = (key: JobsTab) =>
      counts
        ? TAB_STATUSES[key].reduce((total, status) => total + counts[status], 0)
        : jobsLoading
          ? undefined
          : jobs.filter((job) => TAB_STATUSES[key].includes(job.status)).length
    return [
      { key: 'all', label: 'All Job Listing', count: count('all') },
      { key: 'drafts', label: 'Drafts', count: count('drafts') },
      { key: 'archived', label: 'Archived', count: count('archived') },
      {
        key: 'templates',
        label: 'Templates',
        count: templatesQuery.isPending ? undefined : templateCount,
      },
    ]
  }, [counts, jobs, jobsLoading, templateCount, templatesQuery.isPending])

  // Search, then filters, then sort; grouping keeps the sorted order within
  // each status. The board has its own fixed order unless a sort is chosen.
  const tabJobs = useMemo(
    () => jobs.filter((job) => TAB_STATUSES[tab].includes(job.status)),
    [jobs, tab],
  )

  // What the API can narrow by itself goes to it; the page then applies the
  // whole search, filter and sort to what comes back, so anything the API
  // cannot express still works. The loaded jobs stay in, because the page can
  // match more than the API does: its search also looks at the team's name.
  // Typing waits a moment before it asks.
  const settledSearch = useSettledValue(search)
  const serverQuery = useMemo(
    () => serverJobQuery({ search: settledSearch, filters, sort, people }),
    [settledSearch, filters, sort, people],
  )
  const narrowedByServer = Object.keys(serverQuery).length > 0
  const narrowedJobs = useJobs(serverQuery).data
  const listJobs = useMemo(() => {
    const found = narrowedByServer ? (narrowedJobs ?? []) : []
    const foundIds = new Set(found.map((job) => job.id))
    const source = [...found, ...jobs.filter((job) => !foundIds.has(job.id))]
    return source.filter((job) => TAB_STATUSES[tab].includes(job.status))
  }, [narrowedByServer, narrowedJobs, jobs, tab])

  const groups = useMemo(() => {
    const matching = applySort(applyFilters(searchJobs(listJobs, search), filters), sort)
    const grouped = groupJobs(matching, TAB_STATUSES[tab])
    return view === 'board' && !sort ? byNewest(grouped) : grouped
  }, [listJobs, search, filters, sort, tab, view])
  const shownCount = groups.reduce((total, group) => total + group.jobs.length, 0)
  const narrowed = search.trim() !== '' || filters.length > 0

  // Jobs in the order they are on screen, which is what a Shift-click range
  // runs across.
  const visibleIds = useMemo(
    () => groups.flatMap((group) => group.jobs.map((job) => job.id)),
    [groups],
  )
  const lastSelected = useRef<SelectionAnchor | null>(null)

  const selectJob = useCallback<SelectJob>(
    (jobId, { range }) => {
      const next = nextSelection(visibleIds, selectedIds, lastSelected.current, jobId, range)
      setSelectedIds(next.selected)
      lastSelected.current = next.anchor
    },
    [visibleIds, selectedIds],
  )

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set())
    lastSelected.current = null
  }, [])

  // A change that had to be confirmed (open jobs leaving Open) takes the jobs
  // out of the selection, so the toolbar goes when they were all of it
  // (7964:213284: "The SelectionToolbar should be removed"). Any other change
  // keeps them selected "so users can track it" (7964:213178); Esc or the
  // toolbar's close button ends the selection.
  const deselect = useCallback((jobIds: string[]) => {
    setSelectedIds((previous) => {
      if (!jobIds.some((id) => previous.has(id))) return previous
      const next = new Set(previous)
      for (const id of jobIds) next.delete(id)
      if (next.size === 0) lastSelected.current = null
      return next
    })
  }, [])
  const changeStatus = (jobIds: string[], status: JobStatus) => {
    // A draft going to Open is published from its Publish step, with the checks
    // on screen, rather than at once (the user's call, 27 Dec; not in Figma).
    const [only, ...others] = jobs.filter((job) => jobIds.includes(job.id) && job.status !== status)
    if (status === 'open' && only?.status === 'draft' && others.length === 0) {
      router.push(`/dashboard/jobs/new/publish?job=${toShortId(only.id)}`)
    } else controller.requestStatus(jobIds, status, () => deselect(jobIds))
  }

  const editHref = (jobId: string) => `/dashboard/jobs/new?job=${toShortId(jobId)}`
  // A click on a job: its candidates, or for a draft, which has none yet, the
  // form to carry on with (the user's call, 27 Dec; not in Figma).
  const openJob = (jobId: string) => {
    const draft = groups.some(
      (group) => group.status === 'draft' && group.jobs.some((job) => job.id === jobId),
    )
    router.push(draft ? editHref(jobId) : applicantsFromJobs(jobId, tab, view))
  }

  // Selected jobs that still exist — a deleted job drops out on its own.
  const selectedJobs = jobs.filter((job) => selectedIds.has(job.id))
  const selectedJobIds = selectedJobs.map((job) => job.id)
  const meName = me.data?.first_name || me.data?.legal_full_name || me.data?.email || 'You'
  // The same person as in the workspace's people, when they are listed there.
  const currentUser: JobManager = people.find((person) => person.id === me.data?.id) ?? {
    id: me.data?.id,
    name: meName,
    colour: 'blue',
  }
  const menuJob = rowMenu ? jobs.find((job) => job.id === rowMenu.jobId) : undefined
  const dialogJobs = dialog ? jobs.filter((job) => dialog.jobIds.includes(job.id)) : []
  // Figma's dev note on the delete modal: the EEOC notice is for a company with
  // US applicants, whichever jobs are being deleted. Not in Figma: none when
  // the jobs have no applicants, as no records go; and when the check fails it
  // shows, rather than leave out a legal notice.
  const deletesApplicants =
    dialog?.type === 'delete' && dialogJobs.some((job) => job.totalApplicants > 0)
  const usApplicants = useUsApplicants(
    [...dialogJobs, ...jobs.filter((job) => !dialogJobs.includes(job))],
    deletesApplicants,
  )

  function handleRowAction(job: Job, action: JobRowAction) {
    if (action === 'duplicate') controller.duplicate([job.id])
    else if (action === 'copy-link') void controller.copyLinks([job.id])
    else if (action === 'delete') controller.openDialog({ type: 'delete', jobIds: [job.id] })
    else if (action === 'export')
      controller.openDialog({ type: 'export', jobIds: [job.id], single: true })
    else if (action === 'assign') controller.openDialog({ type: 'assign', jobIds: [job.id] })
    else if (action === 'closing-date') {
      controller.openDialog({ type: 'closing-date', jobIds: [job.id] })
    } else if (action === 'applicants') router.push(applicantsFromJobs(job.id, tab, view))
    else if (action === 'edit') router.push(editHref(job.id))
  }

  // Coming back from the job form: confirm the save once, then tidy the URL.
  const { notify } = controller
  useEffect(() => {
    const saved = searchParams.get('saved')
    if (!saved) return
    const messages: Record<string, string> = {
      draft: 'Job saved as a draft',
      changes: 'Changes saved',
    }
    if (messages[saved]) notify({ kind: 'done', message: messages[saved] })
    router.replace(tab === 'templates' ? '/dashboard/jobs?tab=templates' : '/dashboard/jobs')
  }, [searchParams, notify, router, tab])

  // A 401 means the session has ended: the layout is already on its way to
  // sign-in, so the placeholder stays rather than an error flashing first.
  if (jobsQuery.isError && !isUnauthorized(jobsQuery.error))
    return <DashboardErrorState kind="unknown" onRetry={() => void jobsQuery.refetch()} />

  // Nothing created yet: the first-job invitation replaces the whole list.
  // Figma: 8973:608566. Until the list has loaded, the page shows its frame
  // with placeholders instead (Not in Figma).
  if (!jobsLoading && !jobsQuery.isError && jobs.length === 0) {
    return (
      <div className="relative flex min-h-0 flex-1 flex-col">
        <header className="flex h-[44px] shrink-0 items-center border-b-[0.5px] border-border-transparent-medium">
          <h1 className="pl-[18px] text-body-xs leading-19_2 text-text-primary">Jobs</h1>
        </header>
        <div className="flex flex-1 flex-col items-center justify-center gap-[32px] pb-[140px]">
          <FirstJobArt />
          <div className="flex w-[273px] flex-col items-center gap-[24px] text-center">
            <div className="flex flex-col gap-[12px]">
              <p className="-my-[5px] text-body-m leading-21 font-semibold text-text-primary">
                Create your first job
              </p>
              <p className="-my-[5px] text-body-xs leading-19_2 text-text-secondary">
                Post a role, track candidates, and onboard them
              </p>
            </div>
            <div className="flex flex-col items-center gap-[10px]">
              <Button
                variant="primary"
                accent="blue"
                size="sm"
                iconSuffix={<DashboardIcon name="plus-solid" size={14} />}
                onClick={() => router.push('/dashboard/jobs/new')}
              >
                Create a new job
              </Button>
              {/* Drawn in the design with no flow behind it yet, so only
                  staging shows it, as with the sidebar's unbuilt pages. */}
              {SHOW_UNBUILT_NAV ? (
                <Button
                  variant="tertiary"
                  accent="blue"
                  size="sm"
                  iconSuffix={<DashboardIcon name="sparkles-solid" size={14} />}
                >
                  Create with AI
                </Button>
              ) : null}
            </div>
          </div>
        </div>
        <TextButton
          size="sm"
          href="/dashboard/help"
          className="absolute bottom-[29px] left-1/2 -translate-x-1/2"
          iconRight={<DashboardIcon name="arrow-top-right-on-square-solid" size={10} />}
        >
          Learn How to create job on OpenHR
        </TextButton>
        <JobToast toast={controller.toast} onDismiss={controller.dismissToast} />
      </div>
    )
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <header className="flex h-[44px] shrink-0 items-center justify-between border-b-[0.5px] border-border-transparent-medium">
        <h1 className="pl-[18px] text-body-xs leading-19_2 text-text-primary">Jobs</h1>
        <div className="flex items-center p-[10px]">
          <Button
            variant="primary"
            accent="blue"
            size="sm"
            iconPrefix={<DashboardIcon name="plus-solid" size={14} />}
            onClick={() => setStarting('choice')}
          >
            Create a new job
          </Button>
        </div>
      </header>

      <Tabs
        aria-label="Job listings"
        tabs={tabs}
        value={tab}
        onValueChange={setTab}
        leading={
          <span className="inline-flex p-[10px] text-text-primary">
            <DashboardIcon
              name={view === 'list' ? 'list-bullet-outline' : 'view-columns-outline'}
              size={11}
            />
          </span>
        }
        trailing={
          <>
            {/* Figma Tab/Tab: 12px wrapped Text Buttons, never underlined. */}
            <TextButton
              size="sm"
              wrapped
              underline="never"
              iconLeft={<DashboardIcon name="funnel-outline" size={11} />}
              iconLeftSize={11}
              aria-haspopup="menu"
              aria-expanded={
                filterPopover?.type === 'filter-menu' && filterPopover.align === 'right'
              }
              // Job filters and sorts do not apply to templates.
              disabled={tab === 'templates'}
              onClick={(event) =>
                setFilterPopover({
                  type: 'filter-menu',
                  align: 'right',
                  anchor: toAnchor(event.currentTarget.getBoundingClientRect()),
                })
              }
            >
              Filter
            </TextButton>
            <TextButton
              size="sm"
              wrapped
              underline="never"
              iconLeft={<DashboardIcon name="bars-arrow-up-solid" size={10} />}
              aria-haspopup="menu"
              aria-expanded={filterPopover?.type === 'sort-menu'}
              // Job filters and sorts do not apply to templates.
              disabled={tab === 'templates'}
              onClick={(event) =>
                setFilterPopover({
                  type: 'sort-menu',
                  anchor: toAnchor(event.currentTarget.getBoundingClientRect()),
                })
              }
            >
              Sort
            </TextButton>
            {/* The label names the view you would switch to. */}
            <TextButton
              size="sm"
              wrapped
              underline="never"
              iconLeft={
                <DashboardIcon
                  name={view === 'list' ? 'view-columns-outline' : 'list-bullet-outline'}
                  size={11}
                />
              }
              iconLeftSize={11}
              onClick={() => setView(view === 'list' ? 'board' : 'list')}
            >
              {view === 'list' ? 'Grid view' : 'List view'}
            </TextButton>
          </>
        }
      />

      {/* 12px of padding either side, plus the 8px gap to the list below.
          Not in Figma: on the grid the filter row sits beside the search, so the
          board starts higher (the user's call, 1 Jan). */}
      <div
        className={`flex shrink-0 gap-[16px] px-[16px] pt-[12px] pb-[20px] ${
          view === 'board' ? 'flex-row items-center' : 'flex-col'
        }`}
      >
        <div className="w-[240px] shrink-0">
          <TextInput
            size="md"
            showLabel={false}
            aria-label="Search jobs"
            placeholder={tab === 'templates' ? 'Search templates' : 'Search'}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            showPrefixIcon
            // Placeholder grey in the design, not the input's default icon colour.
            prefixIcon={
              <span className="inline-flex text-text-input-placeholder">
                <DashboardIcon name="magnifying-glass-outline" size={14} />
              </span>
            }
          />
        </div>
        {tab === 'templates' ? null : (
          <div className="min-w-0 flex-1">
            <FilterBar
              jobs={tabJobs}
              filters={filters}
              sort={sort}
              onFiltersChange={setFilters}
              onSortChange={setSort}
              onOpen={setFilterPopover}
              popover={filterPopover}
            />
          </div>
        )}
      </div>

      {tab === 'templates' ? (
        <TemplatesPanel view={view} search={search} />
      ) : jobsLoading || jobsQuery.isError ? (
        <JobsLoading view={view} label="Loading jobs" />
      ) : groups.length === 0 ? (
        narrowed ? (
          <NoMatches
            noun="job"
            hidden={tabJobs.length - shownCount}
            onClear={() => {
              setSearch('')
              setFilters([])
            }}
          />
        ) : (
          <div className="flex flex-1 items-center justify-center">
            <p className="text-body-s leading-19_5 font-medium text-text-tertiary">
              Nothing here yet
            </p>
          </div>
        )
      ) : view === 'list' ? (
        <div className="min-h-0 flex-1 overflow-auto overscroll-none scroll-pt-[32px] scroll-pl-[279px] max-sm:scroll-pl-[198px]">
          <JobsTable
            groups={groups}
            selectedIds={selectedIds}
            menuJobId={rowMenu?.jobId ?? null}
            onSelect={selectJob}
            onOpenMenu={(jobId, rect, atPoint = false) =>
              setRowMenu({ jobId, anchor: toAnchor(rect), atPoint })
            }
            onOpenJob={openJob}
            people={people}
            onAddManager={controller.addManager}
            onRemoveManager={controller.removeManager}
            onInvite={(jobId) => controller.openInvite([jobId])}
            // A drop asks as the Change status menu does (the user's call, 20 Dec).
            onMoveJobs={changeStatus}
          />
        </div>
      ) : (
        <JobsBoard
          groups={groups}
          selectedIds={selectedIds}
          menuStatus={columnMenu?.status ?? null}
          onSelect={selectJob}
          onOpen={openJob}
          // A drop asks as the Change status menu does (the user's call, 20 Dec).
          onMoveJob={(jobId, status) => changeStatus([jobId], status)}
          onOpenColumnMenu={(status, rect) => setColumnMenu({ status, anchor: toAnchor(rect) })}
          // The list's job menu, opened at the pointer.
          menuJobId={rowMenu?.jobId ?? null}
          managing={{
            people,
            onAdd: controller.addManager,
            onRemove: controller.removeManager,
            onInvite: (jobId) => controller.openInvite([jobId]),
          }}
          onOpenJobMenu={(jobId, point) =>
            setRowMenu({ jobId, anchor: toAnchor(point), atPoint: true })
          }
        />
      )}

      {selectedJobs.length > 0 ? (
        <SelectionToolbar
          count={selectedJobs.length}
          statusOptions={statusTargets(selectedJobs)}
          onlyDrafts={allDrafts(selectedJobs)}
          showClosingDate={canChangeClosingDate(permissions, selectedJobs)}
          onChangeStatus={(status) => changeStatus(selectedJobIds, status)}
          onChangeClosingDate={() =>
            controller.openDialog({ type: 'closing-date', jobIds: selectedJobIds })
          }
          onAssign={() => controller.openDialog({ type: 'assign', jobIds: selectedJobIds })}
          onDuplicate={() => controller.duplicate(selectedJobIds)}
          onCopyLinks={() => void controller.copyLinks(selectedJobIds)}
          onExport={() => controller.openDialog({ type: 'export', jobIds: selectedJobIds })}
          onDelete={() => controller.openDialog({ type: 'delete', jobIds: selectedJobIds })}
          onClear={clearSelection}
        />
      ) : null}

      <FilterPopovers
        popover={filterPopover}
        jobs={tabJobs}
        filters={filters}
        sort={sort}
        onFiltersChange={setFilters}
        onSortChange={setSort}
        onClose={() => setFilterPopover(null)}
      />

      <JobToast toast={controller.toast} onDismiss={controller.dismissToast} />

      {rowMenu && menuJob ? (
        <JobRowMenu
          job={menuJob}
          anchor={rowMenu.anchor}
          atPoint={rowMenu.atPoint}
          canChangeClosingDate={canChangeClosingDate(permissions, [menuJob])}
          onAction={(action) => handleRowAction(menuJob, action)}
          onChangeStatus={(status) => changeStatus([menuJob.id], status)}
          onClose={() => setRowMenu(null)}
        />
      ) : null}

      {columnMenu ? (
        <ColumnMenu
          label={`${JOB_STATUS_META[columnMenu.status].label} column actions`}
          anchor={columnMenu.anchor}
          onSelectAll={() => {
            const columnIds = groups.find((group) => group.status === columnMenu.status)?.jobs
            setSelectedIds(
              (previous) => new Set([...previous, ...(columnIds ?? []).map((j) => j.id)]),
            )
          }}
          onExport={() => {
            const columnIds = groups.find((group) => group.status === columnMenu.status)?.jobs
            controller.openDialog({ type: 'export', jobIds: (columnIds ?? []).map((j) => j.id) })
          }}
          onClose={() => setColumnMenu(null)}
        />
      ) : null}

      {starting === 'choice' ? (
        <StartJobModal
          onClose={() => setStarting(null)}
          onContinue={(choice) => {
            if (choice === 'template') setStarting('template')
            else router.push('/dashboard/jobs/new')
          }}
        />
      ) : null}
      {starting === 'template' ? (
        <ChooseTemplateModal
          templates={templates}
          onBack={() => setStarting('choice')}
          onOpenTemplates={() => {
            setStarting(null)
            setTab('templates')
          }}
          onClose={() => setStarting(null)}
          onContinue={(id) => router.push(`/dashboard/jobs/new?template=${toShortId(id)}`)}
        />
      ) : null}

      {dialog?.type === 'status' ? (
        <StatusConfirmModal
          status={dialog.status}
          onConfirm={controller.confirmDialog.status}
          onClose={controller.closeDialog}
        />
      ) : null}
      {dialog?.type === 'delete' ? (
        <DeleteJobsModal
          applicantCount={dialogJobs.reduce((total, job) => total + job.totalApplicants, 0)}
          showRetentionNotice={
            deletesApplicants && (usApplicants.data === true || usApplicants.isError)
          }
          onConfirm={controller.confirmDialog.delete}
          onClose={controller.closeDialog}
        />
      ) : null}
      {dialog?.type === 'closing-date' ? (
        <ClosingDateModal
          onSave={controller.confirmDialog.closingDate}
          onClose={controller.closeDialog}
        />
      ) : null}
      {dialog?.type === 'assign' ? (
        <AssignJobsModal
          me={currentUser}
          people={people}
          // Pre-select the current managers only when every job agrees on them.
          current={
            dialogJobs.every(
              (job) =>
                job.managers.map((m) => m.name).join() ===
                dialogJobs[0]?.managers.map((m) => m.name).join(),
            )
              ? (dialogJobs[0]?.managers ?? [])
              : []
          }
          onSave={controller.confirmDialog.assign}
          onInvite={() => controller.openInvite(dialog.jobIds)}
          hidden={controller.inviting}
          onClose={controller.closeDialog}
        />
      ) : null}
      {controller.inviting ? (
        <InviteModal
          title="Invite a new team member"
          person={null}
          sending={controller.sendingInvite}
          onSend={(emails, level) => void controller.sendInvite(emails, level, people)}
          onClose={controller.closeInvite}
        />
      ) : null}
      {dialog?.type === 'export' ? (
        <ExportJobsModal
          selectedCount={dialog.jobIds.length}
          single={dialog.single}
          onExport={controller.confirmDialog.export}
          onClose={controller.closeDialog}
        />
      ) : null}
    </div>
  )
}

/** `useSearchParams` needs a Suspense boundary to keep the route statically renderable. */
function JobsRoute() {
  return (
    <Suspense fallback={null}>
      <JobsPage />
    </Suspense>
  )
}

export default JobsRoute
