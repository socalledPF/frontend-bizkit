// jsdom has no layout, so Element Plus' automatic label width measures NaN and warns on every
// form. Drop only that message; real browsers never produce it.
const warn = console.warn.bind(console)
console.warn = (...args: unknown[]) => {
  if (String(args[0]).includes('[ElForm] unexpected width NaN')) return
  warn(...args)
}
