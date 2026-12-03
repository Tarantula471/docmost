import { parseOgFile } from './og-image.utils';

describe('parseOgFile', () => {
  it('accepts slug ids and uuids with .png', () => {
    expect(parseOgFile('aB3dE5gH7j.png')).toBe('aB3dE5gH7j');
    expect(parseOgFile('0b1f6a2e-1c3d-4e5f-8a9b-0c1d2e3f4a5b.png')).toBe(
      '0b1f6a2e-1c3d-4e5f-8a9b-0c1d2e3f4a5b',
    );
  });

  it('rejects other extensions, paths and empty names', () => {
    for (const bad of [
      'abc.jpg',
      'abc',
      '.png',
      '../x.png',
      'a/b.png',
      'a b.png',
      `${'a'.repeat(65)}.png`,
    ]) {
      expect(parseOgFile(bad)).toBeNull();
    }
  });
});
