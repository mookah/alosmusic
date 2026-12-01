import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Audio, type AVPlaybackStatus } from "expo-av";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { completePlaySession, startPlaySession } from "./api";
import type { MobileSong } from "./types";

const SAVED_KEY = "alosmusic_mobile_saved_ids";
const RECENT_KEY = "alosmusic_mobile_recent_ids";

type PlayerContextValue = {
  currentTrack: MobileSong | null;
  queue: MobileSong[];
  isPlaying: boolean;
  isBuffering: boolean;
  positionMs: number;
  durationMs: number;
  shuffle: boolean;
  repeat: "off" | "all" | "one";
  savedIds: string[];
  recentIds: string[];
  playTrack: (song: MobileSong, list?: MobileSong[]) => Promise<void>;
  togglePlay: () => Promise<void>;
  nextTrack: () => Promise<void>;
  prevTrack: () => Promise<void>;
  seekTo: (ms: number) => Promise<void>;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  toggleSaved: (songId: string) => void;
};

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer must be used within PlayerProvider");
  return ctx;
}

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const soundRef = useRef<Audio.Sound | null>(null);
  const queueRef = useRef<MobileSong[]>([]);
  const indexRef = useRef(0);
  const repeatRef = useRef<"off" | "all" | "one">("off");
  const shuffleRef = useRef(false);

  // Verified 30s play tracking state
  const sessionRef = useRef<{
    id: string;
    threshold: number;
    listenedSec: number;
    lastPosMs: number;
    counted: boolean;
    songId: string;
  }>({
    id: "",
    threshold: 30,
    listenedSec: 0,
    lastPosMs: 0,
    counted: false,
    songId: "",
  });

  const [currentTrack, setCurrentTrack] = useState<MobileSong | null>(null);
  const [queue, setQueue] = useState<MobileSong[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [positionMs, setPositionMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<"off" | "all" | "one">("off");
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [recentIds, setRecentIds] = useState<string[]>([]);

  useEffect(() => {
    void Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      staysActiveInBackground: true,
      playsInSilentModeIOS: true,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });

    void Promise.all([
      AsyncStorage.getItem(SAVED_KEY),
      AsyncStorage.getItem(RECENT_KEY),
    ]).then(([savedRaw, recentRaw]) => {
      if (savedRaw) {
        try {
          setSavedIds(JSON.parse(savedRaw));
        } catch {}
      }
      if (recentRaw) {
        try {
          setRecentIds(JSON.parse(recentRaw));
        } catch {}
      }
    });

    return () => {
      void soundRef.current?.unloadAsync();
    };
  }, []);

  const loadAndPlayAt = useCallback(async (songs: MobileSong[], idx: number) => {
    const song = songs[idx];
    if (!song?.audioURL) return;

    queueRef.current = songs;
    indexRef.current = idx;
    setQueue(songs);
    setCurrentTrack(song);
    setIsBuffering(true);
    setPositionMs(0);
    setDurationMs(0);

    // Reset verified listening session
    sessionRef.current = {
      id: "",
      threshold: 30,
      listenedSec: 0,
      lastPosMs: 0,
      counted: false,
      songId: song.id,
    };

    void startPlaySession(song.id)
      .then((res) => {
        if (sessionRef.current.songId === song.id) {
          sessionRef.current.id = res.sessionId;
          sessionRef.current.threshold = res.thresholdSeconds || 30;
        }
      })
      .catch(() => {});

    // Save recent history
    setRecentIds((prev) => {
      const next = [song.id, ...prev.filter((id) => id !== song.id)].slice(
        0,
        40,
      );
      void AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next));
      return next;
    });

    try {
      if (soundRef.current) {
        await soundRef.current.unloadAsync();
        soundRef.current = null;
      }

      const onPlaybackStatusUpdate = (status: AVPlaybackStatus) => {
        if (!status.isLoaded) return;
        setIsPlaying(status.isPlaying);
        setIsBuffering(status.isBuffering);
        setPositionMs(status.positionMillis);
        setDurationMs(status.durationMillis || 0);

        const s = sessionRef.current;
        if (status.isPlaying && !status.isBuffering) {
          const deltaMs = status.positionMillis - s.lastPosMs;
          if (deltaMs > 0 && deltaMs < 2000) {
            s.listenedSec += deltaMs / 1000;
          }
          if (
            !s.counted &&
            s.id &&
            s.songId === song.id &&
            s.listenedSec >= s.threshold
          ) {
            s.counted = true;
            void completePlaySession(song.id, s.id, s.listenedSec);
          }
        }
        s.lastPosMs = status.positionMillis;

        if (status.didJustFinish) {
          const mode = repeatRef.current;
          if (mode === "one") {
            void loadAndPlayAt(queueRef.current, indexRef.current);
          } else {
            const list = queueRef.current;
            const nextIdx = shuffleRef.current
              ? Math.floor(Math.random() * list.length)
              : indexRef.current + 1;
            if (nextIdx < list.length) {
              void loadAndPlayAt(list, nextIdx);
            } else if (mode === "all" && list.length > 0) {
              void loadAndPlayAt(list, 0);
            }
          }
        }
      };

      const { sound } = await Audio.Sound.createAsync(
        { uri: song.audioURL },
        { shouldPlay: true, progressUpdateIntervalMillis: 500 },
        onPlaybackStatusUpdate,
      );
      soundRef.current = sound;
    } catch {
      setIsBuffering(false);
      setIsPlaying(false);
    }
  }, []);

  const playTrack = useCallback(
    async (song: MobileSong, list?: MobileSong[]) => {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
        () => {},
      );
      if (currentTrack?.id === song.id && soundRef.current) {
        const status = await soundRef.current.getStatusAsync();
        if (status.isLoaded) {
          if (status.isPlaying) await soundRef.current.pauseAsync();
          else await soundRef.current.playAsync();
          return;
        }
      }
      const playable = (list && list.length ? list : [song]).filter(
        (t) => t.audioURL,
      );
      const startIndex = Math.max(
        0,
        playable.findIndex((t) => t.id === song.id),
      );
      await loadAndPlayAt(playable, startIndex);
    },
    [currentTrack?.id, loadAndPlayAt],
  );

  const togglePlay = useCallback(async () => {
    if (!soundRef.current) return;
    const status = await soundRef.current.getStatusAsync();
    if (!status.isLoaded) return;
    if (status.isPlaying) await soundRef.current.pauseAsync();
    else await soundRef.current.playAsync();
  }, []);

  const nextTrack = useCallback(async () => {
    const list = queueRef.current;
    if (!list.length) return;
    const nextIdx = shuffleRef.current
      ? Math.floor(Math.random() * list.length)
      : (indexRef.current + 1) % list.length;
    await loadAndPlayAt(list, nextIdx);
  }, [loadAndPlayAt]);

  const prevTrack = useCallback(async () => {
    const list = queueRef.current;
    if (!list.length) return;
    if (positionMs > 3000 && soundRef.current) {
      await soundRef.current.setPositionAsync(0);
      return;
    }
    const prevIdx = (indexRef.current - 1 + list.length) % list.length;
    await loadAndPlayAt(list, prevIdx);
  }, [loadAndPlayAt, positionMs]);

  const seekTo = useCallback(async (ms: number) => {
    if (!soundRef.current) return;
    await soundRef.current.setPositionAsync(Math.max(0, ms));
    sessionRef.current.lastPosMs = ms;
  }, []);

  const toggleShuffle = useCallback(() => {
    setShuffle((prev) => {
      shuffleRef.current = !prev;
      return !prev;
    });
  }, []);

  const cycleRepeat = useCallback(() => {
    setRepeat((prev) => {
      const next = prev === "off" ? "all" : prev === "all" ? "one" : "off";
      repeatRef.current = next;
      return next;
    });
  }, []);

  const toggleSaved = useCallback((songId: string) => {
    void Haptics.selectionAsync().catch(() => {});
    setSavedIds((prev) => {
      const next = prev.includes(songId)
        ? prev.filter((id) => id !== songId)
        : [songId, ...prev];
      void AsyncStorage.setItem(SAVED_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  return (
    <PlayerContext.Provider
      value={{
        currentTrack,
        queue,
        isPlaying,
        isBuffering,
        positionMs,
        durationMs,
        shuffle,
        repeat,
        savedIds,
        recentIds,
        playTrack,
        togglePlay,
        nextTrack,
        prevTrack,
        seekTo,
        toggleShuffle,
        cycleRepeat,
        toggleSaved,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}
