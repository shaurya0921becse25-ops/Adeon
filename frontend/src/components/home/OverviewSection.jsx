import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useToast } from "../../context/ToastContext";
import BlurIn from "./BlurIn";
import "./OverviewSection.css";

const SLIDES = [
  {
    image:
      "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1000&q=85",
    alt: "Mountain landscape representing travel discovery",
    titleLine1: "Find Your Kind",
    titleLine2: "Of Journey",
    subtitle: "Discover destinations that fit your interests and travel style.",
  },
  {
    image:
      "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1000&q=85",
    alt: "Scenic road through a destination landscape",
    titleLine1: "Plan With",
    titleLine2: "Confidence",
    subtitle: "Organize places, schedules, routes, and expenses in one itinerary.",
  },
  {
    image:
      "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=1000&q=85",
    alt: "Travelers sharing an experience together",
    titleLine1: "Go Beyond The",
    titleLine2: "Guidebook",
    subtitle: "Learn from community Field Notes and connect with local guides.",
  },
];

export default function OverviewSection() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const navigate = useNavigate();
  const { showToast } = useToast();

  useEffect(() => {
    SLIDES.forEach((slide) => {
      const preload = new Image();
      preload.src = slide.image;
    });
  }, []);

  const changeSlide = (delta) => {
    if (isTransitioning) return;
    setIsTransitioning(true);
    setTimeout(() => {
      setCurrentIndex((prev) => (prev + delta + SLIDES.length) % SLIDES.length);
      setIsTransitioning(false);
    }, 200);
  };

  const activeSlide = SLIDES[currentIndex];

  const handlePlanJourney = () => {
    navigate("/services");
  };

  const handleExploreCommunity = () => {
    showToast("Explore travel tips and local insights from the ABEON community.", "info");
    navigate("/community");
  };

  return (
    <div className="abeon-overview-band" id="overview">
      <section aria-labelledby="overview-heading" className="abeon-overview-section">
        <div className="abeon-overview-grid">
          {/* COLUMN 1: Left Content & Primary CTA */}
          <div className="abeon-overview-col abeon-overview-col--left">
            <div>
              <div className="abeon-overview-eyebrow">
                <svg
                  className="abeon-overview-star"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 2.25c.45 0 .86.26 1.05.67l2.24 4.86 5.31.66c.45.06.83.37.97.8.14.43.02.9-.31 1.21l-3.91 3.68 1.01 5.26c.08.45-.1.9-.47 1.17-.37.27-.86.3-1.26.08L12 18.06l-4.7 2.58c-.4.22-.89.19-1.26-.08-.37-.27-.55-.72-.47-1.17l1.01-5.26-3.91-3.68a1.15 1.15 0 0 1-.31-1.21c.14-.43.52-.74.97-.8l5.31-.66 2.24-4.86c.19-.41.6-.67 1.05-.67Z" />
                </svg>
                <span className="abeon-overview-eyebrow-text">OVERVIEW</span>
              </div>

              <BlurIn delay={60}>
                <h2 id="overview-heading" className="abeon-overview-heading">
                  Make Every Journey Count With{" "}
                  <span className="abeon-overview-heading-muted">ABEON</span>
                </h2>
              </BlurIn>

              <BlurIn delay={140}>
                <div className="abeon-overview-tags">
                  {["Smart Discovery", "Feasible Planning", "Local Insights"].map((tag) => (
                    <div className="abeon-overview-tag" key={tag}>
                      <svg
                        className="abeon-overview-tag-icon"
                        viewBox="0 0 20 20"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M3.5 11.5c1.5-1.5 3-1.5 4.5 0s3 1.5 4.5 0 3-1.5 4-1" />
                        <path d="M5.5 8.5l2 2 5-5" />
                      </svg>
                      <span>{tag}</span>
                    </div>
                  ))}
                </div>
              </BlurIn>

              <BlurIn delay={220}>
                <p className="abeon-overview-body">
                  ABEON brings destination discovery, practical itinerary planning, and local
                  knowledge together. Find places that match your travel style, shape a plan
                  around your time and budget, and make more informed decisions before you go.
                </p>
              </BlurIn>
            </div>

            <div className="abeon-overview-cta-wrap">
              <button
                type="button"
                className="abeon-overview-cta"
                onClick={handlePlanJourney}
              >
                <span className="abeon-overview-cta-label">Plan Your Journey</span>
                <span className="abeon-overview-cta-circle" aria-hidden="true">
                  <svg
                    className="abeon-overview-cta-arrow"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="7" y1="17" x2="17" y2="7" />
                    <polyline points="7 7 17 7 17 17" />
                  </svg>
                </span>
              </button>
            </div>
          </div>

          {/* COLUMN 2: Center Vertical Interactive Feature Card */}
          <div className="abeon-overview-col">
            <div className="abeon-overview-card">
              <img
                src={activeSlide.image}
                alt={activeSlide.alt}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src =
                    "https://placehold.co/800x1100/1E3A44/FFFFFF?text=Explore+With+ABEON";
                }}
                className={`abeon-overview-slide-img ${
                  isTransitioning ? "is-transitioning" : ""
                }`}
              />

              <div className="abeon-overview-scrim-top" />
              <div className="abeon-overview-scrim-bottom" />

              <div className="abeon-overview-card-top">
                <span className="abeon-overview-glass-pill">The ABEON Experience</span>

                <div className="abeon-overview-nav-btns">
                  <button
                    type="button"
                    aria-label="Previous highlight"
                    className="abeon-overview-nav-btn"
                    onClick={() => changeSlide(-1)}
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <polyline points="15 18 9 12 15 6" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    aria-label="Next highlight"
                    className="abeon-overview-nav-btn"
                    onClick={() => changeSlide(1)}
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </button>
                </div>
              </div>

              <div
                className={`abeon-overview-card-bottom ${
                  isTransitioning ? "is-fading" : ""
                }`}
              >
                <h3 className="abeon-overview-slide-title">
                  {activeSlide.titleLine1}
                  <br />
                  {activeSlide.titleLine2}
                </h3>
                <p className="abeon-overview-slide-subtitle">{activeSlide.subtitle}</p>
              </div>
            </div>
          </div>

          {/* COLUMN 3: Right Metadata List & White Story Card */}
          <div className="abeon-overview-col abeon-overview-col--right">
            <div className="abeon-overview-meta-list">
              <div className="abeon-overview-meta-row">
                <span className="abeon-overview-meta-key">Discover</span>
                <span className="abeon-overview-meta-val">Destination matches</span>
              </div>
              <div className="abeon-overview-meta-row">
                <span className="abeon-overview-meta-key">Plan</span>
                <span className="abeon-overview-meta-val">Routes, time &amp; budget</span>
              </div>
              <div className="abeon-overview-meta-row">
                <span className="abeon-overview-meta-key">Connect</span>
                <span className="abeon-overview-meta-val">Community &amp; local guides</span>
              </div>
            </div>

            <div className="abeon-overview-story-card">
              <div>
                <div className="abeon-overview-avatar-wrap">
                  <img
                    src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=240&q=80"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src =
                        "https://placehold.co/120x120/8B1E24/3B82F6?text=B";
                    }}
                    alt="Travel community member portrait"
                    className="abeon-overview-avatar-img"
                  />
                  <div className="abeon-overview-avatar-duotone" />
                </div>

                <h3 className="abeon-overview-story-heading">
                  A better trip begins with better-informed decisions.
                </h3>

                <p className="abeon-overview-story-desc">
                  Explore practical Field Notes from fellow travelers, learn from local
                  insights, and discover guide services that can add more to your journey.
                </p>
              </div>

              <div className="abeon-overview-story-footer">
                <button
                  type="button"
                  className="abeon-overview-story-cta"
                  onClick={handleExploreCommunity}
                >
                  <span className="abeon-overview-story-cta-label">
                    Explore the ABEON Community
                  </span>
                  <span className="abeon-overview-story-cta-circle" aria-hidden="true">
                    <svg
                      className="abeon-overview-cta-arrow"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <line x1="7" y1="17" x2="17" y2="7" />
                      <polyline points="7 7 17 7 17 17" />
                    </svg>
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
