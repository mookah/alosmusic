"use client";
import { useEffect, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
type Campaign = {
  id: string;
  title: string;
  imageURL: string;
  destinationURL: string;
  approved: boolean;
  fundingVerified: boolean;
  startsAt?: { seconds: number };
  endsAt?: { seconds: number };
};
export default function AdPlacement() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]),
    [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now() / 1000), 60000);
    const unsubscribe = onSnapshot(
      query(collection(db, "adCampaigns"), where("active", "==", true)),
      (snapshot) =>
        setCampaigns(
          snapshot.docs.map(
            (doc) => ({ ...doc.data(), id: doc.id }) as Campaign,
          ),
        ),
      () => setCampaigns([]),
    );
    return () => {
      clearInterval(timer);
      unsubscribe();
    };
  }, []);
  const campaign = campaigns.find(
    (item) =>
      item.approved &&
      item.fundingVerified &&
      item.startsAt &&
      item.endsAt &&
      item.startsAt.seconds <= now &&
      item.endsAt.seconds > now &&
      /^https:\/\//.test(item.destinationURL) &&
      /^https:\/\//.test(item.imageURL),
  );
  if (!campaign) return null;
  return (
    <aside aria-label="Advertisement">
      <a
        className="ad-placement"
        href={campaign.destinationURL}
        target="_blank"
        rel="sponsored noopener noreferrer"
      >
        <img src={campaign.imageURL} alt="" />
        <div>
          <span>ADVERTISEMENT</span>
          <strong>{campaign.title}</strong>
        </div>
      </a>
    </aside>
  );
}
