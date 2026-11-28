import { Button } from '../button/button'

import { CodeField } from './code-field'

import type { Meta, StoryObj } from '@storybook/nextjs-vite'

const meta: Meta<typeof CodeField> = {
  title: 'UI/InputCode/CodeField',
  component: CodeField,
  argTypes: {
    state: {
      control: 'select',
      options: ['placeholder', 'hover', 'focus', 'selected', 'filled', 'error', 'disabled'],
    },
    showToolbar: { control: 'boolean' },
    disabled: { control: 'boolean' },
  },
  args: { 'aria-label': 'Code' },
}

export default meta
type Story = StoryObj<typeof CodeField>

export const Default: Story = {}

export const Filled: Story = {
  args: { defaultValue: '{\n  "event": "employee.created"\n}' },
}

export const WithSecondaryAction: Story = {
  args: {
    secondaryAction: (
      <Button variant="tertiary" accent="blue" size="sm">
        Generate
      </Button>
    ),
  },
}
