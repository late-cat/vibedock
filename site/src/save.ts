/** Hands the browser a spreadsheet to save. */
export function saveCsv(name: string, text: string) {
  const file = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  Object.assign(document.createElement('a'), { href: file, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(file), 1000);
}
