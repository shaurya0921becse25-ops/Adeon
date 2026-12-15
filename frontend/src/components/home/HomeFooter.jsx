import React from "react";
import { Link } from "react-router-dom";
import BlurIn from "./BlurIn";
import { publicAsset } from "../../utils/publicAsset";

const FOOTER_LINKS = [
  {
    title: "Navigation",
    links: [
      { label: "Home", to: "/" },
      { label: "Services", to: "/services" },
      { label: "Community", to: "/community" }
    ],
  },
  {
    title: "Trips & Match",
    links: [
      { label: "Itinerary Planner", to: "/itinerary" },
      { label: "Trip Match", to: "/trip-match" },
      { label: "Browse Services", to: "/services" }
    ],
  },
  {
    title: "Account",
    links: [
      { label: "My Profile", to: "/profile" },
      { label: "Sign In / Sign Up", to: "/signin" }
    ],
  },
];

export default function HomeFooter() {
  return (
    <footer className="site-footer" id="trip-finder">
      <img
        className="footer-background"
        src={publicAsset('/media/footer-landscape.png')}
        alt=""
        aria-hidden="true"
        loading="eager"
        fetchPriority="high"
        decoding="async"
      />
      <div className="footer-shade" />
      <div className="footer-content">
        <div className="footer-cta">
          <BlurIn delay={60} duration={1250}>
            <h2>Your next adventure starts here</h2>
          </BlurIn>
          <BlurIn delay={160} duration={1250}>
            <p>Explore remote landscapes, local stories, and unforgettable moments waiting beyond the next ridge.</p>
          </BlurIn>
          <BlurIn delay={260} duration={1250}>
            <Link to="/services">Explore Trips</Link>
          </BlurIn>
        </div>
        <div className="footer-details">
          <BlurIn className="footer-brand" delay={320} duration={1250}>
            <Link
              to="/"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            >
              ABEON
            </Link>
            <p>Guided journeys, breathtaking trails, and unforgettable travel experiences—all thoughtfully crafted in one place.</p>
            <span>© 2026 ABEON. All rights reserved.</span>
          </BlurIn>
          <div className="footer-link-columns">
            {FOOTER_LINKS.map((column, idx) => (
              <BlurIn
                className="footer-link-column"
                key={column.title}
                delay={380 + idx * 110}
                duration={1250}
              >
                <h3>{column.title}</h3>
                {column.links.map(({ label, to }) => (
                  <Link key={label} to={to}>{label}</Link>
                ))}
              </BlurIn>
            ))}
          </div>
        </div>
      </div>
      <BlurIn className="footer-watermark" delay={680} duration={1550} aria-hidden="true">
        Abeon
      </BlurIn>
    </footer>
  );
}
