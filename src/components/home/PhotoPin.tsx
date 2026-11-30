import { pinCaption, type VenueDetail } from "@/lib/event-home";

/**
 * A venue pin in the style of a photo map: a small rounded photo, larger with its name in a dark label
 * when it's the one in view, and a thick black outline once it's the picked venue.
 */
export function PhotoPin({ venue, on, picked }: { venue: VenueDetail; on: boolean; picked: boolean }) {
  const photo = venue.photos[0];
  const fill = photo?.url
    ? { backgroundImage: `url("${photo.url}")` }
    : { backgroundImage: `linear-gradient(140deg, oklch(0.82 0.07 ${photo?.hue ?? 250}), oklch(0.56 0.09 ${photo?.hue ?? 250}))` };
  return (
    <span className="eh-pin" data-on={on} data-picked={picked}>
      <span className="eh-pin-photo" style={fill} />
      {(on || picked) && <span className="eh-pin-tip" aria-hidden />}
      {on && (
        <span className="eh-pin-label">
          <span className="eh-pin-name">{venue.name}</span>
          <span className="eh-pin-sub">{pinCaption(venue)}</span>
        </span>
      )}
    </span>
  );
}
