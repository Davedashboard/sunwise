/* Sunwise – Map tab
 * Scrollable map (Leaflet + OpenStreetMap tiles) with weather pins for major cities and towns.
 * Pins appear as you zoom in (cities first, then towns). Tap a pin, or anywhere on the map, for a 7-day forecast.
 * Weather for every visible pin comes from one batched Open-Meteo request.
 */
(() => {
  'use strict';

  const LEAFLET = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/';
  const MAP_DAYS = 7;
  const CACHE_MS = 30 * 60 * 1000;
  const MAX_PINS = 80;
  const CHUNK = 50;
  // Zoom at which each tier of place starts to show
  const TIER_ZOOM = { 1: 0, 2: 5, 3: 7 };

  // [name, region, lat, lon, tier]  tier 1 = major city, 2 = city, 3 = town
  const PLACES = [
    // --- Scotland ---
    ['Glasgow', 'Scotland', 55.8651, -4.2576, 1], ['Edinburgh', 'Scotland', 55.9533, -3.1883, 1],
    ['Aberdeen', 'Scotland', 57.1497, -2.0943, 2], ['Dundee', 'Scotland', 56.4620, -2.9707, 2],
    ['Inverness', 'Scotland', 57.4778, -4.2247, 2], ['Stirling', 'Scotland', 56.1165, -3.9369, 2],
    ['Perth', 'Scotland', 56.3950, -3.4308, 2], ['Fort William', 'Scotland', 56.8198, -5.1052, 2],
    ['Oban', 'Scotland', 56.4153, -5.4718, 2], ['Dumfries', 'Scotland', 55.0701, -3.6053, 2],
    ['Stornoway', 'Scotland', 58.2090, -6.3866, 2], ['Kirkwall', 'Orkney', 58.9810, -2.9605, 2],
    ['Lerwick', 'Shetland', 60.1546, -1.1494, 2], ['Portree', 'Isle of Skye', 57.4125, -6.1960, 2],
    ['Bearsden', 'Scotland', 55.9195, -4.3337, 3], ['Paisley', 'Scotland', 55.8456, -4.4239, 3],
    ['Kilmarnock', 'Scotland', 55.6117, -4.4958, 3], ['Ayr', 'Scotland', 55.4586, -4.6292, 3],
    ['Falkirk', 'Scotland', 56.0019, -3.7839, 3], ['Kirkintilloch', 'Scotland', 55.9393, -4.1530, 3],
    ['Greenock', 'Scotland', 55.9480, -4.7600, 3], ['Hamilton', 'Scotland', 55.7772, -4.0390, 3],
    ['Livingston', 'Scotland', 55.8865, -3.5227, 3], ['St Andrews', 'Scotland', 56.3398, -2.7967, 3],
    ['Aviemore', 'Scotland', 57.1956, -3.8296, 3], ['Pitlochry', 'Scotland', 56.7047, -3.7300, 3],
    ['Ullapool', 'Scotland', 57.8955, -5.1600, 3], ['Thurso', 'Scotland', 58.5936, -3.5221, 3],
    ['Wick', 'Scotland', 58.4389, -3.0937, 3], ['Elgin', 'Scotland', 57.6498, -3.3168, 3],
    ['Fraserburgh', 'Scotland', 57.6930, -2.0050, 3], ['Peebles', 'Scotland', 55.6516, -3.1886, 3],
    ['Hawick', 'Scotland', 55.4222, -2.7876, 3], ['Stranraer', 'Scotland', 54.9030, -5.0240, 3],
    ['Campbeltown', 'Scotland', 55.4250, -5.6070, 3], ['Mallaig', 'Scotland', 57.0050, -5.8300, 3],
    ['Dunfermline', 'Scotland', 56.0719, -3.4393, 3], ['Kirkcaldy', 'Scotland', 56.1107, -3.1674, 3],
    ['Montrose', 'Scotland', 56.7080, -2.4670, 3], ['Largs', 'Scotland', 55.7940, -4.8670, 3],
    // --- England ---
    ['London', 'England', 51.5072, -0.1276, 1], ['Manchester', 'England', 53.4808, -2.2426, 1],
    ['Birmingham', 'England', 52.4862, -1.8904, 1],
    ['Liverpool', 'England', 53.4084, -2.9916, 2], ['Leeds', 'England', 53.8008, -1.5491, 2],
    ['Newcastle', 'England', 54.9783, -1.6178, 2], ['Sheffield', 'England', 53.3811, -1.4701, 2],
    ['Bristol', 'England', 51.4545, -2.5879, 2], ['Nottingham', 'England', 52.9548, -1.1581, 2],
    ['Leicester', 'England', 52.6369, -1.1398, 2], ['Southampton', 'England', 50.9097, -1.4044, 2],
    ['Plymouth', 'England', 50.3755, -4.1427, 2], ['Norwich', 'England', 52.6309, 1.2974, 2],
    ['Cambridge', 'England', 52.2053, 0.1218, 2], ['Oxford', 'England', 51.7520, -1.2577, 2],
    ['York', 'England', 53.9600, -1.0873, 2], ['Hull', 'England', 53.7676, -0.3274, 2],
    ['Exeter', 'England', 50.7184, -3.5339, 2], ['Carlisle', 'England', 54.8925, -2.9329, 2],
    ['Brighton', 'England', 50.8225, -0.1372, 2], ['Coventry', 'England', 52.4068, -1.5197, 2],
    ['Middlesbrough', 'England', 54.5742, -1.2350, 2], ['Lincoln', 'England', 53.2307, -0.5406, 2],
    ['Ipswich', 'England', 52.0567, 1.1482, 2], ['Canterbury', 'England', 51.2802, 1.0789, 2],
    ['Bournemouth', 'England', 50.7192, -1.8808, 2], ['Penzance', 'England', 50.1186, -5.5371, 2],
    ['Stoke-on-Trent', 'England', 53.0027, -2.1794, 2], ['Durham', 'England', 54.7761, -1.5733, 3],
    ['Sunderland', 'England', 54.9069, -1.3838, 3], ['Lancaster', 'England', 54.0466, -2.8007, 3],
    ['Kendal', 'England', 54.3280, -2.7463, 3], ['Keswick', 'England', 54.6013, -3.1347, 3],
    ['Blackpool', 'England', 53.8175, -3.0357, 3], ['Preston', 'England', 53.7632, -2.7031, 3],
    ['Bolton', 'England', 53.5769, -2.4282, 3], ['Bradford', 'England', 53.7960, -1.7594, 3],
    ['Harrogate', 'England', 53.9921, -1.5418, 3], ['Scarborough', 'England', 54.2831, -0.3998, 3],
    ['Whitby', 'England', 54.4858, -0.6206, 3], ['Chester', 'England', 53.1934, -2.8931, 3],
    ['Shrewsbury', 'England', 52.7073, -2.7553, 3], ['Hereford', 'England', 52.0565, -2.7160, 3],
    ['Worcester', 'England', 52.1936, -2.2216, 3], ['Gloucester', 'England', 51.8642, -2.2382, 3],
    ['Cheltenham', 'England', 51.8994, -2.0783, 3], ['Bath', 'England', 51.3811, -2.3590, 3],
    ['Swindon', 'England', 51.5558, -1.7797, 3], ['Reading', 'England', 51.4543, -0.9781, 3],
    ['Milton Keynes', 'England', 52.0406, -0.7594, 3], ['Northampton', 'England', 52.2405, -0.9027, 3],
    ['Peterborough', 'England', 52.5695, -0.2405, 3], ['Bedford', 'England', 52.1360, -0.4667, 3],
    ['Luton', 'England', 51.8787, -0.4200, 3], ['Colchester', 'England', 51.8959, 0.8919, 3],
    ['Chelmsford', 'England', 51.7356, 0.4685, 3], ['Southend-on-Sea', 'England', 51.5459, 0.7077, 3],
    ['Maidstone', 'England', 51.2704, 0.5227, 3], ['Dover', 'England', 51.1279, 1.3134, 3],
    ['Hastings', 'England', 50.8543, 0.5735, 3], ['Eastbourne', 'England', 50.7684, 0.2905, 3],
    ['Portsmouth', 'England', 50.8198, -1.0880, 3], ['Salisbury', 'England', 51.0688, -1.7945, 3],
    ['Weymouth', 'England', 50.6144, -2.4576, 3], ['Taunton', 'England', 51.0150, -3.1029, 3],
    ['Barnstaple', 'England', 51.0800, -4.0600, 3], ['Torquay', 'England', 50.4619, -3.5253, 3],
    ['Truro', 'England', 50.2632, -5.0510, 3], ['Newquay', 'England', 50.4155, -5.0731, 3],
    ['Wells-next-the-Sea', 'England', 52.9530, 0.8510, 3], ['Southwold', 'England', 52.3270, 1.6800, 3],
    ['Aldeburgh', 'England', 52.1530, 1.6020, 3], ['Great Yarmouth', 'England', 52.6083, 1.7305, 3],
    ["King's Lynn", 'England', 52.7543, 0.3976, 3], ['Cromer', 'England', 52.9310, 1.3000, 3],
    ['Skegness', 'England', 53.1436, 0.3363, 3], ['Ashby-de-la-Zouch', 'England', 52.7460, -1.4760, 3],
    ['Loughborough', 'England', 52.7721, -1.2062, 3], ['Derby', 'England', 52.9225, -1.4746, 3],
    ['Wolverhampton', 'England', 52.5862, -2.1288, 3], ['Telford', 'England', 52.6766, -2.4469, 3],
    ['Berwick-upon-Tweed', 'England', 55.7710, -2.0050, 3], ['Bowness-on-Windermere', 'England', 54.3630, -2.9200, 3],
    ['Stansted', 'England', 51.8860, 0.2389, 3], ['Douglas', 'Isle of Man', 54.1500, -4.4820, 2],
    ['St Helier', 'Jersey', 49.1860, -2.1100, 2], ['St Peter Port', 'Guernsey', 49.4550, -2.5360, 3],
    // --- Wales ---
    ['Cardiff', 'Wales', 51.4816, -3.1791, 1], ['Swansea', 'Wales', 51.6214, -3.9436, 2],
    ['Aberystwyth', 'Wales', 52.4153, -4.0829, 2], ['Bangor', 'Wales', 53.2274, -4.1293, 2],
    ['Newport', 'Wales', 51.5842, -2.9977, 3], ['Wrexham', 'Wales', 53.0465, -2.9938, 3],
    ['Llandudno', 'Wales', 53.3241, -3.8276, 3], ['Holyhead', 'Wales', 53.3090, -4.6330, 3],
    ['Cardigan', 'Wales', 52.0840, -4.6610, 3], ['Carmarthen', 'Wales', 51.8590, -4.3120, 3],
    ['Brecon', 'Wales', 51.9460, -3.3900, 3], ['Tenby', 'Wales', 51.6730, -4.7030, 3],
    // --- Northern Ireland & Ireland ---
    ['Belfast', 'Northern Ireland', 54.5973, -5.9301, 1], ['Derry', 'Northern Ireland', 54.9966, -7.3086, 2],
    ['Enniskillen', 'Northern Ireland', 54.3438, -7.6315, 3], ['Newry', 'Northern Ireland', 54.1751, -6.3402, 3],
    ['Ballymena', 'Northern Ireland', 54.8636, -6.2760, 3], ['Coleraine', 'Northern Ireland', 55.1325, -6.6646, 3],
    ['Armagh', 'Northern Ireland', 54.3503, -6.6528, 3],
    ['Dublin', 'Ireland', 53.3498, -6.2603, 1], ['Cork', 'Ireland', 51.8985, -8.4756, 2],
    ['Galway', 'Ireland', 53.2707, -9.0568, 2], ['Limerick', 'Ireland', 52.6638, -8.6267, 2],
    ['Waterford', 'Ireland', 52.2593, -7.1101, 3], ['Killarney', 'Ireland', 52.0599, -9.5044, 3],
    ['Sligo', 'Ireland', 54.2766, -8.4761, 3], ['Donegal', 'Ireland', 54.6538, -8.1096, 3],
    // --- Europe ---
    ['Paris', 'France', 48.8566, 2.3522, 1], ['Madrid', 'Spain', 40.4168, -3.7038, 1],
    ['Rome', 'Italy', 41.9028, 12.4964, 1], ['Berlin', 'Germany', 52.5200, 13.4050, 1],
    ['Amsterdam', 'Netherlands', 52.3676, 4.9041, 1], ['Brussels', 'Belgium', 50.8503, 4.3517, 1],
    ['Lisbon', 'Portugal', 38.7223, -9.1393, 1], ['Oslo', 'Norway', 59.9139, 10.7522, 1],
    ['Stockholm', 'Sweden', 59.3293, 18.0686, 1], ['Copenhagen', 'Denmark', 55.6761, 12.5683, 1],
    ['Helsinki', 'Finland', 60.1699, 24.9384, 1], ['Reykjavik', 'Iceland', 64.1466, -21.9426, 1],
    ['Vienna', 'Austria', 48.2082, 16.3738, 1], ['Prague', 'Czechia', 50.0755, 14.4378, 1],
    ['Warsaw', 'Poland', 52.2297, 21.0122, 1], ['Budapest', 'Hungary', 47.4979, 19.0402, 1],
    ['Athens', 'Greece', 37.9838, 23.7275, 1], ['Istanbul', 'Turkey', 41.0082, 28.9784, 1],
    ['Moscow', 'Russia', 55.7558, 37.6173, 1], ['Kyiv', 'Ukraine', 50.4501, 30.5234, 1],
    ['Bucharest', 'Romania', 44.4268, 26.1025, 2], ['Sofia', 'Bulgaria', 42.6977, 23.3219, 2],
    ['Belgrade', 'Serbia', 44.7866, 20.4489, 2], ['Zagreb', 'Croatia', 45.8150, 15.9819, 2],
    ['Barcelona', 'Spain', 41.3874, 2.1686, 2], ['Valencia', 'Spain', 39.4699, -0.3763, 2],
    ['Seville', 'Spain', 37.3891, -5.9845, 2], ['Málaga', 'Spain', 36.7213, -4.4214, 2],
    ['Bilbao', 'Spain', 43.2630, -2.9350, 2], ['Palma', 'Mallorca', 39.5696, 2.6502, 2],
    ['Ibiza', 'Spain', 38.9067, 1.4206, 3], ['Alicante', 'Spain', 38.3452, -0.4810, 3],
    ['Benidorm', 'Spain', 38.5411, -0.1225, 3], ['Santa Cruz', 'Tenerife', 28.4636, -16.2518, 2],
    ['Las Palmas', 'Gran Canaria', 28.1235, -15.4363, 2], ['Arrecife', 'Lanzarote', 28.9630, -13.5477, 3],
    ['Puerto del Rosario', 'Fuerteventura', 28.5004, -13.8627, 3],
    ['Porto', 'Portugal', 41.1579, -8.6291, 2], ['Faro', 'Portugal', 37.0194, -7.9322, 2],
    ['Funchal', 'Madeira', 32.6669, -16.9241, 2],
    ['Nice', 'France', 43.7102, 7.2620, 2], ['Marseille', 'France', 43.2965, 5.3698, 2],
    ['Lyon', 'France', 45.7640, 4.8357, 2], ['Bordeaux', 'France', 44.8378, -0.5792, 2],
    ['Toulouse', 'France', 43.6047, 1.4442, 3], ['Nantes', 'France', 47.2184, -1.5536, 3],
    ['Lille', 'France', 50.6292, 3.0573, 3], ['Strasbourg', 'France', 48.5734, 7.7521, 3],
    ['Chamonix', 'France', 45.9237, 6.8694, 3], ['Ajaccio', 'Corsica', 41.9192, 8.7386, 3],
    ['Milan', 'Italy', 45.4642, 9.1900, 2], ['Venice', 'Italy', 45.4408, 12.3155, 2],
    ['Florence', 'Italy', 43.7696, 11.2558, 2], ['Naples', 'Italy', 40.8518, 14.2681, 2],
    ['Palermo', 'Sicily', 38.1157, 13.3615, 2], ['Cagliari', 'Sardinia', 39.2238, 9.1217, 3],
    ['Turin', 'Italy', 45.0703, 7.6869, 3], ['Bologna', 'Italy', 44.4949, 11.3426, 3],
    ['Munich', 'Germany', 48.1351, 11.5820, 2], ['Hamburg', 'Germany', 53.5511, 9.9937, 2],
    ['Frankfurt', 'Germany', 50.1109, 8.6821, 2], ['Cologne', 'Germany', 50.9375, 6.9603, 3],
    ['Zurich', 'Switzerland', 47.3769, 8.5417, 2], ['Geneva', 'Switzerland', 46.2044, 6.1432, 2],
    ['Innsbruck', 'Austria', 47.2692, 11.4041, 3], ['Salzburg', 'Austria', 47.8095, 13.0550, 3],
    ['Rotterdam', 'Netherlands', 51.9244, 4.4777, 3], ['Bruges', 'Belgium', 51.2093, 3.2247, 3],
    ['Luxembourg', 'Luxembourg', 49.6116, 6.1319, 3],
    ['Bergen', 'Norway', 60.3913, 5.3221, 2], ['Tromsø', 'Norway', 69.6492, 18.9553, 2],
    ['Gothenburg', 'Sweden', 57.7089, 11.9746, 2], ['Tórshavn', 'Faroe Islands', 62.0079, -6.7900, 3],
    ['Kraków', 'Poland', 50.0647, 19.9450, 2], ['Gdańsk', 'Poland', 54.3520, 18.6466, 3],
    ['Tallinn', 'Estonia', 59.4370, 24.7536, 2], ['Riga', 'Latvia', 56.9496, 24.1052, 2],
    ['Vilnius', 'Lithuania', 54.6872, 25.2797, 2],
    ['Dubrovnik', 'Croatia', 42.6507, 18.0944, 2], ['Split', 'Croatia', 43.5081, 16.4402, 3],
    ['Ljubljana', 'Slovenia', 46.0569, 14.5058, 3], ['Tirana', 'Albania', 41.3275, 19.8187, 3],
    ['Thessaloniki', 'Greece', 40.6401, 22.9444, 2], ['Heraklion', 'Crete', 35.3387, 25.1442, 2],
    ['Rhodes', 'Greece', 36.4341, 28.2176, 2], ['Corfu', 'Greece', 39.6243, 19.9217, 3],
    ['Kos', 'Greece', 36.8932, 27.2877, 3], ['Zakynthos', 'Greece', 37.7870, 20.8999, 3],
    ['Santorini', 'Greece', 36.4166, 25.4324, 3], ['Chania', 'Crete', 35.5138, 24.0180, 3],
    ['Antalya', 'Turkey', 36.8969, 30.7133, 2], ['Bodrum', 'Turkey', 37.0344, 27.4305, 3],
    ['Dalaman', 'Turkey', 36.7650, 28.8030, 3], ['Ankara', 'Turkey', 39.9334, 32.8597, 2],
    ['Valletta', 'Malta', 35.8989, 14.5146, 2], ['Paphos', 'Cyprus', 34.7720, 32.4297, 2],
    ['Larnaca', 'Cyprus', 34.9003, 33.6232, 3],
    // --- Africa & Middle East ---
    ['Cairo', 'Egypt', 30.0444, 31.2357, 1], ['Marrakech', 'Morocco', 31.6295, -7.9811, 1],
    ['Casablanca', 'Morocco', 33.5731, -7.5898, 2], ['Agadir', 'Morocco', 30.4278, -9.5981, 3],
    ['Tunis', 'Tunisia', 36.8065, 10.1815, 2], ['Sharm El Sheikh', 'Egypt', 27.9158, 34.3299, 2],
    ['Hurghada', 'Egypt', 27.2579, 33.8116, 3], ['Lagos', 'Nigeria', 6.5244, 3.3792, 1],
    ['Accra', 'Ghana', 5.6037, -0.1870, 2], ['Nairobi', 'Kenya', -1.2921, 36.8219, 1],
    ['Addis Ababa', 'Ethiopia', 9.0300, 38.7400, 2], ['Zanzibar', 'Tanzania', -6.1659, 39.2026, 2],
    ['Cape Town', 'South Africa', -33.9249, 18.4241, 1], ['Johannesburg', 'South Africa', -26.2041, 28.0473, 1],
    ['Durban', 'South Africa', -29.8587, 31.0218, 2], ['Stellenbosch', 'South Africa', -33.9321, 18.8602, 3],
    ['Hermanus', 'South Africa', -34.4187, 19.2345, 3], ['Port Elizabeth', 'South Africa', -33.9608, 25.6022, 3],
    ['Windhoek', 'Namibia', -22.5609, 17.0658, 2], ['Mauritius', 'Port Louis', -20.1609, 57.5012, 2],
    ['Dubai', 'UAE', 25.2048, 55.2708, 1], ['Abu Dhabi', 'UAE', 24.4539, 54.3773, 2],
    ['Doha', 'Qatar', 25.2854, 51.5310, 2], ['Riyadh', 'Saudi Arabia', 24.7136, 46.6753, 2],
    ['Tel Aviv', 'Israel', 32.0853, 34.7818, 2], ['Amman', 'Jordan', 31.9454, 35.9284, 2],
    ['Muscat', 'Oman', 23.5880, 58.3829, 2],
    // --- Asia & Oceania ---
    ['Mumbai', 'India', 19.0760, 72.8777, 1], ['Delhi', 'India', 28.6139, 77.2090, 1],
    ['Goa', 'India', 15.4909, 73.8278, 3], ['Bangalore', 'India', 12.9716, 77.5946, 2],
    ['Colombo', 'Sri Lanka', 6.9271, 79.8612, 2], ['Malé', 'Maldives', 4.1755, 73.5093, 2],
    ['Kathmandu', 'Nepal', 27.7172, 85.3240, 2], ['Bangkok', 'Thailand', 13.7563, 100.5018, 1],
    ['Phuket', 'Thailand', 7.8804, 98.3923, 2], ['Chiang Mai', 'Thailand', 18.7883, 98.9853, 3],
    ['Singapore', 'Singapore', 1.3521, 103.8198, 1], ['Kuala Lumpur', 'Malaysia', 3.1390, 101.6869, 2],
    ['Hanoi', 'Vietnam', 21.0278, 105.8342, 2], ['Ho Chi Minh City', 'Vietnam', 10.8231, 106.6297, 2],
    ['Denpasar', 'Bali', -8.6705, 115.2126, 2], ['Jakarta', 'Indonesia', -6.2088, 106.8456, 2],
    ['Manila', 'Philippines', 14.5995, 120.9842, 2], ['Hong Kong', 'China', 22.3193, 114.1694, 1],
    ['Beijing', 'China', 39.9042, 116.4074, 1], ['Shanghai', 'China', 31.2304, 121.4737, 1],
    ['Taipei', 'Taiwan', 25.0330, 121.5654, 2], ['Seoul', 'South Korea', 37.5665, 126.9780, 1],
    ['Tokyo', 'Japan', 35.6762, 139.6503, 1], ['Osaka', 'Japan', 34.6937, 135.5023, 2],
    ['Kyoto', 'Japan', 35.0116, 135.7681, 3], ['Sapporo', 'Japan', 43.0618, 141.3545, 3],
    ['Sydney', 'Australia', -33.8688, 151.2093, 1], ['Melbourne', 'Australia', -37.8136, 144.9631, 1],
    ['Brisbane', 'Australia', -27.4698, 153.0251, 2], ['Perth', 'Australia', -31.9505, 115.8605, 1],
    ['Adelaide', 'Australia', -34.9285, 138.6007, 2], ['Cairns', 'Australia', -16.9186, 145.7781, 2],
    ['Darwin', 'Australia', -12.4634, 130.8456, 2], ['Hobart', 'Australia', -42.8821, 147.3272, 3],
    ['Auckland', 'New Zealand', -36.8485, 174.7633, 1], ['Wellington', 'New Zealand', -41.2865, 174.7762, 2],
    ['Queenstown', 'New Zealand', -45.0312, 168.6626, 3], ['Christchurch', 'New Zealand', -43.5321, 172.6362, 3],
    ['Fiji', 'Suva', -18.1248, 178.4501, 2],
    // --- Americas ---
    ['New York', 'USA', 40.7128, -74.0060, 1], ['Los Angeles', 'USA', 34.0522, -118.2437, 1],
    ['Chicago', 'USA', 41.8781, -87.6298, 1], ['Miami', 'USA', 25.7617, -80.1918, 1],
    ['San Francisco', 'USA', 37.7749, -122.4194, 2], ['Boston', 'USA', 42.3601, -71.0589, 2],
    ['Washington DC', 'USA', 38.9072, -77.0369, 2], ['Orlando', 'USA', 28.5383, -81.3792, 2],
    ['Las Vegas', 'USA', 36.1699, -115.1398, 2], ['Seattle', 'USA', 47.6062, -122.3321, 2],
    ['Denver', 'USA', 39.7392, -104.9903, 2], ['Dallas', 'USA', 32.7767, -96.7970, 2],
    ['Houston', 'USA', 29.7604, -95.3698, 2], ['Atlanta', 'USA', 33.7490, -84.3880, 2],
    ['New Orleans', 'USA', 29.9511, -90.0715, 2], ['Nashville', 'USA', 36.1627, -86.7816, 3],
    ['Phoenix', 'USA', 33.4484, -112.0740, 2], ['Honolulu', 'Hawaii', 21.3069, -157.8583, 1],
    ['Anchorage', 'Alaska', 61.2181, -149.9003, 2], ['Toronto', 'Canada', 43.6532, -79.3832, 1],
    ['Vancouver', 'Canada', 49.2827, -123.1207, 1], ['Montreal', 'Canada', 45.5019, -73.5674, 2],
    ['Calgary', 'Canada', 51.0447, -114.0719, 2], ['Halifax', 'Canada', 44.6488, -63.5752, 3],
    ['Mexico City', 'Mexico', 19.4326, -99.1332, 1], ['Cancún', 'Mexico', 21.1619, -86.8515, 2],
    ['Havana', 'Cuba', 23.1136, -82.3666, 2], ['Kingston', 'Jamaica', 17.9714, -76.7936, 2],
    ['Nassau', 'Bahamas', 25.0443, -77.3504, 3], ['Bridgetown', 'Barbados', 13.0975, -59.6167, 2],
    ['Punta Cana', 'Dominican Republic', 18.5820, -68.4055, 3], ['Panama City', 'Panama', 8.9824, -79.5199, 2],
    ['Bogotá', 'Colombia', 4.7110, -74.0721, 1], ['Lima', 'Peru', -12.0464, -77.0428, 1],
    ['Cusco', 'Peru', -13.5320, -71.9675, 3], ['Quito', 'Ecuador', -0.1807, -78.4678, 2],
    ['Santiago', 'Chile', -33.4489, -70.6693, 1], ['Buenos Aires', 'Argentina', -34.6037, -58.3816, 1],
    ['Rio de Janeiro', 'Brazil', -22.9068, -43.1729, 1], ['São Paulo', 'Brazil', -23.5505, -46.6333, 1],
    ['Salvador', 'Brazil', -12.9777, -38.5016, 2], ['Manaus', 'Brazil', -3.1190, -60.0217, 2],
    ['Montevideo', 'Uruguay', -34.9011, -56.1645, 2], ['La Paz', 'Bolivia', -16.4897, -68.1193, 2],
    ['Caracas', 'Venezuela', 10.4806, -66.9036, 2], ['Nuuk', 'Greenland', 64.1814, -51.6941, 2],
  ].map(([name, admin1, latitude, longitude, tier], id) => ({ id, name, admin1, latitude, longitude, tier }));

  const $ = (s) => document.querySelector(s);
  const S = () => window.SunwiseShared;
  const cache = new Map(); // key -> { t, data }

  let map = null, tiles = null, loading = null;
  let dayIdx = 0;
  const markers = new Map(); // place id -> L.marker
  let refreshTimer = null, reqSeq = 0, tapPin = null;

  // ---------- Leaflet loader ----------
  function loadLeaflet() {
    if (window.L) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise((resolve, reject) => {
      const css = document.createElement('link');
      css.rel = 'stylesheet'; css.href = LEAFLET + 'leaflet.min.css';
      document.head.appendChild(css);
      const js = document.createElement('script');
      js.src = LEAFLET + 'leaflet.min.js';
      js.onload = () => resolve();
      js.onerror = () => { loading = null; js.remove(); reject(new Error('Map library failed to load')); };
      document.head.appendChild(js);
    });
    return loading;
  }

  // ---------- Weather ----------
  const key = (p) => `${p.latitude.toFixed(3)},${p.longitude.toFixed(3)}`;
  const fresh = (p) => { const c = cache.get(key(p)); return c && Date.now() - c.t < CACHE_MS ? c.data : null; };

  async function fetchMany(places) {
    const p = new URLSearchParams({
      latitude: places.map((x) => x.latitude.toFixed(4)).join(','),
      longitude: places.map((x) => x.longitude.toFixed(4)).join(','),
      timezone: 'auto', forecast_days: MAP_DAYS, wind_speed_unit: 'mph',
      current: 'temperature_2m,weather_code,is_day,wind_speed_10m',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,uv_index_max,wind_speed_10m_max,sunrise,sunset',
    });
    const res = await fetch('https://api.open-meteo.com/v1/forecast?' + p);
    if (!res.ok) throw new Error('Map weather request failed (' + res.status + ')');
    const json = await res.json();
    const arr = Array.isArray(json) ? json : [json];
    arr.forEach((d, i) => cache.set(key(places[i]), { t: Date.now(), data: d }));
  }

  // ---------- Pins ----------
  function pinHtml(place, d) {
    const { wx, round } = S();
    if (!d) return `<div class="wx-pin loading"><span class="ico">…</span><span class="nm">${S().esc(place.name)}</span></div>`;
    let ico, temp, desc;
    if (dayIdx === 0 && d.current) {
      const w = wx(d.current.weather_code, d.current.is_day); ico = w.icon; desc = w.desc; temp = round(d.current.temperature_2m);
    } else {
      const w = wx(d.daily.weather_code[dayIdx]); ico = w.icon; desc = w.desc; temp = round(d.daily.temperature_2m_max[dayIdx]);
    }
    const t = Number(temp);
    const band = t >= 25 ? 'hot' : t >= 18 ? 'warm' : t >= 10 ? 'mild' : t >= 3 ? 'cool' : 'cold';
    return `<div class="wx-pin" title="${S().esc(place.name + ' – ' + desc)}"><span class="ico">${ico}</span><b class="t ${band}">${temp}°</b><span class="nm">${S().esc(place.name)}</span></div>`;
  }

  function iconFor(place) {
    return L.divIcon({ className: 'wx-pin-wrap', html: pinHtml(place, fresh(place)), iconSize: null });
  }

  // Rough on-screen size of a pin, used to stop pins overlapping
  const pinBox = (p, pt) => { const w = 44 + p.name.length * 6.5, h = 26; return { x1: pt.x - w / 2, x2: pt.x + w / 2, y1: pt.y - h / 2, y2: pt.y + h / 2 }; };
  const overlaps = (a, b) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;

  function visiblePlaces() {
    const z = map.getZoom(), b = map.getBounds().pad(0.15);
    const candidates = PLACES
      .filter((p) => z >= TIER_ZOOM[p.tier] && b.contains([p.latitude, p.longitude]))
      .sort((a, b2) => a.tier - b2.tier);
    // Greedy: bigger places first, skip any pin that would sit on top of one already placed
    const placed = [], boxes = [];
    for (const p of candidates) {
      const box = pinBox(p, map.latLngToContainerPoint([p.latitude, p.longitude]));
      if (boxes.some((o) => overlaps(o, box))) continue;
      placed.push(p); boxes.push(box);
      if (placed.length >= MAX_PINS) break;
    }
    return placed;
  }

  function refresh() {
    if (!map) return;
    const want = visiblePlaces(), wantIds = new Set(want.map((p) => p.id));
    for (const [id, m] of markers) if (!wantIds.has(id)) { map.removeLayer(m); markers.delete(id); }
    want.forEach((p) => {
      if (markers.has(p.id)) return;
      const m = L.marker([p.latitude, p.longitude], { icon: iconFor(p), riseOnHover: true, keyboard: true, title: p.name });
      m.on('click', (e) => { L.DomEvent.stopPropagation(e); openPlace(p); });
      m.addTo(map); markers.set(p.id, m);
    });
    const missing = want.filter((p) => !fresh(p));
    if (!missing.length) return;
    const seq = ++reqSeq;
    setStatus('Loading weather…');
    const chunks = [];
    for (let i = 0; i < missing.length; i += CHUNK) chunks.push(missing.slice(i, i + CHUNK));
    Promise.all(chunks.map(fetchMany))
      .then(() => { if (seq === reqSeq) setStatus(''); updateIcons(); })
      .catch((e) => { console.error(e); if (seq === reqSeq) setStatus('Couldn\'t load weather for the map. Check your connection.'); });
  }

  function updateIcons() {
    for (const [id, m] of markers) m.setIcon(iconFor(PLACES[id]));
  }

  const scheduleRefresh = () => { clearTimeout(refreshTimer); refreshTimer = setTimeout(refresh, 250); };

  function setStatus(msg) {
    const el = $('#mapStatus');
    el.textContent = msg || '';
    el.classList.toggle('hidden', !msg);
  }

  // ---------- Day chips ----------
  function renderDays() {
    const today = new Date();
    $('#mapDays').innerHTML = Array.from({ length: MAP_DAYS }, (_, i) => {
      const d = new Date(today); d.setDate(today.getDate() + i);
      const label = i === 0 ? 'Now' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' });
      return `<button class="map-day ${i === dayIdx ? 'active' : ''}" data-i="${i}">${label}</button>`;
    }).join('');
  }

  // ---------- Place sheet (7-day forecast) ----------
  async function openPlace(place) {
    const sheet = $('#placeSheet');
    sheet.classList.remove('hidden');
    sheet.dataset.open = '1';
    renderPlace(place, fresh(place));
    if (!fresh(place)) {
      try { await fetchMany([place]); } catch (e) { console.error(e); }
      if (sheet.dataset.open === '1') renderPlace(place, fresh(place));
      updateIcons();
    }
  }

  function closePlace() {
    const sheet = $('#placeSheet');
    sheet.classList.add('hidden'); sheet.dataset.open = '';
    if (tapPin) { map.removeLayer(tapPin); tapPin = null; }
  }

  function renderPlace(place, d) {
    const { wx, round, esc, uvBand } = S();
    const title = esc(place.name) + (place.admin1 ? `<small>${esc(place.admin1)}</small>` : '');
    const body = $('#placeBody');
    let html = `<div class="place-head"><h2>${title}</h2><button class="icon-btn" id="placeClose" aria-label="Close">✕</button></div>`;
    if (!d) {
      html += '<p class="muted">Loading forecast…</p>';
      body.innerHTML = html; return;
    }
    if (d.current) {
      const w = wx(d.current.weather_code, d.current.is_day);
      html += `<div class="place-now"><span class="big">${w.icon}</span><div><div class="temp">${round(d.current.temperature_2m)}°C</div>
        <div class="muted" style="margin:0">${esc(w.desc)} · wind ${round(d.current.wind_speed_10m)} mph</div></div></div>`;
    }
    const dl = d.daily;
    html += '<ul class="week">' + dl.time.map((t, i) => {
      const w = wx(dl.weather_code[i]), uv = dl.uv_index_max[i], b = uvBand(uv);
      const name = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : new Date(t + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long' });
      return `<li class="${i === dayIdx ? 'sel' : ''}">
        <div class="wd"><b>${esc(name)}</b><small>${esc(new Date(t + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))}</small></div>
        <div class="wi" title="${esc(w.desc)}">${w.icon}</div>
        <div class="wdesc">${esc(w.desc)}<small>💧${round(dl.precipitation_probability_max[i])}% · 💨${round(dl.wind_speed_10m_max[i])} mph</small></div>
        <div class="wuv ${b.key}" title="Max UV">UV ${uv == null ? '–' : Math.round(uv)}</div>
        <div class="wt"><b>${round(dl.temperature_2m_max[i])}°</b> <span>${round(dl.temperature_2m_min[i])}°</span></div>
      </li>`;
    }).join('') + '</ul>';
    if (dl.sunrise && dl.sunrise[0]) html += `<p class="muted place-sun">🌅 ${dl.sunrise[0].slice(11, 16)} · 🌇 ${dl.sunset[0].slice(11, 16)} (today, local time)</p>`;
    html += '<button id="placeUse" class="place-use">Open full 14-day forecast & UV →</button>';
    body.innerHTML = html;
    $('#placeClose').onclick = closePlace;
    $('#placeUse').onclick = () => {
      closePlace();
      window.sunwiseSetLocation({ name: place.name, admin1: place.admin1, country: place.country, latitude: place.latitude, longitude: place.longitude });
    };
  }

  // ---------- Init / show ----------
  function initMap() {
    const start = (window.sunwiseCurrentLoc && window.sunwiseCurrentLoc()) || { latitude: 55.8651, longitude: -4.2576 };
    map = L.map('map', { zoomControl: true, worldCopyJump: true, minZoom: 2, maxZoom: 12 })
      .setView([start.latitude, start.longitude], 6);
    map.attributionControl.setPrefix(false);

    // OpenStreetMap standard tiles (no API key). In dark mode they're darkened with a CSS filter.
    tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, className: 'osm-tiles',
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Weather <a href="https://open-meteo.com/">Open-Meteo</a>',
    }).addTo(map);

    map.on('moveend zoomend', scheduleRefresh);
    // Tap anywhere that isn't a pin to get the forecast for that exact spot
    map.on('click', (e) => {
      const lat = +e.latlng.lat.toFixed(4), lon = +L.Util.wrapNum(e.latlng.lng, [-180, 180], true).toFixed(4);
      if (tapPin) map.removeLayer(tapPin);
      tapPin = L.circleMarker(e.latlng, { radius: 7, color: '#1f7ae0', weight: 3, fillColor: '#fff', fillOpacity: 1 }).addTo(map);
      openPlace({ name: 'Dropped pin', admin1: `${lat.toFixed(2)}, ${lon.toFixed(2)}`, latitude: lat, longitude: lon });
    });

    // Locate button: jump back to the app's chosen location
    const Locate = L.Control.extend({
      options: { position: 'topleft' },
      onAdd() {
        const b = L.DomUtil.create('button', 'map-locate leaflet-bar');
        b.type = 'button'; b.title = 'Go to my location'; b.textContent = '📍';
        L.DomEvent.disableClickPropagation(b);
        b.onclick = () => { const l = window.sunwiseCurrentLoc(); map.setView([l.latitude, l.longitude], Math.max(map.getZoom(), 8)); };
        return b;
      },
    });
    map.addControl(new Locate());

    renderDays();
    refresh();
  }

  function layout() {
    const top = document.querySelector('.topbar').offsetHeight;
    const bottom = document.querySelector('.tabbar').offsetHeight;
    const wrap = $('#mapWrap');
    wrap.style.top = top + 'px'; wrap.style.bottom = bottom + 'px';
    if (map) map.invalidateSize();
  }

  async function show() {
    document.body.classList.add('map-mode');
    layout();
    if (map) { map.invalidateSize(); renderDays(); refresh(); return; }
    setStatus('Loading map…');
    try {
      await loadLeaflet();
      setStatus('');
      initMap();
      layout();
    } catch (e) {
      console.error(e);
      setStatus('Couldn\'t load the map. Check your connection and try again.');
    }
  }

  function hide() {
    document.body.classList.remove('map-mode');
    closePlaceIfOpen();
  }
  function closePlaceIfOpen() { if ($('#placeSheet').dataset.open === '1') closePlace(); }

  // ---------- Events ----------
  $('#mapDays').addEventListener('click', (e) => {
    const b = e.target.closest('.map-day'); if (!b) return;
    dayIdx = +b.dataset.i; renderDays(); updateIcons();
  });
  $('#placeSheet').addEventListener('click', (e) => { if (e.target.id === 'placeSheet') closePlace(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePlaceIfOpen(); });
  window.addEventListener('resize', () => { if (document.body.classList.contains('map-mode')) layout(); });

  window.SunwiseMap = { show, hide };
})();
