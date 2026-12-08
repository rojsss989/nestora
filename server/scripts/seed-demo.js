// Development sample data. Every row is flagged is_demo=1 and shown with a "Sample listing" badge.
//   npm run seed:demo             -> add sample properties + starter articles
//   npm run seed:demo -- --remove -> delete ONLY the flagged sample properties
import 'dotenv/config';
import { pool } from '../src/db.js';

const D = (f) => `/demo/${f}.jpg`;
const P = [
  { slug: 'sample-the-showcase-residence-mumbai', name: 'The Showcase Residence', city: 'Mumbai', locality: 'Worli', country: 'India', type: 'apartment', price: 4200000, bedrooms: 3, bathrooms: 3, area: 2150, featured: 1,
    summary: 'A dark-toned, light-lined residence with an open living room that flows to the kitchen, bedroom and study.',
    description: 'This is a sample listing used to demonstrate the Nestora experience; it is not a real property.\n\nThe plan opens from a generous lounge, with concealed ceiling lighting and floor-to-ceiling sheer curtains, through to a kitchen island, a quiet bedroom and a dedicated study.',
    highlights: ['Concealed cove lighting throughout', 'Dedicated study', 'Island kitchen with integrated appliances'], amenities: ['Air conditioning', 'Smart lighting', 'Study', 'Covered parking', 'Concierge'], imgs: ['living-1', 'living-2', 'kitchen-1', 'bedroom-1', 'study-1', 'bath-1'] },
  { slug: 'sample-marlowe-penthouse-london', name: 'Marlowe Penthouse', city: 'London', locality: 'Marylebone', country: 'United Kingdom', type: 'penthouse', price: 6900000, bedrooms: 4, bathrooms: 4, area: 3300, featured: 1,
    summary: 'A top-floor sample penthouse with a long living space and a spa-style principal bathroom.',
    description: 'Sample listing for development only; not a verified property.\n\nA full-width reception room anchors the plan, with the principal suite and bathroom at the quiet end of the floor.',
    highlights: ['Full-width reception room', 'Spa-style principal bathroom', 'Private lift lobby'], amenities: ['Lift access', 'Underfloor heating', 'Porter', 'Terrace'], imgs: ['living-2', 'kitchen-2', 'bedroom-1', 'bath-2'] },
  { slug: 'sample-aurelia-villa-dubai', name: 'Aurelia Villa', city: 'Dubai', locality: 'Palm Jumeirah', country: 'United Arab Emirates', type: 'villa', price: 8750000, bedrooms: 5, bathrooms: 6, area: 6200, featured: 1,
    summary: 'A sample waterfront villa with a double-height lounge and a sculpted kitchen.',
    description: 'Sample listing for development only.\n\nGenerous volumes and a calm, material-led palette define the ground floor; bedrooms sit above, each with its own bathroom.',
    highlights: ['Double-height lounge', 'Five en-suite bedrooms', 'Sculpted kitchen'], amenities: ['Private pool', 'Home cinema', 'Staff quarters', 'Garage'], imgs: ['kitchen-1', 'living-1', 'bath-1', 'bedroom-1'] },
  { slug: 'sample-casa-do-rio-lisbon', name: 'Casa do Rio', city: 'Lisbon', locality: 'Príncipe Real', country: 'Portugal', type: 'townhouse', price: 2650000, bedrooms: 3, bathrooms: 2, area: 2400, featured: 0,
    summary: 'A sample townhouse arranged over three floors with a calm, restrained interior.',
    description: 'Sample listing for development only.\n\nStacked living areas connect through a central stair; the top floor is given over to a bedroom suite and study.',
    highlights: ['Three-storey plan', 'Quiet study', 'Warm timber floors'], amenities: ['Roof terrace', 'Fireplace', 'Storage cellar'], imgs: ['study-1', 'living-2', 'bedroom-1'] },
  { slug: 'sample-the-meridian-singapore', name: 'The Meridian', city: 'Singapore', locality: 'Orchard', country: 'Singapore', type: 'apartment', price: 3150000, bedrooms: 2, bathrooms: 2, area: 1450, featured: 0,
    summary: 'A compact sample apartment with a sharply detailed bathroom and a generous lounge.',
    description: 'Sample listing for development only.\n\nA considered two-bedroom plan with full-height glazing and carefully lit joinery.',
    highlights: ['Full-height glazing', 'Backlit mirror and stone-clad bathroom'], amenities: ['Gym', 'Pool', 'Concierge', 'Secure parking'], imgs: ['bath-2', 'living-1', 'kitchen-2'] },
  { slug: 'sample-harbour-lane-residence-mumbai', name: 'Harbour Lane Residence', city: 'Mumbai', locality: 'Bandra West', country: 'India', type: 'apartment', price: 1850000, bedrooms: 2, bathrooms: 2, area: 1280, featured: 0,
    summary: 'A sample two-bedroom home with a flexible study corner.',
    description: 'Sample listing for development only.\n\nA bright, flexible plan suited to working from home.',
    highlights: ['Flexible study corner', 'Natural light in every room'], amenities: ['Air conditioning', 'Covered parking'], imgs: ['bedroom-1', 'study-1', 'kitchen-1'] },
];

