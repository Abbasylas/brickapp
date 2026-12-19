// Brand red/yellow sampled from the Brick Store logo (#EA1824 / #FFF200); the rest from design/gallery.html.
export const colors = {
  yellow: '#FFF200', red: '#EA1824', ink: '#171A20', well: '#F3F4F4', green: '#08704B',
  muted: '#5B616A', navInactive: '#636974', navActive: '#EA1824', hairline: '#E5E7EA',
  pricePanel: '#FFF6C5', selected: '#FFF8CE', selectedBorder: '#E6D600', matched: '#DCF6EA',
  tileEdge: '#D4C800', chipDark: '#191B20', disabledBg: '#E7E9EB', disabledFg: '#626975',
  toggleOn: '#118253', white: '#FFFFFF', scanLine: '#FF3B44', cameraBg: '#131719',
} as const;

export const fonts = {
  body: 'DMSans_400Regular', bold: 'DMSans_700Bold', display: 'BarlowCondensed_700Bold_Italic',
} as const;

export const type = {
  h1: { fontSize: 35, letterSpacing: -1.9, lineHeight: 36 },
  h2: { fontSize: 23, letterSpacing: -1 },
  h3: { fontSize: 17, lineHeight: 20 },
  body: { fontSize: 15, lineHeight: 22 },
  small: { fontSize: 13, lineHeight: 19 },
  label: { fontSize: 11, letterSpacing: 1.35 },
  display: { fontSize: 42, lineHeight: 39, letterSpacing: -1 },
  button: { fontSize: 16 },
} as const;

export const radii = { button: 15, search: 14, box: 19, hero: 22, otp: 12, card: 19 } as const;
export const space = { gutter: 20, gridGapX: 12, gridGapY: 16, minTap: 48 } as const;
export const REFERENCE_WIDTH = 390;
