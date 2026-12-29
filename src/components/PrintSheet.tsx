import {
  LOG_RATING_LABELS,
  formatShortDate,
  type FilmLog,
  type KlippioProject,
  type PdfExportConfig,
} from '../types/klippio';
import { getEffectiveClipDate } from '../lib/logFilterSort';

interface PrintSheetProps {
  project: KlippioProject;
  logs: FilmLog[];
  config: PdfExportConfig;
}

interface SpecRow {
  label: string;
  value: string;
}

function nonEmptySpecs(rows: SpecRow[]): SpecRow[] {
  return rows.filter((row) => row.value.trim().length > 0);
}

export function PrintSheet({ project, logs, config }: PrintSheetProps) {
  const logsById = new Map(logs.map((log) => [log.id, log]));
  const exportLogs = config.selectedLogIds
    .map((id) => logsById.get(id))
    .filter((log): log is FilmLog => log !== undefined);
  const { sections } = config;

  const filledRoles = project.roles.filter((r) => r.role.trim() || r.name.trim());
  const generalProjectSpecs = nonEmptySpecs([
    { label: 'Camera', value: project.generalTech.camera },
    { label: 'Lens', value: project.generalTech.lens },
    { label: 'Picture profile', value: project.generalTech.pictureProfile },
    { label: 'Project settings', value: project.generalTech.projectSettings },
    { label: 'Audio setup', value: project.generalTech.audioSetup },
  ]);

  const hasProjectDetails =
    sections.projectInfo &&
    (project.description.trim().length > 0 ||
      filledRoles.length > 0 ||
      generalProjectSpecs.length > 0 ||
      project.generalTech.notes.trim().length > 0);

  const exportDate = formatShortDate(new Date().toISOString());

  return (
    <div className="print-only text-[#141222] bg-white">
      {/* Document Header */}
      <header className="flex items-start justify-between gap-6 pb-3.5 mb-4 border-b border-[#D4D0E2]">
        <div className="min-w-0">
          <div className="font-brand font-light text-sm tracking-wide text-[#5B4CE0] mb-0.5">
            Klippio
          </div>
          <h1 className="font-headline text-2xl leading-tight text-[#141222]">
            {project.name}
          </h1>
          {sections.projectInfo && project.description.trim() && (
            <p className="text-[11px] text-[#4A4663] mt-1 leading-relaxed max-w-3xl">
              {project.description}
            </p>
          )}
        </div>
        <div className="text-right text-[10px] text-[#4A4663] shrink-0 space-y-0.5 pt-1">
          <div className="font-bold text-[#141222]">
            {exportLogs.length} {exportLogs.length === 1 ? 'film log' : 'film logs'}
          </div>
          <div>Exported {exportDate}</div>
          <div>{config.mode === 'detailed' ? 'Detailed report' : 'Custom selection'}</div>
        </div>
      </header>

      {/* Project Base Information (Crew + General Technical Setup) */}
      {hasProjectDetails && (filledRoles.length > 0 || generalProjectSpecs.length > 0 || project.generalTech.notes.trim().length > 0) && (
        <section className="print-avoid-break pb-4 mb-5 border-b border-[#D4D0E2]">
          <div className="grid grid-cols-12 gap-5">
            {filledRoles.length > 0 && (
              <div className={generalProjectSpecs.length > 0 ? 'col-span-4' : 'col-span-12'}>
                <h2 className="font-headline text-[11px] uppercase tracking-wider text-[#4A4663] mb-1.5">
                  Crew &amp; Roles
                </h2>
                <dl className="space-y-1 text-[10.5px]">
                  {filledRoles.map((r) => (
                    <div key={r.id} className="flex gap-2">
                      <dt className="text-[#5B5675] shrink-0">
                        {r.role.trim() || 'Role'}:
                      </dt>
                      <dd className="text-[#141222] font-normal">
                        {r.name.trim() || '—'}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {(generalProjectSpecs.length > 0 || project.generalTech.notes.trim().length > 0) && (
              <div className={filledRoles.length > 0 ? 'col-span-8' : 'col-span-12'}>
                <h2 className="font-headline text-[11px] uppercase tracking-wider text-[#4A4663] mb-1.5">
                  General Technical Setup
                </h2>
                {generalProjectSpecs.length > 0 && (
                  <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-[10.5px]">
                    {generalProjectSpecs.map((item) => (
                      <div key={item.label} className="flex gap-2">
                        <dt className="text-[#5B5675] shrink-0">{item.label}:</dt>
                        <dd className="text-[#141222]">{item.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {project.generalTech.notes.trim() && (
                  <p className="text-[10.5px] text-[#302C44] mt-1.5 whitespace-pre-wrap leading-relaxed">
                    {project.generalTech.notes}
                  </p>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Film Logs List */}
      <div className="space-y-4">
        {exportLogs.map((log, index) => {
          const displayTitle = log.title.trim() || log.filename.trim() || 'Untitled clip';
          const showFilenameSub =
            log.filename.trim().length > 0 && log.filename.trim() !== displayTitle;

          const generalSpecs = sections.generalTech
            ? nonEmptySpecs([
                { label: 'Format', value: log.tech.format },
                { label: 'Duration', value: log.tech.duration },
                { label: 'File size', value: log.tech.fileSize },
                { label: 'Overall bitrate', value: log.tech.overallBitrate },
                { label: 'Recorded', value: log.tech.recordedDate },
              ])
            : [];

          const videoSpecs = sections.videoTech
            ? nonEmptySpecs([
                { label: 'Resolution', value: log.tech.resolution },
                { label: 'Frame rate', value: log.tech.fps },
                { label: 'Codec', value: log.tech.videoCodec },
                { label: 'Bitrate', value: log.tech.videoBitrate },
                { label: 'Color profile', value: log.tech.colorProfile },
                { label: 'Bit depth', value: log.tech.bitDepth },
                { label: 'Aspect ratio', value: log.tech.aspectRatio },
              ])
            : [];

          const audioSpecs = sections.audioTech
            ? nonEmptySpecs([
                { label: 'Codec', value: log.tech.audioCodec },
                { label: 'Channels', value: log.tech.audioChannels },
                { label: 'Sample rate', value: log.tech.sampleRate },
                { label: 'Bitrate', value: log.tech.audioBitrate },
                { label: 'Bit depth', value: log.tech.audioBitDepth },
              ])
            : [];

          const activeTechColumns = [
            generalSpecs.length > 0 ? { title: 'General', rows: generalSpecs } : null,
            videoSpecs.length > 0 ? { title: 'Video', rows: videoSpecs } : null,
            audioSpecs.length > 0 ? { title: 'Audio', rows: audioSpecs } : null,
          ].filter((col): col is { title: string; rows: SpecRow[] } => col !== null);

          const hasNotes = sections.notes && log.notes.trim().length > 0;

          return (
            <article
              key={log.id}
              className="print-avoid-break pb-3.5 border-b border-[#E3E0EC] last:border-b-0"
            >
              {/* Clip Row Header */}
              <div className="flex items-baseline justify-between gap-4 mb-1.5">
                <div className="flex items-baseline gap-2.5 min-w-0">
                  <span className="text-[10px] text-[#6B6584] tabular-nums shrink-0">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <h3 className="font-headline text-[13px] text-[#141222]">
                    {displayTitle}
                  </h3>
                  {showFilenameSub && (
                    <span className="text-[10.5px] text-[#5B5675] truncate">
                      ({log.filename})
                    </span>
                  )}
                </div>

                {sections.rating && (
                  <div className="flex items-center gap-2 shrink-0 text-[10px]">
                    {log.favorite && (
                      <span className="font-bold text-[#9A402A]">★ Favorite</span>
                    )}
                    <span className="px-2 py-0.5 rounded-full border border-[#B9B4CC] text-[#141222] font-bold">
                      {LOG_RATING_LABELS[log.rating]}
                    </span>
                  </div>
                )}
              </div>

              {/* Date & People */}
              {(getEffectiveClipDate(log) || log.people.length > 0) && (
                <div className="pl-6 mb-1.5 flex flex-wrap items-center gap-x-4 gap-y-0.5 text-[10.5px] text-[#302C44]">
                  {getEffectiveClipDate(log) && (
                    <span>
                      <span className="text-[#5B5675]">Date:</span>{' '}
                      <span className="tabular-nums">{getEffectiveClipDate(log)}</span>
                    </span>
                  )}
                  {log.people.length > 0 && (
                    <span>
                      <span className="text-[#5B5675]">People:</span>{' '}
                      <span>{log.people.join(', ')}</span>
                    </span>
                  )}
                </div>
              )}

              {/* Notes */}
              {hasNotes && (
                <div className="pl-6 mb-2">
                  <div className="text-[11px] text-[#1D1936] whitespace-pre-wrap leading-relaxed">
                    {log.notes}
                  </div>
                </div>
              )}

              {/* Technical Specifications Grid */}
              {activeTechColumns.length > 0 && (
                <div
                  className={`pl-6 grid gap-x-6 gap-y-2 pt-1 ${
                    activeTechColumns.length === 1
                      ? 'grid-cols-1'
                      : activeTechColumns.length === 2
                        ? 'grid-cols-2'
                        : 'grid-cols-3'
                  }`}
                >
                  {activeTechColumns.map((col) => (
                    <div key={col.title}>
                      <div className="font-headline text-[9.5px] uppercase tracking-wider text-[#5B5675] mb-1">
                        {col.title}
                      </div>
                      <dl className="space-y-0.5 text-[10px]">
                        {col.rows.map((spec) => (
                          <div key={spec.label} className="flex justify-between gap-3">
                            <dt className="text-[#5B5675] shrink-0">{spec.label}</dt>
                            <dd className="text-[#141222] text-right">{spec.value}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
