import { getDestinationById } from '../data/destinations.js';

/**
 * Deterministically generates an itinerary for a destination, duration, and budget.
 */
export function generateItinerary({ destinationId = 'japan', durationDays = 7, budget = null, startDate = null }) {
  const dest = getDestinationById(destinationId);
  const daysCount = Math.max(1, Math.min(14, Number(durationDays) || 7));
  const totalBudget = Number(budget) > 0 ? Number(budget) : dest.defaultBudget;
  const places = dest.places || [];

  const baseDate = startDate ? new Date(startDate) : new Date();

  // 1. Generate Days
  const days = [];
  for (let i = 0; i < daysCount; i++) {
    const curDate = new Date(baseDate);
    curDate.setDate(curDate.getDate() + i);
    const dateStr = curDate.toISOString().split('T')[0];

    days.push({
      id: `day-${i + 1}`,
      dayNumber: i + 1,
      date: dateStr,
      title: getDayTitle(dest.id, i + 1, daysCount),
      summary: `Day ${i + 1} exploring key landmarks and culture in ${dest.name}.`
    });
  }

  // 2. Distribute Places across Days
  const visits = [];
  const assignedPlaces = [...places];

  // Distribute places deterministically across the days
  days.forEach((day, dayIndex) => {
    // Determine how many places for this day
    const placesForDay = getPlacesForDay(assignedPlaces, dayIndex, daysCount);
    
    placesForDay.forEach((place, visitIndex) => {
      const times = getVisitTimes(visitIndex, placesForDay.length);
      visits.push({
        id: `visit-${day.id}-${place.id}-${visitIndex}`,
        dayId: day.id,
        placeId: place.id,
        order: visitIndex + 1,
        startTime: times.start,
        endTime: times.end,
        notes: `Enjoy visiting ${place.name}. Estimated duration: ${place.estimatedDurationMinutes} mins.`,
        cost: place.estimatedCost || 0
      });
    });
  });

  // 3. Generate initial budget breakdown, demo expenses, and default transports
  const expenses = generateDemoExpenses(dest, totalBudget, daysCount);
  const transports = generateDemoTransports(dest, totalBudget, days);

  return {
    destination: dest,
    days,
    places,
    visits,
    totalBudget,
    currency: dest.currency,
    currencySymbol: dest.currencySymbol,
    expenses,
    transports
  };
}

function getDayTitle(destinationId, dayNumber, totalDays) {
  const titles = {
    shimla: [
      'Arrival & The Colonial Ridge Walk',
      'Mall Road Promenade & Christ Church',
      'Jakhoo Temple Summit & Forest Trails',
      'Excursion to Snowy Kufri',
      'Viceregal Lodge & Architectural Heritage',
      'Annandale Meadows & Army Heritage',
      'Local Pine Forests & Farewell'
    ],
    jaipur: [
      'The Walled Pink City & Hawa Mahal',
      'Majestic Amber Fort & Maota Lake',
      'City Palace Royal Heritage & Museum',
      'Astronomical Wonders at Jantar Mantar',
      'Sunset Views from Nahargarh Fort',
      'Jal Mahal Reflections & Albert Hall',
      'Artisan Bazaars & Traditional Dining'
    ],
    japan: [
      'Historic Asakusa & Senso-ji Temple',
      'Tokyo Panorama at Tokyo Skytree',
      'Shibuya Crossing & Urban Energy',
      'Serenity at Meiji Jingu Shrine',
      'Kyoto Torii Path at Fushimi Inari',
      'Wooden Stage Views at Kiyomizu-dera',
      'Arashiyama Bamboo Forest Serenade'
    ],
    dubai: [
      'Downtown Glitz & Burj Khalifa Spire',
      'Dubai Mall & Spectacular Dancing Fountains',
      'Architectural Wonder at Dubai Frame',
      'Futuristic Innovation at Museum of the Future',
      'Old Dubai & Al Fahidi Historical Bastakiya',
      'Dubai Marina Promenade & Cruise',
      'Palm Jumeirah & Coastal Luxury'
    ],
    chandigarh: [
      'Artistic Wonder at Nek Chand’s Rock Garden',
      'Sunset & Serenity at Sukhna Lake',
      'Blooms at Zakir Hussain Rose Garden',
      'Le Corbusier’s UNESCO Capitol Complex',
      'Masterpieces at Govt Museum & Art Gallery',
      'Zen Reflections at Japanese Garden',
      'Leisure Valley Green Trail'
    ]
  };

  const destTitles = titles[destinationId] || titles.japan;
  if (dayNumber <= destTitles.length) {
    return destTitles[dayNumber - 1];
  }
  return `Day ${dayNumber}: Highlights & Free Exploration`;
}

