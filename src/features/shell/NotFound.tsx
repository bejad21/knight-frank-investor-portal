import '@/styles/not-found.css';

/** The page for an address that does not exist. Dark, with the logo, one line of help and two ways back. */
export function NotFound({ root = '/a' }: { root?: string }) {
  return (
    <main className="nf">
      <div className="nf-in">
        <a className="nf-logo" href={root} aria-label="Knight Frank, back to Discover">
          <img src="/assets/knight-frank-logo-white.svg" alt="Knight Frank" width="158" height="65" />
        </a>
        <p className="nf-code">Error 404</p>
        <h1>This page has moved on, or was never listed.</h1>
        <p className="nf-say">Check the address, or go back to the investments.</p>
        <div className="nf-go">
          <a className="nf-b nf-red" href={root}>Back to Discover</a>
          <a className="nf-b nf-ghost" href={`${root}/search`}>Browse investments</a>
        </div>
      </div>
      <div className="nf-ph" aria-hidden="true">
        <img src="/assets/img/CMV9FKN9cJI.webp" alt="" />
      </div>
    </main>
  );
}
