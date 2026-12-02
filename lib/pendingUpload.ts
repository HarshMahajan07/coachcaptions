let pending: File | null = null;

export function stashUpload(file: File): void {
  pending = file;
}

export function peekUpload(): File | null {
  return pending;
}

export function clearUpload(): void {
  pending = null;
}
