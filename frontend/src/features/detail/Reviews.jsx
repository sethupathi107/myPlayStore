import { useCallback, useEffect, useState } from "react";
import { MessageSquareText, Star, Trash2 } from "lucide-react";
import { Button, ConfirmDialog, EmptyState, ErrorState, Field, SectionHeader, SkeletonText } from "../../components";
import { errorMessage, reviewsApi } from "../../api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { formatRelative, pluralize } from "../../lib/format";

const PAGE_SIZE = 10;
const LABELS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];
const FIVE = [1, 2, 3, 4, 5];

function Stars({ value, size }) {
  return (
    <span className="review-stars" role="img" aria-label={`${value} out of 5 stars`}>
      {FIVE.map((n) => <Star key={n} size={size} aria-hidden="true" className={n <= Math.round(value) ? "is-on" : ""} />)}
    </span>
  );
}

function ReviewForm({ app, mine, onSaved }) {
  const toast = useToast();
  const [rating, setRating] = useState(mine?.rating || 0);
  const [body, setBody] = useState(mine?.body || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const changed = rating !== (mine?.rating || 0) || body.trim() !== (mine?.body || "");
  async function submit(event) {
    event.preventDefault();
    if (!rating) return setError("Pick a star rating first.");
    setBusy(true);
    setError("");
    try {
      await reviewsApi.save(app.id, rating, body.trim());
      toast(mine ? "Your review was updated" : "Thanks, your review is posted", { tone: "success" });
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="review-form card" onSubmit={submit} noValidate>
      <h3 className="review-form__title">{mine ? "Your review" : `Rate ${app.name}`}</h3>
      <fieldset className="review-picker" disabled={busy}>
        <legend className="review-picker__legend">Your rating</legend>
        <div className="review-picker__stars">
          {FIVE.map((n) => (
            <label key={n} className={`review-picker__star ${n <= rating ? "is-on" : ""}`} title={LABELS[n]}>
              <input
                type="radio"
                name="rating"
                value={n}
                checked={rating === n}
                onChange={() => {
                  setRating(n);
                  setError("");
                }}
                className="visually-hidden"
              />
              <Star size={28} aria-hidden="true" />
              <span className="visually-hidden">{`${n} star${n > 1 ? "s" : ""}, ${LABELS[n]}`}</span>
            </label>
          ))}
          <span className="review-picker__label" aria-hidden="true">{LABELS[rating] || "Tap a star"}</span>
        </div>
      </fieldset>
      <Field label="Review" optional hint={`${body.length}/1000`} error={error || undefined}>
        <textarea
          className="textarea"
          rows={3}
          maxLength={1000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="What do you like? What could be better?"
          disabled={busy}
        />
      </Field>
      <div className="review-form__actions">
        <Button type="submit" variant="primary" loading={busy} disabled={!changed && !!mine}>
          {mine ? "Update review" : "Post review"}
        </Button>
        {mine ? (
          <Button variant="ghost" icon={Trash2} onClick={() => setConfirming(true)} disabled={busy}>Delete</Button>
        ) : null}
      </div>
      <ConfirmDialog
        open={confirming}
        title="Delete your review?"
        message="Your rating and text will be removed from this app."
        confirmLabel="Delete review"
        tone="danger"
        onCancel={() => setConfirming(false)}
        onConfirm={async () => {
          await reviewsApi.remove(mine.id);
          setConfirming(false);
          toast("Your review was deleted");
          onSaved();
        }}
      />
    </form>
  );
}

export function Reviews({ app }) {
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const [extra, setExtra] = useState([]);
  const [moreLoading, setMoreLoading] = useState(false);
  const [removing, setRemoving] = useState(null);
  const ownApp = user?.id && app.userId === user.id;
  const load = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    setExtra([]);
    reviewsApi
      .list(app.id, 1, PAGE_SIZE)
      .then((data) => setState({ data, loading: false, error: null }))
      .catch((error) => setState({ data: null, loading: false, error }));
  }, [app.id]);
  useEffect(load, [load]);
  const { data } = state;
  const list = data ? [...data.results, ...extra] : [];
  async function loadMore() {
    setMoreLoading(true);
    try {
      const next = await reviewsApi.list(app.id, Math.floor(list.length / PAGE_SIZE) + 1, PAGE_SIZE);
      setExtra((prev) => [...prev, ...next.results]);
    } catch (error) {
      toast(errorMessage(error), { tone: "error" });
    } finally {
      setMoreLoading(false);
    }
  }
  const max = data && Math.max(1, ...Object.values(data.histogram));
  return (
    <section className="detail-reviews" aria-labelledby="detail-reviews-title">
      <SectionHeader id="detail-reviews-title" title="Ratings & reviews" subtitle="From people using hommer" />
      {state.loading && !data ? (
        <SkeletonText lines={4} />
      ) : state.error ? (
        <ErrorState size="sm" title="Couldn't load reviews" error={state.error} onRetry={load} />
      ) : (
        <div className="detail-reviews__grid">
          <div className="detail-reviews__side">
            {data.count ? (
              <div className="review-summary">
                <div className="review-summary__score">
                  <span className="review-summary__avg tabular">{data.average.toFixed(1)}</span>
                  <Stars value={data.average} size={18} />
                  <span className="review-summary__count">{pluralize(data.count, "review")}</span>
                </div>
                <ul className="review-summary__bars" aria-label="Ratings breakdown">
                  {[5, 4, 3, 2, 1].map((n) => (
                    <li key={n} className="review-summary__bar">
                      <span className="tabular">{n}</span>
                      <Star size={12} aria-hidden="true" />
                      <span className="review-summary__track" aria-hidden="true">
                        <span style={{ width: `${(data.histogram[n] / max) * 100}%` }} />
                      </span>
                      <span className="tabular subtle">{data.histogram[n]}</span>
                      <span className="visually-hidden">{`${pluralize(data.histogram[n], "review")} with ${n} stars`}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {ownApp ? (
              <p className="detail-reviews__note subtle">You can't review your own app.</p>
            ) : (
              <ReviewForm key={data.mine?.updatedAt || "new"} app={app} mine={data.mine} onSaved={load} />
            )}
          </div>
          <div className="detail-reviews__list">
            {list.length === 0 ? (
              <EmptyState size="sm" as="h3" icon={MessageSquareText} title="No reviews yet">
                {ownApp ? "Reviews from people who get your app will show up here." : `Be the first to review ${app.name}.`}
              </EmptyState>
            ) : (
              <ul className="review-list">
                {list.map((review) => {
                  const isMine = review.user?.id === user?.id;
                  const name = review.user?.username;
                  return (
                    <li key={review.id} className="review card">
                      <div className="review__head">
                        <span className="review__avatar" aria-hidden="true">{(name || "?")[0].toUpperCase()}</span>
                        <div className="review__who">
                          <span className="review__name">
                            {name || "Former user"}
                            {isMine ? <span className="review__you">You</span> : null}
                          </span>
                          <span className="review__meta">
                            <Stars value={review.rating} size={13} />
                            <span className="subtle">
                              {formatRelative(review.updatedAt)}
                              {review.updatedAt !== review.createdAt ? " · edited" : ""}
                            </span>
                          </span>
                        </div>
                        {isAdmin && !isMine ? (
                          <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setRemoving(review)} aria-label={`Remove ${name || "this"}'s review`}>
                            Remove
                          </Button>
                        ) : null}
                      </div>
                      {review.body ? <p className="review__body">{review.body}</p> : null}
                    </li>
                  );
                })}
              </ul>
            )}
            {list.length < data.total ? (
              <Button variant="secondary" onClick={loadMore} loading={moreLoading} className="review-list__more">Show more reviews</Button>
            ) : null}
          </div>
        </div>
      )}
      <ConfirmDialog
        open={!!removing}
        title="Remove this review?"
        message={`Removes ${removing?.user?.username || "this user"}'s review for everyone. This can't be undone.`}
        confirmLabel="Remove review"
        tone="danger"
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          await reviewsApi.remove(removing.id);
          setRemoving(null);
          toast("Review removed");
          load();
        }}
      />
    </section>
  );
}
