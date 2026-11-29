import { MaskIcon } from '../icons/mask-icon'

/**
 * Figma "show check mark" in List Item/Prod and Radio selection: a 12px
 * icon/check-circle Solid (a 9.6px circle with the check cut out). Its default
 * fill is color/black/black, but both sets override it to text/Success in
 * every state. Values in list-item.figma.ts (LIST_ITEM_PROD.check,
 * LIST_ITEM_RADIO.check).
 */
function ListItemCheckMark() {
  return (
    <span
      data-list-item-check
      className="inline-flex size-[12px] shrink-0 items-center justify-center text-text-success"
      aria-hidden="true"
    >
      <MaskIcon src="/dashboard/icons/check-circle-solid.svg" size={12} />
    </span>
  )
}

export { ListItemCheckMark }
