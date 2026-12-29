import railHead from '../../assets/railway/rail-head.webp?no-inline';
import railHeadForeground from '../../assets/railway/rail-head-foreground.webp?no-inline';
import plateau from '../../assets/railway/plateau.webp?no-inline';
import plateauForeground from '../../assets/railway/plateau-foreground.webp?no-inline';
import foothills from '../../assets/railway/foothills.webp?no-inline';
import foothillsForeground from '../../assets/railway/foothills-foreground.webp?no-inline';
import groundTrack from '../../assets/railway/ground-track.webp?no-inline';
import locomotive from '../../assets/railway/locomotive.webp?no-inline';
import coach from '../../assets/railway/coach.webp?no-inline';

export const stationArt = {
  'rail-head': { ground: railHead, foreground: railHeadForeground, lamp: { x: 199, y: 117 } },
  plateau: { ground: plateau, foreground: plateauForeground, lamp: { x: 265, y: 131 } },
  foothills: { ground: foothills, foreground: foothillsForeground, lamp: { x: 208, y: 157 } }
} as const;

export const passengerTrainArt = { groundTrack, locomotive, coach };
