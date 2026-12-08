import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ToolList } from "@/components/tool-list";
import { guides } from "@/lib/guides";
import { pageMetadata } from "@/lib/site-metadata";
import { guideAdFrame } from "@/lib/optional-integrations";
import { AdSlot } from "@/components/ad-slot";

export const dynamicParams = false;
export const generateStaticParams = () => guides.map(({ slug }) => ({ slug }));
type Props = { params: Promise<{ slug: string }> };

async function findGuide(params: Props["params"]) {
  const { slug } = await params;
  const entry = guides.find((guide) => guide.slug === slug);
  if (!entry) notFound();
  return entry;
}

export async function generateMetadata({ params }: Props) {
  const guide = await findGuide(params);
  return pageMetadata(`/blog/${guide.slug}/`, guide.title, guide.description);
}

export default async function GuidePage({ params }: Props) {
  const guide = await findGuide(params);
  const ad = guideAdFrame(process.env.FILEKIT_AD_FRAME_URL);
  return <>
    <Breadcrumbs current={guide.title} path={`/blog/${guide.slug}/`} parent={{ href: "/blog/", title: "Blog" }} />
    <article className="article-content">
      <header className="intro">
        <h1>{guide.title}</h1>
        <p>{guide.description}</p>
        <time className="muted" dateTime={guide.published}>
          {new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(new Date(guide.published))}
        </time>
      </header>
      {guide.sections.map(([title, paragraph]) => <section key={title} className="format-notes">
        <h2>{title}</h2><p>{paragraph}</p>
      </section>)}
    </article>
    {ad && <AdSlot frameUrl={ad} />}
    <section className="related-tools"><h2>Related tools</h2><ToolList ids={guide.tools} /></section>
  </>;
}
