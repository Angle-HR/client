// Every Notification variant in Figma (notification.figma.ts), each the real
// component.
import { Notification } from '@/components/ui/notification'
import {
  NOTIFICATION_DOT,
  type NotificationFigmaSize,
} from '@/components/ui/notification/notification.figma'

import { StateTable } from './state-table'

const SIZES = Object.keys(NOTIFICATION_DOT) as NotificationFigmaSize[]

function NotificationStates() {
  return (
    <StateTable
      columns={SIZES}
      rows={[
        { label: 'Red', cells: SIZES.map((size) => <Notification key={size} size={size} />) },
        {
          label: 'Grey',
          cells: SIZES.map((size) => <Notification key={size} size={size} color="grey" />),
        },
        {
          label: 'Red, padded',
          cells: SIZES.map((size) => <Notification key={size} size={size} padded />),
        },
        {
          label: 'Grey, padded',
          cells: SIZES.map((size) => <Notification key={size} size={size} color="grey" padded />),
        },
        {
          label: 'With text',
          divider: true,
          cells: SIZES.map((size) =>
            size === 'xlarge' ? <Notification key={size} withText size={size} count={12} /> : null,
          ),
        },
        {
          label: 'Plain text',
          cells: SIZES.map((size) =>
            size === 'xlarge' ? (
              <Notification key={size} withText plainText size={size} count={12} />
            ) : null,
          ),
        },
      ]}
      caption="Padded adds 2px round the dot. With text and plain text exist only at xLarge in Figma."
    />
  )
}

export { NotificationStates }
