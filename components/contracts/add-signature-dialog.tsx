'use client'

import { useRef, useState, type PointerEvent, type ReactElement } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Button, ImageUpload, Modal, Tabs, TextButton } from '@/components/ui'
import {
  MAX_MB,
  PAD,
  STROKE,
  drawnSignature,
  pictureProblem,
  readPicture,
  strokePath,
  typedSignature,
  type Point,
  type Stroke,
} from '@/lib/contracts/signature-image'

type Way = 'draw' | 'type' | 'upload'
const WAYS: ReadonlyArray<{ key: Way; label: string }> = [
  { key: 'draw', label: 'Draw' },
  { key: 'type', label: 'Type' },
  { key: 'upload', label: 'Upload' },
]

const PAD_BOX =
  'relative w-full overflow-hidden rounded-[5px] border border-border-transparent-light'

/** Add your signature: drawn, typed or a picture of one (Figma 11311:259062). */
function AddSignatureDialog({
  name,
  onInsert,
  onClose,
}: {
  /** Whose it is, already typed on the Type tab. */
  name: string
  /** The signature, as an image's data URL. */
  onInsert: (image: string) => void
  onClose: () => void
}): ReactElement {
  const [way, setWay] = useState<Way>('draw')
  const [strokes, setStrokes] = useState<ReadonlyArray<Stroke>>([])
  const [undone, setUndone] = useState<ReadonlyArray<Stroke>>([])
  const [typed, setTyped] = useState(name)
  const [picture, setPicture] = useState<{ url: string; name: string } | null>(null)
  const [problem, setProblem] = useState('')
  const typedRef = useRef<HTMLSpanElement>(null)

  const ready =
    way === 'draw' ? strokes.length > 0 : way === 'type' ? typed.trim() !== '' : picture !== null

  function insert(): void {
    if (way === 'draw') onInsert(drawnSignature(strokes))
    else if (way === 'upload') onInsert(picture?.url ?? '')
    else {
      const width = typedRef.current?.getBoundingClientRect().width || typed.trim().length * 12
      onInsert(typedSignature(typed, width))
    }
  }

  function pick(file: File): void {
    const wrong = pictureProblem(file)
    setProblem(wrong ?? '')
    if (wrong) return
    readPicture(file).then(
      (url) => setPicture({ url, name: file.name }),
      () => setProblem('That image couldn’t be read. Try another.'),
    )
  }

  return (
    <Modal open width={661} gap={28} title="Add your signature" onClose={onClose}>
      <Tabs
        tabs={WAYS}
        value={way}
        onValueChange={setWay}
        tabGap={4}
        aria-label="How to add your signature"
      />
      {way === 'draw' ? (
        <DrawPad
          strokes={strokes}
          onStroke={(stroke) => {
            setStrokes([...strokes, stroke])
            setUndone([])
          }}
          onUndo={
            strokes.length
              ? () => {
                  setStrokes(strokes.slice(0, -1))
                  setUndone([...undone, ...strokes.slice(-1)])
                }
              : undefined
          }
          onRedo={
            undone.length
              ? () => {
                  setStrokes([...strokes, ...undone.slice(-1)])
                  setUndone(undone.slice(0, -1))
                }
              : undefined
          }
          onClear={() => {
            setStrokes([])
            setUndone([])
          }}
        />
      ) : null}
      {way === 'type' ? (
        <div className={`${PAD_BOX} h-[173px] bg-bg-primary`}>
          <GuideLine />
          <input
            aria-label="Type your name"
            autoComplete="name"
            autoFocus
            maxLength={60}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            className="absolute inset-x-[10%] bottom-[38px] bg-transparent text-center text-[21px] leading-[32px] font-semibold text-text-primary outline-none"
          />
          {/* As wide as the name, to size its image. */}
          <span
            ref={typedRef}
            aria-hidden="true"
            className="invisible absolute text-[21px] font-semibold whitespace-pre"
          >
            {typed.trim()}
          </span>
        </div>
      ) : null}
      {way === 'upload' ? (
        picture ? (
          <div className={`${PAD_BOX} flex h-[173px] items-center justify-center p-[20px]`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- picked on this device */}
            <img
              src={picture.url}
              alt="Your signature"
              className="max-h-full max-w-full object-contain dark:invert"
            />
            <div className="absolute top-[10px] right-[10px]">
              <PadButton icon="trash-solid" label="Clear" onClick={() => setPicture(null)} />
            </div>
          </div>
        ) : (
          <ImageUpload
            label="Signature image"
            showLabel={false}
            size="large"
            fill
            live
            accept="image/jpeg,image/png"
            mainText="Drag & drop a signature image or a scan"
            formats={['JPEG', 'PNG']}
            maxSizeMb={MAX_MB}
            errorText={problem || undefined}
            onImageSelected={pick}
          />
        )
      ) : null}
      <p className="border-l border-border-transparent-medium pl-[10px] text-body-xs leading-19_2 text-text-secondary">
        I understand this is a legal representation of my signature.
      </p>
      <div className="flex justify-end gap-[10px]">
        <Button variant="primary" size="md" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="primary"
          accent="blue"
          size="md"
          disabled={!ready}
          iconPrefix={<DashboardIcon name="signature-solid" size={14} />}
          onClick={insert}
        >
          Insert Signature
        </Button>
      </div>
    </Modal>
  )
}

