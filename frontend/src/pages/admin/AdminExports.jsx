import { useEffect, useRef, useState } from "react";
import { Download, FileClock, FileSpreadsheet, FileText, Play } from "lucide-react";
import { adminApi, errorMessage, saveBlobAsFile } from "../../api";
import { Button } from "../../components";
import { useToast } from "../../context/ToastContext";
import { pluralize } from "../../lib/format";
import { usePageTitle } from "../../lib/hooks";
import { RangePicker, rangeLabel } from "../../features/admin/RangePicker";
import { PanelTitles } from "../../features/admin/charts";

const isRunning = (job) => job.status === "queued" || job.status === "processing";
const save = async (file) => {
  const { blob, filename } = await file;
  saveBlobAsFile(blob, filename);
};

function ExportHead({ icon: Icon, id, title, sub }) {
  return (
    <div className="admin-export__head">
      <span className="admin-export__icon" aria-hidden="true"><Icon size={20} /></span>
      <PanelTitles id={id} title={title}><p className="admin-panel__sub">{sub}</p></PanelTitles>
    </div>
  );
}

const ErrorText = ({ text }) => (text ? <p className="form-error" role="alert">{text}</p> : null);

export default function AdminExports() {
  usePageTitle("Admin · Exports");
  const toast = useToast();
  const [range, setRange] = useState({ range: "7d" });
  const [logRange, setLogRange] = useState({ range: "7d" });
  const [jobs, setJobs] = useState([]);
  const [busy, setBusy] = useState(null);
  const [errors, setErrors] = useState({ installs: "", logs: "" });
  const timers = useRef({});
  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);
  async function run(key, errorKey, task) {
    setBusy(key);
    setErrors((e) => ({ ...e, [errorKey]: "" }));
    try {
      await task();
    } catch (err) {
      setErrors((e) => ({ ...e, [errorKey]: errorMessage(err) }));
    } finally {
      setBusy(null);
    }
  }
  const downloadJob = (job) => run(job.jobId, "installs", () => save(adminApi.downloadExportJob(job.jobId)));
  const patchJob = (jobId, patch) => setJobs((current) => current.map((job) => (job.jobId === jobId ? { ...job, ...patch } : job)));
  function poll(jobId) {
    timers.current[jobId] = setTimeout(async () => {
      try {
        const status = await adminApi.getExportJob(jobId);
        patchJob(jobId, status);
        if (isRunning(status)) poll(jobId);
        else if (status.status === "done")
          toast("Your downloads export is ready", { tone: "success", action: { label: "Download", onClick: () => downloadJob({ jobId }) } });
        else if (status.status === "failed") toast(status.error || "The export failed", { tone: "error" });
      } catch (err) {
        patchJob(jobId, { status: "failed", error: errorMessage(err) });
      }
    }, 2000);
  }
  const requestExport = () =>
    run("request", "installs", async () => {
      const data = await adminApi.requestDownloadsExport(range);
      setJobs((current) => [{ jobId: data.jobId, status: "queued", label: rangeLabel(range), requestedAt: new Date() }, ...current]);
      poll(data.jobId);
    });
  return (
    <div className="admin-body">
      <section className="card admin-panel" aria-labelledby="admin-export-installs">
        <ExportHead icon={FileSpreadsheet} id="admin-export-installs" title="Downloads"
          sub="Every get or download made through hommer during the range, as a compressed CSV file." />
        <div className="admin-export__controls">
          <RangePicker value={range} onChange={setRange} label="Downloads export range" />
          <div className="admin-export__actions">
            <Button variant="primary" icon={Play} onClick={requestExport} loading={busy === "request"} disabled={!!busy}>Start export</Button>
            <Button icon={Download} onClick={() => run("sync", "installs", () => save(adminApi.downloadsExportSync(range)))}
              loading={busy === "sync"} disabled={!!busy}>
              Download now
            </Button>
          </div>
        </div>
        <p className="admin-export__hint subtle">
          <strong>Start export</strong> runs in the background, so it suits long ranges; the file appears below when it
          is ready. <strong>Download now</strong> builds the file straight away and is best for short ranges.
        </p>
        <ErrorText text={errors.installs} />
        {jobs.length ? (
          <div className="admin-jobs">
            <h3 className="admin-jobs__title">Background exports this session</h3>
            <ul className="admin-jobs__list" role="list" aria-live="polite">
              {jobs.map((job) => (
                <JobRow key={job.jobId} job={job} busy={busy === job.jobId} disabled={!!busy} onDownload={() => downloadJob(job)} />
              ))}
            </ul>
          </div>
        ) : null}
      </section>
      <section className="card admin-panel" aria-labelledby="admin-export-logs">
        <ExportHead icon={FileText} id="admin-export-logs" title="Activity log" sub="Server log entries during the range, as a CSV file." />
        <div className="admin-export__controls">
          <RangePicker value={logRange} onChange={setLogRange} label="Activity log export range" />
          <div className="admin-export__actions">
            <Button icon={Download} onClick={() => run("logs", "logs", () => save(adminApi.exportLogsCsv(logRange)))}
              loading={busy === "logs"} disabled={!!busy}>
              Download CSV
            </Button>
          </div>
        </div>
        <ErrorText text={errors.logs} />
      </section>
    </div>
  );
}

function JobRow({ job, busy, disabled, onDownload }) {
  const running = isRunning(job);
  const done = job.status === "done";
  const failed = job.status === "failed";
  const status = done
    ? `${pluralize(job.rowCount ?? 0, "row")} · ready`
    : failed ? job.error || "Export failed" : job.status === "processing" ? "Processing…" : "Queued…";
  return (
    <li className={`admin-job ${failed ? "is-failed" : ""}`}>
      <span className="admin-export__icon admin-export__icon--sm" aria-hidden="true">
        {done ? <FileSpreadsheet size={17} /> : <FileClock size={17} />}
      </span>
      <div className="admin-job__body">
        <div className="admin-job__name">
          Downloads · {job.label}
          <span className="subtle admin-job__time">
            {" "}· requested {job.requestedAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
          </span>
        </div>
        <div className={`admin-job__status ${failed ? "is-error" : ""}`}>{status}</div>
        {running || done ? (
          <span className={`admin-job__track ${running ? "is-running" : ""}`} aria-hidden="true"><span className="admin-job__fill" /></span>
        ) : null}
      </div>
      <Button size="sm" icon={Download} onClick={onDownload} disabled={!done || disabled} loading={busy}>Download</Button>
    </li>
  );
}
