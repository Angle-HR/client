import { fireEvent, render, screen } from '@testing-library/react'
import { useState, type ReactElement } from 'react'
import { describe, expect, it } from 'vitest'

import { MESSAGE_CLIPBOARD_TYPE, MessageEditor } from '../message-editor'

const data = { first_name: 'Anna' }

function Editor({ initial = '' }: { initial?: string }): ReactElement {
  const [value, setValue] = useState(initial)
  return (
    <>
      <MessageEditor
        value={value}
        onChange={setValue}
        data={data}
        aria-label="Message"
        onTrigger={() => {}}
        onVariable={() => {}}
      />
      <output data-testid="value">{value}</output>
    </>
  )
}

/** jsdom has no DataTransfer: a clipboard that keeps what is set on it. */
function clipboard(items: Record<string, string> = {}) {
  const store = new Map(Object.entries(items))
  return {
    store,
    clipboardData: {
      setData: (type: string, text: string) => store.set(type, text),
      getData: (type: string) => store.get(type) ?? '',
    },
  }
}

function message(): HTMLElement {
  return screen.getByRole('textbox', { name: 'Message' })
}

function selectAll(): void {
  const range = document.createRange()
  range.selectNodeContents(message())
  window.getSelection()?.removeAllRanges()
  window.getSelection()?.addRange(range)
}

/** The caret at the end of the text, before the editor's last `<br>`. */
function caretAtEnd(): void {
  const editor = message()
  editor.focus()
  const range = document.createRange()
  range.setStartBefore(editor.lastChild as Node)
  range.collapse(true)
  window.getSelection()?.removeAllRanges()
  window.getSelection()?.addRange(range)
}

const value = () => screen.getByTestId('value').textContent

describe('copy and paste in the message', () => {
  it('copies the variables for this app and the text as shown for others', () => {
    render(<Editor initial={'Hi {{first_name}},\nwelcome'} />)
    selectAll()
    const { store, clipboardData } = clipboard()
    fireEvent.copy(message(), { clipboardData })
    expect(store.get(MESSAGE_CLIPBOARD_TYPE)).toBe('Hi {{first_name}},\nwelcome')
    expect(store.get('text/plain')).toBe('Hi Anna,\nwelcome')
  })

  it('pastes a copied message back with its chips', () => {
    render(<Editor />)
    caretAtEnd()
    const { clipboardData } = clipboard({
      [MESSAGE_CLIPBOARD_TYPE]: 'Dear {{first_name}}, see you',
      'text/plain': 'Dear Anna, see you',
    })
    fireEvent.paste(message(), { clipboardData })
    expect(value()).toBe('Dear {{first_name}}, see you')
    const chip = message().querySelector('[data-token="{{first_name}}"]')
    expect(chip).toHaveTextContent('Anna')
  })

  it('makes chips of `{{key}}` pasted from anywhere else', () => {
    render(<Editor initial="Hello " />)
    caretAtEnd()
    const { clipboardData } = clipboard({ 'text/plain': '{{job_title|the role}}\r\nThanks' })
    fireEvent.paste(message(), { clipboardData })
    expect(value()).toBe('Hello {{job_title|the role}}\nThanks')
    expect(message().querySelector('[data-token="{{job_title|the role}}"]')).toHaveTextContent(
      'the role',
    )
  })

  it('pastes other text as plain text', () => {
    render(<Editor initial="Hello" />)
    caretAtEnd()
    const { clipboardData } = clipboard({ 'text/plain': ' there\r\nfriend' })
    fireEvent.paste(message(), { clipboardData })
    expect(value()).toBe('Hello there\nfriend')
    expect(message().querySelector('[data-token]')).toBeNull()
  })

  it('cuts the selection, variables and all', () => {
    render(<Editor initial="Hi {{first_name}}" />)
    selectAll()
    const { store, clipboardData } = clipboard()
    fireEvent.cut(message(), { clipboardData })
    expect(store.get(MESSAGE_CLIPBOARD_TYPE)).toBe('Hi {{first_name}}')
    expect(value()).toBe('')
  })

  it('leaves copy alone with nothing selected', () => {
    render(<Editor initial="Hi" />)
    caretAtEnd()
    const { store, clipboardData } = clipboard()
    fireEvent.copy(message(), { clipboardData })
    expect(store.size).toBe(0)
  })
})

// The composer's box shrinks around its first character. Measured before
// that, the menu opened 137px above the slash.
describe('MessageEditor: `/` and `{` open a menu', () => {
  it.each(['/', '{'] as const)('reports %s once the page shows it', (typed) => {
    const seen: Array<string | null> = []
    function Composer(): ReactElement {
      const [body, setBody] = useState('')
      return (
        <>
          <MessageEditor
            value={body}
            onChange={setBody}
            data={data}
            aria-label="Message"
            onTrigger={() => seen.push(screen.getByTestId('value').textContent)}
            onVariable={() => {}}
          />
          <output data-testid="value">{body}</output>
        </>
      )
    }
    render(<Composer />)
    const editor = message()
    editor.focus()
    editor.prepend(typed)
    window.getSelection()?.collapse(editor.firstChild, 1)
    fireEvent.input(editor, { data: typed })
    expect(seen).toEqual([typed])
  })
})
