import { TRAVEL_MODE_MAP } from './constants';
import type { TravelMode } from '../types';

export interface CityGuide {
  name: string;
  aliases?: string[];
  region: string;
  lat: number;
  lng: number;
  tagline: string;
  mustVisit: string[];
  localFood: string[];
  dailyBudgetINR: string;
  bestTime: string;
  proTip: string;
}

export const CITY_DATABASE: CityGuide[] = [
  {
    name: 'Delhi',
    aliases: ['new delhi', 'ndls', 'ncr'],
    region: 'India · Capital',
    lat: 28.6139,
    lng: 77.209,
    tagline: 'Mughal grandeur meets bustling bazaars & rail hub of North India.',
    mustVisit: ['Humayun’s Tomb', 'Chandni Chowk & Red Fort', 'Qutub Minar', 'Lodhi Art District'],
    localFood: ['Parathe Wali Gali parathas', 'Karim’s mutton korma', 'Chole bhature at Sitaram', 'Daulat ki Chaat'],
    dailyBudgetINR: '₹2,000 – ₹3,500',
    bestTime: 'Oct – Mar',
    proTip: 'Use the Airport Express or Yellow Line Metro to beat peak traffic when catching morning trains from NDLS.',
  },
  {
    name: 'Jaipur',
    aliases: ['pink city', 'amer'],
    region: 'Rajasthan, India',
    lat: 26.9124,
    lng: 75.7873,
    tagline: 'The Pink City — hilltop forts, astronomical wonders & heritage havelis.',
    mustVisit: ['Amer Fort (go before 9 AM)', 'Hawa Mahal rooftop view', 'City Palace & Jantar Mantar', 'Nahargarh Fort sunset'],
    localFood: ['Pyaaz kachori at Rawat Mishtan', 'Lassi at Lassiwala MI Road', 'Dal baati churma at Chokhi Dhani', 'Ghewar'],
    dailyBudgetINR: '₹2,200 – ₹4,000',
    bestTime: 'Nov – Feb',
    proTip: 'Grab the composite Rajasthan heritage ticket — covers Amer, Hawa Mahal, Jantar Mantar & Nahargarh in one pass.',
  },
  {
    name: 'Ajmer',
    aliases: ['ajmer sharif'],
    region: 'Rajasthan, India',
    lat: 26.4499,
    lng: 74.6399,
    tagline: 'Historic oasis framed by the Aravalli hills right before Pushkar.',
    mustVisit: ['Ajmer Sharif Dargah', 'Ana Sagar Lake promenade', 'Adhai Din Ka Jhonpra', 'Soniji Ki Nasiyan'],
    localFood: ['Kadhi kachori near Naya Bazaar', 'Sohan halwa', 'Kesar jalebi & rabri', 'Tandoori kulhad chai'],
    dailyBudgetINR: '₹1,200 – ₹2,200',
    bestTime: 'Oct – Mar',
    proTip: 'Keep your cab on waiting for a 3–4 hour stopover between Jaipur and Pushkar — parking near the ghat saves walking time.',
  },
  {
    name: 'Pushkar',
    aliases: ['pushkar lake'],
    region: 'Rajasthan, India',
    lat: 26.4897,
    lng: 74.5511,
    tagline: 'Sacred desert lake town famed for rooftop cafes, ghats & sunset rides.',
    mustVisit: ['Pushkar Lake 52 Ghats (evening aarti)', 'Brahma Temple', 'Savitri Mata Temple ropeway', 'Main Bazaar'],
    localFood: ['Malpua & rabri', 'Israeli falafel & laffa wraps', 'Rooftop wood-fired pizza', 'Rose gulkand lassi'],
    dailyBudgetINR: '₹1,400 – ₹2,600',
    bestTime: 'Oct – Mar',
    proTip: 'Rent two-wheelers early morning to loop the desert outskirts; the core market area is pure vegetarian & pedestrian-friendly.',
  },
  {
    name: 'Udaipur',
    aliases: ['city of lakes', 'pichola'],
    region: 'Rajasthan, India',
    lat: 24.5854,
    lng: 73.7125,
    tagline: 'The City of Lakes — marble palaces glowing gold over Lake Pichola.',
    mustVisit: ['City Palace & Museum', 'Sunset boat ride on Lake Pichola', 'Ambrai Ghat', 'Bagore Ki Haveli folk show'],
    localFood: ['Daal baati at Natraj Dining Hall', 'Ambrai Ghat lakeside dinner', 'Kesar pista kulfi', 'Mirchi bada'],
    dailyBudgetINR: '₹2,500 – ₹4,500',
    bestTime: 'Oct – Mar',
    proTip: 'Book the Bagore Ki Haveli Dharohar dance tickets 45 minutes early — front row seats fill up fast!',
  },
  {
    name: 'Jodhpur',
    aliases: ['blue city'],
    region: 'Rajasthan, India',
    lat: 26.2389,
    lng: 73.0243,
    tagline: 'The Blue City beneath the mighty cliffside ramparts of Mehrangarh.',
    mustVisit: ['Mehrangarh Fort', 'Jaswant Thada', 'Toorji Ka Jhalra stepwell', 'Navchokiya blue lanes'],
    localFood: ['Mirchi vada at Janta Sweet Home', 'Makhaniya lassi at Shri Mishrilal', 'Mawa kachori', 'Ker sangri'],
    dailyBudgetINR: '₹1,800 – ₹3,400',
    bestTime: 'Oct – Mar',
    proTip: 'Take the free included audio guide inside Mehrangarh Fort — widely ranked the best in India.',
  },
  {
    name: 'Jaisalmer',
    aliases: ['golden city', 'sam sand dunes'],
    region: 'Rajasthan, India',
    lat: 26.9157,
    lng: 70.9083,
    tagline: 'Living sandstone fortress rising out of the golden Thar Desert.',
    mustVisit: ['Jaisalmer Fort (Sonar Quila)', 'Patwon Ki Haveli', 'Gadisar Lake sunrise', 'Sam / Khuri desert dunes'],
    localFood: ['Dal pakwan', 'Ghotua laddoo', 'Bhang shop lassi', 'Ker sangri & bajra roti'],
    dailyBudgetINR: '₹2,000 – ₹4,000',
    bestTime: 'Nov – Feb',
    proTip: 'Split a jeep safari group package to Khuri dunes for quieter stargazing away from big bus crowds.',
  },
  {
    name: 'Mumbai',
    aliases: ['bombay', 'bom'],
    region: 'Maharashtra, India',
    lat: 19.076,
    lng: 72.8777,
    tagline: 'India’s electric coastal metropolis of Art Deco boulevards & street food.',
    mustVisit: ['Marine Drive sunset walk', 'Gateway of India & Colaba', 'Kala Ghoda cafés', 'Bandra Fort'],
    localFood: ['Vada pav at Ashok Vada Pav', 'Irani chai & bun maska at Kyani', 'Pav bhaji at Sardar', 'Coastal thali'],
    dailyBudgetINR: '₹2,800 – ₹5,000',
    bestTime: 'Nov – Feb',
    proTip: 'Pre-book Mopa (GOX) vs Dabolim (GOI) flights carefully when flying onward to Goa — north vs south matters!',
  },
  {
    name: 'Anjuna (North Goa)',
    aliases: ['anjuna', 'north goa', 'goa', 'baga', 'vagator', 'calangute'],
    region: 'Goa, India',
    lat: 15.5736,
    lng: 73.7407,
    tagline: 'Laterite cliffs, breezy beach shacks, flea markets & scooter loops.',
    mustVisit: ['Chapora Fort sunset', 'Anjuna Flea Market (Wed)', 'Vagator cliff viewpoints', 'Assagao heritage cafés'],
    localFood: ['Prawn balchão & fish curry rice', 'Chorizo pao', 'Bebinca', 'Specialty cold brew in Assagao'],
    dailyBudgetINR: '₹2,600 – ₹4,800',
    bestTime: 'Nov – Feb',
    proTip: 'Always carry physical driving licenses & wear helmets on rented scooters — traffic checks are frequent near Mapusa.',
  },
  {
    name: 'Old Goa & Divar',
    aliases: ['old goa', 'panaji', 'panjim', 'fontainhas', 'divar'],
    region: 'Goa, India',
    lat: 15.5009,
    lng: 73.9116,
    tagline: 'UNESCO cathedrals, Latin Quarter ochre lanes & quiet island ferries.',
    mustVisit: ['Basilica of Bom Jesus', 'Se Cathedral', 'Fontainhas Latin Quarter walk', 'Divar Island ferry ride'],
    localFood: ['Goan fish thali at Ritz Classic', 'Pastel de nata at Confeitaria 31', 'Serradura', 'Ros omelette'],
    dailyBudgetINR: '₹2,000 – ₹3,600',
    bestTime: 'Oct – Mar',
    proTip: 'State-run river ferries across the Mandovi take scooters for free (tiny passenger fee for cars)!',
  },
  {
    name: 'Palolem (South Goa)',
    aliases: ['palolem', 'south goa', 'agonda', 'cola beach'],
    region: 'Goa, India',
    lat: 15.01,
    lng: 74.0232,
    tagline: 'Crescent palm-fringed bay ideal for sunrise kayaking & slow evenings.',
    mustVisit: ['Butterfly Beach kayak paddle', 'Cabo de Rama fort', 'Agonda quiet beach', 'Galjibaga turtle beach'],
    localFood: ['Grilled kingfish', 'Coconut appam', 'Beachfront wood-fired seafood', 'Kokum solkadhi'],
    dailyBudgetINR: '₹2,200 – ₹4,200',
    bestTime: 'Nov – Feb',
    proTip: 'Start kayaking to Butterfly Beach at 7 AM before the midday swell picks up; split 2-person kayaks for half price.',
  },
  {
    name: 'Patna',
    aliases: ['patliputra', 'iit patna', 'bihta'],
    region: 'Bihar, India',
    lat: 25.5941,
    lng: 85.1376,
    tagline: 'Ancient Pataliputra on the Ganga — home of GDG IIT Patna!',
    mustVisit: ['Bihar Museum', 'Sabhyata Dwar & Ganga Path', 'Golghar', 'Takht Sri Patna Sahib'],
    localFood: ['Litti chokha', 'Khaja & Thekua', 'Chana ghugni', 'Maurya Lok street chaat'],
    dailyBudgetINR: '₹1,200 – ₹2,400',
    bestTime: 'Oct – Mar',
    proTip: 'Drive or cycle down JP Ganga Path (Patna Marine Drive) around sunset for breezy riverfront food stalls.',
  },
  {
    name: 'Varanasi',
    aliases: ['banaras', 'kashi'],
    region: 'Uttar Pradesh, India',
    lat: 25.3176,
    lng: 82.9739,
    tagline: 'Timeless riverfront ghats glowing with evening aarti lamps.',
    mustVisit: ['Dashashwamedh Ghat aarti', 'Sunrise boat ride from Assi Ghat', 'Kashi Vishwanath corridor', 'Sarnath'],
    localFood: ['Kachori sabzi', 'Tamatar chaat at Kashi Chat', 'Blue Lassi', 'Malaiyyo (winter only)'],
    dailyBudgetINR: '₹1,500 – ₹2,800',
    bestTime: 'Nov – Feb',
    proTip: 'Walk south-to-north along the ghats from Assi to Manikarnika around 6 AM to skip narrow alley traffic.',
  },
  {
    name: 'Agra',
    aliases: ['taj mahal'],
    region: 'Uttar Pradesh, India',
    lat: 27.1767,
    lng: 78.0081,
    tagline: 'Home of the Taj Mahal, Agra Fort & riverside Mehtab Bagh sunsets.',
    mustVisit: ['Taj Mahal (East Gate sunrise)', 'Agra Fort', 'Mehtab Bagh sunset view', 'Fatehpur Sikri'],
    localFood: ['Bedai & jalebi breakfast', 'Panchi petha', 'Mughlai Mughalsarai', 'Dalmoth'],
    dailyBudgetINR: '₹1,600 – ₹3,200',
    bestTime: 'Oct – Mar',
    proTip: 'Remember the Taj Mahal is closed every Friday — plan intermediate stops accordingly!',
  },
  {
    name: 'Manali',
    aliases: ['old manali', 'solang'],
    region: 'Himachal Pradesh, India',
    lat: 32.2432,
    lng: 77.1892,
    tagline: 'Pine valleys, snow passes, riverside cafés & Himalayan road trips.',
    mustVisit: ['Atal Tunnel & Sissu', 'Old Manali cafés', 'Hadimba Devi Temple', 'Jogini Waterfall hike'],
    localFood: ['Himachali siddu', 'Fresh river trout', 'Tibetan thukpa & momos', 'Apple crumble'],
    dailyBudgetINR: '₹1,800 – ₹3,500',
    bestTime: 'Mar – Jun, Dec – Feb',
    proTip: 'Base your group in Old Manali or Vashisht for walkable cafés and quieter mountain views.',
  },
  {
    name: 'Shimla',
    region: 'Himachal Pradesh, India',
    lat: 31.1048,
    lng: 77.1734,
    tagline: 'Heritage toy-train hill station with ridge walks & cedar groves.',
    mustVisit: ['Kalka–Shimla Toy Train', 'The Ridge & Mall Road', 'Jakhoo Temple', 'Kufri'],
    localFood: ['Chana madra', 'Sita Ram chole bhature', 'Babru', 'Honey-ginger lemon tea'],
    dailyBudgetINR: '₹1,800 – ₹3,200',
    bestTime: 'Mar – Jun, Dec – Jan',
    proTip: 'Book the Vistadome coach on the Kalka–Shimla railway 2–4 weeks ahead.',
  },
  {
    name: 'Rishikesh',
    aliases: ['laxman jhula', 'tapovan'],
    region: 'Uttarakhand, India',
    lat: 30.0869,
    lng: 78.2676,
    tagline: 'Emerald Ganga rapids, suspension bridges & cliffside coffee.',
    mustVisit: ['16 km Shivpuri river rafting', 'Triveni Ghat Ganga aarti', 'Beatles Ashram', 'Neer Garh waterfall'],
    localFood: ['Chotiwala thali', 'Tapovan smoothie bowls', 'Aloo poori', 'Masala chai by Ram Jhula'],
    dailyBudgetINR: '₹1,500 – ₹2,800',
    bestTime: 'Sep – Apr',
    proTip: 'Split a 16 km raft across 6–8 friends to drop the per-person adventure cost dramatically.',
  },
  {
    name: 'Leh',
    aliases: ['ladakh', 'pangong'],
    region: 'Ladakh, India',
    lat: 34.1526,
    lng: 77.5771,
    tagline: 'High-altitude monasteries, turquoise lakes & dramatic passes.',
    mustVisit: ['Shanti Stupa', 'Khardung La & Nubra Valley', 'Pangong Tso', 'Thiksey Monastery'],
    localFood: ['Skyu soup', 'Butter tea', 'Apricot jam & khambir bread', 'Tingmo & momos'],
    dailyBudgetINR: '₹2,800 – ₹5,000',
    bestTime: 'May – Sep',
    proTip: 'Reserve full Day 1 for strict acclimatization (3,500m elevation) and share Inner Line Permit cabs.',
  },
  {
    name: 'Bengaluru',
    aliases: ['bangalore', 'blr'],
    region: 'Karnataka, India',
    lat: 12.9716,
    lng: 77.5946,
    tagline: 'Garden City of craft breweries, iconic dosa joints & gateway to the hills.',
    mustVisit: ['Cubbon Park morning walk', 'Lalbagh Glass House', 'Indiranagar & Church Street', 'Nandi Hills sunrise'],
    localFood: ['Benne masala dosa (CTR / Vidyarthi Bhavan)', 'Filter kaapi', 'Idli vada at MTR', 'Bisi bele bath'],
    dailyBudgetINR: '₹2,400 – ₹4,200',
    bestTime: 'Year-round',
    proTip: 'Leave before 5:30 AM on road trips toward Coorg or Mysuru to sail through the expressway.',
  },
  {
    name: 'Coorg',
    aliases: ['madikeri', 'kodagu'],
    region: 'Karnataka, India',
    lat: 12.4244,
    lng: 75.7382,
    tagline: 'Misty coffee plantations, waterfalls & Kodava homestays.',
    mustVisit: ['Abbey Falls', 'Raja’s Seat sunset', 'Coffee estate walk', 'Dubare Elephant Camp'],
    localFood: ['Kadambuttu & pandi curry', 'Akki roti', 'Fresh estate roast coffee', 'Bamboo shoot curry'],
    dailyBudgetINR: '₹2,200 – ₹3,800',
    bestTime: 'Oct – Mar',
    proTip: 'Homestays inside coffee estates are great fixed costs to split across a group of 4–6.',
  },
  {
    name: 'Hampi',
    region: 'Karnataka, India',
    lat: 15.335,
    lng: 76.46,
    tagline: 'Surreal boulder landscapes scattered with Vijayanagara ruins.',
    mustVisit: ['Vittala Temple stone chariot', 'Matanga Hill sunrise', 'Virupaksha Temple', 'Coracle boat ride'],
    localFood: ['Mango Tree banana-leaf thali', 'Jowar roti', 'Hippie Island cafés', 'Coconut water'],
    dailyBudgetINR: '₹1,400 – ₹2,500',
    bestTime: 'Oct – Feb',
    proTip: 'Rent bicycles or mopeds — monuments span 25+ sq km across picturesque banana plantations.',
  },
  {
    name: 'Kochi',
    aliases: ['cochin', 'fort kochi'],
    region: 'Kerala, India',
    lat: 9.9312,
    lng: 76.2673,
    tagline: 'Chinese fishing nets, spice warehouses & art cafés by the Arabian Sea.',
    mustVisit: ['Fort Kochi fishing nets', 'Mattancherry Jew Town', 'Kathakali evening show', 'Water Metro ride'],
    localFood: ['Appam & fish moilee', 'Kerala beef fry & parotta', 'Kashi Art Café brunch', 'Banana chips'],
    dailyBudgetINR: '₹1,900 – ₹3,400',
    bestTime: 'Oct – Mar',
    proTip: 'Use the sleek Kochi Water Metro ferry to connect islands at a fraction of cab cost.',
  },
  {
    name: 'Munnar',
    region: 'Kerala, India',
    lat: 10.0889,
    lng: 77.0595,
    tagline: 'Rolling emerald tea gardens wrapped in Western Ghats clouds.',
    mustVisit: ['Kolukkumalai sunrise', 'Eravikulam National Park', 'Tea Museum', 'Top Station'],
    localFood: ['Puttu & kadala curry', 'Cardamom plantation tea', 'Sadya meal', 'Homemade chocolates'],
    dailyBudgetINR: '₹2,000 – ₹3,600',
    bestTime: 'Sep – Mar',
    proTip: 'Book a shared 4×4 jeep for the bumpy Kolukkumalai sunrise peak (world’s highest organic tea estate).',
  },
  {
    name: 'Alleppey',
    aliases: ['alappuzha'],
    region: 'Kerala, India',
    lat: 9.4981,
    lng: 76.3388,
    tagline: 'Serene backwater canals explored by houseboat & sunrise shikara.',
    mustVisit: ['Overnight backwater houseboat', 'Narrow canal shikara cruise', 'Marari Beach', 'Alappuzha Lighthouse'],
    localFood: ['Karimeen pollichathu (pearl spot)', 'Toddy-shop seafood', 'Palada payasam'],
    dailyBudgetINR: '₹2,500 – ₹4,800',
    bestTime: 'Nov – Feb',
    proTip: 'Add the houseboat rental as a Fixed Upfront Cost so only participants staying overnight share the charter.',
  },
  {
    name: 'Kolkata',
    aliases: ['calcutta'],
    region: 'West Bengal, India',
    lat: 22.5726,
    lng: 88.3639,
    tagline: 'City of Joy — literary cafés, trams, grand architecture & unmatched sweets.',
    mustVisit: ['Victoria Memorial', 'Howrah Bridge & flower market', 'Park Street', 'College Street Boi Para'],
    localFood: ['Kathi roll at Nizam’s/Kusum', 'Kolkata biryani (with aloo!)', 'Phuchka', 'Mishti doi & baked rosogolla'],
    dailyBudgetINR: '₹1,600 – ₹3,000',
    bestTime: 'Oct – Feb',
    proTip: 'Morning heritage walk from Mullick Ghat Flower Market to Kumartuli is unforgettable and free.',
  },
  {
    name: 'Darjeeling',
    region: 'West Bengal, India',
    lat: 27.041,
    lng: 88.2663,
    tagline: 'Himalayan ridge overlooking Kanchenjunga & world-famous tea estates.',
    mustVisit: ['Tiger Hill sunrise', 'Batasia Loop Toy Train', 'Happy Valley Tea Estate', 'Glenary’s bakery'],
    localFood: ['First-flush Darjeeling tea', 'Pork/veg momos at Kunga', 'Aloo dum & sel roti', 'Churpee'],
    dailyBudgetINR: '₹1,800 – ₹3,200',
    bestTime: 'Mar – May, Oct – Dec',
    proTip: 'Pre-share a Sumo/Innova from NJP station or Bagdogra airport — about 3 hours uphill.',
  },
  {
    name: 'Gangtok',
    aliases: ['sikkim'],
    region: 'Sikkim, India',
    lat: 27.3389,
    lng: 88.6065,
    tagline: 'Clean mountain capital, monasteries & high-pass glacial lakes.',
    mustVisit: ['MG Marg promenade', 'Tsomgo Lake & Nathula', 'Rumtek Monastery', 'Cable car ride'],
    localFood: ['Phagshapa', 'Sha phaley', 'Gundruk soup', 'Hot thukpa'],
    dailyBudgetINR: '₹2,000 – ₹3,600',
    bestTime: 'Mar – May, Oct – Dec',
    proTip: 'Carry 2 passport photos + ID copies per member for rapid Tsomgo/Nathula permit approval.',
  },
  {
    name: 'Shillong',
    aliases: ['meghalaya', 'cherrapunji', 'sohra'],
    region: 'Meghalaya, India',
    lat: 25.5788,
    lng: 91.8933,
    tagline: 'Scotland of the East — live music, canyons & living root bridges nearby.',
    mustVisit: ['Laitlum Canyon', 'Umiam Lake', 'Police Bazar', 'Double-Decker Root Bridge (Nongriat)'],
    localFood: ['Jadoh rice', 'Dohneiiong', 'Smoked bamboo shoot pickle', 'Local café pies'],
    dailyBudgetINR: '₹2,000 – ₹3,600',
    bestTime: 'Oct – May',
    proTip: 'Book a single tempo traveller or SUV with driver across the whole Meghalaya loop (Shillong–Sohra–Dawki).',
  },
  {
    name: 'Amritsar',
    region: 'Punjab, India',
    lat: 31.634,
    lng: 74.8723,
    tagline: 'Radiant Golden Temple, poignant history & legendary tandoori feasts.',
    mustVisit: ['Golden Temple (visit day & night)', 'Jallianwala Bagh', 'Partition Museum', 'Wagah Border ceremony'],
    localFood: ['Amritsari kulcha', 'Lassi at Gian Chand', 'Kesar Da Dhaba dal', 'Jalebi at Gurdas Ram'],
    dailyBudgetINR: '₹1,500 – ₹2,800',
    bestTime: 'Oct – Mar',
    proTip: 'Visit Golden Temple after 10 PM or at 5 AM for the calmest atmosphere and golden reflections.',
  },
  {
    name: 'Hyderabad',
    region: 'Telangana, India',
    lat: 17.385,
    lng: 78.4867,
    tagline: 'City of Pearls, grand minarets & the undisputed biryani capital.',
    mustVisit: ['Charminar & Laad Bazaar', 'Golconda Fort', 'Chowmahalla Palace', 'Hussain Sagar'],
    localFood: ['Hyderabadi dum biryani (Shadab/Bawarchi)', 'Irani chai & Osmania biscuit', 'Double ka meetha', 'Haleem'],
    dailyBudgetINR: '₹1,800 – ₹3,400',
    bestTime: 'Oct – Feb',
    proTip: 'Catch the sound-and-light show at Golconda Fort right after sunset.',
  },
  {
    name: 'Chennai',
    region: 'Tamil Nadu, India',
    lat: 13.0827,
    lng: 80.2707,
    tagline: 'Bay of Bengal breeze, classical arts & unbeatable tiffin breakfasts.',
    mustVisit: ['Kapaleeshwarar Temple Mylapore', 'Marina Beach sunrise', 'DakshinaChitra', 'Mahabalipuram day trip'],
    localFood: ['Ghee pongal & filter coffee', 'Murugan Idli podi idli', 'Chettinad meals', 'Kothu parotta'],
    dailyBudgetINR: '₹1,800 – ₹3,200',
    bestTime: 'Nov – Feb',
    proTip: 'Combine Chennai with a scenic East Coast Road drive down to Mahabalipuram and Pondicherry.',
  },
  {
    name: 'Pondicherry',
    aliases: ['puducherry', 'auroville'],
    region: 'Puducherry, India',
    lat: 11.9416,
    lng: 79.8083,
    tagline: 'Mustard-yellow French Quarter streets, boulangeries & seaside promenade.',
    mustVisit: ['White Town heritage walk', 'Rock Beach Promenade', 'Auroville Matrimandir', 'Paradise Beach ferry'],
    localFood: ['Fresh croissants at Baker Street', 'Creole seafood curry', 'Gelato', 'Wood-fired pizzas'],
    dailyBudgetINR: '₹2,000 – ₹3,500',
    bestTime: 'Oct – Mar',
    proTip: 'Rent scooters in White Town to zip out to Auroville & Serenity Beach easily.',
  },
  {
    name: 'Pune',
    aliases: ['lonavala'],
    region: 'Maharashtra, India',
    lat: 18.5204,
    lng: 73.8567,
    tagline: 'Lively student city flanked by Sahyadri forts & monsoon getaways.',
    mustVisit: ['Shaniwar Wada', 'Sinhagad Fort trek', 'Koregaon Park cafés', 'Aga Khan Palace'],
    localFood: ['Misal pav (Bedekar/Katakirrr)', 'Shrewsbury biscuits at Kayani', 'Vada pav at Garden', 'Mastani'],
    dailyBudgetINR: '₹1,800 – ₹3,200',
    bestTime: 'Jul – Feb',
    proTip: 'Grab Sinhagad’s pithla-bhakri & curd after the sunrise hike.',
  },
  {
    name: 'Ahmedabad',
    region: 'Gujarat, India',
    lat: 23.0225,
    lng: 72.5714,
    tagline: 'UNESCO heritage walled city, stepwells & legendary night street food.',
    mustVisit: ['Sabarmati Ashram', 'Adalaj Stepwell', 'Sidi Saiyyed Mosque', 'Sabarmati Riverfront'],
    localFood: ['Manek Chowk night market', 'Gujarati thali at Agashiye', 'Fafda jalebi', 'Khaman dhokla'],
    dailyBudgetINR: '₹1,600 – ₹3,000',
    bestTime: 'Nov – Feb',
    proTip: 'Manek Chowk flips from a jewelry bazaar to a bustling street food plaza after 9 PM!',
  },
  {
    name: 'Dubai',
    region: 'UAE',
    lat: 25.2048,
    lng: 55.2708,
    tagline: 'Futuristic skyline, desert dunes & gold-scented creek souks.',
    mustVisit: ['Burj Khalifa & Fountain', 'Al Fahidi Historical District', 'Museum of the Future', 'Desert safari'],
    localFood: ['Shawarma in Deira', 'Kunafa', 'Al Machboos', 'Karak chai'],
    dailyBudgetINR: '₹8,000 – ₹15,000',
    bestTime: 'Nov – Mar',
    proTip: 'Log AED expenses directly with TripSplit’s multi-currency converter to lock exact exchange rates.',
  },
  {
    name: 'Bangkok',
    region: 'Thailand',
    lat: 13.7563,
    lng: 100.5018,
    tagline: 'Golden temples, canal boats & world-class night markets.',
    mustVisit: ['Grand Palace & Wat Arun', 'Chinatown (Yaowarat)', 'Chatuchak Weekend Market', 'Chao Phraya ferry'],
    localFood: ['Pad Thai', 'Mango sticky rice', 'Boat noodles', 'Tom Yum Goong'],
    dailyBudgetINR: '₹3,500 – ₹6,500',
    bestTime: 'Nov – Feb',
    proTip: 'Use BTS Skytrain + river express boats to dodge notorious evening traffic jams.',
  },
  {
    name: 'Bali',
    aliases: ['ubud', 'seminyak', 'canggu', 'denpasar'],
    region: 'Indonesia',
    lat: -8.4095,
    lng: 115.1889,
    tagline: 'Lush rice terraces, cliff temples & tropical surf villas.',
    mustVisit: ['Tegallalang Rice Terraces', 'Uluwatu Temple sunset', 'Nusa Penida day boat', 'Ubud Monkey Forest'],
    localFood: ['Nasi goreng', 'Babi guling / Nasi campur', 'Smoothie bowls', 'Kopi Bali'],
    dailyBudgetINR: '₹4,000 – ₹8,000',
    bestTime: 'Apr – Oct',
    proTip: 'Sharing a 3-bedroom pool villa in Ubud or Canggu cuts stay costs below hostel rates.',
  },
  {
    name: 'Singapore',
    region: 'Singapore',
    lat: 1.3521,
    lng: 103.8198,
    tagline: 'Biophilic gardens, skyline infinity pools & Michelin hawker centres.',
    mustVisit: ['Gardens by the Bay', 'Marina Bay Sands boardwalk', 'Jewel Changi Rain Vortex', 'Sentosa'],
    localFood: ['Hainanese chicken rice', 'Laksa', 'Chilli crab', 'Kaya toast at Ya Kun'],
    dailyBudgetINR: '₹7,000 – ₹13,000',
    bestTime: 'Feb – Oct',
    proTip: 'Tap contactless cards straight on MRT gates and eat at Maxwell or Lau Pa Sat hawker centres.',
  },
  {
    name: 'Tokyo',
    region: 'Japan',
    lat: 35.6762,
    lng: 139.6503,
    tagline: 'Neon crossings, serene shrines & razor-sharp hospitality.',
    mustVisit: ['Senso-ji Asakusa', 'Shibuya Crossing & Sky', 'Meiji Shrine', 'TeamLab Planets'],
    localFood: ['Tonkotsu ramen', 'Tsukiji sushi & tamagoyaki', 'Konbini onigiri', 'Matcha soft serve'],
    dailyBudgetINR: '₹8,000 – ₹14,000',
    bestTime: 'Mar – May, Oct – Nov',
    proTip: 'TripSplit handles 0-decimal JPY natively so every yen rounds cleanly.',
  },
  {
    name: 'Paris',
    region: 'France',
    lat: 48.8566,
    lng: 2.3522,
    tagline: 'Seine bridges, world-renowned museums & corner bistros.',
    mustVisit: ['Eiffel Tower & Champ de Mars', 'Louvre Museum', 'Montmartre & Sacré-Cœur', 'Le Marais'],
    localFood: ['Warm butter croissants', 'Steak frites / falafel in Marais', 'Crêpes', 'Macarons'],
    dailyBudgetINR: '₹10,000 – ₹18,000',
    bestTime: 'Apr – Jun, Sep – Oct',
    proTip: 'Picnic along the Seine with bakery baguettes & cheese for an unforgettable budget group evening.',
  },
  {
    name: 'London',
    region: 'United Kingdom',
    lat: 51.5072,
    lng: -0.1276,
    tagline: 'Historic pubs, free world-class museums & vibrant neighborhood markets.',
    mustVisit: ['British Museum (free)', 'Borough Market', 'Tower Bridge & South Bank', 'Soho & Covent Garden'],
    localFood: ['Borough Market street stalls', 'Sunday roast', 'Fish & chips', 'Dishoom breakfast naan'],
    dailyBudgetINR: '₹11,000 – ₹19,000',
    bestTime: 'May – Sep',
    proTip: 'Almost all major national museums in London have free general admission.',
  },
];

