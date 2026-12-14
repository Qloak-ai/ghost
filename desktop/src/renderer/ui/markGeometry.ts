/** The Q mark: eight arcs of one ring (one of them lit) and the tail, the same geometry as brand/qloak/mark.svg. */
export const MARK = {
  viewBox: "0 0 1000 1000",
  width: 112,
  arcs: [
    "M672.3 715.4A318 318 0 0 1 500.5 786.5",
    "M439.5 786.5A318 318 0 0 1 267.7 715.4",
    "M224.6 672.3A318 318 0 0 1 153.5 500.5",
    "M153.5 439.5A318 318 0 0 1 224.6 267.7",
    "M267.7 224.6A318 318 0 0 1 439.5 153.5",
    "M500.5 153.5A318 318 0 0 1 672.3 224.6",
    "M715.4 267.7A318 318 0 0 1 786.5 439.5",
    "M786.5 500.5A318 318 0 0 1 715.4 672.3",
  ],
  /** The arc drawn in the vault light. */
  lit: 6,
  tail: "M564.4 564.4L829.2 829.2",
} as const;
