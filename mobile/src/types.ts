export type MobileSong = {
  id: string;
  title: string;
  artist: string;
  uid?: string;
  genre?: string;
  country?: string;
  coverURL?: string;
  audioURL?: string;
  plays?: number;
  streams?: number;
  allowDownloads?: boolean;
  premiumEnabled?: boolean;
  priceMinor?: number;
  currency?: string;
  releaseDate?: string;
};

export type MobileArtist = {
  id: string;
  name: string;
  genre: string;
  coverURL: string;
  plays: number;
  songs: number;
};

export type CatalogResponse = {
  songs: MobileSong[];
  trending: MobileSong[];
  artists: MobileArtist[];
  updatedAt: string;
};

export function songPlays(song: MobileSong) {
  return Math.max(Number(song.plays) || 0, Number(song.streams) || 0);
}
