import type { CareersPage } from '../careers/types'

/** A careers page with every kind of role the filters tell apart. For tests only. */
const ACME: CareersPage = {
  company: {
    name: 'Acme',
    about: 'Acme makes everything.',
  },
  roles: [
    {
      id: 'full-stack-engineer-creative-agents',
      title: 'Full-stack Engineer - Creative Agents',
      team: 'Engineering & Product',
      location: 'United Kingdom',
      workplace: 'Remote',
      employmentType: 'Full time',
    },
    {
      id: 'data-scientist-insight-analytics',
      title: 'Data Scientist - Insight Analytics',
      team: 'Data Science',
      workplace: 'On-site',
      employmentType: 'Full time',
    },
    {
      id: 'ux-ui-designer-bright-ideas',
      title: 'UX/UI Designer - Bright Ideas',
      team: 'Design',
      workplace: 'Hybrid',
      employmentType: 'Contract',
    },
    {
      id: 'product-manager-tech-innovations',
      title: 'Product Manager - Tech Innovations',
      team: 'Product Management',
      workplace: 'Remote',
      employmentType: 'Full time',
    },
    {
      id: 'marketing-specialist-growth-strategies',
      title: 'Marketing Specialist - Growth Strategies',
      team: 'Marketing',
      workplace: 'Remote',
      employmentType: 'Part time',
    },
    {
      id: 'devops-engineer-cloud-solutions',
      title: 'DevOps Engineer - Cloud Solutions',
      team: 'Engineering',
      workplace: 'Remote',
      employmentType: 'Full time',
    },
    {
      id: 'sales-executive-global-ventures',
      title: 'Sales Executive - Global Ventures',
      team: 'Sales',
      workplace: 'On-site',
      employmentType: 'Full time',
    },
    {
      id: 'talent-acquisition-specialist-global-tech',
      title: 'Talent Acquisition Specialist - Global Tech Co.',
      team: 'HR & Recruitment',
      location: 'United States',
      workplace: 'Hybrid',
      employmentType: 'Full time',
    },
    {
      id: 'hr-business-partner-innovative-solutions',
      title: 'HR Business Partner - Innovative Solutions',
      team: 'HR Strategy & Operations',
      location: 'Australia',
      workplace: 'Remote',
      employmentType: 'Full time',
    },
    {
      id: 'learning-development-manager-future-leaders',
      title: 'Learning and Development Manager - Future Leaders',
      team: 'Training & Development',
      location: 'Canada',
      workplace: 'On-site',
      employmentType: 'Full time',
    },
    {
      id: 'compensation-benefits-analyst-equity-partners',
      title: 'Compensation and Benefits Analyst - Equity Partners',
      team: 'HR Analytics',
      location: 'Germany',
      workplace: 'Remote',
      employmentType: 'Full time',
    },
    {
      id: 'employee-engagement-coordinator-happy-workplace',
      title: 'Employee Engagement Coordinator - Happy Workplace',
      team: 'HR & Culture',
      location: 'Ireland',
      workplace: 'Hybrid',
      employmentType: 'Full time',
    },
    {
      id: 'recruitment-marketing-specialist-talent-growth',
      title: 'Recruitment Marketing Specialist - Talent Growth',
      team: 'Marketing & HR',
      location: 'Singapore',
      workplace: 'Remote',
      employmentType: 'Full time',
    },
    {
      id: 'diversity-inclusion-manager-inclusive-future',
      title: 'Diversity and Inclusion Manager - Inclusive Future',
      team: 'HR Strategy',
      location: 'Netherlands',
      workplace: 'On-site',
      employmentType: 'Full time',
    },
  ],
}

export { ACME }
