import type { ImageSourcePropType } from 'react-native';

/**
 * Episode artwork, matched to each episode's theme. Several episodes share a picture because
 * there are fewer images than episodes; replace entries here when more art is delivered.
 */
const img = [
  require('../../assets/episodes/img1.jpg'), // doctor walking home at dawn
  require('../../assets/episodes/img2.jpg'), // woman reflecting at the water
  require('../../assets/episodes/img3.jpg'), // father and daughter in prayer
  require('../../assets/episodes/img4.jpg'), // morning puja
  require('../../assets/episodes/img5.jpg'), // doctor walking (second frame)
  require('../../assets/episodes/img6.jpg'), // family conversation
  require('../../assets/episodes/img7.jpg'), // Arjuna in despair
  require('../../assets/episodes/img8.jpg'), // Krishna and Arjuna
] as ImageSourcePropType[];

export const episodeArt: Record<string, ImageSourcePropType> = {
  E01: img[0], // Work and Dharma
  E02: img[4],
  E03: img[1], // Steadiness in Stress
  E04: img[6],
  E05: img[2], // Relationships and Family
  E06: img[5],
  E07: img[1], // Purpose and Self-Knowledge
  E08: img[0],
  E09: img[3], // Bhakti and Daily Practice
  E10: img[2],
  E11: img[7], // Stories and Context
  E12: img[6],
};
