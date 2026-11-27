// A single stroke weight keeps the five department marks readable as the camera moves.
const paths: Record<string, string> = {
  tech: 'M8 6 2 12l6 6m8-12 6 6-6 6m-3-15-3 18',
  prod: 'M12 3 2 9l10 6 10-6-10-6Zm-10 10 10 6 10-6M2 17l10 6 10-6',
  rh: 'M14 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0ZM3 20v-2c0-5 15-5 15 0v2m-2-15c5 0 5 7 0 7m3 2c2 0 3 2 3 4v2',
  ops: 'M4 6h16v12H4z M8 3v6m8-6v6M8 15h3m4 0h1',
  mkt: 'M3 10h5l11-6v16L8 14H3z M8 14l2 7H7l-2-7m17-6v8',
};

export function createDepartmentIcons() {
  return new Map(Object.entries(paths).map(([id, path]) => [id, new Path2D(path)]));
}
