import { Status } from '@/components/ui/status'

// The Publish step, while the compliance check runs.
export default function StatusLoading() {
  return (
    <div role="status">
      <Status status="neutral" loading subtext={['Publishing unlocks when it finishes.']}>
        Checking this job…
      </Status>
    </div>
  )
}
