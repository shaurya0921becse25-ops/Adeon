import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import BlurIn from "./BlurIn";
import "./DestinationsAndHowItWorks.css";

const DESTINATIONS_DATA = {
  bali: {
    key: "bali",
    title: "BALI",
    displayTitle: "Bali",
    country: "Indonesia",
    uppercaseCountry: false,
    season: "BEST SEASON · APR–OCT",
    tag: "CULTURE & TEMPLES",
    image:
      "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1000&q=85",
    alt: "Lempuyang Temple Gates of Heaven in Bali, Indonesia",
    fallback: "https://placehold.co/800x630/1f2937/ffffff?text=Bali+Indonesia",
    description:
      "From the iconic split gates of Pura Lempuyang framed by Mount Agung to emerald rice terraces in Ubud and clifftop surf breaks in Uluwatu, Bali blends sacred heritage with effortless tropical luxury.",
  },
  santorini: {
    key: "santorini",
    title: "SANTORINI",
    displayTitle: "SANTORINI",
    country: "GREECE",
    uppercaseCountry: true,
    season: "BEST SEASON · APR–OCT",
    tag: "AEGEAN CALDERA",
    image:
      "https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1000&q=85",
    alt: "Blue domed churches overlooking the Aegean Sea in Santorini, Greece",
    fallback: "https://placehold.co/800x950/1e3a8a/ffffff?text=Santorini+Greece",
    description:
      "Perched high above a submerged volcanic caldera, Oia and Fira dazzle with Cycladic whitewashed architecture, cobalt domes, cliffside sunset dining, and crystalline Aegean waters.",
  },
  kyoto: {
    key: "kyoto",
    title: "KYOTO",
    displayTitle: "KYOTO",
    country: "JAPAN",
    uppercaseCountry: true,
    season: "BEST SEASON · MAR–MAY",
    tag: "HERITAGE & GARDENS",
    image:
      "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1000&q=85",
    alt: "Scenic mountain terrace view in Kyoto, Japan",
    fallback: "https://placehold.co/800x950/14532d/ffffff?text=Kyoto+Japan",
    description:
      "Discover tranquil mountainside teahouses, centuries-old Zen temples, bamboo groves in Arashiyama, and spring cherry blossoms framing Japan’s timeless cultural heartland.",
  },
  phuket: {
    key: "phuket",
    title: "PHUKET",
    displayTitle: "PHUKET",
    country: "THAILAND",
    uppercaseCountry: true,
    season: "BEST SEASON · NOV–MAR",
    tag: "ISLANDS & COASTLINE",
    image:
      "https://images.unsplash.com/photo-1589394815804-964ed0be2eb5?auto=format&fit=crop&w=1000&q=85",
    alt: "Scenic coastal limestone cliffs and lush greenery in Phuket, Thailand",
    fallback: "https://placehold.co/800x950/0f766e/ffffff?text=Phuket+Thailand",
    description:
      "Gateway to the Andaman Sea’s dramatic limestone karsts, hidden emerald lagoons, vibrant Sino-Portuguese Old Town streets, and powder-soft white sand coves.",
  },
  maldives: {
    key: "maldives",
    title: "MALDIVES",
    displayTitle: "MALDIVES",
    country: "REP. OF MALDIVES",
    uppercaseCountry: true,
    season: "BEST SEASON · APR–OCT",
    tag: "OVERWATER SANCTUARY",
    image:
      "https://images.unsplash.com/photo-1514282401047-d79a71a590e8?auto=format&fit=crop&w=1000&q=85",
    alt: "Crystal clear turquoise lagoon and overwater villas in the Maldives",
    fallback: "https://placehold.co/800x630/0369a1/ffffff?text=Maldives",
    description:
      "Scattered across 26 coral atolls in the Indian Ocean, the Maldives offers private overwater villas, vibrant house reefs teeming with marine life, and serene horizon views.",
  },
  dubai: {
    key: "dubai",
    title: "DUBAI",
    displayTitle: "DUBAI",
    country: "UAE",
    uppercaseCountry: true,
    season: "BEST SEASON · NOV–MAR",
    tag: "MODERN ICON & DESERT",
    image:
      "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1000&q=85",
    alt: "Burj Al Arab sunset reflection across palm-lined pool in Dubai, UAE",
    fallback: "https://placehold.co/800x950/9a3412/ffffff?text=Dubai+UAE",
    description:
      "Where futuristic architectural marvels like the sail-shaped Burj Al Arab meet golden Arabian desert dunes, private palm-lined beach resorts, and world-class hospitality.",
  },
};

