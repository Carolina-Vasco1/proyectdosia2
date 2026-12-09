// Genera ids UUID v4 en el teléfono, así se pueden crear datos sin internet
// y el backend los acepta tal cual (las operaciones son idempotentes).
export function nuevoId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
