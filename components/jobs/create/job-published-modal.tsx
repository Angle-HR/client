import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Button, Divider, ListItemContent, Modal, ModalActions } from '@/components/ui'

import type { ReactNode } from 'react'

/**
 * "Job published": the job is live, with its link to copy, a LinkedIn post to
 * copy and a QR code. Figma: 9270:377374 (after publishing), 9270:377437
 * (after copying).
 */

interface JobPublishedModalProps {
  open: boolean
  jobTitle: string
  /** The job's public link, or null until it is known. */
  url: string | null
  /** The link couldn't be loaded; the first row then offers to try again. */
  urlFailed: boolean
  onRetryUrl: () => void
  /** Whether the link has been copied; the Copy button then reads "Copied". */
  copied: boolean
  onCopy: () => void
  /** Whether the LinkedIn post has been copied. */
  postCopied: boolean
  onCopyPost: () => void
  /** The QR code as an image address, once it has been generated. */
  qrCode: string | null
  onGenerateQrCode: () => void
  onDownloadQrCode: () => void
  onDone: () => void
  onViewJob: () => void
  onClose: () => void
}

/**
 * Figma's 63px green badge (9270:377377): a drop shadow, two inner shadows and a
 * 2px glassy edge. The green glow has a 5px spread there, but Figma draws it
 * without one, so this follows the picture.
 */
function PublishedBadge(): ReactNode {
  return (
    <span className="relative mt-[44.5px] size-[63px] rounded-full bg-[#448039] shadow-[0_0_12px_#1624134d,inset_0_-14px_19px_#ffffff40,inset_0_0_10px_#6aad5f]">
      {/* The edge: white at 25%, fading from 40% at the top and bottom to full
          in the middle. Only the outer 2px of the gradient is kept. */}
      <span
        aria-hidden="true"
        className="absolute inset-0 rounded-full bg-[linear-gradient(#ffffff66,#fff_52%,#ffffff66)] mask-exclude p-[2px] opacity-25 [mask-clip:content-box,border-box] [mask-image:linear-gradient(#000,#000),linear-gradient(#000,#000)]"
      />
      <svg
        aria-hidden="true"
        width="26"
        height="26"
        viewBox="0 0 26 26"
        fill="#fff"
        className="absolute top-[18px] left-[18px]"
      >
        {/* Figma's own file (9270:377378), path unchanged. */}
        <path d="M8.23754 23.9692L1.41891 18.5525C0.147322 17.5423 -0.0646224 15.6926 0.945515 14.4211C1.95565 13.1495 3.80536 12.9375 5.07695 13.9477L9.49994 17.4613L20.3748 2.59717C21.3337 1.28651 23.1735 1.00135 24.4842 1.96025C25.7948 2.91915 26.08 4.75899 25.1211 6.06965L12.4397 23.403C11.9673 24.0487 11.2521 24.4741 10.4592 24.5809C9.66625 24.6877 8.86402 24.4668 8.23754 23.9692Z" />
      </svg>
    </span>
  )
}

/** One row of the list: Figma's List Item/Button, with a text button that always shows. */
function ShareRow({
  icon,
  text,
  children,
}: {
  icon: string
  text: string
  children: ReactNode
}): ReactNode {
  return (
    <div className="flex h-[32px] items-center gap-[8px] pr-[4px] pl-[6px]">
      <ListItemContent hover icon={<DashboardIcon name={icon} size={14} />} mainText={text} />
      {children}
    </div>
  )
}

function RowDivider(): ReactNode {
  return (
    <div className="flex h-[4px] shrink-0 items-center">
      <Divider />
    </div>
  )
}

function JobPublishedModal({
  open,
  jobTitle,
  url,
  urlFailed,
  onRetryUrl,
  copied,
  onCopy,
  postCopied,
  onCopyPost,
  qrCode,
  onGenerateQrCode,
  onDownloadQrCode,
  onDone,
  onViewJob,
  onClose,
}: JobPublishedModalProps): ReactNode {
  return (
    <Modal open={open} title="Job published" width={500} onClose={onClose}>
      <div className="flex h-[151px] shrink-0 justify-center">
        {qrCode ? (
          // Not in Figma, which draws Generate but not its result: the code
          // takes the badge's place, so the dialog keeps its size. Always on
          // white, as many cameras can't read a light code on a dark ground.
          // eslint-disable-next-line @next/next/no-img-element -- a data address, nothing to optimise
          <img
            src={qrCode}
            alt={`QR code for ${jobTitle}`}
            width={151}
            height={151}
            className="size-[151px] rounded-sm-8 bg-white transition-[opacity,scale] duration-200 ease-out-strong starting:opacity-0 motion-safe:starting:scale-95"
          />
        ) : (
          <PublishedBadge />
        )}
      </div>

      <div className="flex flex-col gap-[12px] text-center">
        <h3 className="text-body-m leading-[21px] font-semibold text-trim-cap-lines [overflow-wrap:anywhere] text-text-primary">
          {jobTitle}
        </h3>
        <p className="text-body-xs leading-19_2 font-medium text-trim-cap-lines text-text-secondary">
          Now on your careers page. Share it or post on LinkedIn.
        </p>
      </div>

      <div className="flex flex-col gap-[6px] rounded-lg-12 bg-bg-transparent-lighter p-[6px]">
        <ShareRow
          icon="link-solid"
          text={url ?? (urlFailed ? 'The job’s link couldn’t be loaded' : 'Loading link…')}
        >
          {urlFailed && !url ? (
            // Not in Figma, which only draws the link once it is there.
            <Button variant="primary" accent="default" size="sm" onClick={onRetryUrl}>
              Try again
            </Button>
          ) : (
            <Button
              variant="primary"
              accent="default"
              size="sm"
              disabled={!url}
              iconPrefix={
                <DashboardIcon
                  name={copied ? 'check-solid' : 'clipboard-document-solid'}
                  size={14}
                />
              }
              onClick={onCopy}
            >
              {copied ? 'Copied' : 'Copy'}
            </Button>
          )}
        </ShareRow>
        <RowDivider />
        <ShareRow icon="linkedln" text="Formatted job post, ready for LinkedIn">
          <Button variant="primary" accent="default" size="sm" disabled={!url} onClick={onCopyPost}>
            {postCopied ? 'Copied' : 'Copy for LinkedIn'}
          </Button>
        </ShareRow>
        <RowDivider />
        <ShareRow icon="qr-code-solid" text={qrCode ? 'QR code' : 'Generate QR code'}>
          <Button
            variant="primary"
            accent="default"
            size="sm"
            disabled={!url}
            onClick={qrCode ? onDownloadQrCode : onGenerateQrCode}
          >
            {/* Download isn't in Figma. */}
            {qrCode ? 'Download' : 'Generate'}
          </Button>
        </ShareRow>
      </div>

      <ModalActions>
        <Button variant="primary" accent="default" size="md" onClick={onDone}>
          Done
        </Button>
        <Button variant="primary" accent="blue" size="md" onClick={onViewJob}>
          View job
        </Button>
      </ModalActions>
    </Modal>
  )
}

export { JobPublishedModal }
export type { JobPublishedModalProps }