const HOW_IT_WORKS_STEPS = [
  {
    number: "01",
    line1: "DISCOVER YOUR",
    line2: "NEXT DESTINATION",
    description:
      "Not sure where to go? Tell ABEON about your travel style, preferred scenery, budget, and travel companions. Our Trip Match experience helps you discover destinations that fit your preferences.",
  },
  {
    number: "02",
    line1: "BUILD A TRIP",
    line2: "THAT MAKES SENSE",
    description:
      "Turn your destination into a day-by-day itinerary. Organize places, schedules, routes, expenses, transport, and activities in one workspace. Plan around your available time and budget, not just a list of attractions.",
  },
  {
    number: "03",
    line1: "EXPERIENCE MORE,",
    line2: "TRAVEL SMARTER",
    description:
      "Explore honest travel tips from the community, discover local experiences, connect with local guides, and manage your trip details. Spend less time figuring things out and more time experiencing the destination.",
  },
];

function DestinationCard({ item, aspect, delay = 0, onOpen }) {
  return (
    <article
      className="abeon-dest-card"
      role="button"
      tabIndex={0}
      aria-label={`Explore ${item.title}, ${item.country}`}
      onClick={() => onOpen(item.key)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(item.key);
        }
      }}
    >
      <BlurIn
        delay={delay}
        duration={750}
        className={`abeon-dest-image-wrap ${
          aspect === "landscape"
            ? "abeon-dest-image-wrap--landscape"
            : "abeon-dest-image-wrap--portrait"
        }`}
      >
        <img
          src={item.image}
          alt={item.alt}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.src = item.fallback;
          }}
        />
      </BlurIn>
      <div className="abeon-dest-card-meta">
        <div>
          <h3
            className={`abeon-card-title-condensed ${
              item.uppercaseCountry ? "abeon-card-title-condensed--upper" : ""
            }`}
          >
            {item.displayTitle}
          </h3>
          <p
            className={`abeon-dest-country ${
              item.uppercaseCountry ? "abeon-dest-country--upper" : ""
            }`}
          >
            {item.country}
          </p>
        </div>
        <div className="abeon-dest-season">
          <span className="abeon-season-dot-ring" aria-hidden="true">
            <span className="abeon-season-dot-core" />
          </span>
          <span className="abeon-season-text">{item.season}</span>
        </div>
      </div>
    </article>
  );
}

