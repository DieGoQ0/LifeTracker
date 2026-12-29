import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  Vibration,
  View,
} from 'react-native';
import { startRingingTone, stopRingingTone } from '../sounds';
import { THEME } from '../theme';
import { RingingAlarmContext } from '../types';
import { formatTime } from '../utils/dateUtils';
import { generateMathProblem, MATH_LEVEL_META, MathProblem } from '../utils/mathChallenge';
import { BubbleCard } from './BubbleCard';
import { SquishyButton } from './SquishyButton';

interface RingingAlarmModalProps {
  ringing: RingingAlarmContext | null;
  onDismiss: (ctx: RingingAlarmContext) => void;
  onSnooze: (ctx: RingingAlarmContext) => void;
}

export function RingingAlarmModal({
  ringing,
  onDismiss,
  onSnooze,
}: RingingAlarmModalProps) {
  const needsMath = !!(ringing && ringing.mathEnabled);
  const totalProblems = needsMath ? Math.max(1, ringing?.mathCount || 1) : 0;

  const [solvedCount, setSolvedCount] = useState(0);
  const [problem, setProblem] = useState<MathProblem | null>(null);
  const [answerInput, setAnswerInput] = useState('');
  const [feedback, setFeedback] = useState<'none' | 'wrong' | 'right'>('none');

  const bellAnim = useRef(new Animated.Value(0)).current;
  const shakeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!ringing) {
      Vibration.cancel();
      stopRingingTone();
      return;
    }
    setSolvedCount(0);
    setAnswerInput('');
    setFeedback('none');
    if (ringing.mathEnabled) {
      setProblem(generateMathProblem(ringing.mathLevel));
    } else {
      setProblem(null);
    }

    // Sonido del tono con su volumen
    if (ringing.volume > 0) {
      startRingingTone(ringing.toneId, ringing.toneUri, ringing.volume);
    }

    // Vibración: si está activada, siempre fuerte
    if (ringing.vibrationEnabled) {
      try {
        Vibration.vibrate([0, 700, 250, 700, 250], true);
      } catch {
        // ignore if unsupported
      }
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bellAnim, { toValue: 1, duration: 120, useNativeDriver: true }),
        Animated.timing(bellAnim, { toValue: -1, duration: 120, useNativeDriver: true }),
        Animated.timing(bellAnim, { toValue: 1, duration: 120, useNativeDriver: true }),
        Animated.timing(bellAnim, { toValue: 0, duration: 240, useNativeDriver: true }),
      ])
    );
    loop.start();

    return () => {
      loop.stop();
      Vibration.cancel();
      stopRingingTone();
    };
  }, [ringing, bellAnim]);

  if (!ringing) return null;

  const bellRotate = bellAnim.interpolate({
    inputRange: [-1, 1],
    outputRange: ['-18deg', '18deg'],
  });

  const triggerShake = () => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 8, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -6, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start();
  };

  const handleDigit = (d: string) => {
    if (answerInput.length >= 6) return;
    setFeedback('none');
    setAnswerInput((prev) => prev + d);
  };

  const handleCheck = () => {
    if (!problem || !answerInput) return;
    const val = parseInt(answerInput, 10);
    if (val === problem.answer) {
      const nextSolved = solvedCount + 1;
      setFeedback('right');
      setAnswerInput('');
      if (nextSolved >= totalProblems) {
        Vibration.cancel();
        stopRingingTone();
        onDismiss(ringing);
      } else {
        setTimeout(() => {
          setSolvedCount(nextSolved);
          setProblem(generateMathProblem(ringing.mathLevel));
          setFeedback('none');
        }, 260);
      }
    } else {
      setFeedback('wrong');
      setAnswerInput('');
      triggerShake();
    }
  };

  const levelMeta = MATH_LEVEL_META[Math.max(1, Math.min(6, ringing.mathLevel))];

  return (
    <Modal visible={!!ringing} animationType="slide" transparent={false}>
      <View style={styles.container}>
        <View style={styles.topRow}>
          {ringing.isTest && (
            <View style={styles.testBadge}>
              <Text style={styles.testBadgeText}>PRUEBA</Text>
            </View>
          )}
          {ringing.isQuick && (
            <View style={[styles.testBadge, { backgroundColor: THEME.colors.yellowBright }]}>
              <Text style={styles.testBadgeText}>⚡ RÁPIDA</Text>
            </View>
          )}
          {ringing.heavySleeper && (
            <View style={[styles.testBadge, { backgroundColor: THEME.colors.danger }]}>
              <Text style={[styles.testBadgeText, { color: THEME.colors.white }]}>
                🔥 DESPERTAR PESADO
              </Text>
            </View>
          )}
        </View>

        <Animated.View style={[styles.bellBubble, { transform: [{ rotate: bellRotate }] }]}>
          <Text style={{ fontSize: 44 }}>{ringing.isQuick ? '⚡' : '⏰'}</Text>
        </Animated.View>

        <Text style={styles.timeText}>{formatTime(ringing.hour, ringing.minute)}</Text>
        <Text style={styles.labelText}>{ringing.label || 'Alarma'}</Text>

        {ringing.totalSlots > 1 && (
          <View style={styles.groupPill}>
            <Text style={styles.groupPillText}>
              Alarma {ringing.slotIndex + 1} de {ringing.totalSlots}
              {ringing.nextSlotTime ? ` · Siguiente: ${ringing.nextSlotTime}` : ' · Última del grupo'}
            </Text>
          </View>
        )}

        {needsMath && problem ? (
          <Animated.View style={{ width: '100%', transform: [{ translateX: shakeAnim }], marginTop: 16 }}>
            <BubbleCard color={THEME.colors.card} contentStyle={{ alignItems: 'center', paddingVertical: 14 }}>
              <View style={styles.mathHeader}>
                <Text style={styles.mathTitle}>
                  🧮 {solvedCount + 1} / {totalProblems}
                </Text>
                <View style={[styles.diffPill, { backgroundColor: levelMeta.color }]}>
                  <Text style={styles.diffPillText}>{levelMeta.label}</Text>
                </View>
              </View>

              <Text style={styles.questionText}>{problem.question} = ?</Text>

              <View
                style={[
                  styles.answerBox,
                  feedback === 'wrong' && { borderColor: THEME.colors.danger, backgroundColor: THEME.colors.dangerSoft },
                  feedback === 'right' && { borderColor: THEME.colors.tasksDark, backgroundColor: THEME.colors.tasksSoft },
                ]}
              >
                <Text style={styles.answerText}>
                  {answerInput || (feedback === 'wrong' ? 'Incorrecto' : 'Respuesta')}
                </Text>
              </View>

              <View style={styles.keypad}>
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'OK'].map((key) => {
                  const isOk = key === 'OK';
                  const isBack = key === '⌫';
                  return (
                    <TouchableOpacity
                      key={key}
                      activeOpacity={0.75}
                      onPress={() => {
                        if (isOk) handleCheck();
                        else if (isBack) {
                          setFeedback('none');
                          setAnswerInput((p) => p.slice(0, -1));
                        } else handleDigit(key);
                      }}
                      style={[
                        styles.keyBtn,
                        isOk && { backgroundColor: THEME.colors.tasks },
                        isBack && { backgroundColor: THEME.colors.dangerSoft },
                      ]}
                    >
                      <Text style={styles.keyText}>{key}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </BubbleCard>
          </Animated.View>
        ) : (
          <View style={{ width: '100%', marginTop: 28 }}>
            <SquishyButton
              color={THEME.colors.tasks}
              onPress={() => {
                Vibration.cancel();
                stopRingingTone();
                onDismiss(ringing);
              }}
              contentStyle={{ paddingVertical: 18, alignItems: 'center' }}
            >
              <Text style={styles.dismissText}>
                {ringing.totalSlots > 1 ? 'APAGAR SOLO ESTA ALARMA' : 'APAGAR ALARMA'}
              </Text>
            </SquishyButton>
          </View>
        )}

        {!ringing.heavySleeper && !ringing.isQuick && (
          <SquishyButton
            color={THEME.colors.yellowBright}
            onPress={() => {
              Vibration.cancel();
              stopRingingTone();
              onSnooze(ringing);
            }}
            style={{ marginTop: 14, width: '75%' }}
            contentStyle={{ paddingVertical: 12, alignItems: 'center' }}
          >
            <Text style={styles.snoozeText}>Posponer 5 min</Text>
          </SquishyButton>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.alarms,
    paddingHorizontal: 20,
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topRow: { flexDirection: 'row', gap: 8, marginBottom: 14, flexWrap: 'wrap', justifyContent: 'center' },
  testBadge: {
    backgroundColor: THEME.colors.yellowBright,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  testBadgeText: { fontFamily: THEME.fonts.heading, fontSize: 11, color: THEME.colors.ink },
  bellBubble: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: THEME.colors.card,
    borderWidth: 3,
    borderColor: THEME.colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  timeText: { fontFamily: THEME.fonts.display, fontSize: 58, color: THEME.colors.white },
  labelText: { fontFamily: THEME.fonts.heading, fontSize: 20, color: THEME.colors.ink, textAlign: 'center' },
  groupPill: {
    marginTop: 8,
    backgroundColor: THEME.colors.card,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  groupPillText: { fontFamily: THEME.fonts.bodyBold, fontSize: 12, color: THEME.colors.ink },
  mathHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginBottom: 8 },
  mathTitle: { fontFamily: THEME.fonts.heading, fontSize: 15, color: THEME.colors.ink },
  diffPill: {
    borderRadius: 999,
    borderWidth: 2,
    borderColor: THEME.colors.ink,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  diffPillText: { fontFamily: THEME.fonts.bodyBold, fontSize: 11, color: THEME.colors.ink },
  questionText: { fontFamily: THEME.fonts.display, fontSize: 34, color: THEME.colors.ink, marginVertical: 4 },
  answerBox: {
    width: '100%',
    backgroundColor: THEME.colors.white,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    borderRadius: 16,
    paddingVertical: 10,
    alignItems: 'center',
    marginBottom: 12,
  },
  answerText: { fontFamily: THEME.fonts.display, fontSize: 22, color: THEME.colors.ink },
  keypad: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  keyBtn: {
    width: '31%',
    height: 48,
    borderRadius: 16,
    borderWidth: 2.5,
    borderColor: THEME.colors.ink,
    backgroundColor: THEME.colors.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyText: { fontFamily: THEME.fonts.display, fontSize: 20, color: THEME.colors.ink },
  dismissText: { fontFamily: THEME.fonts.display, fontSize: 18, color: THEME.colors.ink },
  snoozeText: { fontFamily: THEME.fonts.heading, fontSize: 15, color: THEME.colors.ink },
});
