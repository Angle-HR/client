import { TextButton } from '@/components/ui/button'

export default function TextButtonBlue() {
  return (
    <div className="flex flex-col items-start gap-12">
      <div className="flex flex-wrap items-baseline gap-16">
        <TextButton>Neutral</TextButton>
        <TextButton accent="blue">Blue</TextButton>
      </div>
      {/* Figma uses Blue for the meeting link in an interview's details. */}
      <div className="flex items-center gap-[7px] text-body-s">
        <span className="text-text-secondary">Link</span>
        <TextButton
          accent="blue"
          href="https://meet.google.com/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Join meeting
          <span className="sr-only"> (opens in new tab)</span>
        </TextButton>
      </div>
    </div>
  )
}