function getPlacesForDay(places, dayIndex, totalDays) {
  if (!places || places.length === 0) return [];

  // When totalDays matches or is close to places.length
  if (totalDays >= places.length) {
    // 1 place per day up to places.length, rest get rotating highlights
    const place = places[dayIndex % places.length];
    return [place];
  }

  // Fewer days than places (e.g. 1 to 4 days) -> multiple places per day
  const placesPerDay = Math.ceil(places.length / totalDays);
  const startIdx = (dayIndex * placesPerDay) % places.length;
  const count = Math.min(placesPerDay, places.length - startIdx);
  const slice = places.slice(startIdx, startIdx + count);
  return slice.length > 0 ? slice : [places[0]];
}

function getVisitTimes(index, total) {
  const slots = [
    { start: '09:30', end: '11:30' },
    { start: '13:00', end: '15:00' },
    { start: '16:00', end: '18:00' },
    { start: '19:00', end: '21:00' }
  ];
  return slots[index % slots.length];
}

function generateDemoExpenses(dest, totalBudget, daysCount) {
  // Budget shares:
  // Transport: 35%, Accommodation: 30%, Food: 18%, Activities: 10%, Shopping/Other: 7%
  const tShare = 0.35;
  const aShare = 0.30;
  const fShare = 0.18;
  const actShare = 0.10;
  const oShare = 0.07;

  const tTotal = Math.round(totalBudget * tShare);
  const aTotal = Math.round(totalBudget * aShare);
  const fTotal = Math.round(totalBudget * fShare);
  const actTotal = Math.round(totalBudget * actShare);
  const oTotal = Math.round(totalBudget * oShare);

  return [
    {
      id: 'exp-1',
      title: 'Flights & Rail Transit',
      category: 'transport',
      amount: tTotal,
      currency: dest.currency,
      date: 'Day 1',
      notes: 'Initial travel tickets and reserved passes',
      isUnfinished: false
    },
    {
      id: 'exp-2',
      title: 'Hotel & Boutique Stays',
      category: 'accommodation',
      amount: aTotal,
      currency: dest.currency,
      date: 'Day 1',
      notes: `Lodging across ${daysCount} nights`,
      isUnfinished: false
    },
    {
      id: 'exp-3',
      title: 'Dining, Cafés & Street Food',
      category: 'food',
      amount: fTotal,
      currency: dest.currency,
      date: 'Daily',
      notes: 'Local culinary tastings and breakfast',
      isUnfinished: false
    },
    {
      id: 'exp-4',
      title: 'Sightseeing & Museum Passes',
      category: 'activities',
      amount: actTotal,
      currency: dest.currency,
      date: 'Day 2',
      notes: 'Entry tickets and guided experiences',
      isUnfinished: false
    },
    {
      id: 'exp-5',
      title: 'Souvenirs & Local Gifts',
      category: 'shopping',
      amount: oTotal,
      currency: dest.currency,
      date: 'Day 3',
      notes: 'Crafts, snacks, and gifts for family',
      isUnfinished: false
    }
  ];
}

