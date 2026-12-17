// Stable browser-safe key. The generator also checks for collisions.
function imageKey(source) {
  let a = 2166136261,
    b = 3339675911
  for (let i = 0; i < source.length; i++) {
    a = Math.imul(a ^ source.charCodeAt(i), 16777619)
    b = Math.imul(b ^ source.charCodeAt(i), 2246822519)
  }
  return (
    (a >>> 0).toString(16).padStart(8, "0") +
    (b >>> 0).toString(16).padStart(8, "0")
  )
}
module.exports = { imageKey }
