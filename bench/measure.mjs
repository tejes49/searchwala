// The measuring part of the speed test. It also runs inside a browser, for the slow CPU test.

/** What people type: whole words, several words, and the first letters while still typing. */
export function makeQueries(dev, added) {
  const whole = [...dev.regional, ...added.english].map(({ q }) => q)
  const several = [
    'vengayam 1 kg',
    'red brick',
    'pachai milagai 250 g',
    '12mm kambi',
    'kothu malli',
    'fresh organic tomato 500 g',
    'white wall putty 5 kg',
    'steel rod 12 mm 10 pcs',
    'thengai ennai 1 L',
    'premium basmati rice 25 kg bag',
  ]
  const typing = ['f', 'fr', 'fre', 'fresh', 'v', 've', 'ven', 'veng', 'venga', 'to', 'tom', 'toma']
  return [...whole, ...several, ...several, ...typing, ...dev.unrelated, ...added.unrelatedTune]
}

const at = (sorted, share) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))]

export function measure(createSearch, products, options, queries, rounds = 5) {
  const builds = []
  let search
  for (let i = 0; i < 3; i++) {
    const start = performance.now()
    search = createSearch(products, options)
    builds.push(performance.now() - start)
  }
  // One round to warm up, like the first few letters somebody types.
  for (const query of queries) search(query)

  const times = []
  for (let round = 0; round < rounds; round++) {
    for (const query of queries) {
      const start = performance.now()
      search(query)
      times.push(performance.now() - start)
    }
  }
  times.sort((a, b) => a - b)
  builds.sort((a, b) => a - b)
  return { median: at(times, 0.5), slow: at(times, 0.95), build: builds[1], firstBuild: builds[2] }
}
