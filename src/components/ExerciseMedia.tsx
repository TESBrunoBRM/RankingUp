import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Modal, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemePalette } from '../theme';
import { appEnv } from '../config/env';
import { exerciseMediaCandidates, type ExerciseMediaCandidate } from '../services/exerciseMediaSources';

type Props = { name: string; gifUrl?: string | null; thumbnailUrl?: string | null; compact?: boolean; style?: StyleProp<ViewStyle>; canExpand?: boolean };
export function ExerciseMedia(props: Props) {
  return <MediaContent key={`${props.name}:${props.gifUrl}:${props.thumbnailUrl}`} {...props} />;
}

function MediaAttempt({ candidate, name, compact, playing, focused, onFailure }: {
  candidate: ExerciseMediaCandidate; name: string; compact?: boolean; playing: boolean; focused: boolean; onFailure: () => void;
}) {
  const theme = useThemePalette();
  const image = useRef<Image>(null);
  const [loaded, setLoaded] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState !== 'background');
  const onFailureRef = useRef(onFailure);
  onFailureRef.current = onFailure;
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => subscription.remove();
  }, []);
  // Slow or unavailable hosts must not leave a spinner forever. Backgrounding
  // the app or leaving the screen pauses this deadline.
  useEffect(() => {
    if (loaded || !focused || !foreground) return;
    const timer = setTimeout(() => onFailureRef.current(), 12000);
    return () => clearTimeout(timer);
  }, [loaded, focused, foreground]);
  const autoplay = !compact && playing && focused && foreground;
  useEffect(() => {
    if (!loaded || candidate.kind !== 'gif' || Platform.OS === 'web') return;
    const action = autoplay ? image.current?.startAnimating() : image.current?.stopAnimating();
    void action?.catch(() => undefined);
  }, [loaded, autoplay, candidate.kind]);
  return <>
    <Image ref={image} source={candidate.source} style={StyleSheet.absoluteFill} contentFit="contain" cachePolicy="disk"
      priority={compact ? 'low' : 'high'} autoplay={autoplay} recyclingKey={candidate.key}
      accessibilityLabel={`${compact ? 'Miniatura' : candidate.kind === 'gif' ? 'Demostración animada' : 'Imagen de referencia'} de ${name}`}
      onLoad={event => {
        if (!compact && candidate.kind === 'gif' && event.source.isAnimated === false && Platform.OS !== 'web') onFailureRef.current();
        else setLoaded(true);
      }} onError={() => onFailureRef.current()} />
    {!loaded ? <View style={styles.loading}>
      <ActivityIndicator color={theme.accent} />
      {!compact ? <Text style={[styles.status, { color: theme.muted }]}>Cargando demostración…</Text> : null}
    </View> : null}
  </>;
}

function MediaContent({ name, gifUrl, thumbnailUrl, compact, style, canExpand = true }: Props) {
  const theme = useThemePalette();
  const focused = useIsFocused();
  const [failed, setFailed] = useState<string[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [paused, setPaused] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const candidates = exerciseMediaCandidates({ name, gifUrl, thumbnailUrl, compact, apiBaseUrl: appEnv.apiProxyUrl });
  const candidate = candidates.find(item => !failed.includes(item.key));
  const hasAnimation = candidates.some(item => item.kind === 'gif');
  const retry = () => { setFailed([]); setAttempt(value => value + 1); };
  return <View style={[styles.box, { backgroundColor: theme.surfaceAlt }, style]}>
    <View style={styles.stage}>
      {candidate ? <MediaAttempt key={`${candidate.key}:${attempt}`} candidate={candidate} name={name} compact={compact}
        focused={focused} playing={!paused && !expanded} onFailure={() => setFailed(current => current.includes(candidate.key) ? current : [...current, candidate.key])} />
        : <View style={styles.empty}>
          <Ionicons name="barbell-outline" size={compact ? 20 : 32} color={theme.muted} />
          {!compact ? <>
            <Text style={[styles.status, { color: theme.text }]}>{hasAnimation ? 'No se pudo cargar la animación. Revisa la conexión y reintenta.' : 'No hay una demostración asociada a este ejercicio.'}</Text>
            {hasAnimation ? <Pressable accessibilityRole="button" onPress={retry} style={styles.control}><Text style={{ color: theme.accent }}>Reintentar GIF</Text></Pressable> : null}
          </> : null}
        </View>}
    </View>
    {!compact && candidate ? <View style={[styles.controls, { backgroundColor: theme.surface }]}>
      {candidate.kind === 'thumbnail' ? <>
        <Text style={[styles.status, { flex: 1, color: theme.muted }]}>{hasAnimation ? 'Imagen fija · la animación no cargó' : 'Imagen de referencia'}</Text>
        {hasAnimation ? <Pressable accessibilityRole="button" style={styles.control} onPress={retry}><Text style={{ color: theme.accent }}>Reintentar GIF</Text></Pressable> : null}
      </> : Platform.OS !== 'web' ? <Pressable accessibilityRole="button" style={styles.control} onPress={() => setPaused(value => !value)}
        accessibilityLabel={`${paused ? 'Reproducir' : 'Pausar'} demostración de ${name}`}>
        <Ionicons name={paused ? 'play' : 'pause'} size={17} color={theme.accent} />
        <Text style={{ color: theme.accent, fontSize: 12 }}>{paused ? 'Reproducir' : 'Pausar'}</Text>
      </Pressable> : <Text style={[styles.status, { color: theme.muted }]}>Demostración animada</Text>}
      {canExpand ? <Pressable accessibilityRole="button" accessibilityLabel={`Ampliar demostración de ${name}`} style={styles.control} onPress={() => setExpanded(true)}>
        <Ionicons name="expand-outline" size={18} color={theme.accent} /><Text style={{ color: theme.accent, fontSize: 12 }}>Ampliar</Text>
      </Pressable> : null}
    </View> : null}
    {!compact && expanded ? <Modal visible animationType="fade" onRequestClose={() => setExpanded(false)}>
      <SafeAreaView style={[styles.fullscreen, { backgroundColor: theme.background }]}>
        <View style={styles.fullscreenHeader}>
          <Text style={[styles.name, { color: theme.text }]}>{name}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar demostración" onPress={() => setExpanded(false)} style={styles.control}>
            <Ionicons name="close" size={26} color={theme.text} />
          </Pressable>
        </View>
        <ExerciseMedia name={name} gifUrl={gifUrl} thumbnailUrl={thumbnailUrl} canExpand={false} style={{ flex: 1, width: '100%' }} />
      </SafeAreaView>
    </Modal> : null}
  </View>;
}
const styles = StyleSheet.create({
  box: { minHeight: 44, alignItems: 'center', overflow: 'hidden', borderRadius: 10 },
  stage: { flex: 1, minHeight: 44, width: '100%', alignItems: 'center', justifyContent: 'center' },
  loading: { alignItems: 'center', justifyContent: 'center', gap: 8 },
  status: { fontSize: 11, lineHeight: 16, textAlign: 'center' },
  empty: { alignItems: 'center', justifyContent: 'center', padding: 6, gap: 8 },
  controls: { width: '100%', minHeight: 44, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
  control: { minHeight: 44, paddingHorizontal: 8, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  fullscreen: { flex: 1, padding: 16 },
  fullscreenHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 12 },
  name: { flex: 1, fontSize: 18, fontWeight: '800' },
});
