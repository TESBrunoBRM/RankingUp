import React, { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getExerciseRecording } from '../services/exerciseMediaSources';
import { useThemePalette } from '../theme';
import { ExerciseMedia } from './ExerciseMedia';

type Props = {
  name: string;
  gifUrl?: string | null;
  thumbnailUrl?: string | null;
  mediaStyle: StyleProp<ViewStyle>;
};

export function ExerciseDemonstration(props: Props) {
  const recording = getExerciseRecording(props.name);
  if (!recording) {
    const { mediaStyle, ...media } = props;
    return <ExerciseMedia {...media} style={mediaStyle} />;
  }
  return <RecordedDemonstration key={props.name} {...props} recording={recording} />;
}

function RecordedDemonstration({ name, gifUrl, thumbnailUrl, mediaStyle, recording }: Props & {
  recording: NonNullable<ReturnType<typeof getExerciseRecording>>;
}) {
  const theme = useThemePalette();
  const [showDiagram, setShowDiagram] = useState(false);
  const [openError, setOpenError] = useState(false);
  const linkStyle = [styles.link, { color: theme.accent }];
  const open = async (url: string) => {
    setOpenError(false);
    try {
      await Linking.openURL(url);
    } catch {
      setOpenError(true);
    }
  };
  const { author, url, license, licenseUrl, changes, notice } = recording;
  if (license && licenseUrl) {
    return <View style={styles.group}>
      <ExerciseMedia name={name} gifUrl={gifUrl} thumbnailUrl={thumbnailUrl} style={mediaStyle} />
      <Text style={[styles.credit, { color: theme.muted }]}>
        <Text accessibilityRole="link" onPress={() => void open(url)} style={linkStyle}>{author}</Text>
        {' · '}
        <Text accessibilityRole="link" onPress={() => void open(licenseUrl)} style={linkStyle}>{license}</Text>
        {' · '}{changes}
        {notice ? `\n${notice}` : null}
      </Text>
      {openError ? <Text accessibilityRole="alert" style={[styles.credit, { color: theme.muted }]}>No se pudo abrir el enlace. Inténtalo de nuevo.</Text> : null}
    </View>;
  }
  return <View style={styles.group}>
    <Pressable accessibilityRole="link" accessibilityLabel={`Ver video de técnica de ${name} en YouTube`}
      onPress={() => void open(url)} style={[styles.video, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
      <Ionicons name="play-circle-outline" size={30} color={theme.accent} />
      <View style={styles.videoText}>
        <Text style={[styles.videoTitle, { color: theme.text }]}>Ver video de técnica</Text>
        <Text style={[styles.credit, { color: theme.muted }]}>{author} · YouTube</Text>
      </View>
      <Ionicons name="open-outline" size={18} color={theme.muted} />
    </Pressable>
    {openError ? <Text accessibilityRole="alert" style={[styles.credit, { color: theme.muted }]}>No se pudo abrir el video. Revisa la conexión y vuelve a intentarlo.</Text> : null}
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: showDiagram }}
      onPress={() => setShowDiagram(value => !value)} style={styles.diagram}>
      <Text style={[styles.credit, { color: theme.accent }]}>{showDiagram ? 'Ocultar esquema' : 'Ver esquema sin conexión'}</Text>
    </Pressable>
    {showDiagram ? <ExerciseMedia name={name} gifUrl={gifUrl} thumbnailUrl={thumbnailUrl} style={mediaStyle} /> : null}
  </View>;
}

const styles = StyleSheet.create({
  group: { gap: 8, width: '100%' },
  video: { minHeight: 72, borderWidth: 1, borderRadius: 10, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  videoText: { flex: 1, gap: 3 },
  videoTitle: { fontSize: 14, fontWeight: '700' },
  credit: { fontSize: 11, lineHeight: 17 },
  link: { textDecorationLine: 'underline' },
  diagram: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', paddingRight: 12 },
});
