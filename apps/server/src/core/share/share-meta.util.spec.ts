import {
  buildLinkPreviewTags,
  getWorkspaceIconUrl,
  makeDescription,
  truncateTitle,
} from './share-meta.util';

describe('makeDescription', () => {
  it('returns short text unchanged and collapses whitespace', () => {
    expect(makeDescription('  hello \n\n world ')).toBe('hello world');
  });

  it('cuts long text at a word boundary within 160 chars', () => {
    const out = makeDescription('word '.repeat(100));
    expect(out.length).toBeLessThanOrEqual(160);
    expect(out.endsWith('…')).toBe(true);
    expect(out).not.toMatch(/wor…$/);
  });

  it('handles empty input', () => {
    expect(makeDescription(null)).toBe('');
  });
});

describe('truncateTitle', () => {
  it('falls back to untitled and truncates at 80 chars', () => {
    expect(truncateTitle('')).toBe('untitled');
    expect(truncateTitle('a'.repeat(100))).toHaveLength(78);
  });
});

describe('buildLinkPreviewTags', () => {
  it('escapes user-controlled values', () => {
    const html = buildLinkPreviewTags({
      title: '"><script>alert(1)</script>',
      description: '<b>x</b>',
      siteName: 'A&B',
      url: 'https://x.test/a?b="c"',
    });
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<b>');
    expect(html).toContain('A&amp;B');
  });

  it('uses the summary card for a square logo and large card for wide images', () => {
    const base = { title: 't', imageUrl: 'https://x.test/i.png' };
    expect(buildLinkPreviewTags(base)).toContain('content="summary"');
    expect(buildLinkPreviewTags({ ...base, imageIsLarge: true })).toContain(
      'summary_large_image',
    );
  });

  it('emits noindex only when asked', () => {
    expect(buildLinkPreviewTags({ title: 't' })).not.toContain('noindex');
    expect(buildLinkPreviewTags({ title: 't', noindex: true })).toContain(
      'noindex',
    );
  });
});

describe('getWorkspaceIconUrl', () => {
  it('builds an absolute url or null', () => {
    expect(getWorkspaceIconUrl('https://d.test', 'a.png')).toBe(
      'https://d.test/api/attachments/img/workspace-icon/a.png',
    );
    expect(getWorkspaceIconUrl('https://d.test', null)).toBeNull();
  });
});
