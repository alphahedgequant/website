// Browser only: where the α glyph has ink, as [x, y] in -1..1.
export function glyphSpots() {
  const c = document.createElement("canvas"); c.width = c.height = 220;
  const x = c.getContext("2d", { willReadFrequently: true }); if (!x) return [];
  x.font = "italic 250px Georgia, serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("α", 110, 96);
  const d = x.getImageData(0, 0, 220, 220).data, out = [];
  for (let i = 0; i < 220; i += 2) for (let j = 0; j < 220; j += 2) if (d[(i * 220 + j) * 4 + 3] > 120) out.push([(j - 110) / 105, (110 - i) / 105]);
  return out;
}

