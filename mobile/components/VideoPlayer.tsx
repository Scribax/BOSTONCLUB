import React, { useEffect, useRef, memo } from 'react';
import { useVideoPlayer, VideoView } from 'expo-video';
import { ViewStyle } from 'react-native';

interface VideoPlayerProps {
  uri: string;
  style?: ViewStyle;
  paused?: boolean;
}

// In-memory URI cache: remote URL → local file URI (persists for app session)
const uriCache: Record<string, string> = {};
const inFlightDownloads: Record<string, Promise<string>> = {};

function hashString(input: string): string {
  let hash = 5381;
  for (let i = 0; i < input.length; i++) {
    hash = ((hash << 5) + hash + input.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36);
}

async function getCachedUri(remoteUri: string): Promise<string> {
  if (!remoteUri) return remoteUri;
  if (uriCache[remoteUri]) return uriCache[remoteUri];
  if (remoteUri.startsWith('file://')) return remoteUri;
  if (remoteUri in inFlightDownloads) return inFlightDownloads[remoteUri];

  const downloadPromise = (async () => {
    try {
      const { getInfoAsync, makeDirectoryAsync, downloadAsync, moveAsync, deleteAsync, cacheDirectory } =
        await import('expo-file-system/legacy');
      if (!cacheDirectory) return remoteUri;

      const cacheDir = cacheDirectory + 'boston_videos/';
      const rawName = remoteUri.split('/').pop()?.split('?')[0] ?? 'video.mp4';
      const extMatch = rawName.match(/\.[a-zA-Z0-9]+$/);
      const ext = extMatch ? extMatch[0] : '.mp4';
      const localUri = `${cacheDir}${hashString(remoteUri)}${ext}`;
      const tmpUri = `${localUri}.tmp`;

      const dirInfo = await getInfoAsync(cacheDir);
      if (!dirInfo.exists) await makeDirectoryAsync(cacheDir, { intermediates: true });

      const fileInfo = await getInfoAsync(localUri);
      if (fileInfo.exists && (fileInfo as any).size > 0) {
        uriCache[remoteUri] = localUri;
        return localUri;
      }

      // Clean any stale partial temp file before downloading
      const tmpInfo = await getInfoAsync(tmpUri);
      if (tmpInfo.exists) await deleteAsync(tmpUri, { idempotent: true });

      const result = await downloadAsync(remoteUri, tmpUri);
      if (result.status !== 200) {
        await deleteAsync(tmpUri, { idempotent: true });
        return remoteUri;
      }
      const downloadedInfo = await getInfoAsync(tmpUri);
      if (!downloadedInfo.exists || (downloadedInfo as any).size <= 0) {
        await deleteAsync(tmpUri, { idempotent: true });
        return remoteUri;
      }

      await moveAsync({ from: tmpUri, to: localUri });
      uriCache[remoteUri] = localUri;
      return localUri;
    } catch {
      return remoteUri; // Fallback: stream from remote
    } finally {
      delete inFlightDownloads[remoteUri];
    }
  })();

  inFlightDownloads[remoteUri] = downloadPromise;
  return downloadPromise;
}

export const VideoPlayer = memo(({ uri, style, paused = false }: VideoPlayerProps) => {
  const cachedImmediate = uri ? uriCache[uri] : undefined;
  const appliedUriRef = useRef<string | null>(cachedImmediate ?? null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  // Initialize with local cache if available, or null while downloading once (avoids double download)
  const player = useVideoPlayer(
    cachedImmediate ? { uri: cachedImmediate, metadata: { title: '' } } : null,
    (p) => {
      p.loop = true;
      p.muted = true;
      if (cachedImmediate && !pausedRef.current) p.play();
    }
  );

  useEffect(() => {
    if (!uri) return;
    let cancelled = false;
    getCachedUri(uri).then(async (resolved) => {
      if (cancelled || !resolved || resolved === appliedUriRef.current) return;
      appliedUriRef.current = resolved;
      try {
        await player.replaceAsync({ uri: resolved, metadata: { title: '' } });
        if (cancelled) return;
        player.loop = true;
        player.muted = true;
        if (!pausedRef.current) player.play();
      } catch {}
    });
    return () => {
      cancelled = true;
    };
  }, [uri, player]);

  useEffect(() => {
    if (!player || !appliedUriRef.current) return;
    if (paused) {
      player.pause();
    } else {
      player.loop = true;
      player.play();
    }
  }, [paused, player]);

  return (
    <VideoView
      style={style}
      player={player}
      nativeControls={false}
      contentFit="cover"
    />
  );
});
