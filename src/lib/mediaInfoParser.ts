import {
  createEmptyFilmLogTech,
  createUid,
  type FilmLog,
  type FilmLogTech,
} from '../types/klippio';

type UnknownRecord = Record<string, unknown>;

function isRecord(val: unknown): val is UnknownRecord {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function pickString(track: UnknownRecord | undefined, keys: string[]): string {
  if (!track) return '';
  for (const key of keys) {
    const val = track[key];
    if (typeof val === 'string' && val.trim()) {
      return val.trim();
    }
    if (typeof val === 'number' && Number.isFinite(val)) {
      return String(val);
    }
  }
  return '';
}

function formatDurationSeconds(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  // Already formatted like 01:24 or "1 min 24 s"
  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(trimmed)) return trimmed;
  if (/[a-zA-Z]/.test(trimmed)) return trimmed;

  const num = Number(trimmed);
  if (!Number.isFinite(num) || num <= 0) return trimmed;
  // MediaInfo CLI JSON uses seconds (e.g. "84.320"); older exports occasionally use ms (large integer without decimal)
  const seconds = !trimmed.includes('.') && num > 86400 ? Math.round(num / 1000) : Math.round(num);
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

function formatBytes(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/[a-zA-Z]/.test(trimmed)) return trimmed;
  const bytes = Number(trimmed);
  if (!Number.isFinite(bytes) || bytes <= 0) return trimmed;
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(2)} GB`;
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  const kb = bytes / 1024;
  return `${kb.toFixed(0)} KB`;
}

function formatBitrate(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/[a-zA-Z]/.test(trimmed)) return trimmed;
  const bps = Number(trimmed);
  if (!Number.isFinite(bps) || bps <= 0) return trimmed;
  if (bps >= 1_000_000) return `${(bps / 1_000_000).toFixed(1)} Mb/s`;
  if (bps >= 1_000) return `${Math.round(bps / 1_000)} kb/s`;
  return `${Math.round(bps)} b/s`;
}

function formatFps(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/fps/i.test(trimmed)) return trimmed;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num <= 0) return trimmed;
  const formatted = Number.isInteger(num) ? String(num) : num.toFixed(3).replace(/\.?0+$/, '');
  return `${formatted} fps`;
}

function formatSampleRate(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/hz/i.test(trimmed)) return trimmed;
  const hz = Number(trimmed);
  if (!Number.isFinite(hz) || hz <= 0) return trimmed;
  if (hz >= 1000) return `${(hz / 1000).toFixed(1).replace(/\.0$/, '')} kHz`;
  return `${hz} Hz`;
}

function formatBitDepth(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/bit/i.test(trimmed)) return trimmed;
  return `${trimmed}-bit`;
}

function formatChannels(raw: string, layout: string): string {
  const trimmed = raw.trim();
  if (!trimmed && !layout) return '';
  if (/[a-zA-Z]/.test(trimmed)) return trimmed;
  const count = Number(trimmed);
  if (Number.isFinite(count) && count > 0) {
    const label =
      count === 1 ? 'Mono' : count === 2 ? 'Stereo' : count === 6 ? '5.1' : `${count} ch`;
    const base = count <= 2 ? `${count} ch (${label})` : label;
    return layout ? `${base} · ${layout}` : base;
  }
  return trimmed || layout;
}

function formatAspectRatio(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.includes(':')) return trimmed;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num <= 0) return trimmed;
  if (Math.abs(num - 16 / 9) < 0.02) return '16:9';
  if (Math.abs(num - 9 / 16) < 0.02) return '9:16';
  if (Math.abs(num - 4 / 3) < 0.02) return '4:3';
  if (Math.abs(num - 1.896) < 0.03) return '17:9 (DCI)';
  if (Math.abs(num - 2.39) < 0.04) return '2.39:1';
  return `${num.toFixed(2)}:1`;
}

function extractBasename(pathOrName: string): string {
  const cleaned = pathOrName.trim().replace(/\\/g, '/');
  const parts = cleaned.split('/').filter(Boolean);
  return parts[parts.length - 1] || '';
}

function deriveReadableTitle(filename: string): string {
  return filename
    .replace(/\.[^/.]+$/, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMediaBlocks(parsed: unknown): Array<{ ref: string; tracks: UnknownRecord[] }> {
  const results: Array<{ ref: string; tracks: UnknownRecord[] }> = [];

  const visit = (node: unknown) => {
    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }
    if (!isRecord(node)) return;

    // Standard MediaInfo JSON: { media: { "@ref": "...", track: [...] } }
    if (isRecord(node.media)) {
      const media = node.media;
      const tracks = Array.isArray(media.track)
        ? media.track.filter(isRecord)
        : Array.isArray(media.tracks)
          ? media.tracks.filter(isRecord)
          : [];
      if (tracks.length > 0) {
        const ref = typeof media['@ref'] === 'string' ? media['@ref'] : '';
        results.push({ ref, tracks });
        return;
      }
    }

    // Direct track list: { track: [...] } or { tracks: [...] }
    const directTracks = Array.isArray(node.track)
      ? node.track.filter(isRecord)
      : Array.isArray(node.tracks)
        ? node.tracks.filter(isRecord)
        : [];
    if (directTracks.length > 0) {
      const ref = typeof node['@ref'] === 'string' ? node['@ref'] : '';
      results.push({ ref, tracks: directTracks });
    }
  };

  visit(parsed);
  return results;
}

function buildTechFromTracks(
  general: UnknownRecord | undefined,
  video: UnknownRecord | undefined,
  audio: UnknownRecord | undefined,
): FilmLogTech {
  const tech = createEmptyFilmLogTech();

  // General
  const genFormat = pickString(general, ['Format', 'Format_Commercial', 'InternetMediaType']);
  const genProfile = pickString(general, ['Format_Profile', 'CodecID']);
  tech.format =
    genFormat && genProfile && !genFormat.toLowerCase().includes(genProfile.toLowerCase())
      ? `${genFormat} (${genProfile})`
      : genFormat;
  tech.duration = formatDurationSeconds(
    pickString(general, ['Duration_String3', 'Duration_String', 'Duration']) ||
      pickString(video, ['Duration_String3', 'Duration_String', 'Duration']),
  );
  tech.fileSize = formatBytes(
    pickString(general, ['FileSize_String', 'FileSize', 'StreamSize']),
  );
  tech.overallBitrate = formatBitrate(
    pickString(general, ['OverallBitRate_String', 'OverallBitRate']),
  );
  tech.recordedDate = pickString(general, [
    'Recorded_Date',
    'Encoded_Date',
    'Tagged_Date',
    'File_Modified_Date_Local',
    'File_Modified_Date',
  ]).replace(/^UTC\s+/i, '');

  // Video
  const width = pickString(video, ['Width', 'Sampled_Width', 'Stored_Width']);
  const height = pickString(video, ['Height', 'Sampled_Height', 'Stored_Height']);
  if (width && height) {
    tech.resolution = `${width}×${height}`;
  } else {
    tech.resolution = pickString(video, ['Resolution']);
  }

  tech.fps = formatFps(
    pickString(video, ['FrameRate_String', 'FrameRate', 'FrameRate_Original']),
  );

  const vCodecBase = pickString(video, [
    'Format_Commercial_IfAny',
    'Format_Commercial',
    'Format',
    'CodecID',
  ]);
  const vCodecProfile = pickString(video, ['Format_Profile']);
  tech.videoCodec =
    vCodecBase && vCodecProfile && !vCodecBase.toLowerCase().includes(vCodecProfile.toLowerCase())
      ? `${vCodecBase} (${vCodecProfile})`
      : vCodecBase;

  tech.videoBitrate = formatBitrate(
    pickString(video, ['BitRate_String', 'BitRate', 'BitRate_Nominal']),
  );

  tech.bitDepth = formatBitDepth(pickString(video, ['BitDepth_String', 'BitDepth']));

  const colorParts = [
    pickString(video, ['HDR_Format_Commercial', 'HDR_Format']),
    pickString(video, ['colour_primaries', 'ColorPrimaries']),
    pickString(video, ['transfer_characteristics', 'TransferCharacteristics']),
    pickString(video, ['ChromaSubsampling']),
    pickString(video, ['ColorSpace']),
  ].filter(Boolean);
  // Deduplicate identical entries (e.g. BT.709 primaries + BT.709 transfer)
  const uniqueColorParts: string[] = [];
  for (const part of colorParts) {
    if (!uniqueColorParts.some((u) => u.toLowerCase() === part.toLowerCase())) {
      uniqueColorParts.push(part);
    }
  }
  tech.colorProfile = uniqueColorParts.join(' · ');

  tech.aspectRatio = formatAspectRatio(
    pickString(video, ['DisplayAspectRatio_String', 'DisplayAspectRatio']),
  );

  // Audio
  const aCodecBase = pickString(audio, ['Format_Commercial_IfAny', 'Format', 'CodecID']);
  const aCodecProfile = pickString(audio, ['Format_Profile']);
  tech.audioCodec =
    aCodecBase && aCodecProfile && !aCodecBase.toLowerCase().includes(aCodecProfile.toLowerCase())
      ? `${aCodecBase} (${aCodecProfile})`
      : aCodecBase;

  tech.audioChannels = formatChannels(
    pickString(audio, ['Channels_String', 'Channels', 'Channel_s_']),
    pickString(audio, ['ChannelLayout']),
  );
  tech.sampleRate = formatSampleRate(
    pickString(audio, ['SamplingRate_String', 'SamplingRate']),
  );
  tech.audioBitrate = formatBitrate(pickString(audio, ['BitRate_String', 'BitRate']));
  tech.audioBitDepth = formatBitDepth(pickString(audio, ['BitDepth_String', 'BitDepth']));

  return tech;
}

export interface MediaInfoParseResult {
  logs: FilmLog[];
  errors: string[];
}

export function parseMediaInfoJsonText(
  jsonText: string,
  sourceFileName: string,
  projectId: string,
): MediaInfoParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return {
      logs: [],
      errors: [`"${sourceFileName}" is not valid JSON.`],
    };
  }

  const blocks = extractMediaBlocks(parsed);
  if (blocks.length === 0) {
    return {
      logs: [],
      errors: [`"${sourceFileName}" does not contain a recognized MediaInfo track structure.`],
    };
  }

  const now = new Date().toISOString();
  const fallbackName = sourceFileName.replace(/\.json$/i, '') || 'Imported Clip';
  const logs: FilmLog[] = [];

  for (const block of blocks) {
    const general = block.tracks.find(
      (t) => String(t['@type'] ?? t.type ?? '').toLowerCase() === 'general',
    );
    const video = block.tracks.find(
      (t) => String(t['@type'] ?? t.type ?? '').toLowerCase() === 'video',
    );
    const audio = block.tracks.find(
      (t) => String(t['@type'] ?? t.type ?? '').toLowerCase() === 'audio',
    );

    const filenameFromRef = extractBasename(block.ref);
    const filenameFromGeneral =
      pickString(general, ['FileNameExtension']) ||
      extractBasename(pickString(general, ['CompleteName'])) ||
      (() => {
        const base = pickString(general, ['FileName']);
        const ext = pickString(general, ['FileExtension']);
        return base && ext ? `${base}.${ext}` : base;
      })();

    const filename = filenameFromGeneral || filenameFromRef || fallbackName;
    const title = deriveReadableTitle(filename) || filename;
    const tech = buildTechFromTracks(general, video, audio);
    const dateMatch = tech.recordedDate.match(/\b(\d{4}-\d{2}-\d{2})\b/);
    const clipDate = dateMatch ? dateMatch[1] : '';

    logs.push({
      id: createUid('log'),
      projectId,
      title,
      filename,
      clipDate,
      people: [],
      rating: 'unrated',
      favorite: false,
      notes: '',
      source: 'mediainfo',
      tech,
      createdAt: now,
      updatedAt: now,
    });
  }

  return { logs, errors: [] };
}

export async function parseMediaInfoFiles(
  files: FileList | File[],
  projectId: string,
): Promise<MediaInfoParseResult> {
  const allLogs: FilmLog[] = [];
  const allErrors: string[] = [];
  const list = Array.from(files);

  for (const file of list) {
    try {
      const text = await file.text();
      const { logs, errors } = parseMediaInfoJsonText(text, file.name, projectId);
      allLogs.push(...logs);
      allErrors.push(...errors);
    } catch {
      allErrors.push(`Could not read "${file.name}".`);
    }
  }

  return { logs: allLogs, errors: allErrors };
}
