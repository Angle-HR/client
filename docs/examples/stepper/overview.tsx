import { Stepper } from '@/components/ui'

// The job creation trail on its second step, and the candidates page's trail back to Jobs.
export default function StepperOverview() {
  return (
    <div className="flex flex-col gap-[16px]">
      <Stepper
        aria-label="Job creation steps"
        steps={[
          { label: 'Jobs', href: '#jobs', completed: true },
          { label: 'Job details', href: '#job-details', completed: true },
          { label: 'Application form', completed: true, current: true },
          { label: 'Permissions', href: '#permissions' },
          { label: 'Publish', href: '#publish' },
        ]}
      />
      <Stepper
        aria-label="Breadcrumb"
        currentAs="page"
        steps={[
          { label: 'Jobs', href: '#jobs', completed: true },
          { label: 'Senior Product Designer (48)', completed: true, current: true },
        ]}
      />
    </div>
  )
}
