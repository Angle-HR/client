import { InputCode } from './input-code'

import type { Meta, StoryObj } from '@storybook/nextjs-vite'

const meta: Meta<typeof InputCode> = {
  title: 'UI/InputCode/InputCode',
  component: InputCode,
  argTypes: {
    showLabel: { control: 'boolean' },
    showHelper: { control: 'boolean' },
    showToolbar: { control: 'boolean' },
    disabled: { control: 'boolean' },
  },
  args: { label: 'Webhook payload', helperText: 'Valid JSON only' },
}

export default meta
type Story = StoryObj<typeof InputCode>

export const Default: Story = {}

export const Filled: Story = {
  args: { defaultValue: '{\n  "event": "employee.created",\n  "data": {}\n}' },
}

export const WithError: Story = {
  args: { defaultValue: '{ "event": ', errorText: 'Unexpected end of JSON' },
}

export const Disabled: Story = {
  args: { disabled: true },
}
