import { frameVars } from './appearance-model'
import { useAccount } from '../access/account'

// A single, validated palette for every rendering of a player or club.
export function ShopTheme() {
  const { shop, images } = useAccount()
  const rules: string[] = []
  for (const [id, item] of Object.entries(shop)) {
    const [kind, key] = id.split(':')
    if (!/^[a-zA-Z0-9_-]+$/.test(key)) continue
    const version = images['shop:' + id]
    if (
      (kind === 'background' || kind === 'club') &&
      version &&
      /^[a-zA-Z0-9_-]+$/.test(version)
    ) {
      const scope =
        kind === 'club' ? '[data-club-art]' : ':not([data-club-art])'
      rules.push(
        `:root [data-background="${key}"]${scope}:not([data-reset]){--scene-ratio:3;--scene:url("/api/v1/images/${version}")}`,
      )
    }
    if (!/^#[0-9a-f]{6}$/i.test(item.color)) continue
    if (kind === 'nicknameColor')
      rules.push(
        `:root [data-nick="${key}"]:not([data-reset]){color:${item.color}}`,
      )
    if (kind === 'frame') {
      const frame = Object.entries(frameVars(item.frameStyle))
        .map(([k, v]) => k + ':' + v)
        .join(';')
      rules.push(
        `:root [data-frame="${key}"]:not([data-reset]){--rim:${item.color};--tint:${item.color};${frame}}`,
      )
    }
  }
  return rules.length ? <style>{rules.join('\n')}</style> : null
}
