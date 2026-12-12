# Flapping bird

A bird that floats above the page on one paper strip, after the card in
`references/bird`. The strip is glued to both pages. Its X-square folds like a
waterbomb. Opening the book unfolds it, sweeping the wings out toward the head;
closing it tucks the wings inside so that everything lies flat. The viewer keeps the bottom page flat and turns only the
top page.

This model is inspired by [this Instagram reel.](https://www.instagram.com/reel/DNGOx1MRq75/)
It isn't quite as elaborate since it would need additional page and wing contact factors
built into the solver to determine the motion.

## Frame

The bird uses its own frame, `spine_y_bottom_page_fixed_z_up`:

- the spine runs along +y through the origin
- the bottom page is fixed in z = 0, on the +x side
- at book angle θ the top page points along (cos θ, 0, sin θ): it lies on the
  bottom page at 0° and flat on the −x side at 180°

Gravity stays (0, 0, −9.81) m/s², so the book lies on a table with its bottom
page flat. The other models keep their symmetric frame.

## The strip

The model uses the card's measurements at full size
(`references/bird/strip measurements.png`). The strip is 3¼ in long and ⅝ in
wide, and it runs perpendicular to the spine. Every pencil line is a fold.

| Segment | Length | Role |
|---|---:|---|
| Top tab | ½ in | glued to the top page |
| Body segment | 1⅛ in | the bird is glued on it |
| X-square | ⅝ in | creased on both diagonals |
| Link | ¼ in | joins the square to the bottom tab |
| Bottom tab | ¾ in | glued to the bottom page |

The bird is a flat top-view silhouette, glued only on the body segment. Its
head runs on past the body fold, over the square. Each wing is glued to one of
the two square triangles next to the link: the right halves of the top and
bottom triangles (`references/bird/wings glued.png`).

## Mechanism

In the xz cross-section the folds are the points A (top-page fold), F2 (body
segment | square), M (centre of the square), F3 (square | link) and C
(bottom-page fold).

**The waterbomb.** The square's two side triangles, L (toward the body) and R
(toward the link), turn about M. Its top and bottom triangles tuck in between
them along the diagonals, each folding along its midline. The direction m of
each tuck midline makes 45° with both diagonals next to it. With vL and vR the
unit directions from M to F2 and F3, and cos φ = vL · vR:

    m = (2(vL + vR) + (1 − cos φ)·ŷ) / (3 + cos φ)

Flat (φ = 180°) this gives m = ŷ. Fully collapsed (φ = 0°) it gives
m = vL: the tucks lie flat between L and R, and each wing has turned 90° to lie
along the strip, as in `references/bird/wings collapsed.png`. At F3, M and F2
the strip folds back on itself, which layering requires: M is a mountain seen
from above, so the tucks and wings fold toward the page.

**Fold schedule.** For a given θ the strip still has two free motions:

- δ, how far the link has tipped over from vertical, away from the spine
- φ, how far the square has folded at M (180° is flat)

On the real card, paper stiffness and page contact settle them. The model reads
both from `fold_schedule`, a table of [θ, δ, φ] in degrees every 2.5°, and
interpolates linearly between rows. From δ and φ the pose follows in closed
form (`birdPoseFrom`):

- F3 is the top of the link
- F2 lies `body_m` from A and 2s·sin(φ/2) from F3
- M is the apex of the folded square

The tabs go where the designed 180° shape puts them. There the body fold F2 is
½ in up, the square is flat and the link stands vertical, which gives
a = 8.96 mm (0.353 in) from the spine for the top-page fold. The bottom-page
fold is at c = a + body − link = 31.19 mm, so the strip folds flat when the
book closes.

**Fitted to the photos.** `experiments/bird-schedule.mjs` generates the table.
It follows the wing sweep in `references/bird/open 1–3`: the wing axis's turn
toward the tail, seen from above, measured from the bird's body.

| Photo | Book opening (estimated) | Sweep |
|---|---:|---:|
| open 1 | about 100° | about 20° |
| open 2 | about 130° | about 10° |
| open 3 | about 180° | about 0° |

Fitted law: sweep(θ) = 90°·(1 − θ/180°)^1.8. It reaches 90° closed, where each
wing lies along the strip.

Working down from 180° in 0.5° steps, the script picks the (δ, φ) close to the
previous step that best matches the sweep. Every part must stay at least
0.3 mm·sin(min(θ, 60°)) off both pages and below the bird's plane. At 0° the
strip is forced flat.

- **52.5° to 180°:** the link stays vertical, and the square folds gradually as
  the book closes. The sweep follows the fitted law to within 0.5°.
- **Below 52.5°:** the body nears the top page and the wings near the bottom
  page. The link tips over, and the sweep runs up to 7° off the law.

Opening the book therefore turns the wings from lying along the strip
(pointing at the tail) out toward the head. From 50° to 180° the wing tips
move 17 mm toward the head. The glued roots turn in place under the bird.

| Book θ | δ | φ | Sweep | Fitted law | Body fold height | Beak height | Far wing tip x | Far wing tip height | Top-page fold | Tuck midline | Wing hinge |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 180° | 0.0° | 180.0° | 0.0° | 0.0° | 12.7 mm | 27.6 mm | 28.5 mm | 7.5 mm | 153.6° | 180.0° | 180.0° |
| 150° | 0.0° | 174.5° | 3.5° | 3.6° | 15.8 mm | 29.1 mm | 27.2 mm | 6.0 mm | 126.6° | 174.5° | 172.2° |
| 130° | 0.0° | 168.5° | 8.9° | 9.0° | 18.0 mm | 31.1 mm | 25.2 mm | 4.8 mm | 107.0° | 168.5° | 163.8° |
| 100° | 0.0° | 157.6° | 20.8° | 20.9° | 20.4 mm | 34.0 mm | 20.6 mm | 4.6 mm | 76.0° | 157.6° | 148.7° |
| 90° | 0.0° | 153.0° | 25.8° | 25.8° | 20.9 mm | 34.8 mm | 18.8 mm | 4.9 mm | 65.3° | 153.0° | 142.6° |
| 60° | 0.0° | 134.5° | 43.2° | 43.4° | 20.9 mm | 36.3 mm | 12.6 mm | 7.4 mm | 32.6° | 134.5° | 118.6° |
| 50° | 3.9° | 126.2° | 49.6° | 50.1° | 20.5 mm | 36.4 mm | 11.1 mm | 7.9 mm | 21.6° | 126.2° | 108.7° |
| 40° | 20.3° | 115.5° | 56.8° | 57.3° | 19.3 mm | 35.2 mm | 10.7 mm | 6.1 mm | 11.7° | 115.5° | 96.5° |
| 30° | 34.6° | 102.8° | 64.3° | 64.8° | 17.5 mm | 32.8 mm | 10.5 mm | 4.4 mm | 2.8° | 102.8° | 83.0° |
| 20° | 54.1° | 69.7° | 78.8° | 72.8° | 12.7 mm | 24.1 mm | 10.3 mm | 2.5 mm | 0.2° | 69.7° | 52.4° |
| 10° | 72.3° | 33.3° | 87.4° | 81.2° | 6.5 mm | 12.2 mm | 11.1 mm | 1.3 mm | 0.1° | 33.3° | 23.9° |
| 0° | 90.0° | 0.0° | 89.8° | 90.0° | 0.0 mm | 0.0 mm | 11.5 mm | 0 | 0.0° | 0.0° | 0.0° |

Fold angles are the unsigned dihedrals the mesh probes measure (180° is flat).
A top-page fold near 0° means the body lies folded back over its tab, against
the top page. x is measured from the spine.

**Height.** The body fold is at least ½ in up from 20° to 180°. The body segment
is a straight plank from A, so its tail end is lower: at 180° it starts on the
page at A. The bird pitches nose-up, and the beak is 27.6 mm up at 180°.

**Nothing passes through anything.** The tests check, at 38 openings (most of
them between table rows), that:

- no vertex lies behind either page
- the square, its tucks, the wings and the link stay on the page side of the
  bird's plane
- each wing stays on its own side of the strip

## Geometry

All values are in `configs/bird.json`.

| Quantity | Key | Value |
|---|---|---|
| Strip width, X-square side | `strip_width_m` | 0.015875 m |
| Tabs | `top_tab_m`, `bottom_tab_m` | 0.0127 m, 0.01905 m |
| Body segment, link | `body_m`, `link_m` | 0.028575 m, 0.00635 m |
| Body fold height at 180° | `open_body_height_m` | 0.0127 m |
| Fold schedule, [θ, δ, φ] every 2.5° | `fold_schedule` | generated |
| Strip centre line | `centre_y_m` | 0.042 m |

The bird outline is given in strip coordinates (u along the strip from the
top-page fold, y across). The tail edge sits on the top-page fold and the beak
62 mm along. The bird is wider than the strip over the whole body segment.
Each wing (`wing_outline`, in coordinates from the square's centre) has a
rounded leading edge toward the head and a scalloped, feathered trailing edge
toward the tail. It is up to 11 mm wide and its tip is 34 mm out. It stays
inside its tuck half's 45° sector (0 ≤ x ≤ y), so it never crosses the square.

The wings are smaller than in the photos, because the model has no page contact
to let them rest on the page:

- **Toward the head (larger x):** the leading edge dips toward the bottom page
  as the square folds. A 12 mm wing clears it by only 0.26 mm, and a 16 mm wing
  goes 1.7 mm through it.
- **Toward the tail (x < 0):** the trailing edge would lift clear of the page,
  but closed, each wing point (x, y) lands x across the centre line. Wing area
  at x < 0 therefore takes each wing through the other in the last 10–20° of
  closing, by up to |x|.

## Mesh

The pattern is cut into 13 polygons: the two tabs, the body, the head, L, R,
the four tuck halves, the link and the two wings. Their edges are split into
pieces of at most 7 mm (`BIRD_EDGE_M`). Ear clipping with Delaunay edge flips
then gives base triangles, each subdivided into n² triangles. Every triangle
has angles above 10°.

Strip vertices are keyed by their flat position, so every piece shares them
along its folds. The head and the wings are separate layers. They share
vertices with the strip only where they leave it:

- the head along the body fold
- each wing along its tuck half's top edge

Each piece is placed by an isometry of the flat pattern, and the tests check
every edge length.

Panels:

| Panel | Pieces |
|---:|---|
| 0 | body, head, left tuck halves, link |
| 1 | L and R |
| 2 | tabs |
| 3 | far wing with its tuck half |
| 4 | near wing with its tuck half |

Creases cover all ten folds: both page folds, the body and link folds, the four
diagonals and the two tuck midlines. On the real card the midlines are not
creased; there the paper bends.

| n | Vertices | Triangles | Crease segments | Pinned vertices |
|---:|---:|---:|---:|---:|
| 2 | 294 | 444 | 48 | 60 |
| 4 | 1031 | 1776 | 96 | 190 |
| 8 | 3837 | 7104 | 192 | 666 |

## Viewer

Choose **Flapping bird · X-square strip**. The book opens to 150°, with the
camera in front of and above the fixed bottom page.

- The strip and the bird use the panel colours. The wings and their tuck
  halves are sand.
- Fold lines are drawn along every crease.
- Landmarks:
  - H: beak
  - T: tail fold
  - B: body fold
  - X: square centre
  - WF/WN: far and near wing tips

**Rigid only.** The flexible model is turned off for the bird. Beyond the
prescribed schedule, the strip has two free motions that only crease stiffness
and page contact hold. The solver has no contact, and at the crease stiffness
presets gravity would fold the bird down through the page.

## Tests

`tests/bird.test.js` checks:

- validation, and that the segment lengths match the measured strip
- the designed 180° shape (body fold ½ in up, flat square, vertical link) and
  the flat closed shape
- that the square opens and the link stands up steadily, with no vertex moving
  more than 1.2 mm per 0.25° step
- the wing sweep against the photos and the fitted law, and the tips moving
  toward the head
- isometry of every edge, both pages, the bird's plane and the strip's
  centre line, at 38 openings
- the probes against the closed-form angles
- heights, and the closed layout with the wings turned along the strip
- fold lengths, pins, the glued layers, exact area and triangle quality
- crease rest at 180°, and the rigid export

To regenerate the schedule after changing the strip, the bird or the wings,
run `node experiments/bird-schedule.mjs --write`.

## Limitations

- The fold schedule stands in for paper stiffness and contact. It is fitted to
  three photos, with book angles estimated by eye.
- The glued wing roots turn in place under the bird; the whole sweep comes
  from the wings turning about the tuck diagonals.
- The wings are smaller than the card's (11 mm wide, tip 34 mm out) to stay
  clear of the page and of each other without contact.
- The tuck midlines are modelled as hinges, though the card leaves them
  uncreased.
- Zero thickness: closed, the layers coincide.
