export function platformInfo(platform) {
  const isMac = !platform || /mac/i.test(platform)
  return {
    isMac,
    primaryMod: isMac ? 'cmd' : 'ctrl',
    primarySymbol: isMac ? '⌘' : 'Ctrl',
    primaryName: isMac ? 'Command' : 'Ctrl',
  }
}

export function shortcutDisplay(key, shift, platform) {
  const { isMac, primarySymbol } = platformInfo(platform)
  if (isMac) return `${primarySymbol}${shift ? '⇧' : ''}${key.toUpperCase()}`
  return `${primarySymbol}+${shift ? 'Shift+' : ''}${key.toUpperCase()}`
}
