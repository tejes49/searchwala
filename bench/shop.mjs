// A made-up shop for the speed test. Always the same for the same number, and safe to run in a
// browser. Real shops use a few words very often and most words rarely, so words are picked that
// way too, from thousands of different ones.

const DESCRIPTIONS =
  `fresh organic premium country white red green black yellow brown blue pink golden silver big small
  medium large mini jumbo family super extra pure natural classic special royal deluxe gold original
  raw dry dried frozen roasted salted unsalted sweet spicy hot mild plain mixed whole split broken
  washed peeled sliced chopped crushed ground fine coarse thick thin soft hard light dark low high
  fat sugar free instant ready quick easy daily home kitchen garden outdoor indoor electric manual
  steel iron copper brass plastic wooden glass ceramic cotton rubber paper leather waterproof heavy
  duty double single triple round square flat long short wide narrow smooth matt glossy exterior
  interior wall floor ceiling bathroom baby kids men women ladies herbal ayurvedic imported local
  farm hill river sea south north traditional handmade refined cold pressed filtered boiled steamed
  smoked grilled masala mint rose jasmine sandalwood lavender vanilla chocolate strawberry`.split(
    /\s+/,
  )
const OTHER_THINGS =
  `soap shampoo detergent toothpaste toothbrush comb razor towel pillow bedsheet blanket carpet
  curtain mattress table chair stool cupboard shelf lamp torch candle matchbox clock watch umbrella
  raincoat helmet gloves mask apron cap belt wallet purse bag basket broom mop dustbin dustpan
  scrubber sponge bleach phenyl freshener repellent incense camphor wick oil spray lotion cream powder
  perfume deodorant talc lipstick kajal bindi bangle hairclip ribbon mirror tissue napkin diaper wipes
  bottle flask tiffin tumbler plate bowl spoon fork knife ladle pan kadai cooker kettle stove lighter
  grinder mixer juicer toaster iron heater cooler battery charger plug adapter extension holder
  notebook pen pencil eraser sharpener ruler glue scissors stapler tape marker crayon chalk envelope
  file folder calculator bread bun rusk biscuit cookie cake chips murukku mixture halwa laddu jamun
  toffee candy chocolate jam sauce ketchup vinegar mayonnaise noodles pasta oats cornflakes muesli
  juice soda squash syrup water icecream yeast jelly custard soup popcorn wafer cheese tofu soy
  sambar rasam biryani kurma chutney podi appam idiyappam puttu dosa idli batter spinach broccoli
  zucchini avocado kiwi pear plum peach fig litchi strawberry cherry melon turnip leek celery parsley
  thyme oregano basil rosemary nutmeg mace saffron vanilla almondmilk walnut pistachio raisin apricot
  grout sealant putty trowel plumb level spirit clamp chisel plier wrench cutter grinder nozzle hose
  sprinkler faucet shower cistern flush drain trap flange gasket washer rivet anchor bracket channel
  angle beam girder rafter batten plank veneer laminate varnish polish stain primer roller tray scraper
  wheelbarrow scaffold helmet goggles fuse breaker conduit junction meter inverter geyser exhaust
  chimney sink countertop cabinet drawer handle knob castor lockset doorbell camera sensor`.split(
    /\s+/,
  )
const SIZES =
  '100 g|200 g|250 g|500 g|1 kg|2 kg|5 kg|25 kg|50 kg|200 ml|500 ml|1 L|5 L|20 L|6 mm|12 mm|18 mm|1 inch|3 inch|10 pcs|1000 nos|90 m'.split(
    '|',
  )
const STARTS =
  'a an ar ba bha cha da dha ga ha in ja ka kri la ma mee na ni om pa pra ra ri sa shi su ta thi u va ve vi ya zen'.split(
    ' ',
  )
const MIDDLES =
  'na ra la ma va ya di ti ka ga sha ni ri li mi vi no ro lo mo ndra shna nka rma lla'.split(' ')
const ENDS = 'm n s x l r ka ya na ra ta sh nt ro co vit max mart fresh pure'.split(' ')

/** Small random number generator (mulberry32), so every run builds the same shop. */
function random(seed) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function makeShop(size, concepts) {
  const next = random(49)
  const pick = (list) => list[Math.floor(next() * list.length)]
  /** Early items of the list come up far more often than late ones. */
  const pickCommon = (list) => list[Math.floor(list.length * next() ** 2)]

  // Invented brand and variety names. Every product line has its own, as in a real shop.
  const brands = new Set()
  while (brands.size < 3000) {
    brands.add(pick(STARTS) + pick(MIDDLES) + (next() < 0.5 ? pick(MIDDLES) : '') + pick(ENDS))
  }
  const brandList = [...brands]
  const native = (concept) => concept.ta?.[0] ?? concept.hi?.[0]

  return Array.from({ length: size }, (_, id) => {
    const concept = next() < 0.6 ? pickCommon(concepts) : undefined
    const thing = concept ? pick(concept.en) : pickCommon(OTHER_THINGS)
    const words = []
    if (next() < 0.8) words.push(pickCommon(brandList))
    if (next() < 0.25) words.push(pick(brandList))
    if (next() < 0.7) words.push(pickCommon(DESCRIPTIONS))
    if (next() < 0.2) words.push(pick(DESCRIPTIONS))
    words.push(thing)
    if (next() < 0.15) words.push(pickCommon(OTHER_THINGS))
    if (concept && next() < 0.08 && native(concept)) words.push(native(concept))
    if (next() < 0.9) words.push(pick(SIZES))
    return { id, name: words.join(' ') }
  })
}

export function countUniqueWords(products) {
  return new Set(products.flatMap(({ name }) => name.toLowerCase().match(/[^\s\d]{2,}/g) ?? []))
    .size
}
