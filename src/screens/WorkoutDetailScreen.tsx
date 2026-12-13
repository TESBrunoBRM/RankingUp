import { useThemePalette, useThemedStyles, type ThemePalette } from '../theme';
import { SafetyNotice } from '../components/SafetyNotice';
import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Alert, ActivityIndicator, Modal, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute, useNavigation, useFocusEffect, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppStackParamList, Workout, WorkoutExercise, Exercise, ExerciseStrengthLevel } from '../types';
import { workoutService } from '../services/workoutService';
import { workoutExerciseService } from '../services/workoutExerciseService';
import { exerciseApi } from '../services/exerciseApi';
import { Button } from '../components/Button';
import { getErrorMessage } from '../utils/errors';
import { rankingUpApiClient } from '../services/rankingUpApiClient';
import { StrengthLevelBadge } from '../components/StrengthLevelBadge';
import { ExerciseMedia } from '../components/ExerciseMedia';
import { ExerciseReference } from '../components/ExerciseReference';
import { prefetchExerciseDemonstrations } from '../services/exerciseMediaPrefetch';

type WorkoutDetailRouteProp = RouteProp<AppStackParamList, 'WorkoutDetail'>;
type WorkoutDetailNavigationProp = NativeStackNavigationProp<AppStackParamList, 'WorkoutDetail'>;

interface EnrichedExercise extends WorkoutExercise {
  exerciseDetails?: Exercise;
  currentStrength?: ExerciseStrengthLevel;
}

