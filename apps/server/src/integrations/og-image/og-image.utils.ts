// Slug ids are alphanumeric (UUIDs are tolerated); anything else is rejected
// before it reaches the database.
const OG_FILE_PATTERN = /^([A-Za-z0-9-]{1,64})\.png$/;

export function parseOgFile(file: string): string | null {
  return OG_FILE_PATTERN.exec(file)?.[1] ?? null;
}

// the og:image url carries ?v=<page.updatedAt>, but the workspace name / icon
// are not part of it, so keep the lifetime short
export const OG_CACHE_CONTROL = 'public, max-age=3600';
