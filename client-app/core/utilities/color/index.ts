const HEX_COLOR_REGEX = /^#(?:([\da-f])([\da-f])([\da-f])|([\da-f]{2})([\da-f]{2})([\da-f]{2}))$/i;

/** The relative luminance at which a colour contrasts equally with black and white (WCAG 2.2). */
const EQUAL_CONTRAST_LUMINANCE = Math.sqrt(1.05 * 0.05) - 0.05;

function toLinear(channel: string): number {
  const value = Number.parseInt(channel, 16) / 255;

  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

/**
 * Whether a `#rgb` or `#rrggbb` colour is dark: white text contrasts with it more than black text does.
 * `undefined` for any other value.
 */
export function isDarkColor(color: string | undefined): boolean | undefined {
  const match = HEX_COLOR_REGEX.exec(color ?? "");

  if (!match) {
    return undefined;
  }

  const [, shortRed, shortGreen, shortBlue, red = "", green = "", blue = ""] = match;
  const channels = shortRed
    ? [shortRed + shortRed, shortGreen + shortGreen, shortBlue + shortBlue]
    : [red, green, blue];
  const [linearRed, linearGreen, linearBlue] = channels.map(toLinear);
  const luminance = 0.2126 * linearRed + 0.7152 * linearGreen + 0.0722 * linearBlue;

  return luminance < EQUAL_CONTRAST_LUMINANCE;
}