/** The line a signature sits on. */
function GuideLine(): ReactElement {
  return (
    <span
      aria-hidden="true"
      className="absolute h-px bg-border-transparent-medium"
      style={{
        top: `${(PAD.line / PAD.height) * 100}%`,
        left: `${(PAD.left / PAD.width) * 100}%`,
        right: `${((PAD.width - PAD.right) / PAD.width) * 100}%`,
      }}
    />
  )
}

function PadButton({
  icon,
  label,
  onClick,
}: {
  icon: string
  label: string
  onClick?: () => void
}): ReactElement {
  return (
    <TextButton
      size="xs"
      disabled={!onClick}
      iconLeft={<DashboardIcon name={icon} size={10} />}
      iconLeftSize={10}
      onClick={onClick}
    >
      {label}
    </TextButton>
  )
}

function DrawPad({
  strokes,
  onStroke,
  onUndo,
  onRedo,
  onClear,
}: {
  strokes: ReadonlyArray<Stroke>
  onStroke: (stroke: Stroke) => void
  onUndo?: () => void
  onRedo?: () => void
  onClear: () => void
}): ReactElement {
  // The stroke under the finger. One finger at a time: a second would make it jump.
  const [current, setCurrent] = useState<Stroke | null>(null)
  const pointer = useRef<number | null>(null)

  /** From the screen to the pad, which is narrower than 619 on a phone. */
  function pointOf(event: PointerEvent<SVGSVGElement>): Point {
    const box = event.currentTarget.getBoundingClientRect()
    const scale = box.width ? PAD.width / box.width : 1
    return { x: (event.clientX - box.left) * scale, y: (event.clientY - box.top) * scale }
  }

  function finish(event: PointerEvent<SVGSVGElement>): void {
    if (event.pointerId !== pointer.current) return
    pointer.current = null
    if (current) onStroke(current)
    setCurrent(null)
  }

  return (
    <div
      className={`${PAD_BOX} bg-bg-primary`}
      style={{ aspectRatio: `${PAD.width} / ${PAD.height}` }}
    >
      <GuideLine />
      <svg
        role="img"
        aria-label={strokes.length ? 'Your signature' : 'Draw your signature here'}
        viewBox={`0 0 ${PAD.width} ${PAD.height}`}
        // `touch-none`: a finger draws rather than scrolling the page.
        className="absolute inset-0 size-full cursor-crosshair touch-none text-text-primary"
        onPointerDown={(event) => {
          if (pointer.current !== null || event.button !== 0) return
          pointer.current = event.pointerId
          event.currentTarget.setPointerCapture?.(event.pointerId)
          setCurrent([pointOf(event)])
        }}
        onPointerMove={(event) => {
          if (event.pointerId !== pointer.current) return
          const point = pointOf(event)
          setCurrent((stroke) => [...(stroke ?? []), point])
        }}
        onPointerUp={finish}
        onPointerCancel={finish}
      >
        <path
          d={[...strokes, ...(current ? [current] : [])].map(strokePath).join('')}
          fill="none"
          stroke="currentColor"
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {strokes.length || onRedo ? (
        <div className="absolute top-[10px] right-[10px] flex gap-[10px]">
          <PadButton icon="undo-outline" label="Undo" onClick={onUndo} />
          <PadButton icon="redo-outline" label="Redo" onClick={onRedo} />
          <PadButton icon="trash-solid" label="Clear" onClick={onClear} />
        </div>
      ) : null}
    </div>
  )
}

export { AddSignatureDialog }
