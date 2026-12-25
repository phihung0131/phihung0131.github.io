import { LOCALES } from '@portfolio/contract';
import type { APIContext } from 'astro';
import { pages, projects, siteInfo, snapshot } from '../../lib/content';
import { chosenSocialImage, drawSocialImage } from '../../lib/og';

type Props = { title: string; subtitle: string; isHome?: boolean };

export const getStaticPaths = () =>
  LOCALES.flatMap((locale) => {
    const { name } = siteInfo(locale);
    const route = (path: string, props: Props) => ({
      params: { path: `${locale}/${path}` },
      props,
    });
    return [
      route('home', {
        title: name,
        subtitle: snapshot.profile?.headline[locale] ?? '',
        isHome: true,
      }),
      ...projects.map((p) =>
        route(`projects/${p.slug}`, { title: p.name[locale], subtitle: name }),
      ),
      ...pages.map(({ page, path }) =>
        route(`blog/${path.join('/')}`, { title: page.data.title[locale], subtitle: name }),
      ),
    ];
  });

export async function GET({ props }: APIContext<Props>) {
  const chosen = props.isHome ? await chosenSocialImage() : null;
  const image = chosen ?? (await drawSocialImage(props.title, props.subtitle));
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/png' } });
}
