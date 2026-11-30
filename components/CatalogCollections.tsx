"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { collection, onSnapshot } from "firebase/firestore";
import { ArrowLeft, Heart, ListMusic, Play, TrendingUp } from "lucide-react";
import SiteShell from "@/components/Site/SiteShell";
import SongMetrics from "@/components/SongMetrics";
import { db } from "@/lib/firebase";
import { playCount, publishable } from "@/lib/content-policy";
import { normalizeTrack, playMusic, readSavedSongs, toggleSavedSong, type MusicTrack } from "@/lib/music-library";

export default function CatalogCollections({ mode }: { mode: "trending" | "playlists" }) {
  const [songs, setSongs] = useState<MusicTrack[]>([]);
  const [saved, setSaved] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    const sync = () => setSaved(readSavedSongs());
    sync();
    window.addEventListener("alos:library-changed", sync);
    const unsubscribe = onSnapshot(collection(db, "songs"), (snapshot) => {
      setSongs(snapshot.docs.filter((doc) => publishable(doc.data())).map((doc) => normalizeTrack({ ...doc.data(), id: doc.id } as MusicTrack)).filter((song) => song.audioURL));
      setLoading(false);
    }, () => { setError("Music could not be loaded. Please try again later."); setLoading(false); });
    return () => { unsubscribe(); window.removeEventListener("alos:library-changed", sync); };
  }, []);
  const ranked = useMemo(() => [...songs].sort((a, b) => playCount(b) - playCount(a) || Number(b.createdAt?.seconds || 0) - Number(a.createdAt?.seconds || 0)).slice(0, 30), [songs]);
  const collections = useMemo(() => {
    const genres = [...new Set(songs.map((song) => song.genre?.trim()).filter((genre): genre is string => !!genre))].sort();
    return [{ name: "Saved songs", tracks: songs.filter((song) => saved.includes(song.id)) }, ...genres.map((name) => ({ name, tracks: songs.filter((song) => song.genre?.trim() === name) }))];
  }, [songs, saved]);
  const selectedCollection = collections.find((item) => item.name === selected);
  const trending = mode === "trending";
  const tracks = trending ? ranked : selectedCollection?.tracks || [];
  const title = trending ? "Trending" : selectedCollection?.name || "Playlists";
  const rows = (items: MusicTrack[]) => <div className="release-rows">{items.map((song, index) => <article key={song.id}>
    <span className="release-rank">{index + 1}</span>
    <Image unoptimized width={48} height={48} src={song.coverURL || "/default-cover.jpg"} alt="" />
    <div><h3>{song.title}</h3><p>{song.artist}</p><SongMetrics song={song} /></div>
    <button className={`music-icon ${saved.includes(song.id) ? "is-active" : ""}`} aria-label={`Save ${song.title}`} title="Save song" aria-pressed={saved.includes(song.id)} onClick={() => toggleSavedSong(song.id)}><Heart size={17} fill={saved.includes(song.id) ? "currentColor" : "none"} /></button>
    <button className="music-icon" aria-label={`Play ${song.title}`} title="Play song" onClick={() => playMusic(song, items)}><Play size={18} fill="currentColor" /></button>
  </article>)}</div>;
  return <SiteShell title={title} showTitle={false}><div className="music-browser">
    <header className="browse-heading"><div><span className="music-eyebrow">ALOSMUSIC / {trending ? "DISCOVER" : "YOUR COLLECTIONS"}</span><h1>{title}</h1><p>{trending ? "Most played across ALOSMusic." : selectedCollection ? `${tracks.length} songs` : "Saved favorites and genre collections."}</p></div>
      {(trending || selectedCollection) && <button className="music-primary" disabled={!tracks.length} onClick={() => playMusic(tracks[0], tracks)}><Play size={16} fill="currentColor" /> Play all</button>}
    </header>
    {loading ? <div className="library-empty" role="status">Loading music...</div> : error ? <div className="library-empty" role="alert">{error}</div> : trending ? !tracks.length ? <div className="library-empty"><TrendingUp size={30} /><h3>No trending songs yet</h3></div> : <>
      <div className="section-heading"><h2>In the spotlight</h2><span>{tracks.length} songs</span></div>
      <div className="discovery-grid">{tracks.slice(0, 3).map((song, index) => <article className="discovery-item" key={song.id}>
        <button className="discovery-art" aria-label={`Play ${song.title}`} onClick={() => playMusic(song, tracks)}><Image unoptimized width={400} height={400} src={song.coverURL || "/default-cover.jpg"} alt={song.title} /><span className="discovery-rank">{String(index + 1).padStart(2, "0")}</span><span className="discovery-play"><Play size={22} fill="currentColor" /></span></button>
        <h3>{song.title}</h3><p>{song.artist}</p><SongMetrics song={song} />
      </article>)}</div><div className="section-heading"><h2>Trending songs</h2></div>{rows(tracks)}
    </> : selectedCollection ? <>
      <button className="collection-back" onClick={() => setSelected(null)}><ArrowLeft size={16} /> All collections</button>
      {tracks.length ? rows(tracks) : <div className="library-empty"><Heart size={30} /><h3>No saved songs yet</h3><Link className="music-primary" href="/browse">Browse music</Link></div>}
    </> : <div className="discovery-grid playlist-grid">{collections.map((item) => <article className="discovery-item" key={item.name}>
      <button className="discovery-art playlist-art" onClick={() => setSelected(item.name)} aria-label={`Open ${item.name}`}>
        {item.tracks.length ? <div className="collection-mosaic">{Array.from({ length: 4 }, (_, i) => <Image key={i} unoptimized width={200} height={200} src={item.tracks[i % item.tracks.length].coverURL || "/default-cover.jpg"} alt="" />)}</div> : <ListMusic size={52} />}
      </button><h3><button onClick={() => setSelected(item.name)}>{item.name}</button></h3><p>{item.tracks.length} songs</p>
      <button className="music-icon collection-play" title={`Play ${item.name}`} aria-label={`Play ${item.name}`} disabled={!item.tracks.length} onClick={() => playMusic(item.tracks[0], item.tracks)}><Play size={18} fill="currentColor" /></button>
    </article>)}</div>}
  </div></SiteShell>;
}
