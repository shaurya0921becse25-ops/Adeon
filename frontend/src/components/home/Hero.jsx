import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { publicAsset } from "../../utils/publicAsset";

const HERO_VIDEOS = [
  publicAsset("/media/Video%20Project%201.mp4"),
  publicAsset("/media/Video%20Project%202.mp4"),
];

export default function Hero() {
  const heroRef = useRef(null);
  const videoRef = useRef(null);
  const [videoIndex, setVideoIndex] = useState(0);
  const [isInView, setIsInView] = useState(false);

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return undefined;

    const observer = new IntersectionObserver(([entry]) => {
      setIsInView(entry.isIntersecting);
    });
    observer.observe(hero);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (!isInView) {
      video.pause();
      return;
    }

    const playback = video.play();
    if (playback) {
      playback.catch((error) => {
        if (error.name !== "AbortError") {
          console.error("Unable to play the home hero video:", error);
        }
      });
    }
  }, [isInView, videoIndex]);

  const handleVideoEnded = () => {
    setVideoIndex((currentIndex) => (currentIndex + 1) % HERO_VIDEOS.length);
  };

  const scrollToDestinations = (e) => {
    e.preventDefault();
    const targetEl = document.getElementById("overview") || document.getElementById("destinations");
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <section
      ref={heroRef}
      className="hero"
      id="home"
      aria-labelledby="hero-title-explore"
    >
      <video
        ref={videoRef}
        className="hero-video"
        src={HERO_VIDEOS[videoIndex]}
        autoPlay={isInView}
        muted
        playsInline
        preload="none"
        aria-hidden="true"
        tabIndex={-1}
        onEnded={handleVideoEnded}
      />
      <div className="hero-shade" />

      <div className="hero-content">
        {/* Top Left Stacked Tagline */}
        <div className="hero-kicker" aria-label="Travel, explore, transform">
          <div>TRAVEL</div>
          <div>EXPLORE</div>
          <div>TRANSFORM</div>
        </div>

        {/* Main Large Display Text Grid — EXPLORE JOURNEY */}
        <div className="hero-display-grid">
          <div>
            <h1 className="hero-display-title" id="hero-title-explore">
              EXPLORE
            </h1>
          </div>
          <div>
            <h1 className="hero-display-title">
              JOURNEY
            </h1>
          </div>
        </div>

        {/* Bottom Section: Left Paragraph & Right Square Action Buttons */}
        <div className="hero-bottom">
          <div className="hero-desc-wrap">
            <p className="hero-desc-text">
              Uncover hidden places,
              <br />
              breathtaking landscapes, and
              <br />
              unforgettable moments crafted
              <br />
              for true explorers.
            </p>
          </div>

          <div className="hero-actions">
            <Link className="btn-sq btn-ghost-sq" to="/services">
              Trip Finder
            </Link>
            <Link className="btn-sq btn-solid-sq" to="/itinerary">
              Plan my Trip
            </Link>
          </div>
        </div>
      </div>

      <a
        className="hero-scroll"
        href="#destinations"
        onClick={scrollToDestinations}
        aria-label="Scroll to popular destinations"
      >
        <span />
      </a>
    </section>
  );
}
