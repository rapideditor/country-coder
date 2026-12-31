# Lessons

## Fixing overlaps and gaps between borders

`format-json` fails if two regions overlap, or if there's a gap between them. The usual cause is a border point that only one neighbor has. To fix it, add that point to the other region too. Rounding isn't a cause, because both sides round the same way.

**Adding a point can move a long sea border.** The straight edge bends to meet the new point, which can leave a strip of sea that belongs to no region (about 480 km² in the Gulf, when the overlap between the US and Cuba was fixed). `format-json` can't see that if the strip is open to the sea. After a fix, compare each changed region with its old geometry (`OverlayOp.difference`, both ways). If too much moved, also add the point where the two borders cross.

## Gaps that `format-json` ignores

- **Large enclosed gaps between three or more regions** are open sea. So if a region lacks a point where three regions meet, `format-json` may miss the gap (it missed about half in a test). A point between two regions is always caught. The three smallest are thin triangles where three regions meet: Saint-Barthélemy, Saint-Martin and Sint Maarten (71 km²), the Chagos atolls (342 km²), and East Timor, Maluku and the Lesser Sunda Islands (403 km²).
- **Narrow gaps open to the sea** are where two sea borders meet at a point and then diverge. In December 2026 there were 182, and none needed fixing, so there's no check for them.

## JSTS

- Overlay results can mix points, lines, polygons and empty polygons. Keep only the parts with an area.
- A gap between regions that touch only at points isn't a hole in their union. Subtract the union from a box around the world instead.
- Overlay operations can throw "found non-noded intersection" when two borders almost match. `EnhancedPrecisionOp` doesn't help, because its fallback calls `isValid()`, which needs `monkey.js`.
