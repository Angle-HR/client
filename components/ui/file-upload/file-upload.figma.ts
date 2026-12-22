// File and image upload, copied from Figma (Open HR), read 27 Nov 2026:
// - .Subcomponents/File upload/Progress bar            4925:10580 (3)
// - .Subcomponents/File upload 📂/Status text           4925:10630 (3)
// - .Subcomponents/File upload 📂/FileTypeItem          4935:41810 (7)
// - .Subcomponents/File upload 📂/FileType(s)           4937:48058 (3)
// - .Subcomponents/File upload 📂/FileDropzoneText      4937:47369 (4)
// - Inputs/FileUploadedItem 📁                          4927:10639 (8)
// - Inputs/File Upload 📁                               4944:11786 (19)
// - Inputs/ImageUpload 🖼️                               4939:50113 (13)
// The older sets on the page (file-image, file-list-item, file-upload-card,
// uploaded-files …, 916:*) aren't used by anything and aren't built.
// Tests in components/ui/__tests__/file-upload-figma.test.tsx check the code
// against this file.

type FileUploadState = 'rest' | 'hover' | 'error'

/** A 2px track, fully rounded, with a 0.2px inside stroke. The fill is the progress. */
const PROGRESS_BAR = {
  height: 2,
  radius: 20,
  track: { bg: 'bg-transparent-light', stroke: 'border-transparent-lighter', strokeWidth: 0.2 },
  fill: {
    neutral: 'bg-progress-bar-info',
    success: 'bg-progress-bar-success',
    error: 'bg-progress-bar-error',
  },
} as const

/**
 * "Uploading · 42%": Inter/Caption/S/Regular (10/16) trimmed to the cap
 * height (7px tall), 2px apart. The label and dot share a colour; the value
 * is text/primary. On error the value is a 10px Text button, "Try again",
 * underlined on hover.
 */
const STATUS_TEXT = {
  style: 'Inter/Caption/S/Regular',
  gap: 2,
  height: 7,
  neutral: { label: 'Uploading', colour: 'text-secondary' },
  success: { label: 'Uploaded', colour: 'text-secondary' },
  error: { label: 'Upload failed', colour: 'text-error', retry: 'Try again' },
  value: 'text-primary',
  retryButton: { size: 'xs', underline: 'hover' },
} as const

/**
 * A 39.6 × 55.8 paper tile: bg/secondary, a 0.45px border/Transparent/medium
 * inside stroke, 4.5px corners, a drop shadow (0 0.45 0.9). Word, PDF and
 * Excel carry the format's 14.4px company image; CSV and JSON a coloured
 * label (green/4, aqua/4, white Inter Semi Bold 6.6). Shipped as flattened
 * exports in public/icons/file-types/<type>.svg.
 */
const FILE_TYPE_ITEM = {
  width: 39.6,
  height: 55.8,
  types: ['image', 'excel', 'csv', 'json', 'word', 'pdf'],
} as const

/**
 * The tiles above the dropzone text, in a 138 × 70 frame centred in the
 * dropzone. x/y is the tile's own top-left corner after rotating about it;
 * Figma's rotation is anticlockwise.
 */
const FILE_TYPES = {
  frame: { width: 138, height: 70 },
  image: [{ type: 'image', x: 49.2, y: 7.1, rotation: 0 }],
  document: [
    { type: 'word', x: 26.6, y: 11.3, rotation: 10.7 },
    { type: 'pdf', x: 72.8, y: 3.4, rotation: -13 },
  ],
  spreadsheet: [
    { type: 'json', x: 14.1, y: 9.4, rotation: 6.2 },
    { type: 'csv', x: 47.2, y: 2.9, rotation: 0 },
    { type: 'excel', x: 85.3, y: 3.3, rotation: -13 },
  ],
} as const

/**
 * Two centred rows 10px apart.
 * Row 1: a 24px Blue button "Attach" with paper-clip (solid) before it
 *   (Tertiary in the app, Secondary when 🌐 Live on the website), then the
 *   main text, Inter/Body/xS/Regular (12) in text/Secondary, 2px apart
 *   (6px when live). On error the main text is text/Error.
 * Row 2: formats · max size, Inter/Caption/S/Regular in text/Tetiary, 3px apart.
 */
