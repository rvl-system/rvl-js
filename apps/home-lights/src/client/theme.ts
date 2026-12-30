import { Badge, DEFAULT_THEME, mergeThemeOverrides } from '@mantine/core';
import { theme as sharedTheme } from 'rvl-components';

// All of the app's text, against Mantine's own sizes
const FONT_SCALE = 1.2;

const { fontSizes, headings } = DEFAULT_THEME;

function scaleFont(size: string): string {
  return `calc(${size} * ${FONT_SCALE})`;
}

export const theme = mergeThemeOverrides(sharedTheme, {
  fontSizes: {
    xs: scaleFont(fontSizes.xs),
    sm: scaleFont(fontSizes.sm),
    md: scaleFont(fontSizes.md),
    lg: scaleFont(fontSizes.lg),
    xl: scaleFont(fontSizes.xl),
  },
  headings: {
    sizes: {
      h1: { fontSize: scaleFont(headings.sizes.h1.fontSize) },
      h2: { fontSize: scaleFont(headings.sizes.h2.fontSize) },
      h3: { fontSize: scaleFont(headings.sizes.h3.fontSize) },
      h4: { fontSize: scaleFont(headings.sizes.h4.fontSize) },
      h5: { fontSize: scaleFont(headings.sizes.h5.fontSize) },
      h6: { fontSize: scaleFont(headings.sizes.h6.fontSize) },
    },
  },
  components: {
    // Badges have font sizes of their own, outside the theme's
    Badge: Badge.extend({
      styles: { label: { fontSize: `${FONT_SCALE}em` } },
    }),
  },
});