function generateDemoTransports(dest, totalBudget, days = []) {
  const firstDate = days[0]?.date || new Date().toISOString().split('T')[0];
  const lastDate = days[days.length - 1]?.date || firstDate;
  const presets = {
    shimla: [
      { type: 'Train', title: 'Kalka to Shimla Heritage Toy Train', provider: 'Indian Railways (Himalayan Queen)', departureLocation: 'Kalka', arrivalLocation: 'Shimla', departureTime: '07:45', arrivalTime: '12:55', bookingRef: 'KLK-52455', cost: Math.round(totalBudget * 0.08), notes: 'Scenic narrow-gauge mountain railway' },
      { type: 'Taxi', title: 'Shimla Station to Mall Road Hotel', provider: 'Himachal Cab Union', departureLocation: 'Shimla Station', arrivalLocation: 'The Ridge / Mall Road', departureTime: '13:15', arrivalTime: '13:35', bookingRef: 'SHM-CAB12', cost: 450, notes: 'Fixed-fare local transfer' },
      { type: 'Bus', title: 'Shimla to Kufri Day Excursion', provider: 'HRTC Volvo', departureLocation: 'Old Bus Stand', arrivalLocation: 'Kufri', departureTime: '09:00', arrivalTime: '10:00', bookingRef: 'HRTC-204', cost: 220, notes: 'Morning mountain shuttle' },
    ],
    jaipur: [
      { type: 'Train', title: 'Delhi to Jaipur Shatabdi Express', provider: 'Indian Railways', departureLocation: 'New Delhi (NDLS)', arrivalLocation: 'Jaipur Jn (JP)', departureTime: '06:05', arrivalTime: '10:45', bookingRef: 'JP-12015', cost: Math.round(totalBudget * 0.07), notes: 'Executive chair car with breakfast' },
      { type: 'Car', title: 'Pink City & Amber Fort Day Cab', provider: 'Rajasthan Heritage Cabs', departureLocation: 'City Center', arrivalLocation: 'Amber Fort', departureTime: '09:00', arrivalTime: '18:00', bookingRef: 'RJ-4091', cost: 1600, notes: 'Full-day local sightseeing cab' },
    ],
    dubai: [
      { type: 'Flight', title: 'Arrival Flight to Dubai International', provider: 'Emirates', departureLocation: 'Origin Hub', arrivalLocation: 'DXB Terminal 3', departureTime: '08:30', arrivalTime: '12:15', bookingRef: 'EK-511', cost: Math.round(totalBudget * 0.25), notes: 'Metro Red Line connects directly from T3' },
      { type: 'Train', title: 'Nol Silver Card (Dubai Metro & Tram)', provider: 'RTA Dubai', departureLocation: 'DXB Airport', arrivalLocation: 'Downtown / Marina', departureTime: '13:00', arrivalTime: '13:40', bookingRef: 'NOL-882', cost: 40, notes: 'Covers metro, tram, and RTA buses' },
    ],
    chandigarh: [
      { type: 'Train', title: 'Kalka Shatabdi to Chandigarh', provider: 'Indian Railways', departureLocation: 'New Delhi', arrivalLocation: 'Chandigarh (CDG)', departureTime: '07:40', arrivalTime: '11:05', bookingRef: 'CDG-12011', cost: 1150, notes: 'Direct morning express' },
      { type: 'Taxi', title: 'Sector 17 & Sukhna Lake Local Loop', provider: 'CTU / Uber', departureLocation: 'CDG Station', arrivalLocation: 'Sector 17 Plaza', departureTime: '11:30', arrivalTime: '11:55', bookingRef: 'CDG-309', cost: 350, notes: 'Wide tree-lined boulevards' },
    ],
    japan: [
      { type: 'Flight', title: 'Arrival at Tokyo Haneda (HND)', provider: 'ANA / JAL', departureLocation: 'Origin', arrivalLocation: 'Tokyo Haneda T3', departureTime: '09:40', arrivalTime: '14:20', bookingRef: 'NH-840', cost: Math.round(totalBudget * 0.25), notes: 'Tokyo Monorail to Hamamatsucho' },
      { type: 'Train', title: 'Tokyo Metro & JR Yamanote IC Pass', provider: 'Suica / Pasmo', departureLocation: 'Shinjuku', arrivalLocation: 'Asakusa / Shibuya', departureTime: '09:00', arrivalTime: '09:35', bookingRef: 'SUICA-24', cost: Math.round(totalBudget * 0.04), notes: 'Tap-and-go city rail & convenience stores' },
    ],
  };

  const list = presets[dest.id] || [
    { type: 'Train', title: `Arrival Transfer to ${dest.name}`, provider: 'Regional Express', departureLocation: 'Gateway Hub', arrivalLocation: dest.name, departureTime: '08:30', arrivalTime: '12:00', bookingRef: 'AB-101', cost: Math.round(totalBudget * 0.1), notes: 'Primary arrival leg' },
    { type: 'Taxi', title: `${dest.name} Local Transit Pass`, provider: 'City Mobility', departureLocation: 'Center', arrivalLocation: 'Attractions', departureTime: '09:30', arrivalTime: '10:00', bookingRef: 'AB-102', cost: Math.round(totalBudget * 0.03), notes: 'Local sightseeing transfers' },
  ];

  return list.map((item, idx) => ({
    id: `tr-init-${dest.id}-${idx + 1}`,
    ...item,
    departureDate: idx === list.length - 1 && days.length > 1 ? lastDate : firstDate,
    arrivalDate: idx === list.length - 1 && days.length > 1 ? lastDate : firstDate,
  }));
}
