import React, { useEffect } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import Hero from '../components/home/Hero';
import OverviewSection from '../components/home/OverviewSection';
import DestinationsAndHowItWorks from '../components/home/DestinationsAndHowItWorks';
import BottomMiddle from '../components/home/BottomMiddle';
import HomeFooter from '../components/home/HomeFooter';
import './Home.css';

export default function Home() {
  useEffect(() => {
    const lenis = new Lenis({
      lerp: 0.06,
      wheelMultiplier: 0.8,
      smoothWheel: true,
    });

    let rafId;
    function raf(time) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  return (
    <div className="home-page" id="main-content">
      <Hero />
      <OverviewSection />
      <DestinationsAndHowItWorks />
      <BottomMiddle />
      <HomeFooter />
    </div>
  );
}
