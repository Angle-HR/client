import { describe, expect, it } from 'vitest'

import { pasteHtml, pasteText } from '../textarea/paste-html'

const LINE = 'line-height:1.38;margin-top:0pt;margin-bottom:0pt;'
const RUN = 'font-size:11pt;font-family:Arial,sans-serif;color:#000000;white-space:pre-wrap;'

describe('pasting into rich text keeps the formatting it was copied with', () => {
  it('Google Docs: styled bold, italic and underline, its lines as lines, a blank line as a new paragraph', () => {
    const html =
      `<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1">` +
      `<p dir="ltr" style="${LINE}"><span style="${RUN}font-weight:700;text-decoration:none;">Business Name:</span>` +
      `<span style="${RUN}font-weight:400;text-decoration:none;"> Vercotus</span></p>` +
      `<p dir="ltr" style="${LINE}"><span style="${RUN}font-weight:400;font-style:italic;">Email: a@b.com</span></p>` +
      `<br>` +
      `<p dir="ltr" style="${LINE}"><span style="${RUN}font-weight:400;text-decoration:underline;">Date</span></p></b>`
    expect(pasteHtml(html)).toBe(
      '<p><b>Business Name:</b> Vercotus<br><i>Email: a@b.com</i></p><p><u>Date</u></p>',
    )
  })

  it('mail and notes apps: one <div> per line, an empty one between paragraphs', () => {
    expect(
      pasteHtml(
        '<div>Business Name: Vercotus</div><div>Email: x@y.com</div><div><br></div><div>Co-Founder</div>',
      ),
    ).toBe('<p>Business Name: Vercotus<br>Email: x@y.com</p><p>Co-Founder</p>')
  })

  it('Word: spaced paragraphs, No Spacing lines, its bulleted and numbered lists, no blank paragraphs', () => {
    const html = `<html><head><style><!-- p.MsoNormal {margin-top:0in;margin-bottom:8.0pt;} p.MsoNoSpacing {margin:0in;} --></style></head><body>
<p class=MsoNormal><b><span lang=EN-GB>Role</span></b><span lang=EN-GB> overview</span></p>
<p class=MsoNoSpacing>Line one</p>
<p class=MsoNoSpacing>Line two</p>
<p class=MsoListParagraphCxSpFirst style='text-indent:-.25in;mso-list:l0 level1 lfo1'><![if !supportLists]><span style='font-family:Symbol'><span style='mso-list:Ignore'>·<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp; </span></span></span><![endif]>First</p>
<p class=MsoListParagraphCxSpLast style='text-indent:-.25in;mso-list:l0 level1 lfo1'><![if !supportLists]><span><span style='mso-list:Ignore'>·<span>&nbsp; </span></span></span><![endif]>Second</p>
<p class=MsoListParagraph style='mso-list:l1 level1 lfo2'><span style='mso-list:Ignore'>1.<span>&nbsp;</span></span>Numbered</p>
<p class=MsoNormal><o:p>&nbsp;</o:p></p>
</body></html>`
    expect(pasteHtml(html)).toBe(
      '<p><b>Role</b> overview</p><p>Line one<br>Line two</p><ul><li>First</li><li>Second</li></ul><ol><li>Numbered</li></ol>',
    )
  })

  it('a web page: headings, nested lists, strikethrough and links stay; fonts, colours, images and scripts go', () => {
    const html =
      '<h4 style="color:red">Role</h4><div class="x"><b>Bold</b> <a href="https://example.com/x?a=1&b=2">link</a><img src="x"></div>' +
      '<ul><li>One<ul><li>Nested</li></ul></li><li><p>Two</p></li></ul><script>x</script>' +
      '<p><s>Old</s> <span style="font-size:30px;color:red;font-family:Comic Sans MS">New</span></p>' +
      '<a href="javascript:alert(1)">bad</a>'
    expect(pasteHtml(html)).toBe(
      '<h3>Role</h3><p><b>Bold</b> <a href="https://example.com/x?a=1&amp;b=2">link</a></p>' +
        '<ul><li>One<ul><li>Nested</li></ul></li><li>Two</li></ul><p><s>Old</s> New</p><p>bad</p>',
    )
  })

  it('a heading is not bolded again, and a link is not underlined again', () => {
    expect(
      pasteHtml('<h2><b>Title</b></h2><p><a href="mailto:a@b.com"><u>Mail</u></a> us</p>'),
    ).toBe('<h2>Title</h2><p><a href="mailto:a@b.com">Mail</a> us</p>')
  })

  it('one paragraph goes in as its text, into the paragraph at the cursor', () => {
    expect(pasteHtml('<span>just <b>this</b></span>')).toBe('just <b>this</b>')
  })

  it('pasted between words, it keeps the spaces it was copied with', () => {
    expect(pasteHtml('<span style="font-weight:700">big </span>', 'big ')).toBe('<b>big</b> ')
    expect(pasteHtml('<p>\n  word\n</p>', ' word')).toBe(' word')
  })

  it('source whitespace is not shown: no line starts or ends with a space', () => {
    expect(pasteHtml('<p>\n  Hello\n  <b>world</b>  \n</p>')).toBe('Hello <b>world</b>')
  })

  it('plain text: each line a line, a blank line between paragraphs', () => {
    expect(pasteText('Line one\nLine two\n\nNext')).toBe('<p>Line one<br>Line two</p><p>Next</p>')
  })
})