export default function WorkoutDetailScreen() {
  const theme = useThemePalette();
  const styles = useThemedStyles(createStyles);
  const route = useRoute<WorkoutDetailRouteProp>();
  const navigation = useNavigation<WorkoutDetailNavigationProp>();
  const { workoutId } = route.params;

  const [workout, setWorkout] = useState<Workout | null>(null);
  const [exercises, setExercises] = useState<EnrichedExercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [reference, setReference] = useState<EnrichedExercise | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const workoutData = await workoutService.getWorkoutById(workoutId);
      setWorkout(workoutData);

      const [workoutExercises, profileData] = await Promise.all([
        workoutExerciseService.getWorkoutExercises(workoutId),
        rankingUpApiClient.getOwnProfile(),
      ]);
      void prefetchExerciseDemonstrations(workoutExercises.map(we => we.exercise_id)).catch(() => undefined);
      
      // Una sola peticion para las fichas de todos los ejercicios de la rutina.
      await exerciseApi.primeExercises(workoutExercises.map((we) => we.exercise_id));

      const enriched = await Promise.all(
        workoutExercises.map(async (we) => {
          try {
            const details = await exerciseApi.getExerciseByName(we.exercise_id);
            const currentStrength = profileData.strengths.find((strength) => strength.exerciseName === we.exercise_id);
            return { ...we, exerciseDetails: details, currentStrength };
          } catch {
            return we; 
          }
        })
      );
      setExercises(enriched);
    } catch {
      Alert.alert('Error', 'No se pudo cargar la rutina.');
    } finally {
      setLoading(false);
    }
  }, [workoutId]);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData])
  );

  const handleRemoveExercise = async (id: string, name: string) => {
    Alert.alert(
      'Remover Ejercicio',
      `¿Deseas quitar ${name}?`,
      [
        { text: 'NO', style: 'cancel' },
        {
          text: 'SÍ, QUITAR',
          style: 'destructive',
          onPress: async () => {
             try {
               setLoading(true);
               await workoutExerciseService.removeExerciseFromWorkout(id);
               await fetchData(); 
             } catch (error: unknown) {
               Alert.alert('Error', getErrorMessage(error, 'No se pudo quitar el ejercicio.'));
               setLoading(false);
             }
          }
        }
      ]
    );
  };

  const renderItem = ({ item }: { item: EnrichedExercise }) => (
    <View style={styles.card}>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Ver demostración de ${item.exercise_id}`} onPress={() => setReference(item)}>
        <ExerciseMedia name={item.exercise_id} gifUrl={item.exerciseDetails?.gifUrl} thumbnailUrl={item.exerciseDetails?.thumbnailUrl} compact style={styles.avatarBox} />
      </TouchableOpacity>
      
      <View style={styles.cardContent}>
        <Text style={styles.exerciseName} numberOfLines={2}>
          {item.exercise_id.toUpperCase()}
        </Text>
        <Text style={styles.muscleText}>
          {item.exerciseDetails?.muscle || 'N/A'}
        </Text>
        <View style={styles.statsContainer}>
          <Text style={styles.statsNumber}>{item.sets}</Text>
          <Text style={styles.statsLabel}> SETS</Text>
          <Text style={styles.statsDivider}> • </Text>
          <Text style={styles.statsNumber}>{item.reps}</Text>
          <Text style={styles.statsLabel}> REPS</Text>
        </View>
        <Text style={styles.restText}>Descanso entre series: {item.rest_seconds ?? 90} s</Text>
        <TouchableOpacity accessibilityRole="button" onPress={() => setReference(item)} style={styles.demonstrationButton}>
          <Text style={styles.demonstrationText}>Ver demostración</Text>
        </TouchableOpacity>
        {item.currentStrength ? <View style={styles.rankRow}><StrengthLevelBadge level={item.currentStrength.level} /></View> : null}
      </View>
      <TouchableOpacity 
        style={styles.deleteButton}
        onPress={() => handleRemoveExercise(item.id, item.exercise_id)}
      >
        <Text style={styles.deleteText}>✕</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>‹ VOLVER</Text>
        </TouchableOpacity>
      </View>

      {loading && !workout ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.accent} />
        </View>
      ) : (
        <>
          <FlatList
            ListHeaderComponent={<><View style={styles.titleContainer}>
              <Text style={styles.title} numberOfLines={2}>{workout?.name}</Text>
              {workout?.description ? <Text style={styles.descriptionText}>{workout.description}</Text> : null}
            </View><SafetyNotice kind="training" /></>}
            data={exercises}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>RUTINA VACÍA</Text>
                <Text style={styles.emptySubtext}>Agrega ejercicios para comenzar.</Text>
              </View>
            }
          />

          <View style={styles.footer}>
            <Button 
              title="INICIAR ENTRENAMIENTO" 
              onPress={() => navigation.navigate('LogWorkout', { workoutId })}
              style={{ marginBottom: 12 }}
            />
            <Button 
              title="AÑADIR EJERCICIO" 
              variant="outline"
              onPress={() => navigation.navigate('AddExercises', { workoutId })}
            />
          </View>
        </>
      )}
      {reference ? <Modal visible animationType="slide" onRequestClose={() => setReference(null)}>
        <SafeAreaView style={styles.container}>
          <View style={styles.header}>
            <TouchableOpacity accessibilityRole="button" onPress={() => setReference(null)} style={styles.backButton}>
              <Text style={styles.backButtonText}>‹ CERRAR DEMOSTRACIÓN</Text>
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.list}>
            <Text style={[styles.exerciseName, { marginBottom: 16 }]}>{reference.exercise_id}</Text>
            <ExerciseReference name={reference.exercise_id} exercise={reference.exerciseDetails ?? exerciseApi.getOfflineExercise(reference.exercise_id) ?? undefined} />
          </ScrollView>
        </SafeAreaView>
      </Modal> : null}
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemePalette) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 10,
  },
  backButton: {
    paddingVertical: 8,
  },
  backButtonText: {
    color: theme.muted,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1,
  },
  titleContainer: {
    paddingBottom: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: '900',
    color: theme.text,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  descriptionText: {
    fontSize: 14,
    color: theme.muted,
    marginTop: 8,
    fontWeight: '500',
  },
  list: {
    padding: 20,
    paddingBottom: 100,
  },
  card: {
    backgroundColor: theme.surface,
    borderRadius: 16,
    flexDirection: 'row',
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: theme.border,
    alignItems: 'center',
  },
  avatarBox: {
    width: 60,
    height: 60,
    borderRadius: 12,
    backgroundColor: theme.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  demonstrationButton: { minHeight: 44, justifyContent: 'center' },
  demonstrationText: { color: theme.accent, fontSize: 13, fontWeight: '700' },
  cardContent: {
    flex: 1,
    marginLeft: 16,
  },
  exerciseName: {
    fontSize: 18,
    fontWeight: '800',
    color: theme.text,
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  muscleText: {
    fontSize: 12,
    color: theme.accent,
    marginBottom: 10,
    textTransform: 'uppercase',
    fontWeight: '700',
    letterSpacing: 1,
  },
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rankRow: { marginTop: 10 },
  restText: { color: theme.muted, fontSize: 12, marginTop: 8 },
  statsNumber: {
    fontSize: 16,
    fontWeight: '900',
    color: theme.text,
  },
  statsLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.muted,
    marginRight: 8,
  },
  statsDivider: {
    color: '#333333',
    fontWeight: '900',
  },
  deleteButton: {
    padding: 12,
    marginLeft: 8,
  },
  deleteText: {
    color: '#FF3B30',
    fontSize: 18,
    fontWeight: '900',
  },
  footer: {
    padding: 24,
    paddingBottom: 32,
    backgroundColor: theme.background,
    borderTopWidth: 1,
    borderTopColor: theme.border,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: theme.text,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 8,
  },
  emptySubtext: {
    color: theme.muted,
    fontSize: 14,
  },
});
