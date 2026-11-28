'use client'

import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { MaskIcon } from '@/components/ui/icons'
import { ListItemContent } from '@/components/ui/list'
import { Modal } from '@/components/ui/modal'

const GROUPS = {
  Input: [
    ['Short text', 'short-text-2-solid'],
    ['Long text', 'long-text-solid'],
    ['Number', 'hashtag-solid'],
  ],
  Choice: [
    ['Single choice', 'radio-single-choice-solid'],
    ['Multiple choice', 'multiple-choice-solid'],
    ['Checkbox', 'checkbox-solid'],
  ],
  Others: [
    ['File upload', 'arrow-up-tray-solid'],
    ['Link', 'link-solid'],
    ['Date Picker', 'calendar-solid'],
  ],
}

export default function ModalPicker() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="primary" accent="default" size="md" onClick={() => setOpen(true)}>
        Add a question
      </Button>
      <Modal
        open={open}
        title="Add a question"
        titleAccent="blue"
        icon={<MaskIcon src="/dashboard/icons/plus-solid.svg" size={14} />}
        width={584}
        padding={20}
        gap={10}
        onClose={() => setOpen(false)}
      >
        <div className="grid grid-cols-3 gap-[12px]">
          {Object.entries(GROUPS).map(([group, options]) => (
            <div key={group} className="flex flex-col gap-[12px]">
              <span className="p-[6px] text-caption-m leading-17_6 font-semibold text-text-secondary">
                <span className="block text-trim-cap">{group}</span>
              </span>
              <div className="flex flex-col">
                {options.map(([label, icon]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setOpen(false)}
                    className="group/list-item flex h-[32px] w-full items-center gap-[8px] rounded-sm-8 px-[6px] text-left transition-colors duration-100 ease-figma-out hover:bg-bg-transparent-light hover:ease-figma-in"
                  >
                    <ListItemContent
                      mainText={label!}
                      icon={<MaskIcon src={`/dashboard/icons/${icon}.svg`} size={14} />}
                    />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </>
  )
}
