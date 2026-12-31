'use client'

import { useId, useState, type ReactElement } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import {
  FileUpload,
  IconButton,
  InputSelection,
  ListItemToggle,
  RadioButton,
  TextInput,
} from '@/components/ui'
import { attachmentKind } from '@/lib/careers/application'
import { recentTemplates } from '@/lib/contracts/templates'

import type { ContractDocument } from '@/lib/contracts/contract'
import type { ContractTemplate } from '@/lib/contracts/templates'

const MAX_MB = 50
const TYPES = '.docx,.dotx,.pdf'

interface ContractSetupProps {
  document: ContractDocument | null
  name: string
  templates: ReadonlyArray<ContractTemplate>
  /** A file on its way up. */
  upload: { name: string; progress: number; failed: boolean } | null
  templateSaved: boolean
  onUpload: (file: File) => void
  onCancelUpload: () => void
  onRetryUpload: () => void
  onPickTemplate: (template: ContractTemplate) => void
  onName: (name: string) => void
  onDownload: () => void
  /** Takes the file or template off, to choose another. */
  onClear: () => void
  onSaveTemplate: () => void
}

/** Contract setup: a file of their own or a template, and its name (Figma 11311:255839 to 256083). */
function ContractSetup({
  document,
  name,
  templates,
  upload,
  templateSaved,
  onUpload,
  onCancelUpload,
  onRetryUpload,
  onPickTemplate,
  onName,
  onDownload,
  onClear,
  onSaveTemplate,
}: ContractSetupProps): ReactElement {
  const [source, setSource] = useState<ContractDocument['source']>('upload')
  const [problem, setProblem] = useState('')
  const title = useId()
  const recent = recentTemplates(templates)
  const isRecent = (template: ContractTemplate): boolean => recent.includes(template)
  const options = [...recent, ...templates.filter((template) => !isRecent(template))]

  function pick(file: File | undefined): void {
    if (!file) return
    if (!/\.(docx|dotx|pdf)$/i.test(file.name)) setProblem('Choose a DOCX, DOTX or PDF file')
    else if (file.size > MAX_MB * 1024 * 1024) setProblem(`It has to be under ${MAX_MB} MB`)
    else {
      setProblem('')
      onUpload(file)
    }
  }

  return (
    <section
      aria-labelledby={title}
      className="flex w-full max-w-[800px] flex-col gap-[28px] rounded-lg-10 border border-border-transparent-light bg-bg-secondary p-[clamp(16px,5cqw,43px)]"
    >
      <h2 id={title} className="text-body-s font-medium text-text-primary">
        Contract setup
      </h2>
      <svg aria-hidden="true" className="h-[1.5px] w-full text-border-transparent-medium">
        <line
          x1="0"
          y1="0.75"
          x2="100%"
          y2="0.75"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray="2 2"
        />
      </svg>
      {document ? (
        <div className="flex h-[40px] items-center gap-[8px] rounded-sm-8 bg-bg-transparent-light pr-[8px] pl-[12px]">
          <span className="inline-flex shrink-0 text-text-secondary">
            <DashboardIcon name="document-text-solid" size={14} />
          </span>
          <span className="min-w-0 flex-1 truncate text-body-s font-medium text-text-primary">
            {document.file?.filename ??
              templates.find((template) => template.id === document.templateId)?.name ??
              'Template'}
          </span>
          <IconButton
            variant="tertiary"
            size="md"
            aria-label="Download"
            tooltip="Download"
            icon={<DashboardIcon name="arrow-down-tray-solid" size={14} />}
            onClick={onDownload}
          />
          {/* Not in Figma: a way to choose another. */}
          <IconButton
            variant="tertiary"
            size="md"
            aria-label="Choose another"
            tooltip="Choose another"
            icon={<DashboardIcon name="trash-solid" size={14} />}
            onClick={onClear}
          />
        </div>
      ) : (
        <>
          <div role="radiogroup" aria-labelledby={title} className="flex flex-wrap gap-[32px]">
            <RadioButton
              name="contract-source"
              label="Upload a PDF"
              checked={source === 'upload'}
              disabled={upload !== null && !upload.failed}
              onChange={() => setSource('upload')}
            />
            <RadioButton
              name="contract-source"
              label="Use a template"
              checked={source === 'template'}
              disabled={upload !== null && !upload.failed}
              onChange={() => setSource('template')}
            />
          </div>
          {source === 'upload' ? (
            <FileUpload
              label="Upload contract"
              errorText={problem || undefined}
              size="large"
              fill
              fileType="document"
              accept={TYPES}
              maxSizeMb={MAX_MB}
              multiple={false}
              addMore={false}
              files={
                upload
                  ? [
                      {
                        id: 'contract',
                        name: upload.name,
                        type: attachmentKind(upload.name),
                        state: upload.failed ? 'error' : 'loading',
                        progress: upload.progress,
                      },
                    ]
                  : []
              }
              onFilesSelected={(files) => pick(files[0])}
              onRemoveFile={onCancelUpload}
              onRetryFile={onRetryUpload}
            />
          ) : (
            <InputSelection
              label="Select a template"
              placeholder="Select a template"
              listSearchPlaceholder="Search templates"
              options={options.map((template) => ({
                value: template.id,
                label: template.name,
                group: isRecent(template) ? 'Recently used' : 'All templates',
              }))}
              value=""
              onChange={(value) => {
                const template = templates.find((item) => item.id === value)
                if (template) onPickTemplate(template)
              }}
            />
          )}
        </>
      )}
      <TextInput
        label="Contract name"
        value={name}
        onChange={(event) => onName(event.target.value)}
        errorText={name.trim() ? undefined : 'Enter a name'}
      />
      <div className="flex w-fit">
        <ListItemToggle
          withIcon={false}
          padded={false}
          mainText="Save as template"
          checked={templateSaved}
          // A template is words: a file has none to save.
          disabled={document?.source !== 'template' || templateSaved}
          onChange={onSaveTemplate}
        />
      </div>
    </section>
  )
}

export { ContractSetup }
