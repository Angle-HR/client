import { NoteText } from '@/components/applications/notes/note-field'

// A posted note. Only the people in `mentions` turn blue, so the email
// address stays plain.
export default function NoteFieldText() {
  return (
    <p className="w-[480px] max-w-full text-body-s leading-19_5 text-text-primary">
      <NoteText
        body="@Alice and @Dylan, she’s free on Thursday. Write to her at sofia@example.com."
        mentions={[
          { userId: 'alice', name: 'Alice' },
          { userId: 'dylan', name: 'Dylan' },
        ]}
      />
    </p>
  )
}
