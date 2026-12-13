export default function StudioIntro({ studioId, active }) {
  if (!active) return null;
  return (
    <video
      className="studio-intro-video"
      src={`/intros/${studioId}.mp4`}
      autoPlay
      muted
      loop
      playsInline
    />
  );
}
