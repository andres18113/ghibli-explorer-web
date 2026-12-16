/**
 * Bring a child into view inside its own scroll container only.
 * Element.scrollIntoView also scrolls every ancestor, including the window, which yanks the page away from the
 * visual the reader is watching. This touches nothing but the container.
 */
export function scrollWithin(container: HTMLElement | null, child: HTMLElement | undefined) {
  if (!container || !child) return;
  const top = child.offsetTop - container.offsetTop;
  const bottom = top + child.offsetHeight;
  if (top < container.scrollTop) container.scrollTop = top;
  else if (bottom > container.scrollTop + container.clientHeight) container.scrollTop = bottom - container.clientHeight;
}
