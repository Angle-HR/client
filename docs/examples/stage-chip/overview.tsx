import { StageChip } from '@/components/applications/stage-chip'

// Figma's 🟧 Chips/job-stage (9598:456542), as the candidates table's Stage
// column and the candidate panel show it.
export default function StageChipOverview() {
  return (
    <div className="flex flex-col items-start gap-[12px]">
      <StageChip kind="applied" name="Applied" />
      <StageChip kind="shortlisted" name="Shortlisted" />
      <StageChip kind="interview" name="Interview" />
      <StageChip kind="offer" name="Offer" />
      <StageChip kind="offer_sent" name="Offer sent" />
      <StageChip kind="hired" name="Hired" />
      <StageChip kind="disqualified" name="Disqualified" />
    </div>
  )
}
