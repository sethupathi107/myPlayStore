import { Link } from "react-router-dom";
import { Brand } from "./Brand";

const COLUMNS = [
  ["Browse", [["/", "Discover"], ["/categories", "Categories"], ["/search", "Search"]]],
  ["You", [["/library", "Library"], ["/library?tab=wishlist", "Wishlist"], ["/account", "Account"]]],
  ["Developers", [["/developer", "Your apps"], ["/publish", "Publish an app"]]],
];

export function Footer() {
  return (
    <footer className="footer">
      <div className="container footer__inner">
        <div className="footer__about">
          <Brand />
          <p>
            hommer is a store for open-source Android apps. Every catalog app is an independent open-source project,
            credited to its authors: listings, icons and screenshots come from each project&rsquo;s public repository
            and remain theirs under the project&rsquo;s own license. hommer is not affiliated with these projects.
          </p>
          <p className="footer__note">
            Getting a catalog app opens the project&rsquo;s own latest release on GitHub. Stars come from GitHub;
            download counts are gets and downloads made through hommer.
          </p>
        </div>
        <nav className="footer__cols" aria-label="Footer">
          {COLUMNS.map(([heading, links]) => (
            <div key={heading} className="footer__col">
              <h2 className="footer__heading">{heading}</h2>
              {links.map(([to, label]) => <Link key={to} to={to}>{label}</Link>)}
            </div>
          ))}
        </nav>
      </div>
      <div className="container footer__base">
        <span>© {new Date().getFullYear()} hommer</span>
        <span>Made for people who build in the open.</span>
      </div>
    </footer>
  );
}
