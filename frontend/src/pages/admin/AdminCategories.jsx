import { useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Tags, Trash2 } from "lucide-react";
import { categoriesApi, errorMessage } from "../../api";
import { Button, CategoryGlyph, ConfirmDialog, EmptyState, ErrorState, Field, IconButton, LoadingRegion, Skeleton } from "../../components";
import { useToast } from "../../context/ToastContext";
import { invalidateCatalog, useCatalog } from "../../lib/catalog";
import { formatDate, pluralize } from "../../lib/format";
import { usePageTitle } from "../../lib/hooks";
import { PanelTitles } from "../../features/admin/charts";

const NAME_MAX = 100;

export default function AdminCategories() {
  usePageTitle("Admin · Categories");
  const toast = useToast();
  const { categories, loading, error, reload } = useCatalog();
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState("");
  const [creating, setCreating] = useState(false);
  const [target, setTarget] = useState(null);
  const [typed, setTyped] = useState("");
  async function handleCreate(event) {
    event.preventDefault();
    const clean = name.trim().replace(/\s+/g, " ");
    if (!clean) return setNameError("Enter a category name.");
    if (clean.length > NAME_MAX) return setNameError(`Keep it under ${NAME_MAX} characters.`);
    if (categories.some((c) => c.name.toLowerCase() === clean.toLowerCase())) return setNameError(`“${clean}” already exists.`);
    setCreating(true);
    setNameError("");
    try {
      await categoriesApi.create(clean);
      await invalidateCatalog();
      setName("");
      toast(`Added “${clean}”`, { tone: "success" });
    } catch (err) {
      setNameError(errorMessage(err));
    } finally {
      setCreating(false);
    }
  }
  const closeDialog = () => {
    setTarget(null);
    setTyped("");
  };
  const mustType = target?.appCount > 0;
  return (
    <div className="admin-body">
      <section className="card admin-panel" aria-labelledby="admin-cat-add">
        <PanelTitles id="admin-cat-add" title="Add a category">
          <p className="admin-panel__sub">New categories appear in Categories, search filters and the publish form right away.</p>
        </PanelTitles>
        <form className="admin-cat-form" onSubmit={handleCreate} noValidate>
          <Field label="Name" error={nameError} className="admin-cat-form__field">
            <input className="input" value={name} maxLength={NAME_MAX} placeholder="e.g. Reading" autoComplete="off"
              onChange={(e) => {
                setName(e.target.value);
                if (nameError) setNameError("");
              }} />
          </Field>
          <Button type="submit" variant="primary" icon={Plus} loading={creating} className="admin-cat-form__btn">Add category</Button>
        </form>
      </section>
      <section className="card admin-panel admin-panel--flush" aria-labelledby="admin-cat-list">
        <PanelTitles id="admin-cat-list" title="All categories" className="admin-panel__pad">
          {!loading && !error ? <p className="admin-panel__sub tabular">{pluralize(categories.length, "category", "categories")}</p> : null}
        </PanelTitles>
        {error ? (
          <ErrorState size="sm" title="Couldn't load categories" error={error} onRetry={reload} />
        ) : loading ? (
          <LoadingRegion label="Loading categories">
            <ul className="admin-catlist" role="list">
              {[0, 1, 2, 3, 4].map((i) => (
                <li key={i} className="admin-catlist__row"><Skeleton width={36} height={36} radius="sm" /><Skeleton width="30%" height={14} /></li>
              ))}
            </ul>
          </LoadingRegion>
        ) : categories.length === 0 ? (
          <EmptyState size="sm" as="h3" icon={Tags} title="No categories yet">Add the first one above.</EmptyState>
        ) : (
          <ul className="admin-catlist" role="list">
            {categories.map((category) => (
              <li key={category.id} className="admin-catlist__row">
                <CategoryGlyph name={category.name} size={36} />
                <div className="admin-catlist__body">
                  <Link to={`/category/${category.id}`} className="admin-catlist__name">{category.name}</Link>
                  <span className="admin-catlist__meta subtle">
                    <span className="tabular">{pluralize(category.appCount, "app")}</span>
                    {formatDate(category.createdAt) ? <span> · added {formatDate(category.createdAt)}</span> : null}
                  </span>
                </div>
                <IconButton icon={Trash2} label={`Delete ${category.name}`} size="sm" className="admin-catlist__delete" onClick={() => setTarget(category)} />
              </li>
            ))}
          </ul>
        )}
      </section>
      <ConfirmDialog
        open={!!target}
        title={target ? `Delete “${target.name}”?` : ""}
        message={
          mustType
            ? `This also permanently deletes the ${pluralize(target.appCount, "app")} in it, with their screenshots and download history. This can't be undone.`
            : "No apps use this category. This can't be undone."
        }
        tone="danger"
        confirmLabel="Delete category"
        confirmDisabled={mustType && typed.trim() !== target?.name}
        onConfirm={async () => {
          await categoriesApi.remove(target.id);
          await invalidateCatalog();
          toast(`Deleted “${target.name}”`, { tone: "success" });
          closeDialog();
        }}
        onCancel={closeDialog}
      >
        {mustType ? (
          <Field label={`Type “${target.name}” to confirm`}>
            <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          </Field>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
