'use client'

import { useEffect, useEffectEvent, useState, type ReactElement } from 'react'

import { useAnchor } from '@/components/applications/events/pickers'
import { TAG_UI_COLOR, TagPill } from '@/components/applications/tag-pill'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, underOrOver } from '@/components/jobs/floating'
import { ListItemDefault, ListItemMultiSelect, TextButton } from '@/components/ui'
import {
  FloatingInput,
  FloatingInputSearch,
  FloatingInputSection,
} from '@/components/ui/floating-input'

import type { Tag } from '@/lib/applications/pipeline'

/** The candidates' Filter menu width. */
const MENU_WIDTH = 220

interface TagPickerProps {
  /** Every tag there is to pick from. */
  tags: ReadonlyArray<Tag>
  /** The tags that are on, shown as pills in this order. */
  applied: ReadonlyArray<Tag>
  /** Called with a tag and whether it's now on. Left out, the pills only show. */
  onToggle?: (tag: Tag, on: boolean) => void
  /**
   * Makes a new tag from the text searched for; `created` clears the search.
   * Left out, the menu has no Create row.
   */
  onCreate?: (name: string, created: () => void) => void
  /** The menu opened or closed. */
  onOpenChange?: (open: boolean) => void
  /** A new tag is being made: the Create row waits. */
  creating?: boolean
  /** The tags are still loading. */
  loading?: boolean
}

interface TagMenuProps extends Omit<TagPickerProps, 'applied' | 'onToggle' | 'onOpenChange'> {
  appliedIds: ReadonlyArray<string>
  onToggle: (tag: Tag, on: boolean) => void
}

/** The list: a search, the tags with a tick, and Create for a name that isn't there. */
function TagMenu({
  tags,
  appliedIds,
  onToggle,
  onCreate,
  creating = false,
  loading = false,
}: TagMenuProps): ReactElement {
  const [query, setQuery] = useState('')
  const name = query.trim()
  const term = name.toLowerCase()
  const shown = tags.filter((tag) => tag.name.toLowerCase().includes(term))
  const canMake =
    onCreate && name && !loading && !tags.some((tag) => tag.name.trim().toLowerCase() === term)
  return (
    <FloatingInput
      width={MENU_WIDTH}
      maxHeight={304}
      search={
        <FloatingInputSearch
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={onCreate ? 'Search or create…' : 'Search…'}
          aria-label="Search tags"
        />
      }
      listProps={{ 'aria-label': 'Tags', 'aria-multiselectable': true }}
    >
      <FloatingInputSection>
        {shown.map((tag) => (
          <ListItemMultiSelect
            key={tag.id}
            type="tag"
            tagLabel={tag.name}
            tagColor={TAG_UI_COLOR[tag.color]}
            tagRemovable={false}
            selected={appliedIds.includes(tag.id)}
            onChange={(on) => onToggle(tag, on)}
          />
        ))}
        {canMake ? (
          <ListItemDefault
            mainText={`Create “${name}”`}
            icon={<DashboardIcon name="plus-outline" size={14} />}
            disabled={creating}
            onClick={() => onCreate(name, () => setQuery(''))}
          />
        ) : shown.length === 0 ? (
          <ListItemDefault
            withIcon={false}
            mainText={loading ? 'Loading…' : name ? 'No matches' : 'No tags yet'}
            disabled
          />
        ) : null}
      </FloatingInputSection>
    </FloatingInput>
  )
}

/**
 * Tags as pills, and a menu to add, remove or make one. Not in Figma, which
 * has no tag menu: it is the candidates' Filter menu's tag list, from the same
 * parts. The menu is pinned to the window (`Floating`), so nothing on the page
 * covers or clips it.
 */
function TagPicker({ applied, onToggle, onOpenChange, ...menu }: TagPickerProps): ReactElement {
  const { button, anchor, toggle, close } = useAnchor<HTMLButtonElement>()
  const open = anchor !== null
  const openChanged = useEffectEvent((now: boolean) => onOpenChange?.(now))
  useEffect(() => openChanged(open), [open])
  return (
    <div className="flex flex-wrap items-center gap-[6px]">
      {applied.map((tag) => (
        <TagPill
          key={tag.id}
          tag={tag}
          size="sm"
          onRemove={onToggle ? () => onToggle(tag, false) : undefined}
        />
      ))}
      {onToggle ? (
        <TextButton
          ref={button}
          size="sm"
          underline="never"
          wrapped
          aria-haspopup="listbox"
          aria-expanded={open}
          iconLeft={<DashboardIcon name="tag-solid" size={10} />}
          onClick={toggle}
        >
          {applied.length === 0 ? 'Add tag' : 'Edit'}
        </TextButton>
      ) : null}
      {anchor && onToggle ? (
        <Floating
          anchor={anchor}
          place={(size) => underOrOver(anchor, size)}
          onClose={close}
          focusFirstItem={false}
          inside={[button]}
          returnFocus={() => button.current}
        >
          <TagMenu {...menu} appliedIds={applied.map((tag) => tag.id)} onToggle={onToggle} />
        </Floating>
      ) : null}
    </div>
  )
}

export { TagPicker }
export type { TagPickerProps }
