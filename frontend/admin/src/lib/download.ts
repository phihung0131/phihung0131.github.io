export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  // The browser needs the address until it has started to save the file.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
