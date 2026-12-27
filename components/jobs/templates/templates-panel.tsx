'use client'

import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useCallback, useMemo, useRef, useState } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { clampLeft, toAnchor } from '@/components/jobs/floating'
import { ColumnMenu, FloatingMenu, MenuRow } from '@/components/jobs/job-menus'
import { JobToast } from '@/components/jobs/job-toast'
import { JobsLoading } from '@/components/jobs/jobs-loading'
import { SelectionToolbar } from '@/components/jobs/selection-toolbar'
import { Button, Modal, ModalActions, RadioButton, TextInput } from '@/components/ui'
import { FloatingInputSection } from '@/components/ui/floating-input'
import { apiMessage } from '@/lib/jobs/api'
import {
  exportTemplates,
  groupTemplates,
  pinAction,
  searchTemplates,
  sortTemplates,
} from '@/lib/jobs/templates'
import { useJobTemplates } from '@/lib/queries'
import { queryKeys } from '@/lib/query-keys'
import { requests } from '@/lib/requests'
import { nextSelection } from '@/lib/selection'
import { toShortId } from '@/lib/short-id'

import { TemplatesBoard } from './templates-board'
import { TEMPLATE_GROUP_META, TemplatesTable } from './templates-table'

import type { AnchorRect } from '@/components/jobs/floating'
import type { JobToastState } from '@/components/jobs/job-toast'
import type { JobTemplate, TemplateGroupKey, TemplatePlacement } from '@/lib/jobs/templates'

/**
 * The Templates tab of the jobs page: list and grid of job templates with
 * their single and bulk actions. Figma: "Job Template and secondary action"
 * (8928:518336).
 */

interface TemplatesPanelProps {
  view: 'list' | 'board'
  search: string
}

type TemplateDialog =
  | { type: 'delete'; ids: string[] }
  | { type: 'rename'; id: string }
  | { type: 'export'; ids: string[] }

const bodyText = '-my-[5px] text-body-s leading-19_5 font-medium text-text-secondary'