const A = [
  { slug: 'reading-a-floor-plan-before-you-visit', title: 'How to read a floor plan before you visit', category: 'buying-guide', img: 'kitchen-2',
    excerpt: 'A floor plan can tell you more than a viewing — if you know what to look for.',
    body: 'A floor plan is the quickest way to judge whether a home will suit how you live, and it costs nothing to study before you book a viewing.\n\n## Start with circulation\nTrace the route from the front door to the kitchen, the bedrooms and the bathrooms. Long corridors and rooms that act as thoroughfares usually mean wasted space and less privacy.\n\n## Check where the light comes from\nNote which walls have windows and which direction they face. Ask for orientation if it is not marked: it affects temperature, glare and how a room feels at different times of day.\n\n## Look at wall lengths, not just room sizes\nA room can be large on paper and still be hard to furnish if every wall is broken by doors and windows. Imagine your largest piece of furniture against each wall.\n\n## Find the storage\nBuilt-in storage is easy to overlook and expensive to add. Count wardrobes, utility cupboards and any space for bulky items.\n\n## Take questions with you\nMark anything unclear on the plan and ask about it during the visit: structural walls, service risers, ceiling heights and what is included in the stated area.' },
  { slug: 'what-to-ask-before-buying-off-plan', title: 'Questions worth asking before buying a new-build', category: 'buying-guide', img: 'living-2',
    excerpt: 'Buying before completion carries different risks. These are the questions that matter.',
    body: 'Buying a home that is not yet finished can be rewarding, but it shifts risk onto the buyer. This is a general checklist, not legal advice; always have a qualified local lawyer review any contract.\n\n## About the developer\nAsk about previous completed projects and visit one if you can. Check that the developer is properly registered where the project is located.\n\n## About the payment schedule\nUnderstand exactly when each payment falls due and what milestone triggers it. Ask whether funds are held in a protected account.\n\n## About delays and changes\nFind out what the contract says if completion is late, and what happens if the specification or layout changes.\n\n## About the finished home\nAsk for the written specification of finishes, fittings and appliances, and compare it with the show home so you know what is and is not included.' },
  { slug: 'light-as-a-material', title: 'Light as a building material', category: 'architecture', img: 'living-1',
    excerpt: 'Why the best contemporary interiors are designed around light first, and furniture second.',
    body: 'Architects often describe light as a material, as deliberate a choice as stone or timber. In a well-resolved interior, you can usually trace how daylight enters, where it lands and how it fades.\n\n## Daylight\nLarge openings with sheer curtains soften sunlight into an even glow while keeping the view. Deep reveals and overhangs control glare and heat without dimming the room.\n\n## Concealed lighting\nLinear lighting tucked into ceiling coves or shelving lets the architecture itself appear to glow. Because the source is hidden, the walls and ceiling become the light fitting.\n\n## Layers\nThe most comfortable rooms combine three layers: ambient light for general use, task light where you work or cook, and accent light for texture and art. Dimmable circuits let you shift between them across the day.' },
  { slug: 'designing-a-calm-palette', title: 'Designing a calm, low-contrast palette', category: 'interiors', img: 'bedroom-1',
    excerpt: 'Charcoal, stone and timber: how a restrained palette makes a home feel larger and quieter.',
    body: 'Restraint is the quickest route to a room that feels expensive and calm. A tight palette lets materials and proportion do the work.\n\n## Choose a base and stay close to it\nPick one dominant tone, such as charcoal or warm grey, and keep most large surfaces within a narrow range of it. Variation then comes from texture rather than colour.\n\n## Add warmth deliberately\nNatural timber floors and warm light prevent a dark scheme from feeling cold. Choose a single timber tone and repeat it.\n\n## Texture over pattern\nLinen, wool, stone and matt lacquer create depth without visual noise. A large textured rug under a low table can anchor a seating area without introducing a new colour.\n\n## Keep one thing black\nA single crisp black element, such as a window frame, a tap or a lamp base, gives the scheme definition.' },
  { slug: 'what-a-good-neighbourhood-guide-covers', title: 'How to evaluate a neighbourhood in a single weekend', category: 'neighbourhoods', img: 'study-1',
    excerpt: 'A practical routine for judging a location properly before you commit.',
    body: 'Photographs show a home; only time on the ground shows a neighbourhood. A short, structured visit tells you a great deal.\n\n## Visit at three different times\nGo on a weekday morning, a weekday evening and a weekend. Note noise, traffic, parking pressure and how busy the streets feel.\n\n## Walk your real routines\nTime the journey to your usual destinations: work, school, the nearest shop, public transport. Do it at the hours you would actually travel.\n\n## Look beyond the street\nCheck for planned construction nearby, flood or drainage issues, mobile signal and internet options. Local authority websites and long-term residents are good sources.\n\n## Talk to people\nA short conversation with a shopkeeper or a neighbour often reveals more about daily life than any listing.' },
  { slug: 'thinking-about-property-as-an-investment', title: 'Thinking clearly about property as an investment', category: 'investment', img: 'bath-2',
    excerpt: 'Yield, growth, costs and risk: a plain-language framework. Not financial advice.',
    body: 'This article is general education and not financial or tax advice. Rules, taxes and costs vary widely by country and change over time; consult a qualified adviser before investing.\n\n## Two sources of return\nProperty can return income (rent) and capital growth (a rising value). They do not always move together, so judge each separately.\n\n## Work out your real yield\nStart with annual rent, then subtract everything that reduces it: service charges, maintenance, insurance, taxes, letting fees and periods without a tenant. The result is a more honest figure than the headline number.\n\n## Count the costs of buying and selling\nTransaction costs and taxes can take a meaningful share of your return, particularly if you hold for a short period.\n\n## Understand concentration risk\nA single property concentrates your money in one asset, one location and one tenant. Consider how you would cope with a long vacancy or a falling market.\n\n## Be honest about time\nManaging a rental takes effort. Decide whether you will do it yourself or pay for it, and include that in your numbers.' },
];

