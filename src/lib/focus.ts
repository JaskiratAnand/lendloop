/** Focuses the first of these that can take it. Hidden elements refuse. */
export function focusFirst(ids: string[], options?: FocusOptions): boolean {
  return ids.some((id) => {
    const target = document.getElementById(id);
    target?.focus(options);
    return target !== null && document.activeElement === target;
  });
}
