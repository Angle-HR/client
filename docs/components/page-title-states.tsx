// Every Page-titles variant in Figma (page-title.figma.ts), the real component
// with Figma's own text.
import { PageTitle } from '@/components/ui/page-title'

import { StateTable } from './state-table'

function PageTitleStates() {
  return (
    <StateTable
      columns={['Main', 'Sub', 'Others']}
      rows={[
        {
          label: 'state',
          cells: [
            <PageTitle key="main" state="main" as="div">
              Text
            </PageTitle>,
            <PageTitle key="sub" state="sub" as="div">
              Text
            </PageTitle>,
            <PageTitle key="others" state="others" as="div">
              Text
            </PageTitle>,
          ],
        },
      ]}
      caption={<>Only the fill and the text size change. The colours are the same in dark mode.</>}
    />
  )
}

export { PageTitleStates }
