import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { validateApplication, type AnswerValue } from '@/lib/careers/application'

import { QuestionField } from '../question-field'

import type { FormQuestion, QuestionType } from '@/lib/jobs/application-form'

const ask = (type: QuestionType, extra: Partial<FormQuestion> = {}): FormQuestion => ({
  key: 'q',
  section: 'screening',
  type,
  label: 'The question',
  description: 'What it asks',
  helper_text: 'Some help',
  required: false,
  locked: false,
  options: [{ label: 'One' }, { label: 'Two' }],
  scale: null,
  config: {},
  system_key: null,
  ...extra,
})

function show(question: FormQuestion, props: Partial<Parameters<typeof QuestionField>[0]> = {}) {
  const onChange = vi.fn<(value: AnswerValue) => void>()
  const view = render(
    <QuestionField question={question} inputId="q1" onChange={onChange} {...props} />,
  )
  return { ...view, onChange, block: view.container.firstElementChild as HTMLElement }
}

describe('the live Form blocks (Figma 5402:57613)', () => {
  it.each(['short_text', 'long_text', 'number', 'email', 'phone_number', 'link'] as const)(
    '%s: the description is the placeholder, with the helper text under a 32px field',
    (type) => {
      show(ask(type))
      const field = screen.getByLabelText('The question')
      expect(field).toHaveAttribute('placeholder', 'What it asks')
      expect(screen.queryByText('What it asks')).toBeNull()
      expect(field).toHaveAccessibleDescription('Some help')
      if (type !== 'long_text') expect(field.closest('[class*="h-[32px]"]')).not.toBeNull()
    },
  )

  it('not in Figma: a description too long for the field goes under the title, whole', () => {
    const description = 'Tell us about the last project you led, in your own words'
    show(ask('short_text', { description }))
    expect(screen.getByText(description)).toBeInTheDocument()
    expect(screen.getByLabelText('The question').getAttribute('placeholder')?.trim()).toBeFalsy()
  })

  it.each([
    'single_choice',
    'multiple_choice',
    'checkbox',
    'dropdown',
    'linear_scale',
    'image_upload',
    'file_upload',
    'date',
    'autofill_resume',
  ] as const)('%s: the description is under the title', (type) => {
    show(ask(type))
    expect(screen.getByText('What it asks')).toHaveClass('text-text-secondary')
  })

  it('Single choice: 24px radios in padded cards, 6px apart', () => {
    const { block, onChange } = show(ask('single_choice'))
    const group = screen.getByRole('radiogroup', { name: 'The question' })
    expect(group).toHaveClass('gap-[6px]')
    const cards = block.querySelectorAll('[data-part="choice"]')
    expect(cards).toHaveLength(2)
    expect(cards[0]).toHaveClass('p-[4px]', 'rounded-sm-8', 'bg-bg-secondary')
    expect(cards[0]!.querySelector('.size-\\[24px\\]')).not.toBeNull()
    fireEvent.click(within(group).getByRole('radio', { name: 'Two' }))
    expect(onChange).toHaveBeenLastCalledWith('Two')
  })

  it('Multiple choice is 18px boxes in cards; Checkbox is bare 15px boxes, 8px apart', () => {
    const several = show(ask('multiple_choice'), { value: ['One'] })
    expect(several.block.querySelectorAll('[data-part="choice"] .size-\\[18px\\]')).toHaveLength(2)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Two' }))
    expect(several.onChange).toHaveBeenLastCalledWith(['One', 'Two'])
    several.unmount()

    const { block } = show(ask('checkbox'))
    expect(block.querySelector('[data-part="choice"]')).toBeNull()
    expect(block.querySelectorAll('.size-\\[15px\\]')).toHaveLength(2)
    expect(screen.getByRole('group', { name: 'The question' })).toHaveClass('gap-[8px]')
  })

  it('Dropdown can be searched, as its placeholder says', () => {
    const { onChange } = show(ask('dropdown'))
    const field = screen.getByPlaceholderText('Search for an option...')
    fireEvent.focus(field)
    fireEvent.change(field, { target: { value: 'tw' } })
    expect(screen.getAllByRole('option').map((row) => row.textContent)).toEqual(['Two'])
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(onChange).toHaveBeenLastCalledWith('Two')
  })

  it('Autofill: the Primary button across the whole width, 8px under its label', () => {
    const { block } = show(ask('autofill_resume'))
    expect(block).toHaveClass('gap-[8px]')
    expect(screen.getByRole('button', { name: 'Upload file' })).toHaveClass('w-full')
  })
})

