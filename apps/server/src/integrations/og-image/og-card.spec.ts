import { buildOgCard, titleFontSize } from './og-card';

const flatten = (n: any): any[] => [
  n,
  ...(Array.isArray(n?.props?.children)
    ? n.props.children.flatMap(flatten)
    : n?.props?.children && typeof n.props.children === 'object'
      ? flatten(n.props.children)
      : []),
];

describe('titleFontSize', () => {
  it('shrinks for longer titles', () => {
    expect(titleFontSize('short')).toBe(80);
    expect(titleFontSize('x'.repeat(60))).toBe(64);
    expect(titleFontSize('x'.repeat(100))).toBe(48);
  });
});

describe('buildOgCard', () => {
  it('uses border-box so the footer stays inside the canvas', () => {
    expect(
      (buildOgCard({ title: 't', workspaceName: 'w' }) as any).props.style
        .boxSizing,
    ).toBe('border-box');
  });

  it('adds cover and overlay only when a cover is given', () => {
    const imgs = (c: any) => flatten(c).filter((n) => n.type === 'img').length;
    expect(imgs(buildOgCard({ title: 't', workspaceName: 'w' }))).toBe(0);
    expect(
      imgs(
        buildOgCard({
          title: 't',
          workspaceName: 'w',
          cover: 'data:image/png;base64,AA',
        }),
      ),
    ).toBe(1);
  });

  it('renders emoji and logo as images', () => {
    const card = buildOgCard({
      title: 't',
      workspaceName: 'w',
      emoji: 'data:image/svg+xml;base64,AA',
      workspaceLogo: 'data:image/png;base64,AA',
    });
    expect(flatten(card).filter((n) => n.type === 'img')).toHaveLength(2);
  });

  it('keeps text containers positioned so the cover overlay cannot paint over them', () => {
    const card: any = buildOgCard({
      title: 't',
      workspaceName: 'w',
      cover: 'data:image/png;base64,AA',
    });
    const [, , body, footer] = card.props.children;
    expect(body.props.style.position).toBe('relative');
    expect(footer.props.style.position).toBe('relative');
  });
});
