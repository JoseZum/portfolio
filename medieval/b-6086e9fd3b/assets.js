// The portable edition provides local Blob URLs for the exact same files.
export const asset = (path) => globalThis.codexResources?.[path] ?? path
