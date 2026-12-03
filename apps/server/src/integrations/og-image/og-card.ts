// Pure description of the 1200x630 preview card, as a satori element tree.
// Kept free of Nest / IO so it can be unit tested on its own.
export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;
const PADDING = 72;
const CONTENT_WIDTH = OG_WIDTH - PADDING * 2;

export interface OgCardInput {
  title: string;
  // data: URI of the emoji image (svg); omitted when it could not be resolved
  emoji?: string | null;
  workspaceName: string;
  // data: URI (png / jpeg / svg)
  workspaceLogo?: string | null;
  // data: URI (png / jpeg) – used as a full-bleed background
  cover?: string | null;
}

type Node = {
  type: string;
  props: {
    style?: Record<string, unknown>;
    children?: unknown;
    [k: string]: unknown;
  };
};

const el = (
  type: string,
  style: Record<string, unknown>,
  children?: unknown,
  extra: Record<string, unknown> = {},
): Node => ({ type, props: { style, children, ...extra } });

export function titleFontSize(title: string): number {
  if (title.length <= 40) return 80;
  if (title.length <= 90) return 64;
  return 48;
}

export function buildOgCard(input: OgCardInput): Node {
  const hasCover = !!input.cover;
  const textColor = hasCover ? '#ffffff' : '#111827';
  const mutedColor = hasCover ? '#e5e7eb' : '#6b7280';

  const background: Node[] = hasCover
    ? [
        el(
          'img',
          {
            position: 'absolute',
            top: 0,
            left: 0,
            width: OG_WIDTH,
            height: OG_HEIGHT,
            objectFit: 'cover',
          },
          undefined,
          { src: input.cover, width: OG_WIDTH, height: OG_HEIGHT },
        ),
        el('div', {
          position: 'absolute',
          top: 0,
          left: 0,
          width: OG_WIDTH,
          height: OG_HEIGHT,
          background: 'rgba(0,0,0,0.55)',
        }),
      ]
    : [];

  const footer: Node[] = [];
  if (input.workspaceLogo) {
    footer.push(
      el('img', { borderRadius: 12, marginRight: 20 }, undefined, {
        src: input.workspaceLogo,
        width: 56,
        height: 56,
      }),
    );
  }
  footer.push(
    el(
      'div',
      { display: 'flex', fontSize: 32, fontWeight: 400, color: mutedColor },
      input.workspaceName,
    ),
  );

  const body: Node[] = [];
  if (input.emoji) {
    body.push(
      el('div', { display: 'flex', marginBottom: 28 }, [
        el('img', {}, undefined, { src: input.emoji, width: 96, height: 96 }),
      ]),
    );
  }
  body.push(
    el(
      'div',
      {
        fontSize: titleFontSize(input.title),
        fontWeight: 700,
        lineHeight: 1.15,
        color: textColor,
        display: 'flex',
        width: CONTENT_WIDTH,
        // satori has no line-clamp; cap the box instead
        maxHeight: 320,
        overflow: 'hidden',
      },
      input.title,
    ),
  );

  return el(
    'div',
    {
      width: OG_WIDTH,
      height: OG_HEIGHT,
      display: 'flex',
      position: 'relative',
      flexDirection: 'column',
      justifyContent: 'space-between',
      boxSizing: 'border-box',
      padding: PADDING,
      background: '#ffffff',
      fontFamily: 'Inter',
    },
    [
      ...background,
      el(
        'div',
        {
          display: 'flex',
          flexDirection: 'column',
          width: CONTENT_WIDTH,
          // positioned, so it paints above the absolute cover overlay
          position: 'relative',
        },
        body,
      ),
      el(
        'div',
        {
          display: 'flex',
          alignItems: 'center',
          width: CONTENT_WIDTH,
          position: 'relative',
        },
        footer,
      ),
    ],
  );
}
