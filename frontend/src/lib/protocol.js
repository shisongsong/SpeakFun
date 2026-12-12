export const msg = {
  hello: (code, name) => ({ type: 'hello', code, name }),
  ping: (t = performance.now()) => ({ type: 'ping', t }),
  move: (dx, dy) => ({ type: 'move', dx, dy }),
  click: (button = 'left', count = 1) => ({ type: 'click', button, count }),
  dragStart: () => ({ type: 'dragStart' }),
  dragEnd: () => ({ type: 'dragEnd' }),
  scroll: (dx, dy) => ({ type: 'scroll', dx, dy }),
  text: (text) => ({ type: 'text', text }),
  key: (name, mods = []) => ({ type: 'key', name, mods }),
}
