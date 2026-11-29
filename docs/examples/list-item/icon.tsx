import { MaskIcon } from '@/components/ui/icons/mask-icon'

/** A Figma outline icon at the row's icon size (14px, or 13px in a 24px row). */
function RowIcon({ name, size = 14 }: { name: string; size?: number }) {
  return <MaskIcon src={`/dashboard/icons/${name}-outline.svg`} size={size} />
}

export { RowIcon }
