import { Breadcrumbs } from "./breadcrumbs";

export function PolicyPage({ title, sections }: { title: string; sections: readonly (readonly [string, string])[] }) {
  return <>
    <Breadcrumbs current={title} />
    <article className="article-content">
      <header className="intro"><h1>{title}</h1><p>Draft for owner and legal review.</p></header>
      {sections.map(([heading, body]) => <section className="format-notes" key={heading}><h2>{heading}</h2><p>{body}</p></section>)}
    </article>
  </>;
}