function download(filename: string, contents: string, mimeType: string) {
  const url = URL.createObjectURL(new Blob([contents], { type: mimeType }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function RenameModal({
  template,
  onSave,
  onClose,
}: {
  template: JobTemplate
  onSave: (title: string) => void
  onClose: () => void
}) {
  const [title, setTitle] = useState(template.title)
  const trimmed = title.trim()
  return (
    <Modal
      open
      title="Rename Template"
      icon={<DashboardIcon name="pencil-square-solid" size={14} />}
      onClose={onClose}
    >
      <div className="flex flex-col gap-[28px]">
        <TextInput label="Old Name" value={template.title} readOnly disabled />
        <TextInput
          label="Enter new name"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </div>
      <ModalActions>
        <Button variant="primary" accent="default" size="md" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="primary"
          accent="blue"
          size="md"
          disabled={!trimmed || trimmed === template.title}
          onClick={() => onSave(trimmed)}
        >
          Save changes
        </Button>
      </ModalActions>
    </Modal>
  )
}

function ExportTemplatesModal({
  selectedCount,
  onExport,
  onClose,
}: {
  selectedCount: number
  onExport: (scope: 'all' | 'selected', format: 'csv' | 'json') => void
  onClose: () => void
}) {
  const [scope, setScope] = useState<'all' | 'selected'>(selectedCount > 0 ? 'selected' : 'all')
  const [format, setFormat] = useState<'csv' | 'json'>('csv')
  // Trimmed to the 9px cap height, like the design's labels.
  const groupLabel =
    'mb-[10px] flex h-[9px] items-center px-[4px] text-body-s leading-none text-text-primary'
  return (
    <Modal
      open
      title="Export Template"
      icon={<DashboardIcon name="arrow-up-tray-solid" size={14} />}
      onClose={onClose}
    >
      <fieldset className="flex flex-col gap-[10px]">
        <legend className={groupLabel}>Selection:</legend>
        <RadioButton
          name="template-export-scope"
          label="All templates"
          checked={scope === 'all'}
          onChange={() => setScope('all')}
        />
        {selectedCount > 0 ? (
          <RadioButton
            name="template-export-scope"
            label={`Selected (${selectedCount})`}
            checked={scope === 'selected'}
            onChange={() => setScope('selected')}
          />
        ) : null}
      </fieldset>
      <fieldset className="flex flex-col gap-[10px]">
        <legend className={groupLabel}>As:</legend>
        <RadioButton
          name="template-export-format"
          label="CSV for Excel, Numbers, or spreadsheets"
          checked={format === 'csv'}
          onChange={() => setFormat('csv')}
        />
        <RadioButton
          name="template-export-format"
          label="JSON"
          checked={format === 'json'}
          onChange={() => setFormat('json')}
        />
      </fieldset>
      <ModalActions>
        <Button variant="primary" accent="default" size="md" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" accent="blue" size="md" onClick={() => onExport(scope, format)}>
          Export
        </Button>
      </ModalActions>
    </Modal>
  )
}

function TemplatesPanel({ view, search }: TemplatesPanelProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const templatesQuery = useJobTemplates()
  const templates = useMemo(() => templatesQuery.data ?? [], [templatesQuery.data])

  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set())
  const [menu, setMenu] = useState<{ id: string; anchor: AnchorRect; atPoint?: boolean } | null>(
    null,
  )
  const [columnMenu, setColumnMenu] = useState<{
    key: TemplateGroupKey
    anchor: AnchorRect
  } | null>(null)
  const [dialog, setDialog] = useState<TemplateDialog | null>(null)
  const [toast, setToast] = useState<JobToastState | null>(null)
  // Copies made in this visit, kept under their originals.
  const [placements, setPlacements] = useState<TemplatePlacement[]>([])
  const toastId = useRef(0)
  const lastSelectedId = useRef<string | null>(null)

  const groups = useMemo(
    () =>
      groupTemplates(searchTemplates(sortTemplates(templates, 'recentlyUsed'), search), placements),
    [templates, search, placements],
  )
  const visibleIds = useMemo(() => groups.flatMap((g) => g.templates.map((t) => t.id)), [groups])
  const selected = templates.filter((template) => selectedIds.has(template.id))
  const selectedList = selected.map((template) => template.id)

  const show = useCallback((next: Omit<JobToastState, 'id'>) => {
    toastId.current += 1
    setToast({ id: toastId.current, ...next })
  }, [])

  const reload = useCallback(
    () => queryClient.invalidateQueries({ queryKey: queryKeys.jobTemplates }),
    [queryClient],
  )

  /**
   * Runs one API call per template, reloads the list, and says how it went:
   * `done` when they all worked, and for any that did not, the API's reason.
   * Answers with the ids that worked.
   */
  async function run(
    ids: string[],
    call: (id: string) => Promise<unknown>,
    done: (count: number) => string,
    failed: (count: number) => string,
    /** Takes back the ones that worked: an Undo in the toast. */
    undo?: (ids: string[]) => void,
  ) {
    const results = await Promise.allSettled(ids.map(call))
    await reload()
    const failures = results.flatMap((result) => (result.status === 'rejected' ? [result] : []))
    const worked = ids.filter((_, index) => results[index]?.status === 'fulfilled')
    const onUndo = undo && worked.length > 0 ? () => undo(worked) : undefined
    if (failures.length > 0) {
      show({
        kind: 'error',
        message: failed(failures.length),
        detail: apiMessage(failures[0]?.reason),
        onUndo,
      })
    } else if (results.length > 0) {
      show({ kind: 'done', message: done(results.length), onUndo })
    }
    return worked
  }

  const couldNot = (count: number) =>
    `${count} ${count === 1 ? 'template' : 'templates'} could not be changed`

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set())
    lastSelectedId.current = null
  }, [])

  function select(id: string, { range }: { range: boolean }) {
    // Read the anchor now: the updater below can run after it moves to `id`,
    // which made a Shift-click tick only the row clicked.
    const anchor = lastSelectedId.current
    setSelectedIds((previous) => nextSelection(visibleIds, previous, anchor, id, range))
    lastSelectedId.current = id
  }

  const editUrl = (id: string) => `/dashboard/jobs/new?template=${toShortId(id)}&mode=edit`
  const openTemplate = (id: string) => router.push(editUrl(id))

  // Figma's toasts: "Template Pinned" / "Templates pinned" (8928:543913,
  // 8928:569595), "Templates Unpinned" (8928:571675).
  function setPinned(ids: string[], pinned: boolean, undoable = true) {
    const changing = undoable
      ? ids.filter((id) => templates.find((t) => t.id === id)?.pinned !== pinned)
      : ids
    if (changing.length === 0) return
    void run(
      changing,
      (id) => requests.updateTemplate(id, { pinned }),
      (count) =>
        pinned
          ? count > 1
            ? 'Templates pinned'
            : 'Template Pinned'
          : count > 1
            ? 'Templates Unpinned'
            : 'Template Unpinned',
      couldNot,
      // Not in Figma: Undo, as every move has (the user's call, 26 Dec). By
      // then `templates` here is the old list, so they are changed as told.
      undoable ? (worked) => setPinned(worked, !pinned, false) : undefined,
    )
  }

  /**
   * The API names each copy "<name> (copy)". The copies show under the last
   * of their originals in the list, in the originals' order, as Figma's
   * frames have them (8928:542888, 8928:570848).
   */
  async function duplicate(ids: string[]) {
    const before = new Set(templates.map((t) => t.id))
    const order = ids.slice().sort((a, b) => visibleIds.indexOf(a) - visibleIds.indexOf(b))
    const worked = await run(
      order,
      (id) => requests.duplicateTemplate(id),
      (count) => (count > 1 ? 'Templates duplicated' : 'Template Duplicated'),
      couldNot,
    )
    const now = queryClient.getQueryData<JobTemplate[]>(queryKeys.jobTemplates) ?? []
    const fresh = now.filter((t) => !before.has(t.id))
    const copies: string[] = []
    for (const id of worked) {
      const source = templates.find((t) => t.id === id)
      const copy = fresh.find(
        (t) => !copies.includes(t.id) && source && t.title.startsWith(source.title),
      )
      if (copy) copies.push(copy.id)
    }
    const after = worked.at(-1)
    if (after && copies.length > 0)
      setPlacements((previous) => [...previous, { after, ids: copies }])
  }

  /**
   * Deletes what the API allows. A template someone else made is refused:
   * Figma's warning toast says so, and the refused ones stay selected
   * (8941:575583).
   */
  async function confirmDelete(ids: string[]) {
    setDialog(null)
    const results = await Promise.allSettled(ids.map((id) => requests.deleteTemplate(id)))
    await reload()
    const deleted = new Set(ids.filter((_, index) => results[index]?.status === 'fulfilled'))
    const failures = results.flatMap((result) => (result.status === 'rejected' ? [result] : []))
    setSelectedIds((previous) => new Set([...previous].filter((id) => !deleted.has(id))))
    if (failures.length > 0) {
      const refused = failures.every(
        (failure) =>
          (failure.reason as { response?: { status?: number } })?.response?.status === 403,
      )
      const count = failures.length
      show({
        kind: refused ? 'warning' : 'error',
        message: `${count} ${count === 1 ? 'template' : 'templates'} can't be deleted`,
        detail: refused
          ? 'You can only delete templates you created.'
          : apiMessage(failures[0]?.reason),
      })
    } else {
      show({ kind: 'done', message: deleted.size > 1 ? 'Templates deleted' : 'Template deleted' })
    }
  }

  function exportChosen(chosen: JobTemplate[], format: 'csv' | 'json') {
    if (format === 'csv') {
      download('job-templates.csv', exportTemplates(chosen, 'csv'), 'text/csv;charset=utf-8')
      show({ kind: 'done', message: 'Selection exported' })
      return
    }
    // JSON is the API's own export: each template whole, with its setup.
    // Figma: "Exporting selection" until it's ready (8928:553991).
    show({ kind: 'progress', message: 'Exporting selection' })
    void Promise.all(chosen.map((template) => requests.exportTemplate(template.id))).then(
      (files) => {
        download('job-templates.json', JSON.stringify(files, null, 2), 'application/json')
        show({ kind: 'done', message: 'Selection exported' })
      },
      (error: unknown) =>
        show({ kind: 'error', message: 'Export failed', detail: apiMessage(error) }),
    )
  }

  if (templatesQuery.isPending) {
    return <JobsLoading view={view} label="Loading templates" columns={2} />
  }

  if (groups.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <p className="text-body-s leading-19_5 font-medium text-text-tertiary">
          {search.trim() ? 'No template matching your search' : 'No templates yet'}
        </p>
      </div>
    )
  }

  const menuTemplate = menu ? templates.find((t) => t.id === menu.id) : undefined
  // Opened on a row that is part of a multi-selection, the menu acts on the
  // whole selection, as dragging does, and drops the one-template actions
  // (Use, Edit, Rename). Not in Figma: the user's call (22 Dec).
  const menuIds =
    menu && selectedIds.has(menu.id) && selectedIds.size > 1 ? selectedList : menu ? [menu.id] : []
  const menuIsBulk = menuIds.length > 1
  const menuPin = menuIsBulk
    ? pinAction(selected)
    : menuTemplate
      ? menuTemplate.pinned
        ? 'unpin'
        : 'pin'
      : null
  // Like the selection bar, a bulk Pin, Unpin or Duplicate ends the selection.
  const endBulk = () => {
    if (menuIsBulk) clearSelection()
  }
  const renameTemplate =
    dialog?.type === 'rename' ? templates.find((t) => t.id === dialog.id) : undefined
  const openMenu = (id: string, anchor: DOMRect, atPoint?: boolean) =>
    setMenu({ id, anchor: toAnchor(anchor), atPoint })
  // A drop pins or unpins; a toolbar action ends the selection afterwards.
  const move = (ids: string[], pinned: boolean) => {
    setPinned(ids, pinned)
    if (ids.length > 1) clearSelection()
  }

  return (
    <>
      {view === 'list' ? (
        <div className="min-h-0 flex-1 overflow-auto overscroll-none scroll-pt-[32px] scroll-pl-[279px] max-sm:scroll-pl-[198px]">
          <TemplatesTable
            groups={groups}
            selectedIds={selectedIds}
            menuTemplateId={menu?.id ?? null}
            onSelect={select}
            onOpenMenu={openMenu}
            onOpen={openTemplate}
            onMove={move}
          />
        </div>
      ) : (
        <TemplatesBoard
          groups={groups}
          selectedIds={selectedIds}
          menuColumn={columnMenu?.key ?? null}
          menuTemplateId={menu?.id ?? null}
          onSelect={select}
          onOpen={openTemplate}
          onOpenMenu={openMenu}
          onOpenColumnMenu={(key, rect) => setColumnMenu({ key, anchor: toAnchor(rect) })}
          onMove={(id, pinned) =>
            move(selectedIds.has(id) && selectedIds.size > 1 ? selectedList : [id], pinned)
          }
        />
      )}

      {selected.length > 0 ? (
        // Figma's Template Multi Actions (8928:567794): after Pin, Unpin or
        // Duplicate the selection ends (8928:569595, 8928:571675, 8928:570848).
        <SelectionToolbar
          kind="templates"
          count={selected.length}
          pin={pinAction(selected)}
          onPin={() => {
            setPinned(selectedList, pinAction(selected) === 'pin')
            clearSelection()
          }}
          onDuplicate={() => {
            void duplicate(selectedList)
            clearSelection()
          }}
          onDelete={() => setDialog({ type: 'delete', ids: selectedList })}
          onClear={clearSelection}
        />
      ) : null}

      {menu && menuTemplate ? (
        <FloatingMenu
          label={
            menuIsBulk
              ? `Actions for ${menuIds.length} templates`
              : `Actions for ${menuTemplate.title}`
          }
          anchor={menu.anchor}
          onClose={() => setMenu(null)}
          // From the ··· button it opens to the left of it, top-aligned; from a
          // right-click, at the pointer. Either way it stays in the window.
          place={({ width, height }) => ({
            left: menu.atPoint
              ? clampLeft(menu.anchor.left, width)
              : clampLeft(menu.anchor.left - width - 3, width),
            top: Math.max(8, Math.min(menu.anchor.top, window.innerHeight - height - 6)),
          })}
          width={190}
        >
          <FloatingInputSection>
            {menuIsBulk ? null : (
              <>
                <MenuRow
                  icon="arrow-right-solid"
                  label="Use"
                  onClick={() => {
                    setMenu(null)
                    router.push(`/dashboard/jobs/new?template=${toShortId(menuTemplate.id)}`)
                  }}
                />
                <MenuRow
                  icon="pencil-square-solid"
                  label="Edit"
                  onClick={() => {
                    setMenu(null)
                    openTemplate(menuTemplate.id)
                  }}
                />
                {/* Renaming, like deleting, is for the template's creator. */}
                {menuTemplate.ownedByMe ? (
                  <MenuRow
                    icon="pencil-edit-solid"
                    label="Rename"
                    onClick={() => {
                      setMenu(null)
                      setDialog({ type: 'rename', id: menuTemplate.id })
                    }}
                  />
                ) : null}
              </>
            )}
            <MenuRow
              icon="document-duplicate-solid"
              label="Duplicate"
              onClick={() => {
                setMenu(null)
                void duplicate(menuIds)
                endBulk()
              }}
            />
            {/* A mixed selection has no single Pin or Unpin, as on the selection bar. */}
            {menuPin ? (
              <MenuRow
                icon={menuPin === 'unpin' ? 'unpin-solid' : 'pin-solid'}
                label={menuPin === 'unpin' ? 'Unpin' : 'Pin'}
                onClick={() => {
                  setMenu(null)
                  setPinned(menuIds, menuPin === 'pin')
                  endBulk()
                }}
              />
            ) : null}
            <MenuRow
              icon="arrow-up-tray-solid"
              label="Export"
              onClick={() => {
                setMenu(null)
                setDialog({ type: 'export', ids: menuIds })
              }}
            />
          </FloatingInputSection>
          <FloatingInputSection>
            <MenuRow
              icon="trash-solid"
              label="Delete"
              danger
              onClick={() => {
                setMenu(null)
                setDialog({ type: 'delete', ids: menuIds })
              }}
            />
          </FloatingInputSection>
        </FloatingMenu>
      ) : null}

      {columnMenu ? (
        <ColumnMenu
          label={`${TEMPLATE_GROUP_META[columnMenu.key].label} column actions`}
          anchor={columnMenu.anchor}
          onSelectAll={() => {
            const ids = groups.find((g) => g.key === columnMenu.key)?.templates.map((t) => t.id)
            setSelectedIds((previous) => new Set([...previous, ...(ids ?? [])]))
          }}
          onExport={() => {
            const ids = groups.find((g) => g.key === columnMenu.key)?.templates.map((t) => t.id)
            setDialog({ type: 'export', ids: ids ?? [] })
          }}
          onClose={() => setColumnMenu(null)}
        />
      ) : null}

      {dialog?.type === 'delete' ? (
        <Modal
          open
          title="Delete selection"
          titleAccent="red"
          icon={<DashboardIcon name="trash-solid" size={14} />}
          onClose={() => setDialog(null)}
        >
          <p className={bodyText}>Are you sure you want to delete this template?</p>
          <ModalActions>
            <Button variant="primary" accent="default" size="md" onClick={() => setDialog(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              accent="red"
              size="md"
              onClick={() => void confirmDelete(dialog.ids)}
            >
              Delete
            </Button>
          </ModalActions>
        </Modal>
      ) : null}

      {renameTemplate ? (
        <RenameModal
          template={renameTemplate}
          onClose={() => setDialog(null)}
          onSave={(title) => {
            setDialog(null)
            // A name another template already has is refused by the API.
            void run(
              [renameTemplate.id],
              (id) => requests.updateTemplate(id, { name: title }),
              () => 'Changes saved',
              couldNot,
            )
          }}
        />
      ) : null}

      {dialog?.type === 'export' ? (
        <ExportTemplatesModal
          selectedCount={dialog.ids.length}
          onClose={() => setDialog(null)}
          onExport={(scope, format) => {
            setDialog(null)
            exportChosen(
              scope === 'all' ? templates : templates.filter((t) => dialog.ids.includes(t.id)),
              format,
            )
          }}
        />
      ) : null}

      <JobToast toast={toast} onDismiss={() => setToast(null)} />
    </>
  )
}

export { TemplatesPanel }
