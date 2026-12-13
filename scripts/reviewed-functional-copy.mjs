import { createHash } from 'node:crypto';

// Fingerprints authorize exact reviewed feature sentences, not broader commercial claims.
// No private prerelease wording or candidate metadata is stored in this policy.
const reviewed = {
  '1.5.0': {
    macos: {
      en: '3e67837ad9527619cc78fa7076a647f8db46d72bc3f6068cddcc260df6060568',
      zh: '1f3aa39d51df03fb2803c9a9685a62eca5b05b1cd81dd82e63e8f528d2a6a2e4',
      de: 'a0158d76745574ca1a2604054dfb089c91d654887ab986fc97ba4673accbab26',
    },
  },
};

export function isReviewedFunctionalLine(text, language, { version, platform } = {}) {
  const expected = reviewed[version]?.[platform]?.[language];
  return typeof expected === 'string' && createHash('sha256').update(text.trim()).digest('hex') === expected;
}
