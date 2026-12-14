export const PAGE_SIZES = Object.freeze({
  a4: Object.freeze({
    id: "a4",
    label: "A4",
    cssName: "A4",
    widthMm: 210,
    heightMm: 297,
    widthPt: 595.28,
    heightPt: 841.89,
  }),
  letter: Object.freeze({
    id: "letter",
    label: "US Letter",
    cssName: "letter",
    widthMm: 215.9,
    heightMm: 279.4,
    widthPt: 612,
    heightPt: 792,
  }),
});

export const getPageSize = (id) => PAGE_SIZES[id] || PAGE_SIZES.a4;
