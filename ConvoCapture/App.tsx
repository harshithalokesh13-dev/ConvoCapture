import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import { Audio } from 'expo-av';
import { transcribeAudio } from './services/transcribe';
import { generateMOM } from './services/generateMOM';
import { sendEmail } from './services/sendEmail';

type Screen = 'email' | 'record' | 'processing' | 'done';

export default function App() {
  const [screen, setScreen] = useState<Screen>('email');
  const [email, setEmail] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [processingStep, setProcessingStep] = useState('');
  const [transcript, setTranscript] = useState('');
  const [mom, setMom] = useState('');
  const recordingRef = useRef<Audio.Recording | null>(null);

  const requestPermissions = async () => {
    const { status } = await Audio.requestPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Microphone access is required to record conversations.');
      return false;
    }
    return true;
  };

  const startRecording = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
    });

    const { recording } = await Audio.Recording.createAsync(
      Audio.RecordingOptionsPresets.HIGH_QUALITY
    );

    recordingRef.current = recording;
    setIsRecording(true);
  };

  const stopAndProcess = async () => {
    if (!recordingRef.current) return;

    setIsRecording(false);
    setScreen('processing');

    try {
      // Stop recording
      setProcessingStep('Saving recording...');
      await recordingRef.current.stopAndUnloadAsync();
      const uri = recordingRef.current.getURI();
      if (!uri) throw new Error('No audio file found');

      // Transcribe
      setProcessingStep('Transcribing your conversation...');
      const transcriptResult = await transcribeAudio(uri);
      setTranscript(transcriptResult);

      // Generate MOM
      setProcessingStep('Generating summary & report...');
      const momResult = await generateMOM(transcriptResult);
      setMom(momResult);

      // Send email
      setProcessingStep('Sending to your email...');
      await sendEmail(email, transcriptResult, momResult);

      setScreen('done');
    } catch (error: any) {
      Alert.alert('Something went wrong', error.message || 'Please try again.');
      setScreen('record');
    }
  };

  // ─── SCREEN: Email Entry ───────────────────────────────────────
  if (screen === 'email') {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.title}>ConvoCapture</Text>
        <Text style={styles.subtitle}>Record. Transcribe. Summarize.</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter your email address"
          placeholderTextColor="#888"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <TouchableOpacity
          style={[styles.primaryButton, !email && styles.disabledButton]}
          onPress={() => email && setScreen('record')}
        >
          <Text style={styles.primaryButtonText}>Continue →</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  // ─── SCREEN: Recording ────────────────────────────────────────
  if (screen === 'record') {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.title}>ConvoCapture</Text>
        <Text style={styles.emailBadge}>📧 {email}</Text>

        <TouchableOpacity
          style={[styles.recordButton, isRecording && styles.recordingActive]}
          onPress={isRecording ? stopAndProcess : startRecording}
        >
          <Text style={styles.recordIcon}>{isRecording ? '⏹' : '🎙'}</Text>
          <Text style={styles.recordButtonText}>
            {isRecording ? 'Stop & Process' : 'Start Recording'}
          </Text>
        </TouchableOpacity>

        {isRecording && (
          <Text style={styles.recordingHint}>● Recording in progress...</Text>
        )}

        <TouchableOpacity onPress={() => setScreen('email')}>
          <Text style={styles.backLink}>← Change email</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  // ─── SCREEN: Processing ───────────────────────────────────────
  if (screen === 'processing') {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator size="large" color="#6C63FF" />
        <Text style={styles.processingText}>{processingStep}</Text>
        <Text style={styles.processingHint}>This may take a minute...</Text>
      </SafeAreaView>
    );
  }

  // ─── SCREEN: Done ─────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.successIcon}>✅</Text>
      <Text style={styles.title}>All Done!</Text>
      <Text style={styles.subtitle}>Report sent to{'\n'}{email}</Text>

      <ScrollView style={styles.previewBox}>
        <Text style={styles.previewTitle}>Preview — Transcript</Text>
        <Text style={styles.previewText}>{transcript}</Text>
        <Text style={styles.previewTitle}>Preview — Summary</Text>
        <Text style={styles.previewText}>{mom}</Text>
      </ScrollView>

      <TouchableOpacity
        style={styles.primaryButton}
        onPress={() => {
          setScreen('record');
          setTranscript('');
          setMom('');
        }}
      >
        <Text style={styles.primaryButtonText}>Record Another</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f0f',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#888',
    marginBottom: 40,
    textAlign: 'center',
  },
  input: {
    width: '100%',
    backgroundColor: '#1e1e1e',
    color: '#fff',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  primaryButton: {
    backgroundColor: '#6C63FF',
    paddingVertical: 16,
    paddingHorizontal: 48,
    borderRadius: 12,
    marginTop: 8,
  },
  disabledButton: {
    opacity: 0.4,
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  emailBadge: {
    color: '#888',
    fontSize: 14,
    marginBottom: 48,
  },
  recordButton: {
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: '#1e1e1e',
    borderWidth: 3,
    borderColor: '#6C63FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  recordingActive: {
    borderColor: '#ff4444',
    backgroundColor: '#2a1a1a',
  },
  recordIcon: {
    fontSize: 48,
    marginBottom: 8,
  },
  recordButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  recordingHint: {
    color: '#ff4444',
    fontSize: 14,
    marginBottom: 24,
  },
  backLink: {
    color: '#6C63FF',
    fontSize: 14,
    marginTop: 16,
  },
  processingText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
    marginTop: 24,
    textAlign: 'center',
  },
  processingHint: {
    color: '#888',
    fontSize: 14,
    marginTop: 8,
  },
  successIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  previewBox: {
    width: '100%',
    backgroundColor: '#1e1e1e',
    borderRadius: 12,
    padding: 16,
    marginVertical: 24,
    maxHeight: 300,
  },
  previewTitle: {
    color: '#6C63FF',
    fontWeight: 'bold',
    fontSize: 14,
    marginBottom: 8,
    marginTop: 8,
  },
  previewText: {
    color: '#ccc',
    fontSize: 13,
    lineHeight: 20,
  },
});