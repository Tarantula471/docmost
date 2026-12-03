import { OgImageService, emojiToCodePoints } from './og-image.service';

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
const page = {
  id: 'p1',
  title: 'Hello',
  icon: null,
  coverPhoto: null,
  workspaceId: 'w1',
} as any;
const workspace = { id: 'w1', name: 'Acme', logo: null } as any;

function make(attachment?: any, file?: Buffer) {
  const storage = {
    read: jest.fn().mockResolvedValue(file ?? Buffer.alloc(0)),
  };
  const attachments = { findById: jest.fn().mockResolvedValue(attachment) };
  return {
    svc: new OgImageService(storage as any, attachments as any),
    storage,
    attachments,
  };
}

describe('emojiToCodePoints', () => {
  it('maps to twemoji file names', () => {
    expect(emojiToCodePoints('🚀')).toBe('1f680');
    expect(emojiToCodePoints('❤️')).toBe('2764'); // fe0f dropped
    expect(emojiToCodePoints('👨‍💻')).toBe('1f468-200d-1f4bb'); // ZWJ sequence kept
  });
});

describe('OgImageService', () => {
  it('renders a PNG and serves repeats from cache', async () => {
    const { svc } = make();
    const a = await svc.renderForPage(page, workspace);
    expect(a.subarray(0, 4).equals(PNG_MAGIC)).toBe(true);
    expect(await svc.renderForPage(page, workspace)).toBe(a);
  });

  it('ignores a cover attachment that belongs to another page', async () => {
    const cover = '/api/files/0b1f6a2e-1c3d-4e5f-8a9b-0c1d2e3f4a5b/c.png';
    const { svc, storage } = make({
      id: 'x',
      pageId: 'OTHER',
      workspaceId: 'w1',
      filePath: 'f',
      fileExt: '.png',
      deletedAt: null,
    });
    await svc.renderForPage({ ...page, coverPhoto: cover }, workspace);
    expect(storage.read).not.toHaveBeenCalled();
  });

  it('skips webp covers and non-emoji icons without failing', async () => {
    const cover = '/api/files/0b1f6a2e-1c3d-4e5f-8a9b-0c1d2e3f4a5b/c.webp';
    const { svc, storage } = make({
      id: 'x',
      pageId: 'p1',
      workspaceId: 'w1',
      filePath: 'f',
      fileExt: '.webp',
      deletedAt: null,
    });
    const png = await svc.renderForPage(
      { ...page, coverPhoto: cover, icon: 'icon:custom' },
      workspace,
    );
    expect(storage.read).not.toHaveBeenCalled();
    expect(png.length).toBeGreaterThan(1000);
  });

  it('survives unreadable storage', async () => {
    const { svc, storage } = make();
    storage.read.mockRejectedValue(new Error('gone'));
    const png = await svc.renderForPage(page, { ...workspace, logo: 'l.png' });
    expect(png.subarray(0, 4).equals(PNG_MAGIC)).toBe(true);
  });
});
