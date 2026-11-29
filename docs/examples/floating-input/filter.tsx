'use client'

import { useState } from 'react'

import {
  FloatingHeader,
  FloatingInput,
  FloatingInputSearch,
  FloatingInputSection,
  FloatingSubHeader,
} from '@/components/ui/floating-input'
import { ListItemMultiSelect } from '@/components/ui/list'

const PEOPLE = ['Alice', 'Dylan', 'Samantha', 'Jasper', 'Maya', 'Liam']

export default function FloatingInputFilter() {
  const [query, setQuery] = useState('')
  const [chosen, setChosen] = useState<string[]>(['Alice'])
  const shown = PEOPLE.filter((name) => name.toLowerCase().includes(query.trim().toLowerCase()))

  return (
    // Always on the page, so it doesn't take focus when the page loads.
    <FloatingInput
      autoFocusSearch={false}
      width={220}
      header={
        <FloatingHeader title="Created by" navigation="back" onNavigate={() => setQuery('')} />
      }
      subHeader={<FloatingSubHeader underline>by</FloatingSubHeader>}
      search={
        <FloatingInputSearch
          aria-label="Search people"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      }
      listProps={{ 'aria-label': 'Created by', 'aria-multiselectable': true }}
    >
      <FloatingInputSection>
        {shown.map((name) => (
          <ListItemMultiSelect
            key={name}
            mainText={name}
            withIcon={false}
            selected={chosen.includes(name)}
            onChange={(selected) =>
              setChosen((current) =>
                selected ? [...current, name] : current.filter((value) => value !== name),
              )
            }
          />
        ))}
      </FloatingInputSection>
    </FloatingInput>
  )
}
