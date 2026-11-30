'use client'

import { Fragment, useState } from 'react'

import { Avatar, AvatarStack } from '@/components/ui/avatar'
import { FilterLogic, FilterSelection, FilteringItem } from '@/components/ui/filter'
import { FILTER_MENU } from '@/components/ui/filter/filter.figma'
import {
  FloatingInput,
  FloatingInputSearch,
  FloatingInputSection,
} from '@/components/ui/floating-input'
import { MaskIcon } from '@/components/ui/icons/mask-icon'
import { ListItemDefault, ListItemMultiSelect } from '@/components/ui/list'

import type { AvatarColour } from '@/components/ui/avatar/avatar.figma'

// Figma's "Created by" filter (Job creation, 8440:567155): the people, three
// photos and three initials, as Figma draws them.
const PEOPLE: { name: string; src?: string; colour?: AvatarColour }[] = [
  { name: 'Alice', src: '/dashboard/avatars/alice.png' },
  { name: 'Dylan', src: '/dashboard/avatars/dylan.png' },
  { name: 'Samantha', src: '/dashboard/avatars/samantha.png' },
  { name: 'Jasper', colour: 'green' },
  { name: 'Maya', colour: 'aqua' },
  { name: 'Liam', colour: 'fuchsia' },
]

function face(person: (typeof PEOPLE)[number], size: 14 | 16) {
  // 14px circles on the chip; 16px squares in the list, as in Figma.
  const circular = size === 14
  return person.src ? (
    <Avatar size={size} type="image-border" circular={circular} src={person.src} alt="" />
  ) : (
    <Avatar
      size={size}
      type="initials"
      circular={circular}
      text={person.name.slice(0, 1)}
      colour={person.colour}
    />
  )
}

type Menu = 'logic' | 'people' | null

export default function FilterOverview() {
  const [menu, setMenu] = useState<Menu>(null)
  const [logic, setLogic] = useState('by')
  const [chosen, setChosen] = useState<string[]>(['Alice', 'Dylan', 'Samantha'])
  const [query, setQuery] = useState('')
  const [removed, setRemoved] = useState(false)

  const openChange = (which: Exclude<Menu, null>) => (open: boolean) => {
    setMenu(open ? which : null)
    if (!open) setQuery('')
  }
  const people = PEOPLE.filter((person) => chosen.includes(person.name))
  const shown = PEOPLE.filter((person) =>
    person.name.toLowerCase().includes(query.trim().toLowerCase()),
  )
  const allChosen = chosen.length === PEOPLE.length
  const summary =
    people.length === 0
      ? 'No one'
      : people.length === 1
        ? people[0]?.name
        : `${people[0]?.name} and ${people.length - 1} other${people.length > 2 ? 's' : ''}`

  if (removed) {
    return (
      <div className="flex h-[300px] items-start">
        <button
          type="button"
          className="cursor-pointer text-body-s text-text-secondary underline"
          onClick={() => setRemoved(false)}
        >
          Put the filter back
        </button>
      </div>
    )
  }

  return (
    // Tall enough for the menus, which open over what's below.
    <div className="flex h-[300px] items-start">
      <FilteringItem
        aria-label="Created filter"
        removeLabel="Remove Created filter"
        onRemove={() => setRemoved(true)}
      >
        <FilterSelection
          kind="icon"
          hoverable={false}
          visual={<MaskIcon src="/dashboard/icons/plus-circle-solid.svg" size={14} />}
        >
          Created
        </FilterSelection>
        <FilterLogic
          aria-label={`Condition: ${logic}`}
          open={menu === 'logic'}
          onOpenChange={openChange('logic')}
          menu={
            <FloatingInput width={FILTER_MENU.width} listProps={{ 'aria-label': 'Conditions' }}>
              <FloatingInputSection>
                {FILTER_MENU.logicOptions.map((option) => (
                  <ListItemDefault
                    key={option}
                    mainText={option}
                    selected={logic === option.toLowerCase()}
                    onClick={() => {
                      setLogic(option.toLowerCase())
                      setMenu(null)
                    }}
                  />
                ))}
              </FloatingInputSection>
            </FloatingInput>
          }
        >
          {logic}
        </FilterLogic>
        <FilterSelection
          kind="avatar"
          visual={
            people.length > 1 ? (
              <AvatarStack size={14} maxVisible={2}>
                {people.map((person) => (
                  <Fragment key={person.name}>{face(person, 14)}</Fragment>
                ))}
              </AvatarStack>
            ) : people[0] ? (
              face(people[0], 14)
            ) : undefined
          }
          open={menu === 'people'}
          onOpenChange={openChange('people')}
          menu={
            <FloatingInput
              width={FILTER_MENU.width}
              maxHeight={FILTER_MENU.scrollHeight}
              search={
                <FloatingInputSearch
                  aria-label="Search people"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              }
              listProps={{ 'aria-label': 'People', 'aria-multiselectable': true }}
            >
              <FloatingInputSection>
                {query.trim() === '' ? (
                  <ListItemMultiSelect
                    mainText="Select all"
                    withIcon={false}
                    selected={allChosen}
                    onChange={() => setChosen(allChosen ? [] : PEOPLE.map((p) => p.name))}
                  />
                ) : null}
                {shown.map((person) => (
                  <ListItemMultiSelect
                    key={person.name}
                    mainText={person.name}
                    icon={face(person, 16)}
                    selected={chosen.includes(person.name)}
                    onChange={(on) =>
                      setChosen((current) =>
                        on ? [...current, person.name] : current.filter((n) => n !== person.name),
                      )
                    }
                  />
                ))}
              </FloatingInputSection>
            </FloatingInput>
          }
        >
          {summary}
        </FilterSelection>
      </FilteringItem>
    </div>
  )
}