export function findCityGuide(name: string): CityGuide | null {
  const q = name.trim().toLowerCase();
  if (!q) return null;
  const exact = CITY_DATABASE.find(
    (c) =>
      c.name.toLowerCase() === q ||
      c.aliases?.some((a) => a.toLowerCase() === q)
  );
  if (exact) return exact;
  return (
    CITY_DATABASE.find(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        q.includes(c.name.toLowerCase().split(' (')[0]) ||
        c.aliases?.some((a) => q.includes(a))
    ) ?? null
  );
}

export function getFallbackCityGuide(name: string): CityGuide {
  return {
    name,
    region: 'Custom Destination',
    lat: 0,
    lng: 0,
    tagline: `Explore ${name} at your group’s pace — log local discoveries in stop notes.`,
    mustVisit: [
      `Historic center & main square of ${name}`,
      'Sunrise or sunset viewpoint outside town',
      'Local craft bazaar or walking heritage street',
    ],
    localFood: [
      `Regional thali or signature local dish in ${name}`,
      'Busy morning breakfast stall recommended by locals',
      'Evening tea/coffee stop near the main promenade',
    ],
    dailyBudgetINR: '₹1,800 – ₹3,500 (est.)',
    bestTime: 'Oct – Mar',
    proTip: 'Ask your stay host for their top 2 walkable dinner spots and record shared group bookings as Fixed Costs.',
  };
}

