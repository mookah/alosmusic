import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Linking,
  Modal,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import {
  API_BASE_URL,
  absoluteUrl,
  askAlosAi,
  fetchCatalog,
  getDownloadUrl,
} from "./src/api";
import { PlayerProvider, usePlayer } from "./src/PlayerContext";
import { songPlays, type MobileArtist, type MobileSong } from "./src/types";

const GENRES = [
  "All",
  "Gospel",
  "Worship",
  "Praise",
  "Afro Gospel",
  "Acoustic",
  "Choir",
];

type TabKey = "home" | "browse" | "charts" | "library" | "studio";

function formatDuration(ms: number) {
  const totalSec = Math.floor((ms || 0) / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function MainApp() {
  const player = usePlayer();
  const [tab, setTab] = useState<TabKey>("home");
  const [songs, setSongs] = useState<MobileSong[]>([]);
  const [trending, setTrending] = useState<MobileSong[]>([]);
  const [artists, setArtists] = useState<MobileArtist[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [genre, setGenre] = useState("All");
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false);

  // Embedded ALOS AI chat state
  const [aiInput, setAiInput] = useState("");
  const [aiReply, setAiReply] = useState(
    "Ask ALOS AI anything about uploading songs, earning 80% via Mobile Money & Cards, or growing streams across Africa!",
  );
  const [aiLoading, setAiLoading] = useState(false);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await fetchCatalog({ limit: 120 });
      setSongs(data.songs || []);
      setTrending(data.trending || []);
      setArtists(data.artists || []);
    } catch {
      Alert.alert(
        "Connection Issue",
        "Could not reach ALOSMusic right now. Pull down to retry.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredSongs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return songs.filter((song) => {
      const matchGenre =
        genre === "All" ||
        (song.genre || "Gospel").toLowerCase() === genre.toLowerCase();
      const matchQuery =
        !q ||
        `${song.title} ${song.artist} ${song.genre || ""} ${song.country || ""}`
          .toLowerCase()
          .includes(q);
      return matchGenre && matchQuery;
    });
  }, [songs, search, genre]);

  const savedSongs = useMemo(
    () => songs.filter((s) => player.savedIds.includes(s.id)),
    [songs, player.savedIds],
  );

  const shareSong = async (song: MobileSong) => {
    const url = `${API_BASE_URL}/song/${encodeURIComponent(song.id)}`;
    await Share.share({
      title: `${song.title} by ${song.artist}`,
      message: `Listen to "${song.title}" by ${song.artist} on ALOSMusic: ${url}`,
      url,
    });
  };

  const downloadSong = async (song: MobileSong) => {
    try {
      const { url } = await getDownloadUrl(song.id);
      await Linking.openURL(url);
    } catch (err) {
      Alert.alert(
        "Download",
        err instanceof Error
          ? err.message
          : "Free downloads are disabled by this artist.",
      );
    }
  };

  const handleAskAi = async () => {
    const q = aiInput.trim();
    if (!q || aiLoading) return;
    setAiLoading(true);
    try {
      const res = await askAlosAi(q);
      setAiReply(res.reply);
      setAiInput("");
    } catch {
      setAiReply("ALOS AI is temporarily unavailable. Try again in a moment.");
    } finally {
      setAiLoading(false);
    }
  };

  const renderSongRow = (
    song: MobileSong,
    list: MobileSong[],
    rank?: number,
  ) => {
    const active = player.currentTrack?.id === song.id;
    const isSaved = player.savedIds.includes(song.id);
    return (
      <TouchableOpacity
        key={song.id}
        activeOpacity={0.8}
        onPress={() => void player.playTrack(song, list)}
        style={[styles.songRow, active && styles.songRowActive]}
      >
        {rank !== undefined && (
          <Text style={styles.rankText}>{String(rank).padStart(2, "0")}</Text>
        )}
        <Image
          source={{ uri: absoluteUrl(song.coverURL) }}
          style={styles.rowCover}
        />
        <View style={styles.rowMeta}>
          <Text
            numberOfLines={1}
            style={[styles.rowTitle, active && { color: "#60e1c1" }]}
          >
            {song.title}
          </Text>
          <Text numberOfLines={1} style={styles.rowArtist}>
            {song.artist} • {songPlays(song).toLocaleString()} plays
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => player.toggleSaved(song.id)}
          style={styles.iconBtn}
        >
          <Ionicons
            name={isSaved ? "heart" : "heart-outline"}
            size={20}
            color={isSaved ? "#60e1c1" : "#9c8f99"}
          />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => void shareSong(song)}
          style={styles.iconBtn}
        >
          <Ionicons name="share-outline" size={19} color="#9c8f99" />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  const progress =
    player.durationMs > 0
      ? Math.min(1, player.positionMs / player.durationMs)
      : 0;

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar style="light" />

      {/* TOP BRAND BAR */}
      <View style={styles.header}>
        <View style={styles.brandWrap}>
          <Image
            source={require("./assets/icon.png")}
            style={styles.brandLogo}
          />
          <View>
            <Text style={styles.brandTitle}>ALOSMUSIC</Text>
            <Text style={styles.brandSub}>Africa&apos;s Gospel Sound</Text>
          </View>
        </View>
        <TouchableOpacity
          style={styles.uploadChip}
          onPress={() => void Linking.openURL(`${API_BASE_URL}/upload`)}
        >
          <Ionicons name="cloud-upload-outline" size={15} color="#081b15" />
          <Text style={styles.uploadChipText}>Upload</Text>
        </TouchableOpacity>
      </View>

      {/* BODY */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#60e1c1" />
          <Text style={styles.muted}>Loading African gospel catalog...</Text>
        </View>
      ) : tab === "home" ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              tintColor="#60e1c1"
              refreshing={refreshing}
              onRefresh={() => void loadData(true)}
            />
          }
        >
          {/* SPOTLIGHT HERO */}
          {trending[0] && (
            <TouchableOpacity
              activeOpacity={0.9}
              style={styles.heroCard}
              onPress={() => void player.playTrack(trending[0], trending)}
            >
              <Image
                source={{ uri: absoluteUrl(trending[0].coverURL) }}
                style={styles.heroCover}
              />
              <View style={styles.heroInfo}>
                <Text style={styles.eyebrow}>TOP TRENDING IN AFRICA</Text>
                <Text numberOfLines={2} style={styles.heroTitle}>
                  {trending[0].title}
                </Text>
                <Text style={styles.heroArtist}>{trending[0].artist}</Text>
                <View style={styles.heroActions}>
                  <View style={styles.primaryPill}>
                    <Ionicons name="play" size={14} color="#081b15" />
                    <Text style={styles.primaryPillText}>Play Now</Text>
                  </View>
                  <Text style={styles.heroPlays}>
                    {songPlays(trending[0]).toLocaleString()} plays
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          )}

          {/* FRESH RELEASES CAROUSEL */}
          <Text style={styles.sectionTitle}>Fresh Releases</Text>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={songs.slice(0, 12)}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ gap: 12 }}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.squareCard}
                onPress={() => void player.playTrack(item, songs)}
              >
                <Image
                  source={{ uri: absoluteUrl(item.coverURL) }}
                  style={styles.squareCover}
                />
                <Text numberOfLines={1} style={styles.cardTitle}>
                  {item.title}
                </Text>
                <Text numberOfLines={1} style={styles.cardArtist}>
                  {item.artist}
                </Text>
              </TouchableOpacity>
            )}
          />

          {/* TOP ARTISTS */}
          {artists.length > 0 && (
            <>
              <Text style={styles.sectionTitle}>Leading Gospel Voices</Text>
              <FlatList
                horizontal
                showsHorizontalScrollIndicator={false}
                data={artists.slice(0, 10)}
                keyExtractor={(item) => item.id}
                contentContainerStyle={{ gap: 14 }}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.artistBubble}
                    onPress={() =>
                      void Linking.openURL(
                        `${API_BASE_URL}/artist/${encodeURIComponent(item.id)}`,
                      )
                    }
                  >
                    <Image
                      source={{ uri: absoluteUrl(item.coverURL) }}
                      style={styles.artistAvatar}
                    />
                    <Text numberOfLines={1} style={styles.artistName}>
                      {item.name}
                    </Text>
                    <Text style={styles.artistCount}>{item.songs} songs</Text>
                  </TouchableOpacity>
                )}
              />
            </>
          )}

          {/* POPULAR TRACKS */}
          <Text style={styles.sectionTitle}>On Repeat</Text>
          {trending.slice(0, 8).map((song) => renderSongRow(song, trending))}
        </ScrollView>
      ) : tab === "browse" ? (
        <View style={styles.flex}>
          <View style={styles.searchWrap}>
            <Ionicons name="search" size={18} color="#9c8f99" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search songs, artists, countries..."
              placeholderTextColor="#7a6d77"
              style={styles.searchInput}
            />
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ maxHeight: 44 }}
            contentContainerStyle={styles.genreRow}
          >
            {GENRES.map((g) => (
              <TouchableOpacity
                key={g}
                onPress={() => setGenre(g)}
                style={[styles.genrePill, genre === g && styles.genrePillActive]}
              >
                <Text
                  style={[
                    styles.genrePillText,
                    genre === g && { color: "#081b15" },
                  ]}
                >
                  {g}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <ScrollView contentContainerStyle={styles.scrollContent}>
            {filteredSongs.map((song) => renderSongRow(song, filteredSongs))}
          </ScrollView>
        </View>
      ) : tab === "charts" ? (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <Text style={styles.sectionTitle}>ALOSMusic Top 30 Charts</Text>
          {trending.map((song, i) => renderSongRow(song, trending, i + 1))}
        </ScrollView>
      ) : tab === "library" ? (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <Text style={styles.sectionTitle}>
            Saved Songs ({savedSongs.length})
          </Text>
          {savedSongs.length === 0 ? (
            <Text style={styles.muted}>
              Tap the heart icon on any track to save it to your library.
            </Text>
          ) : (
            savedSongs.map((song) => renderSongRow(song, savedSongs))
          )}
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.studioCard}>
            <Text style={styles.eyebrow}>CREATOR STUDIO & MONETIZATION</Text>
            <Text style={styles.studioTitle}>
              Earn 80% via Card &amp; Mobile Money
            </Text>
            <Text style={styles.studioText}>
              Upload gospel releases free, sell lossless masters, receive fan
              blessings, and withdraw earnings to MTN MoMo, Airtel Money, Zamtel,
              M-Pesa, or Bank.
            </Text>
            <View style={styles.studioButtons}>
              <TouchableOpacity
                style={styles.primaryPill}
                onPress={() => void Linking.openURL(`${API_BASE_URL}/dashboard`)}
              >
                <Text style={styles.primaryPillText}>Artist Studio</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.secondaryPill}
                onPress={() => void Linking.openURL(`${API_BASE_URL}/monetize`)}
              >
                <Text style={styles.secondaryPillText}>Monetize Guide</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.aiCard}>
            <Text style={styles.eyebrow}>ALOS AI STUDIO ASSISTANT</Text>
            <Text style={styles.aiReplyText}>{aiReply}</Text>
            <View style={styles.aiInputRow}>
              <TextInput
                value={aiInput}
                onChangeText={setAiInput}
                placeholder="Ask about uploads, earnings, plays..."
                placeholderTextColor="#7a6d77"
                style={styles.aiInput}
              />
              <TouchableOpacity
                style={styles.aiSendBtn}
                disabled={aiLoading}
                onPress={() => void handleAskAi()}
              >
                {aiLoading ? (
                  <ActivityIndicator size="small" color="#081b15" />
                ) : (
                  <Ionicons name="send" size={16} color="#081b15" />
                )}
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      )}

      {/* PERSISTENT MINI-PLAYER BAR */}
      {player.currentTrack && (
        <TouchableOpacity
          activeOpacity={0.95}
          onPress={() => setNowPlayingOpen(true)}
          style={styles.miniPlayer}
        >
          <View style={styles.miniProgressTrack}>
            <View
              style={[styles.miniProgressFill, { width: `${progress * 100}%` }]}
            />
          </View>
          <View style={styles.miniRow}>
            <Image
              source={{ uri: absoluteUrl(player.currentTrack.coverURL) }}
              style={styles.miniCover}
            />
            <View style={styles.rowMeta}>
              <Text numberOfLines={1} style={styles.rowTitle}>
                {player.currentTrack.title}
              </Text>
              <Text numberOfLines={1} style={styles.rowArtist}>
                {player.currentTrack.artist}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => void player.togglePlay()}
              style={styles.iconBtn}
            >
              {player.isBuffering ? (
                <ActivityIndicator size="small" color="#60e1c1" />
              ) : (
                <Ionicons
                  name={player.isPlaying ? "pause" : "play"}
                  size={24}
                  color="#ffffff"
                />
              )}
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => void player.nextTrack()}
              style={styles.iconBtn}
            >
              <Ionicons name="play-skip-forward" size={22} color="#ffffff" />
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      )}

      {/* FULL-SCREEN NOW PLAYING MODAL */}
      <Modal
        visible={nowPlayingOpen && Boolean(player.currentTrack)}
        animationType="slide"
        onRequestClose={() => setNowPlayingOpen(false)}
      >
        <SafeAreaView style={styles.modalScreen}>
          {player.currentTrack && (
            <View style={styles.modalInner}>
              <View style={styles.modalHeader}>
                <TouchableOpacity onPress={() => setNowPlayingOpen(false)}>
                  <Ionicons name="chevron-down" size={28} color="#ffffff" />
                </TouchableOpacity>
                <Text style={styles.eyebrow}>NOW PLAYING</Text>
                <TouchableOpacity
                  onPress={() => void shareSong(player.currentTrack!)}
                >
                  <Ionicons name="share-outline" size={22} color="#ffffff" />
                </TouchableOpacity>
              </View>

              <Image
                source={{ uri: absoluteUrl(player.currentTrack.coverURL) }}
                style={styles.modalCover}
              />

              <View style={styles.modalMetaRow}>
                <View style={styles.flex}>
                  <Text numberOfLines={1} style={styles.modalTitle}>
                    {player.currentTrack.title}
                  </Text>
                  <Text numberOfLines={1} style={styles.modalArtist}>
                    {player.currentTrack.artist}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => player.toggleSaved(player.currentTrack!.id)}
                >
                  <Ionicons
                    name={
                      player.savedIds.includes(player.currentTrack.id)
                        ? "heart"
                        : "heart-outline"
                    }
                    size={26}
                    color="#60e1c1"
                  />
                </TouchableOpacity>
              </View>

              {/* PROGRESS BAR */}
              <View style={styles.progressSection}>
                <View style={styles.progressRail}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${progress * 100}%` },
                    ]}
                  />
                </View>
                <View style={styles.timeRow}>
                  <Text style={styles.timeText}>
                    {formatDuration(player.positionMs)}
                  </Text>
                  <Text style={styles.timeText}>
                    {formatDuration(player.durationMs)}
                  </Text>
                </View>
              </View>

              {/* TRANSPORT */}
              <View style={styles.transportRow}>
                <TouchableOpacity onPress={player.toggleShuffle}>
                  <Ionicons
                    name="shuffle"
                    size={22}
                    color={player.shuffle ? "#60e1c1" : "#9c8f99"}
                  />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => void player.prevTrack()}>
                  <Ionicons name="play-skip-back" size={30} color="#ffffff" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.bigPlayBtn}
                  onPress={() => void player.togglePlay()}
                >
                  {player.isBuffering ? (
                    <ActivityIndicator size="small" color="#081b15" />
                  ) : (
                    <Ionicons
                      name={player.isPlaying ? "pause" : "play"}
                      size={32}
                      color="#081b15"
                    />
                  )}
                </TouchableOpacity>
                <TouchableOpacity onPress={() => void player.nextTrack()}>
                  <Ionicons
                    name="play-skip-forward"
                    size={30}
                    color="#ffffff"
                  />
                </TouchableOpacity>
                <TouchableOpacity onPress={player.cycleRepeat}>
                  <Ionicons
                    name="repeat"
                    size={22}
                    color={player.repeat !== "off" ? "#60e1c1" : "#9c8f99"}
                  />
                </TouchableOpacity>
              </View>

              {/* ACTIONS */}
              <View style={styles.modalFooterActions}>
                <TouchableOpacity
                  style={styles.secondaryPill}
                  onPress={() => void downloadSong(player.currentTrack!)}
                >
                  <Ionicons name="download-outline" size={16} color="#ffffff" />
                  <Text style={styles.secondaryPillText}>Download MP3</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.primaryPill}
                  onPress={() =>
                    void Linking.openURL(
                      `${API_BASE_URL}/song/${encodeURIComponent(player.currentTrack!.id)}`,
                    )
                  }
                >
                  <Ionicons name="heart-outline" size={16} color="#081b15" />
                  <Text style={styles.primaryPillText}>Bless / Buy HQ</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </SafeAreaView>
      </Modal>

      {/* 5-TAB NATIVE BOTTOM NAV */}
      <View style={styles.bottomNav}>
        {(
          [
            { key: "home", label: "Home", icon: "home" },
            { key: "browse", label: "Browse", icon: "search" },
            { key: "charts", label: "Charts", icon: "stats-chart" },
            { key: "library", label: "Library", icon: "heart" },
            { key: "studio", label: "Studio", icon: "sparkles" },
          ] as const
        ).map((item) => {
          const active = tab === item.key;
          return (
            <TouchableOpacity
              key={item.key}
              style={styles.navItem}
              onPress={() => setTab(item.key)}
            >
              <Ionicons
                name={item.icon}
                size={20}
                color={active ? "#60e1c1" : "#9c8f99"}
              />
              <Text style={[styles.navLabel, active && { color: "#60e1c1" }]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <PlayerProvider>
        <MainApp />
      </PlayerProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#100b10" },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  muted: { color: "#9c8f99", fontSize: 13 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.08)",
    backgroundColor: "#1a0e1a",
  },
  brandWrap: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandLogo: { width: 40, height: 40, borderRadius: 12 },
  brandTitle: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 2,
  },
  brandSub: { color: "#60e1c1", fontSize: 11, fontWeight: "600" },
  uploadChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#60e1c1",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  uploadChipText: { color: "#081b15", fontWeight: "800", fontSize: 12 },
  scrollContent: { padding: 16, paddingBottom: 140, gap: 12 },
  heroCard: {
    flexDirection: "row",
    gap: 14,
    padding: 14,
    borderRadius: 22,
    backgroundColor: "#281326",
    borderWidth: 1,
    borderColor: "rgba(96,225,193,0.22)",
  },
  heroCover: { width: 108, height: 108, borderRadius: 14 },
  heroInfo: { flex: 1, justifyContent: "center", gap: 4 },
  eyebrow: {
    color: "#60e1c1",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.6,
  },
  heroTitle: { color: "#ffffff", fontSize: 18, fontWeight: "800" },
  heroArtist: { color: "#cbbbc7", fontSize: 13 },
  heroActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 8,
  },
  heroPlays: { color: "#9c8f99", fontSize: 11, fontWeight: "600" },
  primaryPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#60e1c1",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  primaryPillText: { color: "#081b15", fontSize: 12, fontWeight: "800" },
  secondaryPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    backgroundColor: "rgba(255,255,255,0.06)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  secondaryPillText: { color: "#ffffff", fontSize: 12, fontWeight: "700" },
  sectionTitle: {
    color: "#ffffff",
    fontSize: 19,
    fontWeight: "800",
    marginTop: 8,
    marginBottom: 4,
  },
  squareCard: { width: 142 },
  squareCover: { width: 142, height: 142, borderRadius: 14, backgroundColor: "#261624" },
  cardTitle: { color: "#ffffff", fontSize: 13, fontWeight: "700", marginTop: 8 },
  cardArtist: { color: "#9c8f99", fontSize: 11, marginTop: 2 },
  artistBubble: { width: 88, alignItems: "center" },
  artistAvatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2,
    borderColor: "rgba(96,225,193,0.35)",
  },
  artistName: { color: "#ffffff", fontSize: 12, fontWeight: "700", marginTop: 6 },
  artistCount: { color: "#9c8f99", fontSize: 10 },
  songRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 10,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  songRowActive: {
    borderWidth: 1,
    borderColor: "rgba(96,225,193,0.4)",
    backgroundColor: "rgba(96,225,193,0.08)",
  },
  rankText: { color: "#c6a6ba", fontSize: 13, fontWeight: "800", width: 22 },
  rowCover: { width: 48, height: 48, borderRadius: 10 },
  rowMeta: { flex: 1, minWidth: 0 },
  rowTitle: { color: "#ffffff", fontSize: 14, fontWeight: "700" },
  rowArtist: { color: "#9c8f99", fontSize: 12, marginTop: 2 },
  iconBtn: { padding: 6 },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.07)",
  },
  searchInput: { flex: 1, color: "#ffffff", fontSize: 14 },
  genreRow: { paddingHorizontal: 16, alignItems: "center", gap: 8, marginTop: 10 },
  genrePill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  genrePillActive: { backgroundColor: "#60e1c1", borderColor: "#60e1c1" },
  genrePillText: { color: "#ffffff", fontSize: 12, fontWeight: "700" },
  studioCard: {
    padding: 18,
    borderRadius: 22,
    backgroundColor: "#261425",
    borderWidth: 1,
    borderColor: "rgba(96,225,193,0.22)",
    gap: 8,
  },
  studioTitle: { color: "#ffffff", fontSize: 20, fontWeight: "800" },
  studioText: { color: "#cbbbc7", fontSize: 13, lineHeight: 20 },
  studioButtons: { flexDirection: "row", gap: 10, marginTop: 6 },
  aiCard: {
    padding: 18,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.04)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    gap: 12,
  },
  aiReplyText: { color: "#f3ecf2", fontSize: 13, lineHeight: 20 },
  aiInputRow: { flexDirection: "row", gap: 8 },
  aiInput: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: "#ffffff",
    fontSize: 13,
  },
  aiSendBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#60e1c1",
    alignItems: "center",
    justifyContent: "center",
  },
  miniPlayer: {
    backgroundColor: "#241422",
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.12)",
  },
  miniProgressTrack: { height: 2.5, backgroundColor: "rgba(255,255,255,0.1)" },
  miniProgressFill: { height: 2.5, backgroundColor: "#60e1c1" },
  miniRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  miniCover: { width: 42, height: 42, borderRadius: 8 },
  bottomNav: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.08)",
    backgroundColor: "#140b14",
    paddingVertical: 8,
  },
  navItem: { flex: 1, alignItems: "center", gap: 3 },
  navLabel: { color: "#9c8f99", fontSize: 10, fontWeight: "700" },
  modalScreen: { flex: 1, backgroundColor: "#180d18" },
  modalInner: { flex: 1, padding: 24, justifyContent: "space-between" },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modalCover: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 24,
    backgroundColor: "#281726",
  },
  modalMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  modalTitle: { color: "#ffffff", fontSize: 22, fontWeight: "800" },
  modalArtist: { color: "#cbbbc7", fontSize: 15, marginTop: 4 },
  progressSection: { gap: 8 },
  progressRail: {
    height: 4,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.14)",
    overflow: "hidden",
  },
  progressFill: { height: 4, backgroundColor: "#60e1c1" },
  timeRow: { flexDirection: "row", justifyContent: "space-between" },
  timeText: { color: "#9c8f99", fontSize: 11 },
  transportRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
  },
  bigPlayBtn: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: "#60e1c1",
    alignItems: "center",
    justifyContent: "center",
  },
  modalFooterActions: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 12,
  },
});
