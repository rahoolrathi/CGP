/**
 * The top bar's search goes to the employees page; this carries the text across the route change.
 */
let pending = '';

export function setPendingSearch(text: string) {
  pending = text;
}

/** Returns the text once, then forgets it. */
export function takePendingSearch() {
  const text = pending;
  pending = '';
  return text;
}
