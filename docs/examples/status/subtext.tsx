import { Status } from '@/components/ui/status'

// The Publish step's compliance result (Figma 9270:394633), 336px wide.
export default function StatusSubtext() {
  return (
    <div className="flex w-[336px] flex-col gap-[43px]">
      <Status status="success" subtext={['No issues found.']}>
        Compliant
      </Status>
      <Status
        status="warning"
        subtext={[
          'Salary range missing: Expected in job ads in the EU and several US states.',
          'Age requirement in description: Remove age limits or age ranges, describe experience instead.',
          'Form asks for date of birth: Not needed to apply. Remove it or ask later.',
        ]}
      >
        Not Compliant
      </Status>
      <Status status="error" subtext={['Unverified account can’t post job']}>
        Company account is still unverified
      </Status>
    </div>
  )
}
