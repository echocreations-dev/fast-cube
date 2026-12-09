/**
 * Very small event bus, used to keep the animation engine free of UI imports.
 */
const handlers = new Map();

export function on(eventName, handler) {
  if (!handlers.has(eventName)) handlers.set(eventName, []);
  handlers.get(eventName).push(handler);
}

export function emit(eventName, payload) {
  const list = handlers.get(eventName);
  if (!list) return;
  list.forEach((handler) => handler(payload));
}
