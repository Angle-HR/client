import { describe, expect, it } from 'vitest'

import { MAX_POST, linkedInPost } from '../jobs/linkedin-post'

const JOB = {
  title: 'Lead Designer',
  companyName: 'Acme',
  location: 'Lagos',
  workplace: 'Remote',
  employmentType: 'Full-time',
  team: 'Design',
  pay: '',
  seniority: '',
  experience: '',
  skills: '',
  descriptionHtml:
    '<p>Lead the <strong>team</strong>.</p><p>You will:</p><ul><li>Design</li><li><p>Review</p></li></ul><ol><li>Apply</li><li>Meet us</li></ol>',
}
const URL = 'https://tryopenhr.com/j/abc?src=linkedin'

describe('the LinkedIn post', () => {
  it('writes the job as plain lines, leaving out what is empty', () => {
    expect(linkedInPost(JOB, URL)).toBe(
      [
        'Acme is hiring: Lead Designer',
        'Location: Lagos\nWorkplace: Remote\nEmployment type: Full-time',
        'Lead the team.',
        'You will:',
        '• Design\n• Review',
        '1. Apply\n2. Meet us',
        `Apply here: ${URL}`,
      ].join('\n\n'),
    )
  })

  it('needs only a title', () => {
    const bare = { ...JOB, companyName: '', location: '', workplace: '', employmentType: '' }
    expect(linkedInPost({ ...bare, descriptionHtml: '<p></p>' }, URL)).toBe(
      `We’re hiring: Lead Designer\n\nApply here: ${URL}`,
    )
  })

  it("fits LinkedIn's limit, keeping the link and whole words", () => {
    const post = linkedInPost({ ...JOB, descriptionHtml: `<p>${'word '.repeat(2000)}</p>` }, URL)
    expect(post.length).toBeLessThanOrEqual(MAX_POST)
    expect(post.length).toBeGreaterThan(MAX_POST - 20)
    expect(post).toContain(`word…\n\nApply here: ${URL}`)
  })
})
