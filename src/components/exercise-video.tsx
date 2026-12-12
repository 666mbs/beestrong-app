import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { colors, radius } from '@/constants/theme';
import { signedVideoUrl } from '@/lib/supabase';

/** Plays a coach demo video stored in the private bucket via a short-lived signed URL. */
export function ExerciseVideo({ path, label }: { path: string | null; label: string }) {
  const [signed, setSigned] = useState<{ path: string; url: string | null } | null>(null);

  useEffect(() => {
    let active = true;
    if (path) {
      signedVideoUrl(path).then((url) => {
        if (active) setSigned({ path, url });
      });
    }
    return () => {
      active = false;
    };
  }, [path]);

  const loading = Boolean(path) && signed?.path !== path;
  const url = signed?.path === path ? signed.url : null;

  if (!path) return null;
  if (loading || !url) {
    return (
      <View style={{ aspectRatio: 16 / 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceRaised, borderRadius: radius.md }}>
        <ActivityIndicator color={colors.accent} accessibilityLabel={`Loading video for ${label}`} />
      </View>
    );
  }
  return <Player url={url} label={label} />;
}

function Player({ url, label }: { url: string; label: string }) {
  const player = useVideoPlayer(url, (p) => {
    p.loop = true;
    p.muted = true;
  });
  return (
    <VideoView
      player={player}
      nativeControls
      contentFit="contain"
      accessibilityLabel={`Demo video: ${label}`}
      style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: radius.md, backgroundColor: '#000' }}
    />
  );
}
