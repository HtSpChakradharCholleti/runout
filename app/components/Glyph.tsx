import type { StyleProp, TextStyle } from "react-native"
import MaterialCommunityIcon from "@expo/vector-icons/MaterialCommunityIcons"

import type { Gly } from "@/domain/glyphs"

interface GlyphProps {
  name: Gly
  /** resolved color — call sites pass a theme token, the component never guesses one */
  color: string
  size?: number
  style?: StyleProp<TextStyle>
}

/**
 * The one way RunOut draws an icon.
 *
 * Thin on purpose: it exists so the icon library is imported exactly once, which
 * keeps swapping sets a one-file change and keeps that dependency's prop surface out
 * of every screen.
 *
 * Unlike a PNG, a glyph is drawn at the size asked for and tinted with the theme's
 * own color, so it stays crisp at every density and flips correctly in dark mode.
 * Font scaling is off because these glyphs are rendered by a Text element: left to
 * scale with the user's font size, a large-text setting pushes an icon out of the
 * fixed-size pill or circle built around it. The text that carries meaning scales.
 *
 * Centring is the parent's job — every container this sits in already sets
 * `alignItems: "center"`, which is why there is no size box here.
 */
export function Glyph({ name, color, size = 20, style }: GlyphProps) {
  return (
    <MaterialCommunityIcon
      name={name}
      color={color}
      size={size}
      allowFontScaling={false}
      style={style}
    />
  )
}