const DROPZONE_TEXT = {
  gap: 10,
  row: { gap: 2, liveGap: 6 },
  attach: {
    label: 'Attach',
    size: 'sm',
    accent: 'blue',
    variant: 'tertiary',
    liveVariant: 'secondary',
    icon: 'paper-clip-solid',
  },
  main: { style: 'Inter/Body/xS/Regular', text: 'or drag and drop here', colour: 'text-secondary' },
  error: { text: 'Upload failed. Try again.', colour: 'text-error' },
  hint: { style: 'Inter/Caption/S/Regular', gap: 3, colour: 'text-tertiary' },
} as const

/**
 * A file in the list.
 *
 * Loading / success / error, not wrapped: the file row, then the progress bar
 * 6px below, full width. The row (8px gaps): the file's company image (20px)
 * in a 32px container (bg/Transparent/light, 7px corners, 6px padding); the
 * name, Inter/Body/S/Medium in text/Secondary, truncated; the status text 8px
 * under the name's cap; a 24px Tertiary IconButton with x-mark (solid).
 *
 * Wrapped: a card, bg/secondary, 0.5px border/Transparent/medium inside, 12px
 * corners, padding 12/6/12/12, 12px between the row and the bar; the image is
 * 24px with no container; the bar stops 6px short of the right.
 *
 * Completed: a 24px list item, 6px in on the left and 1px on the right, 8px
 * gaps: the 14px image (with border), the name in Inter/Body/S/Regular
 * text/Secondary, and two 24px light-w-hover IconButtons 2px apart,
 * arrow-down-tray and x-mark (solid). Wrapped: it hugs its content on
 * bg/Transparent/light with 7px corners.
 */
const UPLOADED_ITEM = {
  progress: {
    gap: 6,
    rowGap: 8,
    imageContainer: { size: 32, padding: 6, radius: 7, bg: 'bg-transparent-light' },
    image: 20,
    name: { style: 'Inter/Body/S/Medium', colour: 'text-secondary' },
    nameToStatus: 8,
    remove: { variant: 'tertiary', size: 'sm', icon: 'x-mark' },
  },
  wrapped: {
    bg: 'bg-secondary',
    border: 'border-transparent-medium',
    borderWidth: 0.5,
    radius: 12,
    padding: { top: 12, right: 6, bottom: 12, left: 12 },
    gap: 12,
    image: 24,
    barInsetRight: 6,
  },
  completed: {
    height: 24,
    padding: { left: 6, right: 1 },
    gap: 8,
    radius: 7,
    image: 14,
    /** PDF's red tile only (Figma 10670:733183); Word's image has no tile. */
    pdfImage: { radius: 3, stroke: 0.5 },
    name: { style: 'Inter/Body/S/Regular', colour: 'text-secondary' },
    buttons: { variant: 'light-w-hover', size: 'sm', gap: 2, icons: ['arrow-down-tray', 'x-mark'] },
    wrappedBg: 'bg-transparent-light',
  },
  /** The company image per format. CSV files use Excel's. */
  glyph: { word: 'word', pdf: 'pdf', excel: 'excel', csv: 'excel', json: 'json' },
} as const

/**
 * The empty field, by Type. Label (label-wrapper) and helper (inset 3px) 6px
 * from it (8px for Button). No motion in Figma.
 */
