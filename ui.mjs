export const $ = selector => document.querySelector(selector)
export function put(selector, value) { $(selector).textContent = value }
export function make(tag, value, className) {
  const element = document.createElement(tag)
  if (className) element.className = className
  if (value != null) element.textContent = value
  return element
}
export function save(filename, value) {
  const body = typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n'
  const link = make('a')
  link.href = URL.createObjectURL(new Blob([body], {type: filename.endsWith('.json') ? 'application/json' : 'text/plain'}))
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
