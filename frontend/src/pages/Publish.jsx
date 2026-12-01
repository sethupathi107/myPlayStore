import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, DownloadCloud, ImagePlus, Info, Lock, PenLine, Plus, RotateCcw, SearchX, Send, Star, Trash2, X } from "lucide-react";
import { appsApi, errorMessage, githubApi, imagesApi } from "../api";
import { AppIcon, Button, ConfirmDialog, EmptyState, ErrorState, Field, IconButton, LoadingRegion, PageHeader, PhoneScreenshot, Skeleton } from "../components";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { invalidateCatalog, useCatalog } from "../lib/catalog";
import { formatBytes, formatCompact, pluralize } from "../lib/format";
import { usePageTitle } from "../lib/hooks";
import { getImageUrl, invalidateAppImages, listAppImages } from "../lib/useAppImages";
import { IMAGE_TYPES, LIMITS, PUBLISH_STEPS } from "../features/developer/steps";
import "../features/developer/developer.css";

const REPO_URL = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))\/([A-Za-z0-9._-]{1,100}?)(?:\.git)?\/?$/i;
function normalizeRepo(value) {
  const match = value.trim().match(REPO_URL);
  if (!match || match[2] === "." || match[2] === "..") return null;
  return { url: `https://github.com/${match[1]}/${match[2]}` };
}

const FIELDS = ["name", "categoryId", "summary", "description", "sourceUrl", "website"];
const STEP_INTRO = {
  source:
    "Paste your app's GitHub repository. hommer reads its store listing (name, description, icon, screenshots), stars and latest release, so you don't have to type them. Get opens the repository's latest release.",
  details: "Filled in from GitHub where it could be. This is what people see on your app's page; change anything.",
  media:
    "Imported from your repository's store listing when it has one. Remove any image or add your own; both are optional, and without an icon the store shows a letter tile.",
  review: "Check everything once more. You can go back to any step before you submit.",
};

export default function Publish() {
  const { id } = useParams();
  const [round, setRound] = useState(0);
  return <PublishWizard key={`${id || "new"}:${round}`} id={id} onAnother={() => setRound((n) => n + 1)} />;
}