async function run() {
  if (process.argv.includes('--remove')) {
    const [r] = await pool.query('DELETE FROM properties WHERE is_demo = 1');
    console.log(`✓ removed ${r.affectedRows} sample properties (real listings untouched)`);
    return;
  }
  let added = 0;
  for (const p of P) {
    const [ex] = await pool.query('SELECT id FROM properties WHERE slug = ?', [p.slug]);
    if (ex[0]) continue;
    const [ins] = await pool.query(
      `INSERT INTO properties (slug,name,city,locality,country,type,price,currency,bedrooms,bathrooms,area_sqft,summary,description,highlights,status,featured,is_demo,published_at)
       VALUES (?,?,?,?,?,?,?, 'USD', ?,?,?,?,?,?, 'published', ?, 1, NOW())`,
      [p.slug, p.name, p.city, p.locality, p.country, p.type, p.price, p.bedrooms, p.bathrooms, p.area, p.summary, p.description, JSON.stringify(p.highlights), p.featured]);
    for (const [i, f] of p.imgs.entries()) await pool.query("INSERT INTO property_images (property_id,url,source,alt,sort_order,is_cover) VALUES (?,?,'url',?,?,?)", [ins.insertId, D(f), `${p.name} — sample image`, i, i === 0 ? 1 : 0]);
    for (const a of p.amenities) await pool.query('INSERT INTO property_amenities (property_id,label) VALUES (?,?)', [ins.insertId, a]);
    added++;
  }
  let arts = 0;
  for (const a of A) {
    const [ex] = await pool.query('SELECT id FROM articles WHERE slug = ?', [a.slug]);
    if (ex[0]) continue;
    await pool.query("INSERT INTO articles (slug,title,category,excerpt,body,cover_url,status,published_at) VALUES (?,?,?,?,?,?, 'published', NOW())", [a.slug, a.title, a.category, a.excerpt, a.body, D(a.img)]);
    arts++;
  }
  console.log(`✓ sample data: ${added} properties and ${arts} articles added (already-present rows skipped)`);
}
try { await run(); } catch (e) { console.error('✗', e.message); process.exitCode = 1; } finally { await pool.end(); }