export default function DestinationsAndHowItWorks() {
  const [activeKey, setActiveKey] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!activeKey) return;
    const handleKey = (e) => {
      if (e.key === "Escape") setActiveKey(null);
    };
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", handleKey);
    };
  }, [activeKey]);

  const activeModalData = activeKey ? DESTINATIONS_DATA[activeKey] : null;

  return (
    <div className="abeon-editorial-wrapper">
      {/* SECTION 1: DESTINATIONS TRAVLERS LOVE */}
      <section
        id="destinations"
        aria-labelledby="destinations-heading"
        className="abeon-editorial-container abeon-dest-section"
      >
        <header className="abeon-dest-header">
          <BlurIn delay={40}>
            <h2 id="destinations-heading" className="abeon-hero-heading">
              DESTINATIONS
              <br />
              TRAVLERS LOVE
            </h2>
          </BlurIn>

          <BlurIn delay={140} className="abeon-dest-subcopy-wrap">
            <p className="abeon-sub-condensed">
              DISCOVER THE DESTINATIONS TRAVELERS LOVE MOST, FROM VIBRANT CITIES{" "}
              <span className="abeon-sub-condensed-muted">AND CULTURAL LANDMARKS</span>{" "}
              TO BREATHTAKING BEACHES AND HIDDEN GEMS.
            </p>
          </BlurIn>
        </header>

        <div className="abeon-dest-grid">
          <DestinationCard
            item={DESTINATIONS_DATA.bali}
            aspect="landscape"
            delay={40}
            onOpen={setActiveKey}
          />
          <DestinationCard
            item={DESTINATIONS_DATA.santorini}
            aspect="portrait"
            delay={110}
            onOpen={setActiveKey}
          />

          <div className="abeon-explore-slot">
            <button
              type="button"
              className="abeon-explore-btn"
              aria-label="Explore all destinations now"
              onClick={() => navigate("/services")}
            >
              <span className="abeon-explore-btn-label">EXPLORE NOW</span>
              <span className="abeon-explore-arrow-box" aria-hidden="true">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="square"
                  strokeLinejoin="miter"
                >
                  <path d="M7 17L17 7" />
                  <path d="M8 7H17V16" />
                </svg>
              </span>
            </button>
          </div>

          <DestinationCard
            item={DESTINATIONS_DATA.kyoto}
            aspect="portrait"
            delay={180}
            onOpen={setActiveKey}
          />
          <DestinationCard
            item={DESTINATIONS_DATA.phuket}
            aspect="portrait"
            delay={80}
            onOpen={setActiveKey}
          />

          <div className="abeon-grid-spacer" aria-hidden="true" />

          <DestinationCard
            item={DESTINATIONS_DATA.maldives}
            aspect="landscape"
            delay={150}
            onOpen={setActiveKey}
          />
          <DestinationCard
            item={DESTINATIONS_DATA.dubai}
            aspect="portrait"
            delay={220}
            onOpen={setActiveKey}
          />
        </div>
      </section>

      {/* SECTION 2: HOW IT WORKS */}
      <section
        aria-labelledby="how-it-works-heading"
        className="abeon-editorial-container abeon-how-section"
      >
        <header className="abeon-how-header">
          <h2 id="how-it-works-heading" className="abeon-how-heading">
            HOW IT WORKS
          </h2>
          <p className="abeon-how-subtitle">
            Your journey starts with an idea. ABEON turns it into a journey worth taking
            — with smarter discovery, realistic planning, and local experiences.
          </p>
        </header>

        <div className="abeon-stamps-grid">
          {HOW_IT_WORKS_STEPS.map((step, idx) => (
            <div className="abeon-postage-wrapper" key={step.number}>
              <article className="abeon-postage-card">
                <div className="abeon-stamp-top">
                  <div className="abeon-step-badge" aria-hidden="true">
                    {step.number}
                  </div>
                  <BlurIn delay={idx * 90 + 60}>
                    <h3 className="abeon-step-card-title">
                      {step.line1}
                      <br />
                      {step.line2}
                    </h3>
                  </BlurIn>
                </div>
                <BlurIn delay={idx * 90 + 140}>
                  <p className="abeon-stamp-desc">{step.description}</p>
                </BlurIn>
              </article>
            </div>
          ))}
        </div>

        <div className="abeon-philosophy" aria-label="ABEON travel planning philosophy">
          <p className="abeon-philosophy-main">LESS GUESSWORK. MORE EXPLORATION.</p>
          <p className="abeon-philosophy-sub">
            DISCOVER <span className="abeon-philosophy-dot">·</span> PLAN{" "}
            <span className="abeon-philosophy-dot">·</span> EXPERIENCE
          </p>
        </div>
      </section>

      {/* INTERACTIVE DESTINATION PREVIEW MODAL */}
      {activeModalData && (
        <div
          className="abeon-dest-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dest-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveKey(null);
          }}
        >
          <div className="abeon-dest-modal-panel">
            <div className="abeon-dest-modal-media">
              <img
                src={activeModalData.image}
                alt={`${activeModalData.title}, ${activeModalData.country}`}
              />
              <button
                type="button"
                className="abeon-dest-modal-close"
                aria-label="Close modal"
                onClick={() => setActiveKey(null)}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                >
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
              <div className="abeon-dest-modal-season">
                <span className="abeon-dest-modal-season-dot" />
                <span className="abeon-dest-modal-season-text">
                  {activeModalData.season}
                </span>
              </div>
            </div>

            <div className="abeon-dest-modal-body">
              <div className="abeon-dest-modal-top">
                <div>
                  <h3 id="dest-modal-title" className="abeon-dest-modal-title">
                    {activeModalData.title}
                  </h3>
                  <p className="abeon-dest-modal-country">{activeModalData.country}</p>
                </div>
                <span className="abeon-dest-modal-tag">{activeModalData.tag}</span>
              </div>

              <p className="abeon-dest-modal-desc">{activeModalData.description}</p>

              <div className="abeon-dest-modal-footer">
                <div className="abeon-dest-modal-pills">
                  {Object.values(DESTINATIONS_DATA).map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      className={`abeon-dest-pill ${
                        item.key === activeKey ? "is-active" : ""
                      }`}
                      onClick={() => setActiveKey(item.key)}
                    >
                      {item.title}
                    </button>
                  ))}
                </div>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="abeon-dest-done-btn"
                    style={{ backgroundColor: "#006eff" }}
                    onClick={() => {
                      setActiveKey(null);
                      navigate("/trip-match");
                    }}
                  >
                    PLAN THIS TRIP
                  </button>
                  <button
                    type="button"
                    className="abeon-dest-done-btn"
                    onClick={() => setActiveKey(null)}
                  >
                    DONE BROWSING
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
