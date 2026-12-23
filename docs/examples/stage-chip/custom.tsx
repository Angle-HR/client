import { StageChip } from '@/components/applications/stage-chip'

// `name` is the company's own wording; `kind` picks the colour and icon. A
// stage a company adds itself is `custom`. A long name is cut off with "…".
export default function StageChipCustom() {
  return (
    <div className="flex w-[160px] flex-col items-start gap-[12px]">
      <StageChip kind="interview" name="Call with the founder" />
      <StageChip kind="custom" name="Take-home task" />
      <div className="flex max-w-full">
        <StageChip kind="custom" name="Reference and background checks" />
      </div>
    </div>
  )
}
