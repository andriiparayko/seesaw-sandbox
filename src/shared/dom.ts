type Remove = () => void;

/** Adds a typed event listener and returns the matching remover. */
export function listen<K extends keyof WindowEventMap>(
  target: Window,
  type: K,
  handler: (event: WindowEventMap[K]) => void,
): Remove;
export function listen<K extends keyof DocumentEventMap>(
  target: Document,
  type: K,
  handler: (event: DocumentEventMap[K]) => void,
): Remove;
export function listen<K extends keyof HTMLElementEventMap>(
  target: HTMLElement,
  type: K,
  handler: (event: HTMLElementEventMap[K]) => void,
): Remove;
export function listen(target: EventTarget, type: string, handler: (event: Event) => void): Remove {
  target.addEventListener(type, handler);
  return () => {
    target.removeEventListener(type, handler);
  };
}

/** Creates an element with a class name and optional children. */
export function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...children);
  return node;
}
