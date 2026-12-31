# Lessons

## Checking the borders for overlaps and gaps

Regions with a geometry shouldn't overlap, and neighbors should share the exact same points along their border. `format-json` only checks each geometry on its own, so after changing borders, check them against each other with a throwaway JSTS script:

- **Overlaps:** intersect every pair of geometries whose bounding boxes overlap (`OverlayOp.intersection`). Any area above zero is an overlap. It takes a second or two.
- **Enclosed gaps:** union everything (`UnionOp.union`) and list the holes. The 16 that are left are open sea, and the smallest is about 400 km². A small one is a mistake.
- **Gaps open to the sea:** grow the union slightly and shrink it back (`BufferOp.bufferOp`, about 50 m), then subtract the original. Most of what fills in is where two sea borders meet at a point and then diverge, which is fine.

The usual cause is a point that only one neighbor has: it sits just inside the other's straight edge. To fix it, add that point to the other region too. Rounding isn't a cause, because both sides round the same way.

In December 2026 this found six overlaps, the largest 106 km² (Canada and Saint Pierre and Miquelon), and no gaps that needed fixing.
