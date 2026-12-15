#set page(
  margin: (
    top: 2cm,
    bottom: 2cm,
    left: 2cm,
    right: 2cm,
  ),
)

#set text(
  lang: "ru",
  size: 14pt,
  font: "New Computer Modern",
)

#show heading: it => {
  it
  v(0.5em)
}
#show heading: it => text(fill: navy, it)
#show heading.where(level: 1): it => text(size: 19pt, it)
#show heading.where(level: 2): it => text(size: 17pt, it)
#show heading.where(level: 3): it => text(size: 15pt, it)
#show heading.where(level: 4): it => text(size: 14pt, it)

#include "front_page.typ"

#set page(
  numbering: "1",
  number-align: center,
)

#outline(
  title: [Содержание],
  depth: 3,
)
#pagebreak()

#set par(justify: true)
#include "content.typ"
