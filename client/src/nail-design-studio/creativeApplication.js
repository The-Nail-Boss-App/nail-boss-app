import { isArtworkColor } from './artworkColor';
import { auraApplication, catEyeApplication, colorBlockApplication } from './SurfaceEffects';
import { rhinestoneApplication } from './RhinestoneBrush';
import { aquariumApplication } from './LiquidAquarium';
import { shellApplication } from './Encapsulation';
import { chainApplication } from './ChainPen';
import { bloomingGelApplication } from './BloomingGel';
import { airbrushApplication } from './Airbrush';
import { marbleBrushApplication } from './marbleBrushGeometry';
import { flockApplication } from './FlockBrush';
import { embossApplication } from './Embossing';
import { transferFoilApplication } from './TransferFoil';
import { topCoatApplication } from './TopCoat';
import { chromeApplication } from './ChromeSponge';
import { angledApplication } from './angledBrush';
import { fanApplication } from './fanBrush';

export const MAX_POINTS = 4096;

export function validFootprint(stroke, fractional = false, maxWidth = 12) {
  return !!stroke && (fractional ? Number.isFinite(stroke.width) && stroke.width > 0 :
    Number.isInteger(stroke.width) && stroke.width >= 1) && stroke.width <= maxWidth && Array.isArray(stroke.points) &&
    stroke.points.length > 0 && stroke.points.length <= MAX_POINTS &&
    stroke.points.every(p => Number.isFinite(p?.x) && Number.isFinite(p.y) &&
      Math.abs(p.x) <= 65536 && Math.abs(p.y) <= 65536);
}

export function normalizePoint(x, y, bounds) {
  // Keep outside samples: the silhouette clips the line at its actual intersection.
  return { x: (x - bounds.x) / bounds.width, y: (y - bounds.y) / bounds.height };
}

// Each version defines its painted tracks in normalized nail coordinates.
export const detailApplication = {
  kind: 'anitaset.detail-brush',
  version: 1,
  name: 'Detail Brush',
  optionalSettings: true,
  validSettings: settings => settings.bristleTexture === true,
  tracks: stroke => [stroke],
};

export const polishBrushApplication = {
  kind: 'anitaset.polish-brush',
  version: 1,
  name: 'Polish Brush',
  maxWidth: 48,
  maxTrackWidth: 48,
  validSettings: settings => Number.isInteger(settings.opacity) && settings.opacity >= 1 && settings.opacity <= 100,
  tracks: stroke => [{ ...stroke, opacity: stroke.settings.opacity / 100 }],
};

export const ombreApplication = {
  kind: 'anitaset.ombre',
  version: 1,
  name: 'Ombré',
  validSettings: ({ colorB, colorC, colorD, colorE, direction, opacity }) =>
    isArtworkColor(colorB) && [colorC, colorD, colorE].every((color, index, extras) =>
      color === undefined || isArtworkColor(color) && (index === 0 || extras[index - 1] !== undefined)) &&
    Number.isFinite(direction) && direction >= 0 && direction <= 360 &&
    Number.isFinite(opacity) && opacity >= 0 && opacity <= 1,
  tracks: stroke => [{ ...stroke, ombre: true }],
};

export const brushApplications = [detailApplication, fanApplication, angledApplication, airbrushApplication];
export const artworkApplications = [...brushApplications, ombreApplication, auraApplication, catEyeApplication, colorBlockApplication, chainApplication, rhinestoneApplication, polishBrushApplication, chromeApplication, topCoatApplication, transferFoilApplication, shellApplication, aquariumApplication, embossApplication, flockApplication, marbleBrushApplication, bloomingGelApplication];

// Optional settings are a flat JSON record owned by this kind/version. Keeping
// values scalar makes a shallow copy a complete snapshot of the user's choice.
function boundedSettings(settings, profile) {
  if (!settings || Object.getPrototypeOf(settings) !== Object.prototype) return false;
  const keys = Object.keys(settings);
  return keys.length <= 16 && keys.every(key => {
    const value = settings[key];
    return key.length > 0 && key.length <= 64 &&
      (typeof value === 'boolean' || Number.isFinite(value) ||
        (typeof value === 'string' && value.length <= (profile.settingsStringLimits?.[key] ?? (key === 'image' ? profile.maxImageLength ?? 256 : 256))));
  });
}

export function applicationTracks(profile, stroke) {
  if (!validFootprint(stroke, false, profile.maxWidth) || !/^#[\da-f]{6}$/i.test(stroke.color)) return [];
  const { points, width, color, settings } = stroke;
  if (profile.maxSamples && points.length > profile.maxSamples) return [];
  const application = { points, width, color };
  if (profile.validSettings && (!profile.optionalSettings || settings?.bristleTexture === true)) {
    if (!boundedSettings(settings, profile) || !profile.validSettings(settings)) return [];
    application.settings = settings;
  }
  const tracks = profile.tracks(application);
  if (!Array.isArray(tracks) || tracks.length > MAX_POINTS) return [];
  let samples = 0;
  for (const track of tracks) {
    if (!Array.isArray(track?.points)) return [];
    samples += track.points.length;
    if (profile.fractionalTracks && !(track.opacity > 0 && track.opacity <= 1)) return [];
    if (samples > MAX_POINTS || !validFootprint(track, profile.fractionalTracks, profile.maxTrackWidth ?? 12) || !/^#[\da-f]{6}$/i.test(track.color)) return [];
  }
  if (settings?.bristleTexture !== true) return tracks;
  return tracks.map((track, index) => ({
    ...track,
    // Paint accents are decorative and lie entirely inside the erased footprint.
    grain: profile === fanApplication ? track.width >= width * .25 :
      profile === angledApplication ? index % 2 === 0 : true,
    grainOffset: (index * 17) % 19,
    grainReveal: profile === detailApplication || profile === angledApplication,
  }));
}
