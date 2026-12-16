// The "→" that Figma's text links end with ("Signup →", "Request a new code →"),
// drawn as Inter Medium draws it.
//
// Why not the character: the Inter we load from Google (next/font, latin
// subset) has no "→", and no Google subset of Inter does, so browsers drew it
// in Arial through "Inter Fallback": longer and thinner than in Figma.
//
// The outline is Figma's (Text button "Signup →", node I3573:180032;2861:31098,
// exported at 13px; baseline at y 9.83313). The box is the glyph's advance from
// Inter Medium 4.001 (1954 of 2048 units, side bearings 256 and 202), so the
// space before it and the text around it sit where they do in Figma. Sized in
// em, it follows the label's font size and colour, and sits on its baseline.

interface TextArrowProps {
  className?: string
}

function TextArrow({ className = '' }: TextArrowProps) {
  return (
    <svg
      viewBox="45.927 1.38959 12.4033 8.61431"
      fill="none"
      aria-hidden="true"
      // 0.954em wide (the advance), 0.6626em tall (the ink), its bottom 0.171px
      // at 13px (0.0131em) under the baseline, as the glyph's is.
      className={`inline-block h-[0.6626em] w-[0.9541em] shrink-0 overflow-visible align-[-0.0131em] ${className}`}
    >
      <path
        d="M52.7455 10.0039L51.9146 9.18221L54.7999 6.29691H47.552V5.09662H54.7999L51.9146 2.21594L52.7455 1.38959L57.0527 5.69677L52.7455 10.0039Z"
        fill="currentColor"
      />
    </svg>
  )
}

export { TextArrow }