const FILE_UPLOAD = {
  gap: 6,
  button: {
    gap: 8,
    width: 186,
    button: { variant: 'primary', accent: 'default', size: 'md', icon: 'arrow-up-tray-solid' },
    label: 'Upload file',
  },
  small: {
    size: 72,
    radius: 8,
    icon: { name: 'document-arrow-up-outline', size: 20 },
    rest: {
      bg: 'bg-transparent-light',
      border: 'border-transparent-lighter',
      icon: 'text-tertiary',
    },
    hover: { bg: 'bg-transparent-medium', border: null, icon: 'text-secondary' },
    error: { bg: 'bg-danger', border: 'border-transparent-lighter', icon: 'text-tertiary' },
    /** On error the helper turns red and carries the message. */
    errorHelper: true,
  },
  medium: {
    width: 300,
    height: 90,
    radius: 8,
    gap: 14,
    textGap: 6,
    icon: { name: 'document-arrow-up-solid', size: 20, colour: 'text-secondary' },
    rest: { bg: 'bg-transparent-light', border: 'border-transparent-lighter' },
    hover: { bg: 'bg-transparent-medium', border: null },
    error: { bg: 'bg-danger', border: 'border-transparent-lighter' },
    main: {
      text: 'Click to upload or drag and drop',
      colour: 'text-secondary',
      error: 'Upload failed',
    },
    sub: { colour: 'text-tertiary', errorColour: 'text-error' },
  },
  large: {
    width: 300,
    radius: 8,
    padding: { y: 24, x: 12 },
    gap: 14,
    dash: [2, 2],
    rest: { bg: null, border: 'border-transparent-medium' },
    hover: { bg: 'bg-transparent-lighter', border: 'border-transparent-medium' },
    error: { bg: null, border: 'border-input-error' },
  },
  /** The format list in the hint, by File Type. */
  formats: { document: ['DOCX', 'DOTX', 'PDF'], spreadsheet: ['JSON', 'CSV', 'XLS', 'XLSX'] },
  uploaded: {
    list: { gap: 2 },
    listPlain: {
      gap: 16,
      itemGap: 2,
      divider: { width: 0.5, colour: 'border-transparent-medium' },
    },
    grid: { gap: 4 },
    /** Single and Grid: a box when Wrapped, 6/16/6/6 padding (6/16/6/0 not wrapped). */
    box: {
      padding: { top: 6, right: 16, bottom: 6, left: 6 },
      bg: 'bg-transparent-lighter',
      border: 'border-transparent-lighter',
      radius: 8,
    },
    /** "Add more upload ?": a 24px Secondary Blue "Add" with plus, and Body/xS text, 6px apart, 7px above and below. */
    add: {
      label: 'Add',
      icon: 'plus-solid',
      variant: 'secondary',
      accent: 'blue',
      size: 'sm',
      gap: 6,
      paddingY: 7,
      text: 'or drag and drop files here',
    },
  },
} as const

/** The image upload: the file upload's frames with the photo-upload icon. */
const IMAGE_UPLOAD = {
  gap: 6,
  button: { gap: 6, label: 'Upload image' },
  icon: { small: 'photo-upload-outline', medium: 'photo-upload-solid' },
  formats: ['SVG', 'WebP', 'PNG', 'JPEG'],
  uploaded: {
    /** Small: the image as a 44px square avatar, 8px corners. */
    small: { size: 44, radius: 8 },
    /** Medium: a removable default Chip with a 14px blue icon avatar (photo, solid). */
    medium: { chip: true, avatar: { type: 'icon', colour: 'blue', icon: 'photo-solid', size: 14 } },
    /** Large: the same Chip with the image itself as a 14px avatar (with border). */
    large: { chip: true, avatar: { type: 'image-border', size: 14 } },
  },
} as const

/*
 * Figma oddities, kept:
 * - Small and Medium lose their border on hover; Large keeps it.
 * - On error only Small turns the helper red; Medium and Large show the
 *   message inside the field and keep a grey helper.
 * - Button keeps its label and helper 8px away; everywhere else it's 6px
 *   (ImageUpload's Button is 6px too).
 * - The error bar in FileUploadedItem is 2px long: the bar shows how far the
 *   upload got before it failed.
 * - The status text component's own neutral variant reads "Uploaded · 42%";
 *   the file item overrides it to "Uploading", which is what's built.
 *
 * Figma slips, not copied:
 * - File Upload's Small and Medium error show the image upload's photo icon
 *   and "Use SVG, WebP, PNG or JPEG": the code keeps the document icon and
 *   lists the file's own formats.
 * - The JSON-CSV-Excel dropzone lists "DOCX, DOTX, PDF".
 * - Uploaded-List-Plain's first divider is 1px border/notification; the rest
 *   are 0.5px border/Transparent/medium, which all of them use here.
 * - The wrapped Completed item's remove icon is x-mark Outline; the unwrapped
 *   one is Solid. Solid is used for both.
 * - FileDropzoneText's "Error subtext" property isn't shown in any variant.
 *
 * Not in Figma, kept in code:
 * - Keyboard focus shows the Hover look; Figma has no focus state.
 * - Dragging a file over the field shows the Hover look.
 * - Disabled (no Figma state): 40% opacity, no pointer.
 * - "all" files at Large has no tiles (Figma only draws Word/PDF and
 *   JSON/CSV/Excel).
 * - The download button shows only when there's something to download
 *   (`onDownload`); Figma always shows it.
 * - Small image upload: a remove button over the image on hover and focus.
 * - Image files in the list show a blue photo icon avatar, as the image
 *   upload's Medium chip does.
 */

export {
  DROPZONE_TEXT,
  FILE_TYPE_ITEM,
  FILE_TYPES,
  FILE_UPLOAD,
  IMAGE_UPLOAD,
  PROGRESS_BAR,
  STATUS_TEXT,
  UPLOADED_ITEM,
}
export type { FileUploadState }