describe('Phone number', () => {
  it('starts on the candidate’s country and gives the number with its code', () => {
    const { onChange } = show(ask('phone_number', { helper_text: undefined }), { country: 'NG' })
    expect(screen.getByRole('button', { name: 'Country: Nigeria' })).toBeInTheDocument()
    expect(screen.getByText('Don’t add Your Country Code')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('The question'), { target: { value: '0803 123 4567' } })
    expect(onChange).toHaveBeenLastCalledWith('+2348031234567')
  })

  it('changes the code of a number already typed when another flag is picked', () => {
    const { onChange } = show(ask('phone_number'))
    fireEvent.change(screen.getByLabelText('The question'), { target: { value: '712345678' } })
    expect(onChange).toHaveBeenLastCalledWith('+44712345678')
    fireEvent.click(screen.getByRole('button', { name: 'Country: United Kingdom' }))
    fireEvent.change(screen.getByLabelText('Search for a country'), {
      target: { value: '254' },
    })
    fireEvent.click(screen.getByRole('option', { name: /Kenya/ }))
    expect(onChange).toHaveBeenLastCalledWith('+254712345678')
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('keeps a number typed with its own code, and is empty again once cleared', () => {
    const { onChange } = show(ask('phone_number'))
    const field = screen.getByLabelText('The question')
    fireEvent.change(field, { target: { value: '+233 24 123 4567' } })
    expect(onChange).toHaveBeenLastCalledWith('+233241234567')
    fireEvent.change(field, { target: { value: '' } })
    expect(onChange).toHaveBeenLastCalledWith('')
  })
})

describe('Link and Date', () => {
  it('a pasted link drops the https:// the field already shows', () => {
    const { onChange } = show(ask('link'))
    expect(screen.getByText('https://')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('The question'), {
      target: { value: 'https://www.jerry.fyi/work' },
    })
    expect(onChange).toHaveBeenLastCalledWith('www.jerry.fyi/work')
  })

  it('a date is three parts and a calendar, and a half-typed one is kept', () => {
    const { onChange, rerender } = show(ask('date'))
    expect(screen.getByRole('button', { name: 'Open calendar' })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '4' } })
    const half = onChange.mock.lastCall![0]
    rerender(<QuestionField question={ask('date')} inputId="q1" value={half} onChange={onChange} />)
    expect(screen.getByLabelText('Day')).toHaveValue('4')
    expect(validateApplication([ask('date')], { q: half }).q).toBe('Enter the day, month and year.')
  })
})

describe('uploads', () => {
  beforeAll(() => {
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
  })
  const pick = (block: HTMLElement, name: string) =>
    fireEvent.change(block.querySelector('input[type="file"]')!, {
      target: { files: [new File(['x'], name)] },
    })

  it.each(['image_upload', 'file_upload'] as const)(
    '%s: the Large box, its limit and a Secondary Attach; a file takes its place',
    (type) => {
      const { block, onChange, rerender } = show(ask(type))
      expect(screen.getByText('Max 5 MB')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Upload The question' })).toHaveTextContent(
        'Attach',
      )
      // The whole width, not Figma's 300px (the user's call, 29 Dec).
      expect(block.querySelector('.max-w-\\[300px\\]')).toBeNull()
      const name = type === 'image_upload' ? 'a.png' : 'a.pdf'
      pick(block, name)
      const files = onChange.mock.lastCall![0]
      rerender(
        <QuestionField question={ask(type)} inputId="q1" value={files} onChange={onChange} />,
      )
      expect(screen.getByText(name)).toBeInTheDocument()
      expect(screen.queryByText('Attach')).toBeNull()
      if (type === 'file_upload') {
        // The file sits in the box, and Replace takes Attach's place (the user's call, 29 Dec).
        expect(screen.getByText('Replace')).toBeInTheDocument()
        expect(screen.getByText('or drag and drop here')).toBeInTheDocument()
      }
      fireEvent.click(screen.getByRole('button', { name: /remove/i }))
      expect(onChange).toHaveBeenLastCalledWith([])
    },
  )

  it('turns away a PNG when the file question lists DOCX, DOTX and PDF', () => {
    const { block, onChange } = show(ask('file_upload'))
    pick(block, 'cv.png')
    expect(onChange).not.toHaveBeenCalled()
    expect(block.querySelector('input[type="file"]')).toHaveAttribute('accept', '.docx,.dotx,.pdf')
  })

  it('refuses a file the question does not take, in Figma’s words', () => {
    const { block, onChange } = show(ask('file_upload', { config: { accept: ['.pdf'] } }))
    pick(block, 'notes.txt')
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('Upload failed. Try again.')
  })
})

describe('errors', () => {
  it('take the helper text’s place', () => {
    show(ask('email'), { invalid: true, error: 'Please enter a valid email address.' })
    const field = screen.getByLabelText('The question')
    expect(field).toHaveAccessibleDescription('Please enter a valid email address.')
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(screen.queryByText('Some help')).toBeNull()
  })

  it.each(['single_choice', 'multiple_choice', 'checkbox', 'linear_scale'] as const)(
    'not in Figma: %s has no field to turn red, so it says an answer is missing',
    (type) => {
      show(ask(type), { invalid: true, error: null })
      expect(screen.getByRole('alert')).toHaveTextContent('Choose an answer.')
    },
  )
})

describe('the country of a phone number', () => {
  const PHONE = ask('phone_number', { label: 'Phone', description: '' })

  it('follows the candidate’s own until they pick a flag', () => {
    const onChange = vi.fn()
    const field = (country: string) => (
      <QuestionField
        question={PHONE}
        inputId="tel"
        value=""
        onChange={onChange}
        country={country}
      />
    )
    const { rerender } = render(field('GB'))
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '0803 123 4567' } })
    rerender(field('NG'))
    expect(onChange).toHaveBeenLastCalledWith('+2348031234567')

    fireEvent.click(screen.getByRole('button', { name: /Nigeria/ }))
    fireEvent.click(screen.getByRole('option', { name: /Ireland/ }))
    expect(onChange).toHaveBeenLastCalledWith('+3538031234567')
    onChange.mockClear()
    rerender(field('GB'))
    expect(onChange).not.toHaveBeenCalled()
  })
})