function PublishWizard({ id, onAnother }) {
  const isEditing = Boolean(id);
  usePageTitle(isEditing ? "Edit app" : "Publish an app");
  const navigate = useNavigate();
  const toast = useToast();
  const { user, isAdmin } = useAuth();
  const { categories, categoriesById, loading: categoriesLoading } = useCatalog();
  const [form, setForm] = useState(() => Object.fromEntries(FIELDS.map((k) => [k, ""])));
  const [imported, setImported] = useState({ icon: null, screenshots: [] });
  const [lookup, setLookup] = useState({ loading: false, preview: null, notice: "" });
  const importedFor = useRef(null);
  const [icon, setIcon] = useState(null);
  const [shots, setShots] = useState([]);
  const [existing, setExisting] = useState(null);
  const [removedIds, setRemovedIds] = useState([]);
  const [removeIcon, setRemoveIcon] = useState(false);
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(isEditing ? 3 : 0);
  const [errors, setErrors] = useState({});
  const [mediaError, setMediaError] = useState("");
  const [load, setLoad] = useState({ loading: isEditing, error: null, forbidden: false });
  const [progress, setProgress] = useState(null);
  const [submitError, setSubmitError] = useState("");
  const [published, setPublished] = useState(null);
  const [leaveTo, setLeaveTo] = useState(null);
  const savedId = useRef(id || null);
  const doneTasks = useRef(new Set());
  const objectUrls = useRef([]);
  const keySeq = useRef(0);
  const formRef = useRef(null);
  const headingRef = useRef(null);
  const firstRender = useRef(true);
  useEffect(() => () => objectUrls.current.forEach((url) => URL.revokeObjectURL(url)), []);
  useEffect(() => {
    if (!isEditing) return undefined;
    let alive = true;
    Promise.all([appsApi.getById(id), listAppImages(id)]).then(
      ([app, images]) => {
        if (!alive) return;
        if (app.applicationURL === "external" || (app.userId !== user?.id && !isAdmin)) return setLoad({ loading: false, error: null, forbidden: app });
        const list = (Array.isArray(images) ? images : []).map((image) => ({ id: image.id, url: null }));
        setForm(Object.fromEntries(FIELDS.map((k) => [k, app[k] || ""])));
        setExisting({ app, images: list });
        setLoad({ loading: false, error: null, forbidden: false });
        list.forEach((image) =>
          getImageUrl(id, image.id).then(
            (url) => alive && setExisting((prev) => ({ ...prev, images: prev.images.map((item) => (item.id === image.id ? { ...item, url } : item)) })),
            () => {}
          )
        );
      },
      (error) => alive && setLoad({ loading: false, error, forbidden: false })
    );
    return () => { alive = false; };
  }, [id, isEditing, user?.id, isAdmin]);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus({ preventScroll: true });
    if ((formRef.current?.getBoundingClientRect().top ?? 0) < 0) formRef.current.scrollIntoView({ block: "start" });
  }, [step]);
  const iconImageId = existing?.app.iconImageId || null;
  const keptIcon = iconImageId && !removeIcon ? iconImageId : null;
  const keptShots = existing ? existing.images.filter((img) => img.id !== iconImageId && !removedIds.includes(img.id)) : [];
  const allShots = [
    ...keptShots.map((s, i) => ({
      key: s.id, url: s.url, alt: `Current screenshot ${i + 1}`, label: `Remove current screenshot ${i + 1}`,
      remove: () => setRemovedIds((prev) => [...prev, s.id]),
    })),
    ...imported.screenshots.map((url, i) => ({
      key: url, url, alt: `Screenshot ${i + 1} from GitHub`, badge: "GitHub", label: `Remove GitHub screenshot ${i + 1}`,
      remove: () => setImported((prev) => ({ ...prev, screenshots: prev.screenshots.filter((u) => u !== url) })),
    })),
    ...shots.map((shot, i) => ({
      ...shot, alt: `New screenshot ${i + 1}: ${shot.file.name}`, badge: isEditing && "New", label: `Remove ${shot.file.name}`,
      remove: () => setShots((prev) => prev.filter((s) => s.key !== shot.key)),
    })),
  ];
  const shotCount = allShots.length;
  const importIcon = !icon && imported.icon ? imported.icon : null;
  const newIcon = icon?.url || importIcon;
  const category = categoriesById.get(form.categoryId);
  const legacyApk = Boolean(existing && !["external", "github"].includes(existing.app.applicationURL));
  const repo = normalizeRepo(form.sourceUrl);
  const dirty =
    !published &&
    (icon || shots.length || imported.icon || imported.screenshots.length || removedIds.length || removeIcon ||
      (existing
        ? FIELDS.some((k) => form[k] !== (k === "categoryId" ? existing.app[k] : existing.app[k] || ""))
        : form.name || form.description || form.sourceUrl));
  // shortcut: covers <a> clicks only, not browser Back or navigate() calls (BrowserRouter has no useBlocker);
  // move to a data router to block those too.
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const onClick = (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest?.("a[href]");
      if (!link || link.target === "_blank" || link.hasAttribute("download") || link.origin !== window.location.origin) return;
      if (link.pathname === window.location.pathname && link.search === window.location.search) return;
      event.preventDefault();
      event.stopPropagation();
      setLeaveTo(link.pathname + link.search + link.hash);
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);
  function validateDetails() {
    const e = {};
    const name = form.name.trim();
    const description = form.description.trim();
    if (!name) e.name = "Give your app a name.";
    else if (name.length > LIMITS.name) e.name = `Keep the name under ${LIMITS.name} characters.`;
    if (!form.categoryId) e.categoryId = "Choose the category people will find your app in.";
    if (form.summary.trim().length > LIMITS.summary) e.summary = `Keep the summary under ${LIMITS.summary} characters.`;
    if (description.length < LIMITS.descriptionMin) e.description = `Describe your app in at least ${LIMITS.descriptionMin} characters.`;
    else if (description.length > LIMITS.description) e.description = `Keep the description under ${LIMITS.description} characters.`;
    return e;
  }
  function validateSource() {
    const e = {};
    if (form.sourceUrl.trim() ? !repo : !legacyApk) e.sourceUrl = "Enter your GitHub repository link, like https://github.com/owner/repo.";
    if (form.website.trim() && !/^https?:\/\/[^\s.]+\.[^\s]+$/i.test(form.website.trim()))
      e.website = "Enter a full link starting with https://, or leave it empty.";
    return e;
  }
  const validators = [validateSource, validateDetails, () => ({}), () => ({})];
  const isValid = (i) => Object.keys(validators[i]()).length === 0;
  function showErrors(at, found) {
    setErrors(found);
    setStep(at);
    requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid="true"]')?.focus());
  }
  async function importFromGithub(thenGoTo) {
    if (!repo) return showErrors(0, validateSource());
    setLookup((l) => ({ ...l, loading: true, notice: "" }));
    try {
      const p = await githubApi.preview(repo.url);
      importedFor.current = repo.url;
      setForm((f) => ({
        ...f,
        name: f.name || p.name || "",
        summary: f.summary || p.summary || "",
        description: f.description || p.description || "",
        website: f.website || p.website || "",
      }));
      const room = Math.max(0, LIMITS.screenshots - keptShots.length - shots.length);
      setImported({ icon: p.icon, screenshots: (p.screenshots || []).slice(0, room) });
      setLookup({ loading: false, preview: p, notice: "" });
    } catch (err) {
      if (err?.response?.status === 404 || err?.response?.status === 400) {
        setLookup({ loading: false, preview: null, notice: "" });
        return showErrors(0, { sourceUrl: errorMessage(err) });
      }
      importedFor.current = repo.url;
      setLookup({ loading: false, preview: null, notice: errorMessage(err) });
    }
    if (thenGoTo != null) advance(thenGoTo);
  }
  function goTo(target) {
    if (step === 0 && target > 0 && repo && importedFor.current !== repo.url && !lookup.loading) {
      const found = validators[0]();
      return Object.keys(found).length ? showErrors(0, found) : importFromGithub(target);
    }
    advance(target);
  }
  function advance(target) {
    for (let i = step; i < target; i += 1) {
      const found = validators[i]();
      if (Object.keys(found).length) return showErrors(i, found);
    }
    setErrors({});
    setStep(target);
    setReached((r) => Math.max(r, target));
  }
  function preview(file) {
    const url = URL.createObjectURL(file);
    objectUrls.current.push(url);
    return url;
  }
  function imageProblem(file) {
    if (!IMAGE_TYPES.includes(file.type)) return `${file.name} isn't a PNG, JPG or WebP image.`;
    if (file.size > LIMITS.imageBytes) return `${file.name} is ${formatBytes(file.size)}; images can be up to 5 MB.`;
    return null;
  }
  function pickIcon(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const problem = imageProblem(file);
    setMediaError(problem || "");
    if (!problem) {
      setIcon({ file, url: preview(file) });
      doneTasks.current.delete("icon");
    }
  }
  function addShots(event) {
    const files = [...(event.target.files || [])];
    event.target.value = "";
    const problems = files.map(imageProblem).filter(Boolean);
    const ok = files.filter((file) => !imageProblem(file));
    const accepted = ok.slice(0, Math.max(LIMITS.screenshots - shotCount, 0));
    if (ok.length > accepted.length) problems.push(`${pluralize(ok.length - accepted.length, "screenshot")} left out: the limit is ${LIMITS.screenshots}.`);
    setMediaError(problems.join(" "));
    setShots((prev) => [...prev, ...accepted.map((file) => ({ key: `shot-${(keySeq.current += 1)}`, file, url: preview(file) }))]);
  }
  async function handleSubmit() {
    const bad = validators.findIndex((validate) => Object.keys(validate()).length);
    if (bad !== -1) return showErrors(bad, validators[bad]());
    const done = doneTasks.current;
    const appId = () => savedId.current;
    const tasks = [
      {
        key: "app",
        label: savedId.current ? "Saving details" : "Creating your listing",
        run: async () => {
          const data = new FormData();
          if (savedId.current) data.append("id", savedId.current);
          data.append("name", form.name.trim());
          data.append("categoryId", form.categoryId);
          data.append("description", form.description.trim());
          if (repo) data.append("sourceUrl", repo.url);
          data.append("website", form.website.trim());
          data.append("summary", form.summary.trim());
          const sendImports = repo && !done.has("imports");
          if (sendImports) {
            if (importIcon) data.append("importIcon", importIcon);
            imported.screenshots.forEach((url) => data.append("importScreenshots", url));
          }
          const saved = savedId.current ? await appsApi.update(data) : await appsApi.create(data);
          savedId.current = saved?.id || savedId.current;
          if (sendImports) done.add("imports");
        },
      },
    ];
    if (icon && !done.has("icon")) tasks.push({ key: "icon", label: "Uploading the icon", run: () => imagesApi.upload(appId(), icon.file, { isIcon: true }) });
    if (iconImageId && (icon || importIcon || removeIcon))
      tasks.push({ key: `rm:${iconImageId}`, label: "Removing the old icon", run: () => imagesApi.remove(appId(), iconImageId) });
    shots.forEach((shot, i) =>
      tasks.push({ key: shot.key, label: `Uploading screenshot ${i + 1} of ${shots.length}`, run: () => imagesApi.upload(appId(), shot.file) })
    );
    removedIds.forEach((imageId) => tasks.push({ key: `rm:${imageId}`, label: "Removing screenshots", run: () => imagesApi.remove(appId(), imageId) }));
    const todo = tasks.filter((task) => task.key === "app" || !done.has(task.key));
    setSubmitError("");
    let failed = null;
    for (let i = 0; i < todo.length; i += 1) {
      setProgress({ done: i, total: todo.length, label: todo[i].label });
      try {
        await todo[i].run();
        if (todo[i].key !== "app") done.add(todo[i].key);
      } catch (err) {
        failed = { task: todo[i], message: errorMessage(err) };
        break;
      }
    }
    if (savedId.current) {
      invalidateAppImages(savedId.current);
      invalidateCatalog();
    }
    if (failed) {
      setProgress(null);
      return setSubmitError(
        failed.task.key === "app"
          ? failed.message
          : `${failed.task.label} failed: ${failed.message}. Your listing ${isEditing ? "details were" : "was"} saved; submit again to retry the rest.`
      );
    }
    setProgress({ done: todo.length, total: todo.length, label: "Done" });
    if (!isEditing) return setPublished({ id: savedId.current, name: form.name.trim(), iconUrl: newIcon || null });
    toast("Changes saved", { tone: "success" });
    navigate(`/apps/${id}`);
  }
  if (published) return <PublishedView app={published} onAnother={onAnother} />;
  const cancelTo = isEditing ? `/apps/${id}` : "/developer";
  const page = (body) => (
    <div className="container page dev-publish">
      <PageHeader
        eyebrow="Developer console"
        title={isEditing ? `Edit ${existing?.app.name || load.forbidden?.name || "app"}` : "Publish an app"}
        subtitle={isEditing ? "Changes go live as soon as you save them." : "Four short steps. Your app is in the store the moment you submit it."}
        actions={<Button variant="ghost" icon={X} to={cancelTo} className="dev-publish__cancel">Cancel</Button>}
      />
      {body}
    </div>
  );
  if (load.loading)
    return page(
      <LoadingRegion label="Loading app" className="dev-wizard">
        <div className="dev-wizard__aside"><Skeleton height={220} radius="lg" /></div>
        <div className="card dev-panel">
          <Skeleton width="30%" height={14} />
          <Skeleton width="55%" height={28} />
          <Skeleton height={44} radius="md" />
          <Skeleton height={44} radius="md" />
          <Skeleton height={180} radius="md" />
        </div>
      </LoadingRegion>
    );
  if (load.error)
    return page(
      load.error.response?.status === 404 ? (
        <EmptyState icon={SearchX} title="This app doesn't exist" action={<Button to="/developer">Go to your apps</Button>}>It may have been deleted.</EmptyState>
      ) : (
        <ErrorState title="Couldn't load this app" error={load.error} onRetry={() => navigate(0)} />
      )
    );
  const app = load.forbidden;
  if (app)
    return page(
      <EmptyState icon={Lock} title="You can't edit this app" action={<Button to={`/apps/${id}`}>Back to {app.name}</Button>}>
        {app.applicationURL === "external"
          ? `Catalog listings come from the project's own repository, so ${app.name} can't be changed in hommer.`
          : `Only the developer who published ${app.name} can change its listing.`}
      </EmptyState>
    );
  const current = PUBLISH_STEPS[step];
  const submitting = Boolean(progress);
  const last = step === PUBLISH_STEPS.length - 1;
  const setField = (key) => (event) => {
    setForm((f) => ({ ...f, [key]: event.target.value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const previewProps = { form, category, iconUrl: newIcon, keptIcon, appId: id, shots: allShots };
  const iconBtn = (icon, onClick, label) => <Button size="sm" variant="ghost" icon={icon} onClick={onClick}>{label}</Button>;
  const urlInput = (key, placeholder) => (
    <input className="input" type="url" inputMode="url" value={form[key]} onChange={setField(key)} placeholder={placeholder} autoComplete="off" spellCheck={false} />
  );
  return page(
    <>
      <div className="dev-wizard">
        <aside className="dev-wizard__aside">
          <nav aria-label="Publish steps">
            <ol className="dev-steps" role="list">
              {PUBLISH_STEPS.map((s, i) => {
                const state = i === step ? "is-current" : i <= reached ? (isValid(i) ? "is-done" : "is-error") : "";
                return (
                  <li key={s.id} className="dev-steps__item">
                    <button type="button" className={`dev-step ${state}`} onClick={() => goTo(i)} disabled={submitting}
                      aria-current={i === step ? "step" : undefined}>
                      <span className="dev-step__dot" aria-hidden="true">{state === "is-done" ? <Check size={15} strokeWidth={2.6} /> : i + 1}</span>
                      <span className="dev-step__text">
                        <span className="dev-step__title">{s.title}</span>
                        <span className="dev-step__hint">{s.text}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
          <div className="dev-aside-preview">
            <p className="eyebrow">Live preview</p>
            <ListingPreview {...previewProps} compact />
          </div>
        </aside>
        <form
          ref={formRef}
          className="card dev-panel"
          noValidate
          aria-labelledby="dev-step-title"
          onSubmit={(event) => {
            event.preventDefault();
            if (last) handleSubmit();
            else goTo(step + 1);
          }}
        >
          <div className="dev-panel__head">
            <p className="eyebrow">Step {step + 1} of {PUBLISH_STEPS.length}</p>
            <h2 id="dev-step-title" ref={headingRef} tabIndex={-1} className="dev-panel__title">{current.title}</h2>
            <p className="dev-panel__intro">{STEP_INTRO[current.id]}</p>
          </div>
          {current.id === "details" ? (
            <div className="dev-fields">
              <Field label="App name" error={errors.name} trailing={<Counter value={form.name.length} max={LIMITS.name} />}>
                <input className="input" value={form.name} maxLength={LIMITS.name} onChange={setField("name")} placeholder="e.g. Pocket Planner" autoComplete="off" />
              </Field>
              <Field label="Short summary" optional error={errors.summary} hint="One line under your app's name."
                trailing={<Counter value={form.summary.length} max={LIMITS.summary} />}>
                <input className="input" value={form.summary} maxLength={LIMITS.summary} onChange={setField("summary")}
                  placeholder="e.g. Plan your week in two minutes" autoComplete="off" />
              </Field>
              <Field label="Category" error={errors.categoryId}>
                <select className={`select ${form.categoryId ? "" : "is-placeholder"}`} value={form.categoryId} onChange={setField("categoryId")}
                  disabled={categoriesLoading}>
                  <option value="" disabled>{categoriesLoading ? "Loading categories…" : "Choose a category"}</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
              <Field label="Description" error={errors.description}
                hint="Plain text. Leave a blank line between paragraphs; start a line with “• ” for a bullet point."
                trailing={<Counter value={form.description.length} max={LIMITS.description} />}>
                <textarea className="textarea dev-textarea" rows={9} value={form.description} maxLength={LIMITS.description} onChange={setField("description")}
                  placeholder="What does your app do, and who is it for?" />
              </Field>
            </div>
          ) : null}
          {current.id === "media" ? (
            <div className="dev-media">
              <div className="dev-media__block">
                <h3 className="dev-subhead">App icon</h3>
                <div className="dev-iconpick">
                  <label className="dev-drop dev-drop--icon">
                    <input type="file" accept={IMAGE_TYPES.join(",")} onChange={pickIcon} aria-label="Choose an app icon" aria-describedby="dev-icon-hint" />
                    {newIcon || keptIcon ? (
                      <AppIcon app={{ id, name: form.name || "App", iconImageId: newIcon ? null : keptIcon }} src={newIcon} size={112} alt="" />
                    ) : (
                      <span className="dev-drop__empty"><ImagePlus size={26} aria-hidden="true" /><span>Add icon</span></span>
                    )}
                  </label>
                  <div className="dev-iconpick__side">
                    {importIcon ? <p className="dev-from-github">From your GitHub store listing</p> : null}
                    <p id="dev-icon-hint" className="dev-iconpick__hint">Square PNG, JPG or WebP, up to 5 MB. 512 × 512 pixels looks sharp everywhere.</p>
                    <div className="cluster">
                      {icon
                        ? iconBtn(X, () => setIcon(null), imported.icon ? "Use the GitHub icon" : keptIcon ? "Keep the current icon" : "Remove")
                        : importIcon
                          ? iconBtn(X, () => setImported((i) => ({ ...i, icon: null })), keptIcon ? "Keep the current icon" : "Remove GitHub icon")
                          : keptIcon
                            ? iconBtn(Trash2, () => setRemoveIcon(true), "Remove icon")
                            : null}
                      {removeIcon && !icon ? iconBtn(RotateCcw, () => setRemoveIcon(false), "Undo remove") : null}
                    </div>
                  </div>
                </div>
              </div>
              <div className="dev-media__block">
                <div className="dev-subhead-row">
                  <h3 className="dev-subhead">Screenshots</h3>
                  <span className="subtle tabular">{shotCount} of {LIMITS.screenshots}</span>
                </div>
                <ul className="dev-shots" role="list">
                  {allShots.map((shot) => (
                    <li key={shot.key} className="dev-shot">
                      <PhoneScreenshot src={shot.url} alt={shot.alt} width={120} />
                      {shot.badge ? <span className="dev-shot__badge">{shot.badge}</span> : null}
                      <IconButton icon={X} size="sm" variant="secondary" className="dev-shot__remove" label={shot.label} onClick={shot.remove} />
                    </li>
                  ))}
                  {shotCount < LIMITS.screenshots ? (
                    <li className="dev-shot">
                      <label className="dev-drop dev-drop--shot">
                        <input type="file" accept={IMAGE_TYPES.join(",")} multiple onChange={addShots} aria-label="Add screenshots" />
                        <span className="dev-drop__empty"><Plus size={24} aria-hidden="true" /><span>Add screenshots</span></span>
                      </label>
                    </li>
                  ) : null}
                </ul>
                <p className="dev-help">Portrait phone screenshots (about 9:16) work best. Up to {LIMITS.screenshots}, 5 MB each.</p>
                {removedIds.length ? (
                  <p className="dev-help">
                    {pluralize(removedIds.length, "screenshot")} will be removed when you save.{" "}
                    <button type="button" className="link dev-linkbtn" onClick={() => setRemovedIds([])}>Undo</button>
                  </p>
                ) : null}
              </div>
              {mediaError ? <p className="form-error" role="alert">{mediaError}</p> : null}
            </div>
          ) : null}
          {current.id === "source" ? (
            <div className="dev-fields">
              <Field
                label="GitHub repository"
                optional={legacyApk}
                error={errors.sourceUrl}
                hint={
                  repo
                    ? `Get will open ${repo.url}/releases/latest`
                    : legacyApk
                      ? "Leave empty to keep serving the APK you uploaded before, or add your repo to switch to GitHub releases."
                      : "The public repository your releases are published in."
                }
              >
                {urlInput("sourceUrl", "https://github.com/owner/repo")}
              </Field>
              <div className="dev-import">
                <Button icon={DownloadCloud} onClick={() => importFromGithub()} loading={lookup.loading} disabled={!repo || submitting}>
                  {repo && importedFor.current === repo.url ? "Import again" : "Import from GitHub"}
                </Button>
                {lookup.preview && repo && importedFor.current === repo.url ? (
                  <div className="dev-import__result" role="status">
                    <p className="dev-import__title"><Check size={16} aria-hidden="true" /> Found {lookup.preview.name}</p>
                    <p className="dev-import__facts subtle">
                      {[
                        lookup.preview.githubStars != null && (
                          <span key="stars"><Star size={13} aria-hidden="true" /> {formatCompact(lookup.preview.githubStars)} stars</span>
                        ),
                        lookup.preview.version && <span key="v">{lookup.preview.version}</span>,
                        lookup.preview.license && <span key="l">{lookup.preview.license}</span>,
                        <span key="m">
                          {lookup.preview.hasStoreListing
                            ? `icon + ${pluralize(lookup.preview.screenshots.length, "screenshot")} from your store listing`
                            : "no store listing in the repo: add an icon and screenshots in step 3"}
                        </span>,
                      ].filter(Boolean)}
                    </p>
                  </div>
                ) : null}
                {lookup.notice ? <p className="dev-help" role="status">{lookup.notice}</p> : null}
              </div>
              <Field label="Website" optional error={errors.website} hint="Your project's homepage, if it has one.">
                {urlInput("website", "https://example.org")}
              </Field>
              <p className="dev-note">
                <Info size={16} aria-hidden="true" />
                hommer doesn't host your app: people download it from your GitHub releases, so make sure the repository is public and has a release with an APK.
              </p>
            </div>
          ) : null}
          {current.id === "review" ? (
            <div className="dev-review">
              <ListingPreview {...previewProps} />
              <dl className="dev-summary">
                <SummaryRow label="Details" onEdit={() => goTo(1)} disabled={submitting}>
                  {form.name.trim()} · {category?.name || "No category"} ·{" "}
                  <span className="tabular">{pluralize(form.description.trim().length, "character")}</span> of description
                </SummaryRow>
                <SummaryRow label="Icon" onEdit={() => goTo(2)} disabled={submitting} warn={!newIcon && !keptIcon}>
                  {icon
                    ? `New icon: ${icon.file.name}`
                    : importIcon
                      ? "From your GitHub store listing"
                      : keptIcon
                        ? "Current icon"
                        : removeIcon
                          ? "The current icon will be removed; the store shows a letter tile instead"
                          : "No icon; the store shows a letter tile instead"}
                </SummaryRow>
                <SummaryRow label="Screenshots" onEdit={() => goTo(2)} disabled={submitting} warn={shotCount === 0}>
                  {shotCount === 0 && !removedIds.length
                    ? "None"
                    : [
                        keptShots.length && `${keptShots.length} current`,
                        imported.screenshots.length && `${imported.screenshots.length} from GitHub`,
                        shots.length && `${shots.length} new`,
                        removedIds.length && `${removedIds.length} to remove`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                </SummaryRow>
                <SummaryRow label="Source" onEdit={() => goTo(0)} disabled={submitting}>
                  {repo ? (
                    <>
                      {repo.url.replace("https://", "")} · Get opens its latest release
                      {form.website.trim() ? ` · website ${form.website.trim().replace(/^https?:\/\//, "")}` : ""}
                    </>
                  ) : (
                    "Keeping the APK uploaded before"
                  )}
                </SummaryRow>
              </dl>
              {progress ? (
                <div className="dev-progress" role="status" aria-live="polite">
                  <div className="dev-progress__row">
                    <span>{progress.label}…</span>
                    <span className="tabular">{Math.round((progress.done / progress.total) * 100)}%</span>
                  </div>
                  <span className="dev-progress__track" aria-hidden="true">
                    <span className="dev-progress__fill" style={{ width: `${Math.max(4, (progress.done / progress.total) * 100)}%` }} />
                  </span>
                </div>
              ) : null}
              {submitError ? <p className="form-error" role="alert">{submitError}</p> : null}
            </div>
          ) : null}
          <div className="dev-panel__foot">
            {step > 0 ? (
              <Button variant="ghost" icon={ArrowLeft} onClick={() => goTo(step - 1)} disabled={submitting}>Back</Button>
            ) : (
              <Button variant="ghost" icon={X} to={cancelTo} className="dev-panel__cancel">Cancel</Button>
            )}
            <Button type="submit" variant="primary" icon={last ? Send : undefined} iconRight={last ? undefined : ArrowRight} loading={submitting}>
              {last ? (submitting ? "Submitting…" : isEditing ? "Save changes" : "Publish app") : "Continue"}
            </Button>
          </div>
        </form>
      </div>
      <ConfirmDialog
        open={Boolean(leaveTo)}
        title={isEditing ? "Discard your changes?" : "Discard this listing?"}
        message={
          isEditing
            ? "Your changes haven't been saved. If you leave now, they'll be lost."
            : "Your app hasn't been published yet. If you leave now, what you've entered will be lost."
        }
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        tone="danger"
        onConfirm={() => navigate(leaveTo)}
        onCancel={() => setLeaveTo(null)}
      />
    </>
  );
}

const Counter = ({ value, max }) => (
  <span className={`dev-counter tabular ${value > max * 0.9 ? "is-near" : ""}`} aria-hidden="true">{value}/{max}</span>
);

function SummaryRow({ label, children, onEdit, disabled, warn = false }) {
  return (
    <div className={`dev-summary__row ${warn ? "is-warn" : ""}`}>
      <dt className="dev-summary__label">{label}</dt>
      <dd className="dev-summary__value">{children}</dd>
      <dd className="dev-summary__edit">
        <Button size="sm" variant="ghost" icon={PenLine} onClick={onEdit} disabled={disabled} aria-label={`Edit ${label.toLowerCase()}`}>Edit</Button>
      </dd>
    </div>
  );
}

function ListingPreview({ form, category, iconUrl, keptIcon, appId, shots, compact = false }) {
  const name = form.name.trim() || "Your app";
  const description = form.description.trim();
  return (
    <div className={`dev-preview ${compact ? "dev-preview--compact" : ""}`}>
      <div className="dev-preview__head">
        <AppIcon app={{ id: appId, name, iconImageId: iconUrl ? null : keptIcon }} src={iconUrl} size={compact ? 48 : 72} />
        <div className="dev-preview__titles">
          <p className="dev-preview__name truncate">{name}</p>
          <p className="dev-preview__cat subtle truncate">{category?.name || "No category yet"}</p>
        </div>
      </div>
      {!compact && shots.length ? (
        <div className="dev-preview__shots">
          {shots.slice(0, 4).map((shot, i) => <PhoneScreenshot key={shot.key} src={shot.url} alt={`Screenshot ${i + 1}`} width={96} />)}
        </div>
      ) : null}
      <p className={`dev-preview__desc ${compact ? "clamp-2" : ""}`}>
        {description
          ? compact
            ? description.replace(/\s+/g, " ")
            : description.slice(0, 420) + (description.length > 420 ? "…" : "")
          : "Your description appears here."}
      </p>
      {compact ? <p className="dev-preview__meta subtle tabular">{pluralize(shots.length, "screenshot")}</p> : null}
    </div>
  );
}

function PublishedView({ app, onAnother }) {
  usePageTitle(`${app.name} is live`);
  const headingRef = useRef(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    headingRef.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div className="container page dev-publish">
      <section className="card dev-success" aria-labelledby="dev-success-title">
        <div className="dev-success__icon">
          <AppIcon app={{ id: app.id, name: app.name }} src={app.iconUrl} size={96} />
          <span className="dev-success__check" aria-hidden="true"><Check size={18} strokeWidth={3} /></span>
        </div>
        <p className="eyebrow">Published</p>
        <h1 id="dev-success-title" ref={headingRef} tabIndex={-1} className="dev-success__title">{app.name} is live on hommer</h1>
        <p className="dev-success__text">Your listing is in the store now. People can find it, open its page and tap Get to download your file.</p>
        <div className="dev-success__actions">
          <Button variant="primary" size="lg" to={`/apps/${app.id}`}>View listing</Button>
          <Button size="lg" to="/developer">Go to your apps</Button>
          <Button size="lg" variant="ghost" icon={Plus} onClick={onAnother}>Publish another</Button>
        </div>
      </section>
    </div>
  );
}
