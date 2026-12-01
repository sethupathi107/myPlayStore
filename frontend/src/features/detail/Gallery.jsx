import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { IconButton, Modal, PhoneScreenshot, SectionHeader, Spinner } from "../../components";
import { useAppImages } from "../../lib/useAppImages";
import { useMediaQuery } from "../../lib/hooks";
import { useRail } from "../discover/Shelf";

export function Gallery({ app }) {
  const { screenshots, loading } = useAppImages(app.id, app.iconImageId);
  const wide = useMediaQuery("(min-width: 960px)");
  const [index, setIndex] = useState(null);
  const count = screenshots.length;
  const rail = useRail([count, loading, wide]);
  if (!loading && count === 0) return null;
  const close = () => {
    rail.ref.current?.children[index]?.scrollIntoView({ block: "nearest", inline: "nearest" });
    setIndex(null);
  };
  return (
    <section className="detail-gallery" aria-labelledby="detail-shots-title">
      <SectionHeader id="detail-shots-title" title="Screenshots" subtitle={loading ? null : count === 1 ? "1 screenshot" : `${count} screenshots`}>
        {wide ? rail.arrows("detail-gallery__arrows", "Previous screenshots", "Next screenshots") : null}
      </SectionHeader>
      <ul className="rail detail-gallery__rail" ref={rail.ref} aria-busy={loading || undefined}>
        {(loading ? [{ id: "a" }, { id: "b" }, { id: "c" }] : screenshots).map((shot, i) => (
          <li key={shot.id}>
            <PhoneScreenshot
              src={shot.url || null}
              width={wide ? 236 : 188}
              eager={i < 3}
              alt={loading ? "" : `${app.name} screenshot ${i + 1} of ${count}`}
              onClick={loading ? undefined : () => setIndex(i)}
            />
          </li>
        ))}
      </ul>
      <Lightbox app={app} shots={screenshots} index={index} onIndex={setIndex} onClose={close} />
    </section>
  );
}

function Lightbox({ app, shots, index, onIndex, onClose }) {
  const closeRef = useRef(null);
  const touch = useRef(null);
  const n = shots.length;
  const open = index != null && n > 0;
  const current = open ? shots[Math.min(index, n - 1)] : null;
  const go = (next) => onIndex(Math.max(0, Math.min(n - 1, next)));
  const closeOnSelf = (e) => e.target === e.currentTarget && onClose();
  function onKeyDown(event) {
    const moves = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: n - 1 };
    if (event.key in moves && !event.altKey && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      go(moves[event.key]);
    }
  }
  function onTouchEnd(event) {
    const start = touch.current;
    touch.current = null;
    const t = event.changedTouches[0];
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) go(index + (dx < 0 ? 1 : -1));
    else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.4) onClose();
  }
  return (
    <Modal open={open} onClose={onClose} hideClose size="full" className="detail-lightbox" initialFocusRef={closeRef} labelledBy="detail-lightbox-title">
      {open ? (
        <div
          className="detail-lightbox__stage"
          onKeyDown={onKeyDown}
          onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
          onTouchEnd={onTouchEnd}
          onClick={closeOnSelf}
        >
          <div className="detail-lightbox__bar">
            <h2 id="detail-lightbox-title" className="detail-lightbox__title">
              {app.name}
              <span className="detail-lightbox__count tabular" aria-live="polite">Screenshot {index + 1} of {n}</span>
            </h2>
            <IconButton ref={closeRef} icon={X} label="Close (Esc)" variant="secondary" onClick={onClose} />
          </div>
          <figure className="detail-lightbox__figure" onClick={closeOnSelf}>
            {current.url ? (
              <img key={current.id} src={current.url} alt={`${app.name} screenshot ${index + 1} of ${n}`} draggable="false" />
            ) : (
              <Spinner size={28} label="Loading screenshot" />
            )}
          </figure>
          {n > 1 ? (
            <div className="detail-lightbox__controls">
              <IconButton icon={ChevronLeft} label="Previous screenshot" variant="secondary" size="lg" className="detail-lightbox__nav is-prev" onClick={() => go(index - 1)} aria-disabled={index === 0 || undefined} />
              <div className="detail-lightbox__dots">
                {shots.map((shot, i) => (
                  <button
                    key={shot.id}
                    type="button"
                    className={`detail-lightbox__dot ${i === index ? "is-active" : ""}`}
                    aria-label={`Show screenshot ${i + 1}`}
                    aria-current={i === index || undefined}
                    onClick={() => go(i)}
                  />
                ))}
              </div>
              <IconButton icon={ChevronRight} label="Next screenshot" variant="secondary" size="lg" className="detail-lightbox__nav is-next" onClick={() => go(index + 1)} aria-disabled={index === n - 1 || undefined} />
            </div>
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
}
