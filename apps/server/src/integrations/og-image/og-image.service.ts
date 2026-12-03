import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { StorageService } from '../storage/storage.service';
import { AttachmentRepo } from '@docmost/db/repos/attachment/attachment.repo';
import { Page, Workspace } from '@docmost/db/types/entity.types';
import { getCoverAttachmentId } from '../../core/page/page-cover.utils';
import { AttachmentType } from '../../core/attachment/attachment.constants';
import { getAttachmentFolderPath } from '../../core/attachment/attachment.utils';
import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { buildOgCard, OG_WIDTH, OgCardInput } from './og-card';

const CACHE_MAX_ENTRIES = 200;
const EMOJI_FETCH_TIMEOUT_MS = 2000;
// satori / resvg decode these; webp covers fall back to the plain card
const CARD_IMAGE_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  svg: 'image/svg+xml',
};
const MAX_ASSET_BYTES = 5 * 1024 * 1024;
const EMOJI_PATTERN =
  /^\p{Extended_Pictographic}[\p{Extended_Pictographic}\u200d\ufe0f\u{1f3fb}-\u{1f3ff}]*$/u;
const EMOJI_CDN =
  'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg';

function loadFont(file: string): Buffer {
  const dir = path.dirname(require.resolve('@fontsource/inter/package.json'));
  return readFileSync(path.join(dir, 'files', file));
}

// "1f600" or "1f468-200d-1f4bb", variation selector dropped except for keycaps
export function emojiToCodePoints(emoji: string): string {
  const cps: string[] = [];
  for (const ch of emoji) cps.push(ch.codePointAt(0).toString(16));
  const joined = cps.includes('200d') ? cps : cps.filter((c) => c !== 'fe0f');
  return joined.join('-');
}

@Injectable()
export class OgImageService {
  private readonly logger = new Logger(OgImageService.name);
  private fonts: { name: string; data: Buffer; weight: 400 | 700 }[] | null =
    null;
  private readonly cache = new Map<string, Buffer>();
  private readonly inflight = new Map<string, Promise<Buffer>>();
  private readonly emojiCache = new Map<string, string>();

  constructor(
    private readonly storageService: StorageService,
    private readonly attachmentRepo: AttachmentRepo,
  ) {}

  /**
   * Renders the card for a page that the caller has already verified is
   * publicly visible. Never throws for missing/unreadable images – the card
   * just renders without them.
   */
  async renderForPage(
    page: Pick<Page, 'id' | 'title' | 'icon' | 'coverPhoto' | 'workspaceId'>,
    workspace: Pick<Workspace, 'id' | 'name' | 'logo'>,
  ): Promise<Buffer> {
    const [cover, workspaceLogo] = await Promise.all([
      this.loadCover(page),
      this.loadWorkspaceLogo(workspace),
    ]);
    const icon = page.icon?.trim();
    return this.render({
      title: (page.title?.trim() || 'untitled').slice(0, 120),
      emoji: icon && EMOJI_PATTERN.test(icon) ? icon : null,
      workspaceName: workspace.name,
      workspaceLogo,
      cover,
    });
  }

  private async toDataUri(path: string, ext: string): Promise<string | null> {
    const mime = CARD_IMAGE_MIME[ext.replace('.', '').toLowerCase()];
    if (!mime) return null;
    try {
      const buf = await this.storageService.read(path);
      if (buf.length > MAX_ASSET_BYTES) return null;
      return `data:${mime};base64,${buf.toString('base64')}`;
    } catch (err) {
      this.logger.debug(
        `og asset unreadable (${path}): ${(err as Error).message}`,
      );
      return null;
    }
  }

  private async loadWorkspaceLogo(
    workspace: Pick<Workspace, 'id' | 'logo'>,
  ): Promise<string | null> {
    if (!workspace.logo) return null;
    const folder = getAttachmentFolderPath(
      AttachmentType.WorkspaceIcon,
      workspace.id,
    );
    return this.toDataUri(
      `${folder}/${workspace.logo}`,
      path.extname(workspace.logo),
    );
  }

  private async loadCover(
    page: Pick<Page, 'id' | 'coverPhoto' | 'workspaceId'>,
  ): Promise<string | null> {
    const attachmentId = getCoverAttachmentId(page.coverPhoto);
    if (!attachmentId) return null; // preset / unsplash / none
    const attachment = await this.attachmentRepo.findById(attachmentId);
    if (
      !attachment ||
      attachment.deletedAt ||
      attachment.pageId !== page.id ||
      attachment.workspaceId !== page.workspaceId
    ) {
      return null;
    }
    return this.toDataUri(attachment.filePath, attachment.fileExt);
  }

  cacheKey(input: OgCardInput): string {
    return createHash('sha256').update(JSON.stringify(input)).digest('hex');
  }

  async render(input: OgCardInput): Promise<Buffer> {
    const key = this.cacheKey(input);
    const hit = this.cache.get(key);
    if (hit) {
      // refresh LRU position
      this.cache.delete(key);
      this.cache.set(key, hit);
      return hit;
    }
    let pending = this.inflight.get(key);
    if (!pending) {
      pending = this.draw(input)
        .then((png) => {
          this.cache.set(key, png);
          if (this.cache.size > CACHE_MAX_ENTRIES) {
            this.cache.delete(this.cache.keys().next().value);
          }
          return png;
        })
        .finally(() => this.inflight.delete(key));
      this.inflight.set(key, pending);
    }
    return pending;
  }

  private getFonts() {
    if (!this.fonts) {
      this.fonts = [
        {
          name: 'Inter',
          data: loadFont('inter-latin-400-normal.woff'),
          weight: 400,
        },
        {
          name: 'Inter',
          data: loadFont('inter-latin-700-normal.woff'),
          weight: 700,
        },
      ];
    }
    return this.fonts;
  }

  // Emoji are drawn as Twemoji images. If the CDN is unreachable (offline or
  // locked-down installs) the emoji is skipped and the card renders without it.
  private async resolveEmoji(emoji?: string | null): Promise<string | null> {
    if (!emoji) return null;
    const cps = emojiToCodePoints(emoji);
    const cached = this.emojiCache.get(cps);
    if (cached !== undefined) return cached || null;
    try {
      const res = await fetch(`${EMOJI_CDN}/${cps}.svg`, {
        signal: AbortSignal.timeout(EMOJI_FETCH_TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`status ${res.status}`);
      const svg = await res.text();
      const uri = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
      this.emojiCache.set(cps, uri);
      return uri;
    } catch (err) {
      this.logger.debug(`emoji ${cps} unavailable: ${(err as Error).message}`);
      this.emojiCache.set(cps, '');
      return null;
    }
  }

  private async draw(input: OgCardInput): Promise<Buffer> {
    // callers pass the raw emoji character; the card itself takes an image
    const emoji = await this.resolveEmoji(input.emoji);
    const svg = await satori(buildOgCard({ ...input, emoji }) as any, {
      width: OG_WIDTH,
      height: 630,
      fonts: this.getFonts(),
    });
    return new Resvg(svg, { fitTo: { mode: 'width', value: OG_WIDTH } })
      .render()
      .asPng();
  }
}
