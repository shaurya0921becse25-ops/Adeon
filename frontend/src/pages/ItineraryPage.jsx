import React, { useState, useEffect } from 'react';
import { useSearchParams, useParams } from 'react-router-dom';
import MainPage from '../modules/itinerary/components/MainPage.jsx';
import TripApp from '../modules/itinerary/components/TripApp.jsx';
import { SeedLoader, TripRepository } from '../itinerary/index.js';
import { getDestinationById } from '../modules/itinerary/data/destinations.js';
import { generateItinerary } from '../modules/itinerary/services/itineraryGenerator.js';
import { getFoodGuideForDestination } from '../modules/itinerary/data/foodGuideData.js';

/**
 * Route /itinerary:
 * Connected natively to the itinerary engine.
 * Supports direct ?city=...&days=...&budget=... handoffs from Trip Match / CompareModal.
 */
export default function ItineraryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const params = useParams();

  const currentParamTripId = params.tripId || searchParams.get('tripId');
  const queryCity = searchParams.get('city');
  const queryDays = Number(searchParams.get('days')) || 4;
  const queryBudget = Number(searchParams.get('budget')) || 0;
  const isTripRequested = Boolean(currentParamTripId || queryCity || searchParams.get('view') === 'trip');

  const [activeTripId, setActiveTripId] = useState(() => {
    return currentParamTripId || null;
  });
  const [view, setView] = useState(() => {
    return isTripRequested ? 'trip' : 'main';
  });

  // Keep state in sync with URL params/searchParams
  useEffect(() => {
    const seedId = SeedLoader.ensureInitialSeedLoaded();
    if (currentParamTripId) {
      setActiveTripId(currentParamTripId);
      setView('trip');
    } else if (queryCity) {
      const existingTrips = TripRepository.listTrips();
      const matching = existingTrips.find(
        (t) =>
          t.destination?.toLowerCase() === queryCity.toLowerCase() &&
          (t.durationDays === queryDays || !searchParams.get('days'))
      );
      if (matching) {
        setActiveTripId(matching.id);
        setView('trip');
      } else {
        const destInfo = getDestinationById(queryCity);
        const safeDays = Math.max(1, Math.min(14, queryDays));
        const startDateObj = new Date();
        startDateObj.setDate(startDateObj.getDate() + 7);
        const endDateObj = new Date(startDateObj);
        endDateObj.setDate(endDateObj.getDate() + safeDays - 1);
        const startDate = startDateObj.toISOString().split('T')[0];
        const endDate = endDateObj.toISOString().split('T')[0];
        const parsedBudget = queryBudget > 0 ? queryBudget : destInfo.defaultBudget;

        const generated = generateItinerary({
          destinationId: destInfo.id,
          durationDays: safeDays,
          budget: parsedBudget,
          startDate,
        });

        const created = TripRepository.createTrip({
          title: `${destInfo.name} (${safeDays} Days)`,
          destination: destInfo.name,
          description: destInfo.description,
          startDate,
          endDate,
          budget: parsedBudget,
          currency: destInfo.currency,
          coverImageUrl: destInfo.heroImage,
          places: generated.places,
          days: generated.days,
          visits: generated.visits,
          expenses: generated.expenses,
          transports: generated.transports,
          foodGuide: getFoodGuideForDestination(destInfo.id),
        });
        setActiveTripId(created.trip.id);
        setView('trip');
        setSearchParams({ view: 'trip', tripId: created.trip.id }, { replace: true });
      }
    } else if (searchParams.get('view') === 'trip') {
      setActiveTripId(seedId);
      setView('trip');
    } else if (!searchParams.get('view') && !params.tripId) {
      setView('main');
    }
  }, [currentParamTripId, queryCity, queryDays, queryBudget, searchParams, params.tripId, setSearchParams]);

  const handleNavigateToTrip = (tripId) => {
    const id = tripId || SeedLoader.ensureInitialSeedLoaded();
    setActiveTripId(id);
    setView('trip');
    setSearchParams({ view: 'trip', tripId: id });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateToMain = () => {
    setView('main');
    setSearchParams({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="itinerary-connected-page">
      {view === 'main' ? (
        <MainPage onNavigateToTrip={handleNavigateToTrip} />
      ) : (
        <TripApp
          tripId={activeTripId || SeedLoader.ensureInitialSeedLoaded()}
          onNavigateToMain={handleNavigateToMain}
          overviewThenPlan={true}
        />
      )}
    </div>
  );
}
