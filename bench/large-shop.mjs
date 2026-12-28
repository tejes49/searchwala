// A shop with one product for every concept of both packs. There is far more to match by chance
// than in the small test shop, so it shows how many unrelated words find something wrong.
import { createSearch } from 'searchwala'
import { construction } from 'searchwala/packs/construction'
import { grocery } from 'searchwala/packs/grocery'

const concepts = [...grocery.concepts, ...construction.concepts]
const names = concepts.flatMap((concept) => concept.en)
export const largeShop = concepts.map((concept) => ({ name: concept.en[0] }))

export function findsWrong(unrelated, languages, threshold) {
  const search = createSearch(largeShop, {
    keys: ['name'],
    languages,
    packs: [grocery, construction],
    ...(threshold && { threshold }),
  })
  // "bucket" is a product here, so it isn't unrelated.
  return unrelated.filter((q) => !names.includes(q) && search(q).some(({ via }) => via !== 'text'))
}
