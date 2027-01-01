import requests from './field-art-coverage.json';
import { material } from '../src/content/making';
import { gestureFor } from '../src/content/gestures';
import { isAnimal, isWaterSpecies } from '../src/content/species';


// Pin the original art coverage independently of the retired gathering simulation.
export function gatheringArtRequests() {
  return requests.map(row => {
    const subject = material(row[2]!)!;
    return { map: row[0]!, ground: row[1]!, material: subject, gesture: gestureFor(subject, isAnimal, isWaterSpecies) };
  });
}