export function searchCities(query: string, limit = 6): CityGuide[] {
  const q = query.trim().toLowerCase();
  if (!q) return CITY_DATABASE.slice(0, limit);
  return CITY_DATABASE.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.region.toLowerCase().includes(q) ||
      c.aliases?.some((a) => a.includes(q))
  ).slice(0, limit);
}

/**
 * Haversine great-circle distance in kilometers.
 */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function estimateLegMetrics(
  from: { lat: number | null; lng: number | null },
  to: { lat: number | null; lng: number | null },
  mode: TravelMode
): { distanceKm: number; minutes: number } | null {
  if (
    from.lat == null ||
    from.lng == null ||
    to.lat == null ||
    to.lng == null ||
    (from.lat === 0 && from.lng === 0) ||
    (to.lat === 0 && to.lng === 0)
  ) {
    return null;
  }
  const meta = TRAVEL_MODE_MAP[mode] ?? TRAVEL_MODE_MAP.car;
  const raw = haversineKm(from.lat, from.lng, to.lat, to.lng);
  const dist = Math.max(1, Math.round(raw * meta.roadFactor));
  const boardingOverhead = mode === 'flight' ? 35 : mode === 'train' ? 10 : 0;
  const minutes = Math.max(5, Math.round((dist / meta.avgSpeedKmh) * 60 + boardingOverhead));
  return { distanceKm: dist, minutes };
}

export function formatDurationMinutes(minutes: number | null | undefined): string {
  if (!minutes || minutes <= 0) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/**
 * Optional free Nominatim geocoding for custom towns not in our built-in list.
 * Fails silently and gracefully so core app never breaks if offline or rate-limited.
 */
export async function geocodePlaceGraceful(
  name: string
): Promise<{ lat: number; lng: number } | null> {
  const local = findCityGuide(name);
  if (local) return { lat: local.lat, lng: local.lng };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(name)}`,
      {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as Array<{ lat: string; lon: string }>;
    if (!data?.[0]) return null;
    const lat = parseFloat(data[0].lat);
    const lng = parseFloat(data[0].lon);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      return { lat, lng };
    }
    return null;
  } catch {
    return null;
  }
}
