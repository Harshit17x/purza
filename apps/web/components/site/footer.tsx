import { Mark, SiteLinks } from "./navbar";
export function Footer({ compact }: { compact?: boolean }) {
  return (
    <footer className="foot">
      <div className="wrap">
        <Mark />
        <nav aria-label="Footer">
          <SiteLinks footer />
        </nav>
        {!compact && <small>Nagpur · Demonstration network</small>}
      </div>
    </footer>
  );
}
