export const MAX_POINTS = 4096;

export function validFootprint(stroke) {
  return !!stroke && Number.isInteger(stroke.width) &&
    stroke.width >= 1 && stroke.width <= 12 && Array.isArray(stroke.points) &&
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
  tracks: stroke => [stroke],
};

export function applicationTracks(profile, stroke) {
  if (!validFootprint(stroke) || !/^#[\da-f]{6}$/i.test(stroke.color)) return [];
  const tracks = profile.tracks(stroke);
  if (!Array.isArray(tracks) || tracks.length > MAX_POINTS) return [];
  let samples = 0;
  for (const track of tracks) {
    if (!Array.isArray(track?.points)) return [];
    samples += track.points.length;
    if (samples > MAX_POINTS || !validFootprint(track) || !/^#[\da-f]{6}$/i.test(track.color)) return [];
  }
  return tracks;
}
